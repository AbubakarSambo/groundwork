import { theSentencesOf, wholeSentences } from './sentences';

/** "HB." (Halden round 3, group 5): the splitter broke "HB. 1423", and the answer Ebele read ended at "HB.". */
describe('one sentence splitter', () => {
  it('keeps a bill number, a numbered item and a title inside their sentence', () => {
    expect(theSentencesOf('The Senate passed HB. 1423 on Tuesday. The levy starts in March.')).toEqual(['The Senate passed HB. 1423 on Tuesday.', 'The levy starts in March.']);
    expect(theSentencesOf('Invoice No. 4 is unpaid. Musa has the copy.')).toEqual(['Invoice No. 4 is unpaid.', 'Musa has the copy.']);
    expect(theSentencesOf('Ask Dr. Ade about it. He signed it.')).toEqual(['Ask Dr. Ade about it.', 'He signed it.']);
  });
  it('never breaks inside a number', () => {
    expect(theSentencesOf('The difference is ₦41,265.64 this month. It came from bank charges.')).toEqual(['The difference is ₦41,265.64 this month.', 'It came from bank charges.']);
  });
  it('still breaks after an ordinary word, even before a number', () => {
    expect(theSentencesOf('It was paid. 3 more are due.')).toEqual(['It was paid.', '3 more are due.']);
  });
  it('keeps only whole sentences, and leaves out one that does not fit', () => {
    expect(wholeSentences('One two three. Four five six seven eight.', 2, 20)).toBe('One two three.');
    expect(wholeSentences('A sentence far too long for the room.', 1, 10)).toBe('');
  });
});
