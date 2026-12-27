import { UNDERSTAND_PROMPT_KEY, WHAT_THEY_MEAN_PART } from './ask-understands-with-the-model';

/*
 * D-14-R4-01 (20-day run, round 4, Esther in Ask). "The 820,000 for printing the R14 training manuals went out today by cheque, number
 * CHQ-004417. Book it to budget line TR-2027-008 please." was read as news (update), so it was passed on to the people who run Groundwork
 * before the finance path was tried, and nothing was recorded. "Please mark Gloria's request as paid" was understood, as wants. The one
 * reading of what a message means now says that news which is one of the things Ask does, told so that it is done, is wants: a payment
 * told as done is marking that request paid. Both readings that hold the part (ask.understand-the-message, channels.what-a-message-is) read it.
 */
describe('a payment told as news is read as marking it paid (D-14-R4-01)', () => {
  it('the reading of what a message means says a payment told as done is wants, not news to pass on', () => {
    expect(UNDERSTAND_PROMPT_KEY).toBe('ask.understand-the-message');
    expect(WHAT_THEY_MEAN_PART).toContain('a payment told as done, with what to book it to');
    expect(WHAT_THEY_MEAN_PART).toContain('is marking that request paid');
  });
});
