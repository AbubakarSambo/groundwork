import { aPastDayIsNeverAdvised } from './a-past-day-is-never-advised';

/* D-216, day 02 retest 7: read on 13 January, the report still advised "before Wednesday 6 January". */
const ON_13_JANUARY = new Date('2027-01-13T09:00:00Z');

describe('advice never points at a day already past', () => {
  it('a next step loses a deadline that has passed, and keeps what is to be done', () => {
    expect(aPastDayIsNeverAdvised('The next step is for Musa Kiprono to check papers for both vessels before Wednesday 6 January and notify Achieng Oduya.', ON_13_JANUARY))
      .toBe('The next step is for Musa Kiprono to check papers for both vessels and notify Achieng Oduya.');
  });

  it('a deadline still to come stays, and so does what happened on a past day', () => {
    expect(aPastDayIsNeverAdvised('The next step is for Musa Kiprono to send the bill of lading by Friday 15 January.', ON_13_JANUARY))
      .toBe('The next step is for Musa Kiprono to send the bill of lading by Friday 15 January.');
    expect(aPastDayIsNeverAdvised('No paper checks have been reported for the vessels arriving on Wednesday 6 January.', ON_13_JANUARY))
      .toBe('No paper checks have been reported for the vessels arriving on Wednesday 6 January.');
  });

  it('reads every string of a served report, and a December reading of a January day is still to come', () => {
    const served = { stillOpen: [{ settledBy: 'The next step is for Participant A to check papers before Wednesday 6 January.' }] };
    expect(aPastDayIsNeverAdvised(served, ON_13_JANUARY)).toEqual({ stillOpen: [{ settledBy: 'The next step is for Participant A to check papers.' }] });
    expect(aPastDayIsNeverAdvised(served, new Date('2026-12-30T09:00:00Z'))).toEqual(served);
  });
});

/* D-216, day 02 retest 8: the stored board story advised past days in sentences that are not a next step. */
describe('every sentence of the stored story', () => {
  it('Thabo, Wairimu and Musa are told what to do, never by a day already gone', () => {
    const story = 'Thabo needs to resend both signed quotes by Wednesday 6 January. Wairimu needs to resend the shipping line notice by Friday 8 January. Musa needs to check the papers before Wednesday 6 January.';
    expect(aPastDayIsNeverAdvised({ story }, ON_13_JANUARY)).toEqual({ story: 'Thabo needs to resend both signed quotes. Wairimu needs to resend the shipping line notice. Musa needs to check the papers.' });
  });
});

describe('retest 16: the day to do it on, and a question that plans around a day already gone', () => {
  const ON_14_JANUARY = new Date('2027-01-14T09:00:00Z');
  it('a day to do it on that has passed goes, and a day that says what something is stays', () => {
    expect(aPastDayIsNeverAdvised('Participant A needs to confirm the status of the 31 December vessel on Tuesday 5 January, and Participant A needs to check the papers for the vessels arriving on 6 January and 8 January before Wednesday 6 January.', ON_14_JANUARY))
      .toBe('Participant A needs to confirm the status of the 31 December vessel, and Participant A needs to check the papers for the vessels arriving on 6 January and 8 January.');
    expect(aPastDayIsNeverAdvised('On 4 January, Participant C said she needs to resend the quotes on Friday 22 January.', ON_14_JANUARY))
      .toBe('On 4 January, Participant C said she needs to resend the quotes on Friday 22 January.');
  });
  it('a question that plans around a day already gone is not asked, and one that asks what happened is', () => {
    expect(aPastDayIsNeverAdvised('How many days before arrival will they check the papers, starting with the vessels arriving on Wednesday 6 January and Friday 8 January?', ON_14_JANUARY)).toBe('');
    expect(aPastDayIsNeverAdvised('Did the 6 January vessel clear customs?', ON_14_JANUARY)).toBe('Did the 6 January vessel clear customs?');
    expect(aPastDayIsNeverAdvised('Will 40 be sold by 30 January?', ON_14_JANUARY)).toBe('Will 40 be sold by 30 January?');
  });
});
