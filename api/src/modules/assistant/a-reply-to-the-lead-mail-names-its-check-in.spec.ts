import { CHECK_IN_SETUP_PROMPT, theTurnForTheModel } from './a-check-in-set-up-by-talking';

/*
 * D-342M (day 02 retest 5, Kwabena by email). "Looked it over, all good. Fine by me, start it." in reply to "Efua asked you to lead a check-in:
 * D2V Engagement letters" was asked "You have two check-ins waiting to start, D2R VAT filings and D2V Engagement letters. Which one would you
 * like me to start, or both?". The mail he replied to is beside his words, and a yes to it is about the check-in it names.
 */
describe('a reply to the mail asking somebody to lead names its check-in', () => {
  const MAIL = 'Efua asked you to lead a check-in: D2V Engagement letters. Efua set up D2V Engagement letters on Groundwork and named you to lead it.';
  it('the set-up reads the mail he replied to as what Groundwork last said', () => {
    const turn = theTurnForTheModel({ newOnes: [], changes: [], asked: 'talking', said: [] } as any, [], 'x-kwabena', 'Looked it over, all good. Fine by me, start it.', { live: [], herNumberIsMissing: false }, null, MAIL);
    expect(turn).toContain(`Groundwork: ${MAIL}`);
  });
  it('and is told a yes to it is about that check-in alone, never which one', () => {
    expect(CHECK_IN_SETUP_PROMPT).toContain('a yes like this is about that check-in alone: never ask which one');
  });
});
