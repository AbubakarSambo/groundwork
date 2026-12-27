import { THE_TELLING_PROMPT } from './what-a-participant-is-told-about-this';

/* D-312A, day 01 retest 15: Halima, whose company made the pest control offer, was told she is "asked to share your view on it". */
describe('the side that made an offer is asked what it offers', () => {
  it('tells the writer of "About this check-in" and the invitation to ask for the offer and its terms, never a view', () => {
    const p = Array.isArray(THE_TELLING_PROMPT) ? THE_TELLING_PROMPT.join('\n') : String(THE_TELLING_PROMPT);
    expect(p).toContain('When the person is from the side that made an offer, a quote or a proposal the lead is deciding on, say they are asked to set out what they are offering and on what terms (what is included, the price, the dates), never to share their view on it.');
  });
});
