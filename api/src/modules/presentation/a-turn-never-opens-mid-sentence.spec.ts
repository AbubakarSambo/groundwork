import { forHumans, withoutAFragmentAtTheFront } from './outbound';
import { aSentenceStartsWithACapital } from '../conversation/a-sentence-starts-with-a-capital';

/**
 * A TURN NEVER OPENS IN THE MIDDLE OF A SENTENCE (Msingi round 8, R8-13, n40).
 *
 * Kito told the check-in "We saved most of it but lost a batch of yoghurt and some mala." and read back:
 *
 *   "keep most of that 2.3m of dairy out of the bin is a real save. With county health arriving on Tuesday 24 November, what will you
 *    do yourself before Monday 23 November to get the cold room ready?"
 *
 * The model had opened with two broken pieces, each a bit of his words with "is a real ..." behind it. The front-trim dropped only the
 * first, and the capital repair never looked at the turn's first sentence. Read as Kito reads it: the question, whole.
 */
const QUESTION = 'With county health arriving on Tuesday 24 November, what will you do yourself before Monday 23 November to get the cold room ready?';
const TWO_BROKEN = `lost a batch of yoghurt and some mala is a real loss. keep most of that 2.3m of dairy out of the bin is a real save. ${QUESTION}`;

describe('Kito\'s turn after the cold room failed', () => {
  it('every broken opening goes, and the question he is asked stays whole', () => {
    expect(withoutAFragmentAtTheFront(TWO_BROKEN)).toBe(QUESTION);
    expect(forHumans(TWO_BROKEN)).toBe(QUESTION);
  });

  it('the capital repair drops a broken first sentence too, and the one after it', () => {
    expect(aSentenceStartsWithACapital(TWO_BROKEN).text).toBe(QUESTION);
    expect(aSentenceStartsWithACapital(`keep most of that dairy out of the bin is a real save. ${QUESTION}`).text).toBe(QUESTION);
  });

  it('a decimal is not the end of a sentence', () => {
    const t = `Losing some is hard. keep most of that 2.3m of dairy out of the bin is a real save. ${QUESTION}`;
    expect(aSentenceStartsWithACapital(t).text).toBe(`Losing some is hard. ${QUESTION}`);
    expect(aSentenceStartsWithACapital('Stock is at KES 2.3m. That is fine.').text).toBe('Stock is at KES 2.3m. That is fine.');
  });

  it('a turn that is only a question in lower case is given its capital, never emptied', () => {
    expect(aSentenceStartsWithACapital('what did you do?').text).toBe('What did you do?');
    expect(withoutAFragmentAtTheFront('keep most of it out of the bin.')).toBe('keep most of it out of the bin.');
  });
});
