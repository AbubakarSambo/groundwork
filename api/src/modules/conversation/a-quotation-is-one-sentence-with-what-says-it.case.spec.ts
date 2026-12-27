import { intoSentences } from './nothing-invented-reaches-them';
import { everyLineTheFinalCheckPasses } from './the-final-check';

/**
 * A STOP INSIDE A QUOTATION ENDS NOTHING (retest 20, D-03-R20-02). R4-03's report said 'On Saturday 16 January, Participant A said "No log
 * sheet, sorry. The technician wrote it on his job card and kept the card".' The final check's splitter cut it at "sorry.", took the
 * first half out, and the Masindi team row read 'The technician wrote it on his job card and kept the card". On Tuesday 19 January ...'.
 * Its splitter now reads quotations as the one splitter (common/sentences.ts) does: a sentence is kept, or cut, whole.
 */
const SAID = 'On Saturday 16 January, Participant A said "No log sheet, sorry. The technician wrote it on his job card and kept the card". On Tuesday 19 January, Participant A plans to ask for a photo.';

describe('a quotation stays in the sentence that says it', () => {
  it('is one sentence with the words around it, and the next sentence starts on its own', () => {
    expect(intoSentences(SAID)).toEqual([
      'On Saturday 16 January, Participant A said "No log sheet, sorry. The technician wrote it on his job card and kept the card". ',
      'On Tuesday 19 January, Participant A plans to ask for a photo.',
    ]);
  });

  it('a closing mark after the stop stays with its sentence, and a stray mark that never closes splits as before', () => {
    expect(intoSentences('He said "It came." Then he left.')).toEqual(['He said "It came." ', 'Then he left.']);
    expect(intoSentences('He said "It came. Then he left.')).toEqual(['He said "It came. ', 'Then he left.']);
  });

  it('no reader is left a half quotation by the final check', () => {
    const { value } = everyLineTheFinalCheckPasses({ sharedPicture: SAID }, { names: [], numbers: [] } as any, { where: 'spec' });
    const said = String((value as any).sharedPicture ?? '');
    console.log(`THE SUMMARY READS\n${said}`);
    expect(said).not.toMatch(/^[^"]*"[^"]*$/m);
    expect(said.startsWith('The technician')).toBe(false);
  });
});
