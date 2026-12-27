import { aCommitmentSaid } from './what-the-record-shows-over-time';
import { aDifferenceHeldToOneWeek } from './a-difference-is-within-one-week';

/**
 * WHAT AN ADMIN AND A PARTICIPANT READ, FROM THE RECORD (20-day run, day 01, retest 11).
 */
describe('a promise said in Groundwork\'s words names what "their" meant (D-216)', () => {
  const musa = {
    who: 'Musa Kiprono', what: 'I will check their papers on Wednesday.', when: 'on Wednesday', statedInSession: 4, restatedIn: [],
    status: 'UNKNOWN', theySaidIt: true, saidWordForWord: false, whenSaidWordForWord: false,
  };
  it('the admin reads the promise as its clear action, the time said once', () => {
    expect(aCommitmentSaid({ ...musa, action: 'Check the papers for the two vessels due on 6 January and 8 January on Wednesday' }, 4))
      .toBe('In check-in 4, Musa Kiprono committed to check the papers for the two vessels due on 6 January and 8 January on Wednesday. Nobody has said yet whether it happened.');
  });
  /* Changed for D-216 reopened (item 9): his words alone lost the two vessels. He reads what they meant and when, then his words. */
  it('a reader of his own words still reads them word for word, with what they meant', () => {
    expect(aCommitmentSaid({ ...musa, saidWordForWord: true, action: 'Check the papers for the two vessels on Wednesday' }, 4))
      .toBe('In check-in 4, Musa Kiprono said they would check the papers for the two vessels on Wednesday. Their words were, "I will check their papers on Wednesday." Nobody has said yet whether it happened.');
  });
});

describe('a sentence that already says when is not given a second lead-in (D-260A)', () => {
  const said = [
    { who: 'You', text: '70 of the 400 tonnes are still due on 7 January.', saidOn: new Date('2027-01-04T09:00:00Z'), wordForWord: true },
    { who: 'Participant B', text: 'All three Kano advances are paid, 400 tonnes.', saidOn: new Date('2027-01-04T10:00:00Z'), wordForWord: true },
  ];
  it('Tolu reads one plain sentence', () => {
    const s = 'In check-in 4 on 4 January, you report 70 of the 400 tonnes still due on 7 January, while Participant B reports all three Kano advances paid.';
    expect(aDifferenceHeldToOneWeek(s, said)).toBe(s);
  });
});
