import { aCommitmentSaid } from './what-the-record-shows-over-time';

/**
 * D-216, REOPENED (20-day run). Musa Kiprono said "I will check their papers on Wednesday." and the record holds what it meant, to check
 * the papers for the two vessels. Where his words may be read, the line quoted them alone and lost the vessels. It now says what he would
 * do and when, with the day's date, and then his words as he said them.
 */
const musa = {
  who: 'Musa Kiprono', what: 'I will check their papers on Wednesday.', action: 'check the papers for the two vessels', when: 'on Wednesday',
  statedInSession: 1, statedAt: new Date('2027-01-11T08:00:00Z'), restatedIn: [], status: 'UNKNOWN', theySaidIt: true, saidWordForWord: true,
};

describe('a promise quoted keeps what it meant and when', () => {
  it('says the vessels, the day with its date, and his words', () => {
    const line = aCommitmentSaid(musa, 1);
    expect(line).toContain('Musa Kiprono said they would check the papers for the two vessels on Wednesday 13 January 2027.');
    expect(line).toContain('Their words were, "I will check their papers on Wednesday."');
  });

  it('to Musa himself it says "you" and "your words"', () => {
    const line = aCommitmentSaid({ ...musa, who: 'You' }, 1);
    expect(line).toContain('you said you would check the papers for the two vessels on Wednesday 13 January 2027. Your words were, "I will check their papers on Wednesday."');
  });

  it('a promise whose words already say it all is quoted as before', () => {
    expect(aCommitmentSaid({ ...musa, action: 'I will check their papers on Wednesday' }, 1)).toContain('In check-in 1, Musa Kiprono said, "I will check their papers on Wednesday."');
  });
});
