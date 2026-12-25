/**
 * A NUMBER'S POINT IS NEVER A SENTENCE END, IN THE REPLY FILTERS TOO (live baseline M19, "KES 2. 3 million"; group H, 6 December 2026).
 *
 * The one splitter (common/sentences.ts) never breaks inside a number. Three reply filters kept their own split, which broke "2.5" at its
 * point, so a filter that took a sentence off took "For example, 2." and left "5 degrees is fine." behind for the person to read. They read
 * the one splitter now.
 */
import { withoutAnExampleAnswer } from './the-baseline-so-far';
import { withoutACannotApprove, withoutAPromiseToPassItOn } from './a-request-offered-in-the-check-in';
import { withoutAskingWhatToCapture } from './ideas-from-the-team';
import { withoutTheLeadsDescriptionOfAnyone } from '../grounds/the-leads-words-about-someone';
import { theirReadInTheirWords } from '../board/a-deal-row-from-its-record';

describe('a sentence with a decimal in it is taken off whole, or kept whole', () => {
  it('an example answer', () => {
    expect(withoutAnExampleAnswer('For example, 2.5 degrees is fine. What is the cold room reading now?').text).toBe('What is the cold room reading now?');
  });

  it('a "cannot approve" line', () => {
    expect(withoutACannotApprove('I cannot help with leave of 2.5 days. Your count of 486 of 486 is on the record.').text).toBe('Your count of 486 of 486 is on the record.');
  });

  it('a promise to pass a request on', () => {
    expect(withoutAPromiseToPassItOn('I will pass your spending request for KES 2.3 million to Baraka. Thank you for the update.').text).toBe('Thank you for the update.');
  });

  it('and a sentence that stays keeps its number as it was written', () => {
    expect(withoutAskingWhatToCapture('About KES 2.3 million of dairy is in the cold room. Shall I capture that as an idea?').text).toBe('About KES 2.3 million of dairy is in the cold room.');
  });
});

/* The two last splitters of their own (group H follow-up): the lead's words kept from a reader joined what was left with a space, which is
   how "KES 2. 3 million" was made, and a deal's quote could stop at a number's point. */
describe('and in the last two places that kept a splitter of their own', () => {
  it('what is left after the lead\'s words are taken out keeps its number whole', () => {
    const left = withoutTheLeadsDescriptionOfAnyone('About KES 2.3 million of dairy is in the cold room. Kito keeps the slowest picking times in the depot.', ['Kito keeps the slowest picking times in the depot'], false);
    expect(left).toBe('About KES 2.3 million of dairy is in the cold room.');
  });

  it('a deal\'s quote is the whole sentence its number is in', () => {
    expect(theirReadInTheirWords('Kilele Hotel', ['Kilele Hotel paid KES 2.5 million today. Next week I visit Savannah Cafe.'])).toBe('Kilele Hotel paid KES 2.5 million today.');
  });
});
