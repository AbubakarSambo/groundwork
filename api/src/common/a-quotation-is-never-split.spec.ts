import { theSentencesOf, wholeSentences } from './sentences';
import { theAnswerInItsShape } from '../modules/assistant/a-question-is-answered-from-the-documents';

/**
 * A QUOTATION IS NEVER SPLIT (channels month, run 14, R14-9). Amani asked "How do I get Joseph to give me real answers?" on WhatsApp and
 * read 'On Monday 18 January, Joseph first wrote "All good on our side. Progress is fine.' with no closing mark, because the splitter
 * ended a sentence at the full stop inside Joseph's own words and the point kept two of its pieces.
 */
describe('a stop inside quoted words does not end the sentence', () => {
  const point = 'On Monday 18 January, Joseph first wrote "All good on our side. Progress is fine." On Monday 8 February he wrote only "Fine." Both times only the routes sheet gave figures.';

  it('splits around the quotation, never inside it', () => {
    expect(theSentencesOf(point)).toEqual([
      'On Monday 18 January, Joseph first wrote "All good on our side. Progress is fine."',
      'On Monday 8 February he wrote only "Fine."',
      'Both times only the routes sheet gave figures.',
    ]);
    expect(wholeSentences(point, 2, 300)).toBe('On Monday 18 January, Joseph first wrote "All good on our side. Progress is fine." On Monday 8 February he wrote only "Fine."');
  });

  it('what Amani reads closes every quotation it opens', () => {
    const said = theAnswerInItsShape({
      found: true,
      lead: 'Joseph keeps answering without a figure or a day, and only the routes sheet has shown where the work stands.',
      /* His message had a third sentence; a point keeps at most two, and used to keep two from inside his words. */
      points: ['On Monday 18 January, Joseph first wrote "All good on our side. Progress is fine. Will update next week." Only the routes sheet gave figures.', 'Tell Joseph that each Monday you need the number of routes done and the day the rest will be finished.'],
    }, { all: 1_000 });
    expect(said).toContain('"All good on our side. Progress is fine. Will update next week."');
    expect((said.match(/"/g) ?? []).length % 2).toBe(0);
  });

  it('a stray mark that never closes does not hold the rest of the text together', () => {
    expect(theSentencesOf('He said "fine. Then he left. Nothing came.')).toEqual(['He said "fine.', 'Then he left.', 'Nothing came.']);
  });
});
