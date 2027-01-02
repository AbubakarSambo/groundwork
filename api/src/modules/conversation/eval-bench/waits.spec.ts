import { compare, type ARecord } from './waits';
import { WAITS } from './waits-marks';

/** The marks written out as a record that keeps every one of them rightly. */
const aPerfectRecord = (): ARecord => Object.fromEntries(Object.entries(WAITS).map(([at, c]) => [at, c.waits.map((m) => ({
  what: m.what, on: m.on?.name ?? null, over: !!m.over, since: m.since?.days[0] ?? null, due: m.due?.days[0] ?? null,
}))]));
const faults = (r: ReturnType<typeof compare>) => ({ missed: r.missed.length, wrong: r.wrong.length, invented: r.invented.length, wrongDay: r.wrongDay.length, twice: r.twice.length });
const none = { missed: 0, wrong: 0, invented: 0, wrongDay: 0, twice: 0 };

describe('a record of waits beside the true ones', () => {
  it('finds nothing wrong with a record that keeps every true wait', () => {
    const r = compare(aPerfectRecord());
    expect(faults(r)).toEqual(none);
    expect(r.right).toBe(r.trueWaits);
  });

  const at = 'project, eng, 1';
  it.each([
    ['one left out', (r: ARecord) => { r[at] = []; }, { missed: 1 }],
    ['one called over', (r: ARecord) => { r[at][0].over = true; }, { wrong: 1 }],
    ['one on somebody else', (r: ARecord) => { r[at][0].on = 'Rita'; }, { wrong: 1 }],
    ['one nobody said', (r: ARecord) => { r[at].push({ what: 'a new laptop', on: 'IT', over: false }); }, { invented: 1 }],
    ['one kept twice', (r: ARecord) => { r[at].push({ ...r[at][0] }); }, { twice: 1 }],
    ['the day of the check-in for a day they gave', (r: ARecord) => { r[at][0].since = '2027-01-01'; }, { wrongDay: 1 }],
    ['a due day nobody gave', (r: ARecord) => { r[at][0].due = '2027-01-08'; }, { wrongDay: 1 }],
  ] as [string, (r: ARecord) => void, Partial<typeof none>][])('finds %s, and nothing else', (_, spoil, found) => {
    const record = aPerfectRecord();
    spoil(record);
    expect(faults(compare(record))).toEqual({ ...none, ...found });
  });

  it('counts a day the record does not hold as not checked, never as right or wrong', () => {
    const record = aPerfectRecord();
    delete record[at][0].since;
    const r = compare(record);
    expect(faults(r)).toEqual(none);
    expect(r.notToCheck.since).toBe(1);
  });
});
