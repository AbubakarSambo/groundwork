import { theDayTheWordsGive, aDayReadFromWords, theDayTheReadingGave } from './what-happened-to-what-they-said';
import { theDayASettledPromiseEnded } from '../assistant/a-commitment-has-one-writer';

/**
 * A PROMISE SETTLED BEFORE THE READINGS GAVE A DAY IS READ ONCE FROM ITS OWN WORDS (fix round 29, CA: D-02-R28-02, D-12-R29-03).
 *
 * Neema's "I called him at 7" (promised on Monday 18 January for first thing tomorrow) was settled on Friday 22 January at 05:18, before
 * fix round 28, and kept that time: "Neema kept the one promise that came due, late." Grace's "I took that back on Tuesday" was kept as
 * called off on Friday 22 January at 04:36. The one-time re-read (scripts/re-read-the-day-each-settled-promise-ended.ts) reads each such
 * promise by the same rule and writes only its day, through the one writer.
 */
const NEEMA = { id: 'c-musa', text: "I'll call Musa first thing tomorrow", madeOn: new Date('2027-01-18T09:00:00Z'), status: 'DONE', words: 'I called him at 7', heardAt: new Date('2027-01-22T05:18:52Z') };

describe('the day read once from the words that settled a promise', () => {
  it('asks the model by the same rule, with the promise, its day, how it ended, the words and when they were heard', async () => {
    const engine = { extract: jest.fn(async () => ({ on: '2027-01-19' })) };
    const on = await theDayTheWordsGive(engine, NEEMA);
    expect(on!.toISOString()).toBe('2027-01-19T12:00:00.000Z');
    const [rule, history] = engine.extract.mock.calls[0] as any[];
    expect(rule).toContain('"I took that back on Tuesday", said on Friday 22 January, was called off on Tuesday 19 January.');
    expect(history[0].content).toBe("The promise: \"I'll call Musa first thing tomorrow\", made on 2027-01-18.\nIt ended done.\nThe words: \"I called him at 7\", said at 2027-01-22 05:18 UTC.");
  });

  it('gives no day where the words give none, or one after they were heard', async () => {
    expect(await theDayTheWordsGive({ extract: async () => ({ on: '' }) }, NEEMA)).toBeUndefined();
    expect(await theDayTheWordsGive({ extract: async () => ({ on: '2027-01-25' }) }, NEEMA)).toBeUndefined();
    expect(await theDayTheWordsGive({ extract: async () => { throw new Error('the model is down'); } }, NEEMA)).toBeUndefined();
  });

  it('knows a day already read from words from a time heard, so a promise is read once', () => {
    expect(aDayReadFromWords(theDayTheReadingGave('2027-01-19', new Date('2027-01-22T00:00:00Z')))).toBe(true);
    expect(aDayReadFromWords(new Date('2027-01-22T05:18:52.000Z'))).toBe(false);
    expect(aDayReadFromWords(null)).toBe(false);
  });

  it('writes only the day, through the one writer, and only while the promise still ended as it was read', async () => {
    const updateMany = jest.fn(async () => ({ count: 1 }));
    const n = await theDayASettledPromiseEnded({ groundCommitment: { updateMany } } as any, { id: 'c-musa', status: 'DONE', settledAt: NEEMA.heardAt }, new Date('2027-01-19T12:00:00Z'));
    expect(n).toBe(1);
    expect(updateMany).toHaveBeenCalledWith({ where: { id: 'c-musa', status: 'DONE', settledAt: NEEMA.heardAt }, data: { settledAt: new Date('2027-01-19T12:00:00Z') } });
  });
});
