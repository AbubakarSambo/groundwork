import { WhatsAppService } from './whatsapp.service';
import { aRosterForASpec } from './a-roster-for-a-spec';

/** B-107: a number in two organisations was offered the one where WhatsApp is off, and what she wrote there was never answered. */
function service(held: string[]) {
  /* Changed 2 December 2026: the lookup reads the roster as People does (common/the-number-each-person-is-reached-on.ts), so the
     double is a roster rather than one query's answer. Neema is on both rosters with the same number, as before. */
  const prisma: any = aRosterForASpec({
    organisations: [{ id: 'lakeview', name: 'Lakeview Clinic' }, { id: 'msingi', name: 'Msingi Foods' }],
    people: [
      { id: 'p-lake', organizationId: 'lakeview', phone: '+254700000001' },
      { id: 'p-msingi', organizationId: 'msingi', phone: '+254700000001' },
    ],
  });
  const addOn: any = { mayWeSend: jest.fn(async (id: string) => (held.includes(id) ? { send: false, why: 'not turned on', saying: 'x' } : { send: true })) };
  const wa = new WhatsAppService({ get: () => undefined } as any, prisma, addOn);
  (wa as any).theSameNumber = async () => true;
  return wa;
}

describe('which organisations a number is offered', () => {
  it('leaves out the one where WhatsApp is off', async () => {
    expect((await service(['lakeview']).whichOrganisationsWhereItWorks('+254700000001')).map((o) => o.name)).toEqual(['Msingi Foods']);
  });
  it('offers both when WhatsApp works in both, and keeps all when it is off in all', async () => {
    expect((await service([]).whichOrganisationsWhereItWorks('+254700000001')).length).toBe(2);
    expect((await service(['lakeview', 'msingi']).whichOrganisationsWhereItWorks('+254700000001')).length).toBe(2);
  });
});
