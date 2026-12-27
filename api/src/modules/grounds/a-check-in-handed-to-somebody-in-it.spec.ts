import { handTheCheckInTo, NOT_JOINED_YET, ONLY_THE_LEAD_HANDS_IT_OVER, SET_UP_BY_SOMEBODY_ELSE } from './handing-a-check-in-over';
import { whatTheyMayRead } from './who-may-read-this-check-in';

/**
 * "MUSA SHOULD LEAD THE IDEC ONE, NOT ME" (Halden round 3, group 6; D3, Hafsah, 1 December 2026).
 *
 * Ebele runs IDEC; Musa is in it and Ngozi is in it. After the hand-over Musa runs it and reads it as its lead does, for IDEC only; Ebele
 * stays on it as the person it reports to and still reads all of it; Ngozi reads only her own, as before; and nobody else gains anything.
 * Read through the one rule every read calls (whatTheyMayRead), not through what a screen shows.
 */
function halden(over: Partial<{ createdByUserId: string | null; musaUserId: string | null }> = {}) {
  const ground: any = { id: 'idec', organizationId: 'halden', label: 'IDEC', initiatorId: 'ebele', createdByUserId: over.createdByUserId ?? null, scenario: 'PULSE_CHECK', status: 'OPEN' };
  const other: any = { id: 'finance', organizationId: 'halden', label: 'Finance', initiatorId: 'ebele', createdByUserId: null, scenario: 'PULSE_CHECK', status: 'OPEN' };
  const rows: any[] = [
    { id: 'pp-ebele', groundId: 'idec', userId: 'ebele', partyType: 'INITIATOR', managingOnly: true, leftAt: null, user: { firstName: 'Ebele', lastName: 'Dagogo' } },
    { id: 'pp-musa', groundId: 'idec', userId: over.musaUserId === undefined ? 'musa' : over.musaUserId, partyType: 'PARTICIPANT', managingOnly: false, leftAt: null, user: { firstName: 'Musa', lastName: 'Bello' }, nameGiven: 'Musa Bello' },
    { id: 'pp-ngozi', groundId: 'idec', userId: 'ngozi', partyType: 'PARTICIPANT', managingOnly: false, leftAt: null, user: { firstName: 'Ngozi', lastName: 'Eze' } },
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
    },
    $transaction: jest.fn(async (ops: any[]) => { for (const op of ops) await op(); }),
  };
  const view = (g: any) => ({ ...g, participants: rows.filter((r) => r.groundId === g.id).map((r) => ({ userId: r.userId, managingOnly: r.managingOnly })) });
  const reads = (userId: string, g = ground) => whatTheyMayRead(userId, { userId, role: 'MEMBER', organizationId: 'halden' }, view(g));
  return { prisma, ground, other, rows, reads };
}

describe('a check-in handed to somebody in it, as each person then reads it', () => {
  it('Musa runs IDEC and reads it as its lead; Ebele stays on it and still reads all of it; Ngozi reads her own as before', async () => {
    const h = halden();
    expect([h.reads('ebele'), h.reads('musa'), h.reads('ngozi')]).toEqual(['lead', 'own', 'own']);

    const done = await handTheCheckInTo(h.prisma, { groundId: 'idec', organizationId: 'halden', userId: 'ebele', participantId: 'pp-musa' });
    expect(done).toEqual({ groundId: 'idec', label: 'IDEC', to: 'Musa Bello', toUserId: 'musa' });

    expect(h.reads('musa')).toBe('lead');
    expect(h.reads('ebele')).toBe('lead');
    expect(h.reads('ngozi')).toBe('own');
    expect(h.reads('stranger')).toBeNull();
    /* Ebele is on it, not checking in to it; Musa checks in as he did. */
    expect(h.rows.find((r) => r.id === 'pp-ebele')).toEqual(expect.objectContaining({ partyType: 'PARTICIPANT', managingOnly: true }));
    expect(h.rows.find((r) => r.id === 'pp-musa')).toEqual(expect.objectContaining({ partyType: 'INITIATOR', managingOnly: false }));
  });

  it('Musa reads what a lead reads for IDEC only: the finance check-in Ebele runs stays hers alone', async () => {
    const h = halden();
    await handTheCheckInTo(h.prisma, { groundId: 'idec', organizationId: 'halden', userId: 'ebele', participantId: 'pp-musa' });
    expect(h.reads('musa', h.other)).toBeNull();
    expect(h.reads('ebele', h.other)).toBe('lead');
  });

  it('only the person who runs it hands it over, only to somebody who has joined, and never one somebody else set up for her', async () => {
    await expect(handTheCheckInTo(halden().prisma, { groundId: 'idec', organizationId: 'halden', userId: 'ngozi', participantId: 'pp-musa' })).rejects.toThrow(ONLY_THE_LEAD_HANDS_IT_OVER);
    await expect(handTheCheckInTo(halden({ musaUserId: null }).prisma, { groundId: 'idec', organizationId: 'halden', userId: 'ebele', participantId: 'pp-musa' })).rejects.toThrow(NOT_JOINED_YET('Musa Bello'));
    const h = halden({ createdByUserId: 'an-admin' });
    await expect(handTheCheckInTo(h.prisma, { groundId: 'idec', organizationId: 'halden', userId: 'ebele', participantId: 'pp-musa' })).rejects.toThrow(SET_UP_BY_SOMEBODY_ELSE);
    expect(h.ground.initiatorId).toBe('ebele');
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
  });
});
