const welcomed: string[] = [];
jest.mock('../grounds/the-lead-adds-a-whatsapp-number', () => ({
  ...jest.requireActual('../grounds/the-lead-adds-a-whatsapp-number'),
  theWelcomeHereGoesToTheirNumber: jest.fn(async (_p: any, _w: any, input: any) => { welcomed.push(input.email); return true; }),
}));
import { UsersService } from './users.service';

/*
 * SOMEBODY INVITED TO KEEP A LIST IS WELCOMED ONCE (the 21 December demo run, F4.D3). Patience invited Comfort to keep the stock list. The
 * invitation sent Comfort the welcome to the office on WhatsApp, and the stock list, given to her straight after, sent its own welcome: two
 * messages one after the other. Somebody given a list as they are invited is welcomed on WhatsApp by the list's welcome, which then says both
 * (the-lead-and-the-keeper-are-welcomed-on-whatsapp.spec.ts); anybody else invited with a number is welcomed as before.
 */
describe('inviting somebody who is given a list to keep', () => {
  it('sends no welcome to the office on WhatsApp to the keeper, and still welcomes everybody else', async () => {
    welcomed.length = 0;
    const prisma: any = {
      organizationMembership: { findMany: jest.fn(async () => []), updateMany: jest.fn() },
      user: { findFirst: jest.fn(async ({ where }: any) => ({ id: `u-${where.email}` })) },
    };
    const auth: any = { teamInvite: jest.fn(async () => ({})) };
    const billing: any = { seatsLeft: jest.fn(async () => null), theNextSeat: jest.fn(async () => ({ needsAYes: false })) };
    const service = new UsersService(prisma, {} as any, billing, auth, { emit: jest.fn() } as any, { sendFor: jest.fn() } as any);
    (service as any).theTeams = async () => [];
    (service as any).update = jest.fn(async () => ({}));
    const r: any = await service.inviteMany('o1', 'Halden', 'Comfort Adaji, comfort@x.test, +2347000000313\nMusa Bello, musa@x.test, +2347000000316', false, 'MEMBER', null, true, undefined, {
      userId: 'u-patience', welcomedByTheirLists: ['Comfort@x.test'],
    });
    expect(r.rows.map((x: any) => x.result)).toEqual(['invited', 'invited']);
    expect(welcomed).toEqual(['musa@x.test']);
  });
});
