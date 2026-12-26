import { whatItInventedAgainst, theDatesWritten } from './a-date-is-not-an-invention';

/**
 * Month run 11 (R11-10). The fabrication check sent reports back to the model twelve times for "Tuesday" in "Tuesday 19 January"
 * and for 14, 27 and 29 in dates people gave. The record below is the shape of what the writer read: lines tagged with the week
 * they were said in, and people's own words. The days the lines were said are 19, 20 and 26 January 2027.
 */
const WHAT_IT_READ = [
  'GROUND: Monday check-in, customer care and the drawing office.',
  '[Faith check-in 2, week of 18 January] (update) Sorry this is late, Monday was crazy. Last week customer care closed 61 complaints, 9 are still open.',
  "[Daudi check-in 2, week of 18 January] (commitment) Mr Odera's plot in Kisauni is due this Friday, the Mwakio family subdivision is due 29th.",
  '[Zawadi check-in 3, week of 25 January] (update) The pickup costs 84,000 and is waiting for approval.',
].join('\n');
const LABELS = ['Faith', 'Daudi', 'Zawadi'];
const SAID = [new Date('2027-01-19T09:40:00Z'), new Date('2027-01-20T04:55:00Z'), new Date('2027-01-26T10:00:00Z')];
const check = whatItInventedAgainst(WHAT_IT_READ, LABELS, SAID, new Date('2027-01-27T08:00:00Z'));

describe('a date the record holds is not an invented name or figure', () => {
  it.each([
    ['the weekday the model gave a line', 'Faith wrote on Tuesday 19 January that customer care closed 61 complaints.'],
    ['a day-of-month written as people write it', 'Daudi said the Mwakio family subdivision is due Friday 29th.'],
    ['the same date with its month', 'The Mwakio subdivision is due by 29 January, and the Odera plot this Friday.'],
    ['a day and month the other way round', 'Zawadi asked on January 26 for approval of the 84,000 pickup.'],
    ['a date with its year', 'The pickup was raised on 26 January 2027 and is waiting for approval.'],
    ['the 14th and the 27th, near the record', 'Customer care had 9 complaints open on Thursday 14 January and on Wednesday 27 January.'],
    ['a bare weekday', 'Faith expects a yes or no on Tuesday.'],
    ['Monday in the name of a check-in', 'Two people have answered the Monday check-in.'],
  ])('%s', (_case, picture) => {
    expect(check(picture)).toEqual([]);
  });
});

describe('and a real invention is still sent back', () => {
  it('a made-up person', () => {
    expect(check('The drawings are held up by Alex Smith.')).toEqual([
      'it named "Alex", which is not a party here and appears in nobody\'s record',
      'it named "Smith", which is not a party here and appears in nobody\'s record',
    ]);
  });

  it('a made-up figure, even beside a real date', () => {
    expect(check('On Tuesday 19 January customer care closed 45 complaints.')).toEqual([
      "it used the number 45, which appears in nobody's record",
    ]);
  });

  it('a weekday that does not fall on that day', () => {
    /* 30 January 2027 is a Saturday. */
    expect(check('The subdivision is due Friday 30th.')).toEqual(["it used the number 30, which appears in nobody's record"]);
  });

  it('a date far outside the time the record covers', () => {
    expect(check('The plot was handed over on 17 March.')).toEqual([
      "it used the number 17, which appears in nobody's record",
      'it named "March", which is not a party here and appears in nobody\'s record',
    ]);
  });

  it('a bare number is a count, not a date', () => {
    expect(check('Customer care closed 23 complaints.')).toEqual(["it used the number 23, which appears in nobody's record"]);
  });
});

describe('dates are read the way people write them', () => {
  it('finds the dates in a text, with the year nearest the record', () => {
    const found = theDatesWritten('due 29th of January, then 2027-02-03, then January 5 and 28 December', new Date('2027-01-20T00:00:00Z'))
      .map((d) => d.toISOString().slice(0, 10));
    expect(found).toEqual(['2027-02-03', '2027-01-29', '2026-12-28', '2027-01-05']);
  });

  it('and never reads a name and a number as one', () => {
    expect(theDatesWritten('Kisauni 3 and plot 4 and check-in 2', new Date('2027-01-20T00:00:00Z'))).toEqual([]);
  });
});
