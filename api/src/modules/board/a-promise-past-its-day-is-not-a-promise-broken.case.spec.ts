import type { ThePersonsRecord } from './the-persons-record';
import { theRecordInWords } from './the-persons-record-in-words';

/**
 * A PROMISE PAST ITS DAY, WITH NOTHING SAID, IS NOT A PROMISE BROKEN (20-day run, retest 8, D-217).
 *
 * Achieng read "Musa made one promise that came due, and it was not kept." Musa had not checked in since the day passed, and the record
 * said nothing either way. Only what was said or shown is "not kept".
 */
const promise = (outcome: string) => ({ commitmentId: 'k1', sessionNumber: 1, said: 'Book the February transit slots', madeOn: 'Monday 18 January', madeAt: '2027-01-18', dueOn: 'Monday 25 January', dueAt: '2027-01-25', outcome, keptOn: null });
const record = (outcome: string, late: number, notDone: number): ThePersonsRecord => ({
  claims: [], promises: [promise(outcome)], changes: [], blockers: [], focus: [], checkIns: [],
  summary: { claims: 0, proven: 0, changed: 0, keptOnTime: 0, keptLate: 0, notDone, late, promisesDue: 1, blockersRaised: 0, blockersTriedFirst: 0, checkInsDue: 0, checkInsDone: 0, checkInsOnTime: 0, checkInsSpecific: 0 },
} as unknown as ThePersonsRecord);
const promisesPart = (r: ThePersonsRecord) => (theRecordInWords(r, [], { self: false, firstName: 'Musa' }, 'D2R Loads weekly') as any).parts.find((p: any) => p.key === 'promises');

describe('Musa\'s one promise, as Achieng reads it', () => {
  it('past its day with nothing said reads only that, never "not kept"', () => {
    const p = promisesPart(record('late', 1, 0));
    expect(p.says).toBe('It is past its day, with nothing said about it yet.');
    expect(p.toChange).toBe('Saying what happened to it in Musa’s next check-in would change this.');
  });
  it('said to be not done still reads as not kept', () => {
    expect(promisesPart(record('not done', 0, 1)).says).toMatch(/it was not kept\./);
  });
});
