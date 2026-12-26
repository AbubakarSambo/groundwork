import { whatConfirmingSays } from './a-question-asked-word-for-word';

/* D-292M: confirming one question for Funke and Tolu said "I have confirmed it." twice. */
describe('what confirming says', () => {
  const q = 'What did you deliver this week?';
  it('says it once and names everybody the question is for', () => {
    expect(whatConfirmingSays([{ who: 'Funke', exactQuestion: q }, { who: 'Tolu', exactQuestion: q }]))
      .toBe('I have confirmed it. I will ask Funke and Tolu "What did you deliver this week?" in their next check-ins, word for word.');
  });
  it('reads as before for one person', () => {
    expect(whatConfirmingSays([{ who: 'Funke', exactQuestion: q }])).toBe('I have confirmed it. I will ask Funke "What did you deliver this week?" in their next check-in, word for word.');
  });
  it('a question kept for every check-in is said so, never "in their next check-in"', () => {
    expect(whatConfirmingSays([{ who: 'Aisha', exactQuestion: q, everyRound: true }])).toBe('I have confirmed it. I will ask Aisha "What did you deliver this week?" in every check-in, word for word.');
  });
});
