import { AdminController } from './admin.controller';
import { BillingService } from '../billing/billing.service';
import { SUITES } from '../suites/the-ten-suites';

/**
 * A NEW ORGANISATION FROM THE BACK OFFICE (the 19 December demo run, issue 13). Groundwork's staff could not make an organisation with its
 * seats and suites, so the run's office was made by hand. The form makes it through the one maker of an organisation, keeps its seats, and
 * switches each suite chosen on through the one writer for a suite. A suite whose answer only the operator can give, and was not given,
 * stays off and is named. Seats given are the organisation's cap, whatever covers it.
 */
function aBackOffice(switchRefuses: string[] = []) {
  const seats: any[] = [];
  const switched: any[] = [];
  const auth = { startMyOwnWorkspace: jest.fn(async (_id: string, what: any) => ({ accessToken: 't', user: { id: 'op', organizationId: 'new-org' }, organization: { id: 'new-org', name: what.name } })) };
  const admin = { giveItSeats: jest.fn(async (org: string, n: number) => { seats.push({ org, n }); }) };
  const suites = { switch: jest.fn(async (reader: any, key: string, input: any) => { if (switchRefuses.includes(key)) throw new Error('answer first'); switched.push({ reader, key, input }); }) };
  const c = new AdminController(admin as any, {} as any, {} as any, {} as any, {} as any, {} as any, auth as any, suites as any);
  return { c, seats, switched, auth };
}

describe('a new organisation made in the back office', () => {
  it('is made by the one maker, with its seats kept and every suite switched on by default, the operator as its first admin', async () => {
    const b = aBackOffice();
    const out = await b.c.makeAnOrganisation({ name: 'Halden Abuja' } as any, 'op');
    expect(b.auth.startMyOwnWorkspace).toHaveBeenCalledWith('op', { name: 'Halden Abuja' });
    expect(b.seats).toEqual([]);
    expect(b.switched.map((s) => s.key)).toEqual(SUITES.map((s) => s.key));
    expect(b.switched.every((s) => s.reader.userId === 'op' && s.reader.organizationId === 'new-org' && s.input.on === true)).toBe(true);
    expect(out.suitesOn).toEqual(SUITES.map((s) => s.key));
    expect(out.waitForAnswers).toEqual([]);
  });

  it('keeps the seats given and only the suites ticked, with the answers given', async () => {
    const b = aBackOffice();
    await b.c.makeAnOrganisation({ name: 'Halden Abuja', seats: 12, suites: ['leave'], answers: { leave: { days: '20' } } } as any, 'op');
    expect(b.seats).toEqual([{ org: 'new-org', n: 12 }]);
    expect(b.switched).toHaveLength(1);
    expect(b.switched[0].key).toBe('leave');
    expect(b.switched[0].input.answers.days).toBe('20');
  });

  it('a suite its writer refuses for want of an answer stays off and is named', async () => {
    const b = aBackOffice(['time']);
    const out = await b.c.makeAnOrganisation({ name: 'Halden Abuja', suites: ['time', 'leave'] } as any, 'op');
    expect(out.suitesOn.length).toBe(b.switched.length);
    expect(out.waitForAnswers).toEqual(SUITES.filter((s) => s.key === 'time').map((s) => s.name));
  });
});

describe('seats given in the back office are the organisation\'s cap', () => {
  const billing: any = Object.create(BillingService.prototype);
  it('whatever covers it, and nobody past them is billed as an extra seat', async () => {
    expect(await billing.theSeatCap({ seatsGiven: 12, subscriptionPlan: null, subscriptionStatus: null })).toBe(12);
    expect(await billing.extraSeatsFor({ seatsGiven: 12, subscriptionPlan: 'GROWTH', subscriptionStatus: 'active' })).toBeNull();
  });
});
