import { UsersService } from './users.service';

/*
 * A HELD INVITATION GOES WHEN AN ADMIN INVITES THEM FROM PEOPLE (the 19 December demo run). Setup put Tunde on his check-in with his
 * invitation held ("Check in on your own first, invite later"). Patience then invited the team from People: Tunde read "Already here",
 * nothing went, and he could never join. Somebody whose check-in invitation is held is somebody to invite, and inviting them sends it.
 */
describe('inviting somebody whose check-in invitation is held', () => {
  const world = () => {
    const prisma: any = {
      organizationMembership: {
        findMany: jest.fn(async () => [{ user: { email: 'tunde@x.test' } }, { user: { email: 'pat@x.test' } }]),
        updateMany: jest.fn(),
      },
      user: { findFirst: jest.fn(async () => null) },
    };
    const auth: any = { teamInvite: jest.fn(async () => ({})) };
    const billing: any = { seatsLeft: jest.fn(async () => null), theNextSeat: jest.fn(async () => ({ needsAYes: false })) };
    const service = new UsersService(prisma, {} as any, billing, auth, { emit: jest.fn() } as any);
    (service as any).theTeams = async () => [];
    const held = { who: jest.fn(async () => new Set(['tunde@x.test'])), send: jest.fn(async () => 1) };
    return { service, auth, held };
  };
  const pasted = 'Tunde Federal, tunde@x.test\nPatience Okafor, pat@x.test\nFatima Bello, fatima@x.test';

  it('reads "will be invited", not "already here"; a member with nothing held is still already here', async () => {
    const { service, held } = world();
    const r: any = await service.inviteMany('o1', 'Halden', pasted, true, 'MEMBER', null, true, held);
    expect(r.rows.map((x: any) => [x.email, x.result])).toEqual([['tunde@x.test', 'invited'], ['pat@x.test', 'already here'], ['fatima@x.test', 'invited']]);
    expect(held.send).not.toHaveBeenCalled();
  });

  it('sends their check-in invitation once, and no second invitation to the organisation', async () => {
    const { service, auth, held } = world();
    await service.inviteMany('o1', 'Halden', pasted, false, 'MEMBER', null, true, held);
    expect(held.send).toHaveBeenCalledWith(['tunde@x.test']);
    expect(auth.teamInvite.mock.calls.map((c: any[]) => c[1])).toEqual(['fatima@x.test']);
  });

  it('sends their check-in invitation as the one who sent it', async () => {
    const { service, held } = world();
    await service.inviteMany('o1', 'Halden', pasted, false, 'MEMBER', null, true, held, { userId: 'u-patience' });
    expect(held.send).toHaveBeenCalledWith(['tunde@x.test']);
  });
});

/*
 * THE CHECK-INS THEY JOIN, CHOSEN AS THEY ARE INVITED (the 19 December demo run, F1.6). Each is put on every check-in chosen, and that
 * check-in's invitation is their one welcome: no second invitation to the organisation is emailed. The invitation is signed by the inviter.
 */
describe('inviting people to the check-ins they join', () => {
  it('puts each on every check-in chosen, with one welcome', async () => {
    const prisma: any = {
      organizationMembership: { findMany: jest.fn(async () => [{ user: { email: 'pat@x.test' } }]), updateMany: jest.fn() },
      user: { findFirst: jest.fn(async () => null) },
    };
    const auth: any = { teamInvite: jest.fn(async () => ({})) };
    const billing: any = { seatsLeft: jest.fn(async () => null), theNextSeat: jest.fn(async () => ({ needsAYes: false })) };
    const service = new UsersService(prisma, {} as any, billing, auth, { emit: jest.fn() } as any);
    (service as any).theTeams = async () => [];
    const added: any[] = [];
    await service.inviteMany('o1', 'Halden', 'Fatima Bello, fatima@x.test\nPatience Okafor, pat@x.test', false, 'MEMBER', null, true, undefined, {
      userId: 'u-patience', checkIns: ['g1', 'g2'], addTo: async (g, p) => { added.push([g, p.email]); },
    });
    expect(auth.teamInvite).toHaveBeenCalledWith('Halden', 'fatima@x.test', 'o1', expect.objectContaining({ by: 'u-patience', welcomedByTheirCheckIns: true }));
    expect(added).toEqual([['g1', 'fatima@x.test'], ['g2', 'fatima@x.test'], ['g1', 'pat@x.test'], ['g2', 'pat@x.test']]);
  });
});
