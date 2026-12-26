import { theRhythmANewCheckInRunsAt } from './grounds.service';
import { howOftenItRuns } from './the-check-ins-own-schedule';

/* D-308A: a check an agreement made on 13 January to end on 15 January read "Every other Wednesday" and "every two weeks". */
describe('how often a new check-in runs', () => {
  const made = { scenario: 'CONTRACT_REVIEW' as any, startsAt: '2027-01-13T08:00:00Z', endsAt: '2027-01-15T17:00:00Z' };
  it('runs once when it ends before a second round could open, and every reader says once', () => {
    const cadence = theRhythmANewCheckInRunsAt(made);
    expect(cadence).toBe('ONE_TIME');
    expect(howOftenItRuns({ cadence })).toBe('once');
  });
  it('keeps its kind\'s rhythm when a second round fits', () => {
    expect(theRhythmANewCheckInRunsAt({ ...made, endsAt: '2027-03-31T17:00:00Z' })).toBe('FORTNIGHTLY');
  });
  it('keeps what the lead said, always', () => {
    expect(theRhythmANewCheckInRunsAt({ ...made, cadence: 'WEEKLY' as any })).toBe('WEEKLY');
  });
  it('keeps its kind\'s rhythm with no end, or one run until it is ended', () => {
    expect(theRhythmANewCheckInRunsAt({ scenario: 'CONTRACT_REVIEW' as any })).toBe('FORTNIGHTLY');
    expect(theRhythmANewCheckInRunsAt({ ...made, runsUntilEnded: true })).toBe('FORTNIGHTLY');
  });
});

/* D-312A: reminders "3 days after it opens, then after 7 and 14 days" on a check-in that runs two days. */
describe('the reminders a new check-in is given', () => {
  const { theRemindersThatFit } = require('./grounds.service');
  it('are only the days inside its run', () => {
    expect(theRemindersThatFit(10)).toEqual({ chaseAfterDays: [3, 7] });
    expect(theRemindersThatFit(2)).toEqual({ chaseAfterDays: [1] });
    expect(theRemindersThatFit(1)).toEqual({ chaseAfterDays: [] });
  });
  it('are the default with no end, or a run long enough for all of them', () => {
    expect(theRemindersThatFit(0)).toEqual({});
    expect(theRemindersThatFit(90)).toEqual({});
  });
});
