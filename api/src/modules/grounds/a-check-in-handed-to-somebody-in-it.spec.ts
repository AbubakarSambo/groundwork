import { handTheCheckInTo, NOT_JOINED_YET, ONLY_THE_LEAD_HANDS_IT_OVER, ONLY_ITS_LEAD_HANDS_THIS_ONE_OVER, SET_UP_BY_SOMEBODY_ELSE } from './handing-a-check-in-over';
import { whatTheyMayRead } from './who-may-read-this-check-in';

/**
 * "MUSA SHOULD LEAD THE IDEC ONE, NOT ME" (Halden round 3, group 6; D3, Hafsah, 1 December 2026).
 *
 * Ebele runs IDEC; Musa is in it and Ngozi is in it. After the hand-over Musa runs it and reads it as its lead does, for IDEC only; Ebele
 * stays on it as the person it reports to and still reads all of it; Ngozi reads only her own, as before; and nobody else gains anything.
 * Read through the one rule every read calls (whatTheyMayRead), not through what a screen shows.
 */
function halden(over: Partial<{ createdByUserId: string | null; musaUserId: string | null; scenario: string; status: string; ebeleHasLeft: boolean }> = {}) {
  const ground: any = { id: 'idec', organizationId: 'halden', label: 'IDEC', initiatorId: 'ebele', createdByUserId: over.createdByUserId ?? null, scenario: over.scenario ?? 'PULSE_CHECK', status: over.status ?? 'OPEN' };
  const other: any = { id: 'finance', organizationId: 'halden', label: 'Finance', initiatorId: 'ebele', createdByUserId: null, scenario: 'PULSE_CHECK', status: 'OPEN' };
  const rows: any[] = [
    { id: 'pp-ebele', groundId: 'idec', userId: 'ebele', partyType: 'INITIATOR', managingOnly: true, leftAt: null, user: { firstName: 'Ebele', lastName: 'Dagogo' } },
    { id: 'pp-musa', groundId: 'idec', userId: over.musaUserId === undefined ? 'musa' : over.musaUserId, partyType: 'PARTICIPANT', managingOnly: false, leftAt: null, user: { firstName: 'Musa', lastName: 'Bello' }, nameGiven: 'Musa Bello' },
    { id: 'pp-ngozi', groundId: 'idec', userId: 'ngozi', partyType: 'PARTICIPANT', managingOnly: false, leftAt: null, email: 'ngozi@office.test', user: { firstName: 'Ngozi', lastName: 'Eze' } },
    { id: 'pp-ebele-f', groundId: 'finance', userId: 'ebele', partyType: 'INITIATOR', managingOnly: true, leftAt: null },
    { id: 'pp-patience', groundId: 'finance', userId: 'patience', partyType: 'PARTICIPANT', managingOnly: false, leftAt: null },
  ];
  const matches = (r: any, where: any) => Object.entries(where).every(([k, v]) => (v === null ? r[k] == null : r[k] === v));
  const prisma: any = {
    ground: {
      findFirst: jest.fn(async ({ where }: any) => [ground, other].find((g) => g.id === where.id && g.organizationId === where.organizationId) ?? null),
      update: jest.fn(({ where, data }: any) => async () => Object.assign([ground, other].find((g) => g.id === where.id), data)),
    },
    groundParticipant: {
      findFirst: jest.fn(async ({ where }: any) => rows.find((r) => matches(r, where)) ?? null),
      findMany: jest.fn(async ({ where }: any) => rows.filter((r) => matches(r, where))),
      update: jest.fn(({ where, data }: any) => async () => Object.assign(rows.find((r) => r.id === where.id), data)),
      create: jest.fn(({ data }: any) => async () => { rows.push({ id: `pp-${data.userId}`, leftAt: null, ...data }); }),
    },
    user: { findUnique: jest.fn(async () => ({ isActive: !over.ebeleHasLeft })) },
    checkIn: { deleteMany: jest.fn(() => async () => ({ count: 0 })) },
    $transaction: jest.fn(async (ops: any[]) => { for (const op of ops) await op(); }),
  };
  const view = (g: any) => ({ ...g, participants: rows.filter((r) => r.groundId === g.id && !r.leftAt).map((r) => ({ userId: r.userId, managingOnly: r.managingOnly })) });
  const reads = (userId: string, g = ground) => whatTheyMayRead(userId, { userId, role: 'MEMBER', organizationId: 'halden' }, view(g));
  return { prisma, ground, other, rows, reads };
}

