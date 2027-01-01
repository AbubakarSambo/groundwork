import { aDayIsNamedRight, everyDayNamedRight } from './a-day-is-named-right';

const TUESDAY_13 = new Date('2026-10-13T09:00:00+03:00');

describe('a day is named right, from the calendar', () => {
  it('Aisha\'s "the end of yesterday, Tuesday" on Tuesday 13 October is Monday', () => {
    expect(aDayIsNamedRight('What did you do about those witness statements by the end of yesterday, Tuesday?', TUESDAY_13).text)
      .toBe('What did you do about those witness statements by the end of yesterday, Monday?');
  });
  it('"Wednesday 13 October" follows the date', () => {
    expect(aDayIsNamedRight('You sent Brian the draft on Wednesday 13 October.', TUESDAY_13).text).toBe('You sent Brian the draft on Tuesday 13 October.');
  });
  it('a right day, or a weekday on its own, is left as it was', () => {
    for (const t of ['What is next for Westgate, and on which day, Friday or Monday?', 'Tomorrow, Wednesday, the units arrive.', 'On Monday 12 October you wrote it.']) {
      expect(aDayIsNamedRight(t, TUESDAY_13)).toEqual({ text: t, changed: false });
    }
  });
  /* Recording 14, F4.E1: on Friday 8 January 2027 Tunde read "That approval has been waiting since Tuesday 30 November 2026". The reply said
     Monday, the day 30 November 2026 was; this put it "right" to 30 November 2027's weekday, as it read no year. */
  it('a date with its own year keeps that year\'s weekday', () => {
    const FRIDAY_8_JANUARY_2027 = new Date('2027-01-08T08:15:29+01:00');
    const said = 'The reply was due on Monday 30 November 2026, which has passed.';
    expect(aDayIsNamedRight(said, FRIDAY_8_JANUARY_2027)).toEqual({ text: said, changed: false });
    expect(aDayIsNamedRight('It was due on Tuesday 30 November 2026.', FRIDAY_8_JANUARY_2027).text).toBe('It was due on Monday 30 November 2026.');
    expect(aDayIsNamedRight('The reply came on Monday 5 January.', FRIDAY_8_JANUARY_2027).text).toBe('The reply came on Tuesday 5 January.');
  });
  it('a date just over the year is read in the year it falls in: on 31 December 2026, 5 January is a Tuesday', () => {
    const THE_LAST_DAY = new Date('2026-12-31T14:50:00+03:00');
    expect(aDayIsNamedRight('You will chase them on Tuesday 5 January.', THE_LAST_DAY)).toEqual({ text: 'You will chase them on Tuesday 5 January.', changed: false });
    expect(aDayIsNamedRight('Monday 5 January is still ahead.', THE_LAST_DAY).text).toBe('Tuesday 5 January is still ahead.');
  });
  it('a date with no year is the one nearest today, on both sides of the new year', () => {
    const NEW_YEARS_EVE = new Date('2026-12-31T12:00:00+01:00');
    const ahead = 'The meeting is on Thursday 21 January, and they want a reply by Friday 15 January.';
    expect(aDayIsNamedRight(ahead, NEW_YEARS_EVE)).toEqual({ text: ahead, changed: false });
    expect(aDayIsNamedRight('The hearing is on Monday 19 January.', NEW_YEARS_EVE).text).toBe('The hearing is on Tuesday 19 January.');
    const behind = 'It was approved on Monday 14 December.';
    expect(aDayIsNamedRight(behind, new Date('2027-01-04T09:00:00+01:00'))).toEqual({ text: behind, changed: false });
  });
  it('in everything written in a report, at any depth, and never inside what somebody said', () => {
    const now = new Date('2027-01-02T09:00:00+03:00');
    const report = { picture: 'Omar tests it on Sunday 18 January.', moves: [{ because: 'Mei said "on Sunday 18 January".', count: 2, on: now }], question: null };
    expect(everyDayNamedRight(report, now)).toEqual({ ...report, picture: 'Omar tests it on Monday 18 January.' });
  });
});
