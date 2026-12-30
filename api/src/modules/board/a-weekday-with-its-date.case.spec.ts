import { aWeekdayWithItsDate } from './a-day-said-in-full';
import { aCommitmentSaid } from '../reports/what-the-record-shows-over-time';

describe('a weekday somebody gave is said with its date (D-216)', () => {
  it('the next such day on or after the day it was said', () => {
    expect(aWeekdayWithItsDate('Musa Kiprono committed to check the papers on Wednesday.', '2027-01-11T09:00:00Z'))
      .toMatch(/^Musa Kiprono committed to check the papers on Wednesday 13 January( 2027)?\.$/);
    expect(aWeekdayWithItsDate('It is due on Friday 15 January.', '2027-01-11T09:00:00Z')).toBe('It is due on Friday 15 January.');
  });

  it('Baraka, the admin, reads the promise with its date, and their own quoted words are left as they said them', () => {
    const base = { who: 'Musa Kiprono', when: 'on Wednesday', statedInSession: 4, statedAt: '2027-01-11T09:00:00Z', restatedIn: [], status: 'UNKNOWN', theySaidIt: true };
    expect(aCommitmentSaid({ ...base, what: 'I will check the papers for the two vessels on Wednesday.', action: 'check the papers for the two vessels on Wednesday' }, 4))
      .toMatch(/on Wednesday 13 January( 2027)?\. Nobody has said yet whether it happened\.$/);
    expect(aCommitmentSaid({ ...base, what: 'I will check the papers on Wednesday.', saidWordForWord: true }, 4)).toContain('"I will check the papers on Wednesday."');
  });
});