describe('a check-in handed to somebody in it, as each person then reads it', () => {
  it('Musa runs IDEC and reads it as its lead; Ebele leaves the people in it and still reads all of it; Ngozi reads her own as before', async () => {
    const h = halden();
    expect([h.reads('ebele'), h.reads('musa'), h.reads('ngozi')]).toEqual(['lead', 'own', 'own']);

    const done = await handTheCheckInTo(h.prisma, { groundId: 'idec', organizationId: 'halden', userId: 'ebele', participantId: 'pp-musa' });
    expect(done).toEqual({ groundId: 'idec', label: 'IDEC', to: 'Musa Bello', toUserId: 'musa', tell: null });
    /* His sessions nobody has said anything in go, so nothing asks him as one of the people answering. */
    expect(h.prisma.checkIn.deleteMany).toHaveBeenCalledWith({ where: expect.objectContaining({ participantId: 'pp-musa', status: 'NOT_STARTED' }) });

    expect(h.reads('musa')).toBe('lead');
    expect(h.reads('ebele')).toBe('lead');
    expect(h.reads('ngozi')).toBe('own');
    expect(h.reads('stranger')).toBeNull();
    /* Ebele is on it, not checking in to it. Musa runs it and is not asked its questions any more (the 19 December demo run, issue 6: the lead
       made from somebody in it was asked the officers' questions), as a lead set up for somebody else is not. */
    /* She is no longer one of the people in it, so nothing treats her as somebody on the team or invites her (the 19 December demo run): she reads it as the person it reports to. */
    expect(h.rows.find((r) => r.id === 'pp-ebele')).toEqual(expect.objectContaining({ partyType: 'PARTICIPANT', managingOnly: true, leftAt: expect.any(Date) }));
    expect(h.rows.find((r) => r.id === 'pp-musa')).toEqual(expect.objectContaining({ partyType: 'INITIATOR', managingOnly: true }));
  });

  it('Musa reads what a lead reads for IDEC only: the finance check-in Ebele runs stays hers alone', async () => {
    const h = halden();
    await handTheCheckInTo(h.prisma, { groundId: 'idec', organizationId: 'halden', userId: 'ebele', participantId: 'pp-musa' });
    expect(h.reads('musa', h.other)).toBeNull();
    expect(h.reads('ebele', h.other)).toBe('lead');
  });

  it('an admin of the organisation hands it to somebody not in it yet, who is given their sign-in and runs it (the 19 December demo run, issue 6)', async () => {
    const h = halden();
    const theirSignIn = jest.fn(async () => 'fatima');
    const done = await handTheCheckInTo(h.prisma, { groundId: 'idec', organizationId: 'halden', userId: 'abubakar', anAdmin: true, email: 'Fatima@office.test', name: 'Fatima Bello' }, theirSignIn);
    expect(theirSignIn).toHaveBeenCalledWith('fatima@office.test', 'Fatima Bello');
    expect(done).toEqual({ groundId: 'idec', label: 'IDEC', to: 'Fatima Bello', toUserId: 'fatima', tell: null });
    expect(h.ground).toEqual(expect.objectContaining({ initiatorId: 'fatima', createdByUserId: 'ebele' }));
    expect(h.rows.find((r) => r.userId === 'fatima')).toEqual(expect.objectContaining({ partyType: 'INITIATOR', managingOnly: true, email: 'fatima@office.test' }));
    expect(h.reads('fatima')).toBe('lead');
    expect(h.reads('ebele')).toBe('lead');
    expect(h.reads('ngozi')).toBe('own');
  });

  it('an admin hands one somebody else set up, which the lead herself may not', async () => {
    const h = halden({ createdByUserId: 'an-admin' });
    await handTheCheckInTo(h.prisma, { groundId: 'idec', organizationId: 'halden', userId: 'patience', anAdmin: true, participantId: 'pp-musa' });
    expect(h.ground).toEqual(expect.objectContaining({ initiatorId: 'musa', createdByUserId: 'an-admin' }));
  });

  it('only the person who runs it hands it over, only to somebody who has joined, and never one somebody else set up for her', async () => {
    await expect(handTheCheckInTo(halden().prisma, { groundId: 'idec', organizationId: 'halden', userId: 'ngozi', participantId: 'pp-musa' })).rejects.toThrow(ONLY_THE_LEAD_HANDS_IT_OVER);
    await expect(handTheCheckInTo(halden({ musaUserId: null }).prisma, { groundId: 'idec', organizationId: 'halden', userId: 'ebele', participantId: 'pp-musa' })).rejects.toThrow(NOT_JOINED_YET('Musa Bello'));
    const h = halden({ createdByUserId: 'an-admin' });
    await expect(handTheCheckInTo(h.prisma, { groundId: 'idec', organizationId: 'halden', userId: 'ebele', participantId: 'pp-musa' })).rejects.toThrow(SET_UP_BY_SOMEBODY_ELSE);
    expect(h.ground.initiatorId).toBe('ebele');
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
  });

  /* Hafsah, 26 December 2026: a performance check-in is handed over by its lead, or by an admin once the lead has left, and the person it is
     about is told who runs it now. */
  describe('a performance check-in', () => {
    const byAnAdmin = { groundId: 'idec', organizationId: 'halden', userId: 'patience', anAdmin: true, participantId: 'pp-musa' };

    it('is not an admin\'s to hand over while its lead is there, and is once she has left', async () => {
      const here = halden({ scenario: 'PIP' });
      await expect(handTheCheckInTo(here.prisma, byAnAdmin)).rejects.toThrow(ONLY_ITS_LEAD_HANDS_THIS_ONE_OVER);
      expect(here.ground.initiatorId).toBe('ebele');
      const left = halden({ scenario: 'PIP', ebeleHasLeft: true });
      await handTheCheckInTo(left.prisma, byAnAdmin);
      expect(left.ground.initiatorId).toBe('musa');
    });

    it('tells Ngozi, the person it is about, whoever hands it over, and never the new lead', async () => {
      for (const [over, input] of [[{}, { ...byAnAdmin, userId: 'ebele', anAdmin: false }], [{ ebeleHasLeft: true }, byAnAdmin]] as const) {
        expect((await handTheCheckInTo(halden({ scenario: 'PIP', ...over }).prisma, input)).tell).toEqual({ email: 'ngozi@office.test', firstName: 'Ngozi' });
      }
    });

    it('tells nobody of one that has not been approved or confirmed yet, so nobody learns of a plan before they are invited', async () => {
      for (const status of ['AWAITING_APPROVAL', 'AWAITING_LEAD']) {
        expect((await handTheCheckInTo(halden({ scenario: 'PIP', status }).prisma, { ...byAnAdmin, userId: 'ebele', anAdmin: false })).tell).toBeNull();
      }
    });
  });
});
