import { readTheMonthRecord } from './the-anchor-month-record';
import { theEndOfMonthRead } from './the-anchor-end-of-month';

/**
 * "WHAT'S STILL STUCK" LISTED THE SAME WAIT TWICE IN DIFFERENT WORDS. Juma waits on Wanjiru for permission to call dispatch; the same wait was also kept as
 * "confirmation that it's fine to call dispatch". It is one wait, and it is listed once. A different thing from the same person is still listed.
 *
 * Changed 21 December (fix plan 15, U2): the writer keeps one row per thing (theSameWaitOnRecord), so the record holds Juma's wait once and the
 * month record lists each row once, never joining two rows by their words (that merge folded two different waits into one on S3-12).
 */
const person = (id: string, first: string) => ({ id, userId: `u-${id}`, managingOnly: false, nameGiven: null, createdAt: new Date('2026-10-01'), user: { firstName: first, lastName: 'Test' } });
const wait = (what: string, over: any = {}) => ({ fromParticipantId: 'juma', onParticipantId: 'wanjiru', onLabel: null, what, status: 'WAITING', ...over });

function prismaWith(waits: any[]) {
  return {
    groundParticipant: { findMany: async () => [person('juma', 'Juma'), person('wanjiru', 'Wanjiru')] },
    checkIn: { findMany: async () => [] },
    groundCommitment: { findMany: async () => [] },
    groundDependency: { findMany: async () => waits },
    recommendation: { findMany: async () => [] },
    ground: { findUnique: async () => ({ startsAt: null, createdAt: new Date('2026-10-01') }) },
    groundIdea: { findMany: async () => [] },
    groundObjective: { findMany: async () => [] },
  } as any;
}

describe('the same wait is listed once', () => {
  it('on "What\'s still stuck", one line for the one row the writer keeps', async () => {
    const record = await readTheMonthRecord(prismaWith([wait('permission to call dispatch')]), 'g1', 1).catch(() => null);
    expect(record).not.toBeNull();
    const read = theEndOfMonthRead({ herWords: 'x', record: record!, differences: [], patterns: [] });
    expect(read.whatIsStillStuck).toEqual(['Juma is waiting on Wanjiru for permission to call dispatch.']);
  });
  it('a different thing from the same person is still there, and a cleared one is not stuck', async () => {
    const record = await readTheMonthRecord(prismaWith([wait('permission to call dispatch'), wait('the new price list'), wait('the van keys', { status: 'CLEARED' })]), 'g1', 1).catch(() => null);
    const read = theEndOfMonthRead({ herWords: 'x', record: record!, differences: [], patterns: [] });
    expect(read.whatIsStillStuck).toEqual(['Juma is waiting on Wanjiru for permission to call dispatch.', 'Juma is waiting on Wanjiru for the new price list.']);
  });
});
