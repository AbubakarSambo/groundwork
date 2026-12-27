/**
 * FIX ROUND 27, Y (D-02-R26-01, D-12-R26-02). Grace told Ask she would not be forwarding the fundi's quote. The correction lane stored her
 * promise as settled "said" with nobody named and none of her words, and rewrote the promise's record line to "Withdrawn by Grace. She is not
 * forwarding the fundi's WhatsApp quote." with its standing left at "said", so readers took that line for the promise. Now one write on the
 * promise carries how it ended, who said it and her words, and the promise's line is never rewritten.
 */
import { settleAPromiseByACorrection } from './a-commitment-has-one-writer';
import { keepTheCorrectionOnItsItem } from '../conversation/a-correction-is-kept-on-its-item';

describe('a correction writes how a promise ended on the promise, never on its line (fix round 27, Y)', () => {
  it('Grace calling off her promise is one write: called off, by Grace, in her words', async () => {
    const promise: any = { id: '1d3c5240', groundId: 'g-pump', participantId: 'gp-grace', status: 'UNKNOWN', settledBy: null };
    const prisma: any = {
      groundCommitment: {
        findMany: jest.fn(async () => [promise]),
        update: jest.fn(async ({ data }: any) => Object.assign(promise, data)),
      },
      groundParticipant: { findFirst: jest.fn(async ({ where }: any) => (where.groundId === 'g-pump' && where.userId === 'u-grace' ? { id: 'gp-grace' } : null)) },
    };
    const words = 'Drop the burnt board and the 11,200 completely, and I will not be forwarding that quote.';
    expect(await settleAPromiseByACorrection(prisma, { id: '1d3c5240', table: 'commitment', nowIs: 'DROPPED', words, byUserId: 'u-grace' }, new Date('2027-01-19T05:59:12Z'))).toBe(1);
    expect(prisma.groundCommitment.update).toHaveBeenCalledTimes(1);
    expect(promise).toMatchObject({ status: 'DROPPED', settledBy: 'SAID', settledWords: words, settledByParticipantId: 'gp-grace', settledInCheckInId: null });
  });

  it('the line her promise was written from keeps its words; only a line that is not a promise is replaced', async () => {
    const lines: any[] = [
      { id: '5df93556', type: 'COMMITMENT', text: 'Only on WhatsApp from him, I can forward it later.', participantId: 'gp-grace', checkInId: 'ci-pump' },
    ];
    const column = {
      kind: 'assessment', version: 1,
      about: { checkInId: 'ci-pump', groundId: 'g-pump', participantId: 'gp-grace', who: 'Grace Wanjiku', isTheLead: false, checkIn: 'Chemka 2 pump', sessionNumber: 1, startedAt: null, endedAt: '2027-01-18T19:40:00.000Z', channel: 'web', howItEnded: 'finished' },
      promises: [{ id: 'c1', words: 'Only on WhatsApp from him, I can forward it later.', from: [1], whoMaySee: 'the people in this check-in', saidWordForWord: true }],
      messages: [{ n: 1, turnId: 't1', where: 'check-in', at: '2027-01-18T19:33:00.000Z' }],
    };
    const prisma: any = {
      checkIn: { findUnique: jest.fn(async () => ({ sessionReport: column })), update: jest.fn(async () => ({})) },
      recordEntry: {
        findMany: jest.fn(async ({ where }: any) => lines.filter((l) => !where?.type?.not || l.type !== where.type.not)),
        update: jest.fn(async () => ({})),
        create: jest.fn(async () => ({ id: '5c1de091' })),
      },
    };
    const kept = await keepTheCorrectionOnItsItem(prisma, { checkInId: 'ci-pump', itemId: 'c1', nowSays: 'Withdrawn by Grace. She is not forwarding the fundi\'s WhatsApp quote.', backed: true, by: 'u-grace', kind: 'COMMITMENT' });
    expect(prisma.recordEntry.create).not.toHaveBeenCalled();
    expect(prisma.recordEntry.update).not.toHaveBeenCalled();
    expect(kept?.replaced ?? []).toEqual([]);
    expect(lines[0].text).toBe('Only on WhatsApp from him, I can forward it later.');
  });
});
