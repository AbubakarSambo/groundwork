import { openTheLeadsCheckIn, theLeadsPlaceIn, ONLY_THE_LEAD_CHECKS_IN_HERE, THIS_CHECK_IN_HAS_ENDED } from './check-in-yourself';

/** Decision 133: "Check in yourself" opens the lead's own check-in on demand, any time it is running. */
function prismaFor(over: { status?: string; initiatorId?: string; open?: any; teamMax?: number; mineMax?: number; managingOnly?: boolean } = {}) {
  const create = jest.fn(async ({ data }: any) => ({ id: 'ci-new', sessionNumber: data.sessionNumber }));
  const update = jest.fn(async () => ({}));
  return {
    create,
    update,
    prisma: {
      ground: { findUnique: jest.fn(async () => ({ id: 'g1', status: over.status ?? 'ACTIVE', initiatorId: over.initiatorId ?? 'u-wairimu', organizationId: 'org1' })) },
      groundParticipant: { findFirst: jest.fn(async () => ({ id: 'p-wairimu', managingOnly: !!over.managingOnly })), update },
      checkIn: {
        findFirst: jest.fn(async () => over.open ?? null),
        aggregate: jest.fn(async ({ where }: any) => ({ _max: { sessionNumber: where.groundId ? (over.teamMax ?? 3) : (over.mineMax ?? 1) } })),
        create,
      },
    },
  };
}

describe('Check in yourself', () => {
  it('opens a new optional check-in for the lead on the round the team is on', async () => {
    const { prisma, create } = prismaFor({ teamMax: 3, mineMax: 1 });
    const r = await openTheLeadsCheckIn(prisma, 'g1', 'org1', 'u-wairimu');
    expect(r).toEqual({ checkInId: 'ci-new', sessionNumber: 3, opened: true });
    expect(create.mock.calls[0][0].data).toMatchObject({ participantId: 'p-wairimu', sessionNumber: 3, status: 'NOT_STARTED', optional: true });
  });

  it('uses an open one again rather than making a second', async () => {
    const { prisma, create } = prismaFor({ open: { id: 'ci-open', sessionNumber: 2 } });
    expect(await openTheLeadsCheckIn(prisma, 'g1', 'org1', 'u-wairimu')).toEqual({ checkInId: 'ci-open', sessionNumber: 2, opened: false });
    expect(create).not.toHaveBeenCalled();
  });

  it('gives the next number when the lead already checked in this round', async () => {
    const { prisma } = prismaFor({ teamMax: 3, mineMax: 3 });
    expect((await openTheLeadsCheckIn(prisma, 'g1', 'org1', 'u-wairimu')).sessionNumber).toBe(4);
  });

  /* CHANGED 30 NOVEMBER (Hafsah, decision 1 of fix-plan-round-2.md): every lead starts as not taking part, so asking is what makes
     her one of the people in it. Before, a managing-only lead was opened a check-in and stayed managing-only. */
  it('makes a lead who was not taking part one of the people in it, because she asked', async () => {
    const { prisma, update } = prismaFor({ managingOnly: true });
    expect((await openTheLeadsCheckIn(prisma, 'g1', 'org1', 'u-wairimu')).opened).toBe(true);
    expect(update).toHaveBeenCalledWith({ where: { id: 'p-wairimu' }, data: { managingOnly: false } });
  });

  it('leaves a lead who already takes part as she is', async () => {
    const { prisma, update } = prismaFor({ managingOnly: false });
    await openTheLeadsCheckIn(prisma, 'g1', 'org1', 'u-wairimu');
    expect(update).not.toHaveBeenCalled();
  });

  it('is refused to anybody who does not run it, and on a check-in that has ended, in a plain sentence', async () => {
    await expect(openTheLeadsCheckIn(prismaFor().prisma, 'g1', 'org1', 'u-brian')).rejects.toThrow(ONLY_THE_LEAD_CHECKS_IN_HERE);
    await expect(openTheLeadsCheckIn(prismaFor({ status: 'CLOSED' }).prisma, 'g1', 'org1', 'u-wairimu')).rejects.toThrow(THIS_CHECK_IN_HAS_ENDED);
  });
});

describe('the lead runs the check-in and is not one of the people in it (Hafsah, 30 November 2026)', () => {
  it('gives her a row that does not take part, and her setup as a finished setup row, never a session 1 to answer', async () => {
    const tx = {
      groundParticipant: { create: jest.fn(async ({ data }: any) => ({ id: 'p-ebele', ...data })) },
      checkIn: { create: jest.fn(async ({ data }: any) => ({ id: 'ci-setup', ...data })) },
    };
    await theLeadsPlaceIn(tx, 'g1', { userId: 'u-ebele', email: 'ebele@halden.test', roleAsDescribed: 'Head of government relations', heldTheSetUp: true });
    expect(tx.groundParticipant.create.mock.calls[0][0].data).toMatchObject({ groundId: 'g1', userId: 'u-ebele', partyType: 'INITIATOR', managingOnly: true, roleAsDescribed: 'Head of government relations' });
    const setup = tx.checkIn.create.mock.calls[0][0].data;
    expect(setup).toMatchObject({ participantId: 'p-ebele', sessionNumber: 1, status: 'COMPLETED', isSetup: true, optional: true });
    expect(setup.completedAt).toBeInstanceOf(Date);
    expect(tx.checkIn.create).toHaveBeenCalledTimes(1);
  });
});
