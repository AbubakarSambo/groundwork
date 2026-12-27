import { thePromisesOf } from './the-promises-counted-once';

/**
 * FIX ROUND 27, Y, AND FIX ROUND 28, BB (D-12-R26-02, D-12-R28-01). Grace called off her promise to forward the fundi's quote on 19 January.
 * Ask told her "you said you would withdrawn by Grace. She is not forwarding the fundi's WhatsApp quote. It is still waiting.", and the
 * correction's reply said it had tried to change "your other promise". The promise (1d3c5240) was made from her line 5df93556, which the
 * correction stamped replaced, and the correction wrote a new line, 5c1de091, "Withdrawn by Grace...", that no promise was made from. Round 27
 * tied a line to a promise by id or by its words, and the new line matched neither, so it was read as one more open promise. Every reader
 * now reads the promise alone: a record line is never a promise.
 */
const THE_PROMISES_LINE = { id: '5df93556', participantId: 'gp-grace', text: 'Only on WhatsApp from him, I can forward it later.', createdAt: new Date('2027-01-18T19:33:22Z'), disputedAt: new Date('2027-01-19T05:59:12Z'), replacedAt: new Date('2027-01-19T05:59:12Z'), participant: { groundId: 'g-pump' } };
const THE_CORRECTIONS_LINE = { id: '5c1de091', participantId: 'gp-grace', text: 'Withdrawn by Grace. She is not forwarding the fundi\'s WhatsApp quote.', createdAt: new Date('2027-01-19T05:59:12Z'), disputedAt: null, replacedAt: null, participant: { groundId: 'g-pump' } };
const aPrisma = (status: string) => ({
  groundCommitment: { findMany: jest.fn(async ({ where }: any) => [{ id: '1d3c5240', groundId: 'g-pump', participantId: 'gp-grace', recordEntryId: '5df93556', text: 'I can forward it later.', status, whenSaid: 'later', settledBy: status === 'UNKNOWN' ? null : 'SAID', settledAt: status === 'UNKNOWN' ? null : new Date('2027-01-22T04:36:20Z'), createdAt: new Date('2027-01-18T19:33:22Z') }].filter((p) => !where?.status?.in || where.status.in.includes(p.status))) },
  personObjective: { findMany: jest.fn(async () => []) },
  recordEntry: { findMany: jest.fn(async () => [THE_PROMISES_LINE, THE_CORRECTIONS_LINE]) },
});

describe('only a promise is a promise, whatever its lines say now (fix round 28, BB)', () => {
  it('called off, it is listed nowhere, and the line the correction wrote is no promise of hers', async () => {
    const all = await thePromisesOf(aPrisma('DROPPED'), ['gp-grace'], () => 'Chemka 2 pump');
    expect(all).toEqual([]);
  });

  it('not done, it is one promise, not done, and nothing of hers is open', async () => {
    const all = await thePromisesOf(aPrisma('NOT_DONE'), ['gp-grace'], () => 'Chemka 2 pump');
    expect(all).toHaveLength(1);
    expect(all.some((p: any) => p.open)).toBe(false);
    expect(JSON.stringify(all)).not.toContain('Withdrawn by Grace');
  });

  it('still open, it is listed once, in the promise\'s own words', async () => {
    const all = await thePromisesOf(aPrisma('UNKNOWN'), ['gp-grace'], () => 'Chemka 2 pump');
    expect(all).toHaveLength(1);
    expect(JSON.stringify(all)).toContain('I can forward it later.');
    expect(JSON.stringify(all)).not.toContain('Withdrawn by Grace');
  });
});
