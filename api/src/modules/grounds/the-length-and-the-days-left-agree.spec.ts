import { theLengthOfTheRun, daysRemaining } from './when-the-clock-starts';

/* D-192, retest 5: 13 January to 31 March read 78 days on an older check-in and 77 on a fresh one, and "runs for 108 days" sat over "107 days left". */
describe('the length of the run and the days left', () => {
  const run = (startsAt: string) => ({ createdAt: new Date(startsAt), startsAt: new Date(startsAt), endsAt: new Date('2027-03-31T00:00:00Z') });
  it('the same span is the same length, whatever time of day it started', () => {
    expect(theLengthOfTheRun(run('2027-01-13T00:00:00Z'))).toBe(77);
    expect(theLengthOfTheRun(run('2027-01-13T13:33:00Z'))).toBe(77);
  });
  it('on its first day, the length and the days left are the same number', () => {
    const g = run('2027-01-13T00:00:00Z');
    expect(daysRemaining(g, new Date('2027-01-13T00:00:00Z'))).toBe(theLengthOfTheRun(g));
  });
});
