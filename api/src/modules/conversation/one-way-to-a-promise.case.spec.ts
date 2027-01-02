import { worthWritingDown, theOnesToKeep, aClearAction, READ_WHAT_THEY_PROMISED } from './what-they-said-they-would-do-next';
import { goalFromTarget, onePromiseOneState } from '../grounds/your-board';

/**
 * WHAT PEOPLE SAY BECOMES A PROMISE ONE WAY (fix plan, pattern 5; quarter test). The whole pattern: half-sentences kept as promises with
 * nobody named, hedges, misses and Groundwork's own sentences kept as someone's promise or goal, one goal shown twice, and "reached"
 * said of work not done. Every case below is one the quarter found.
 */
describe('only a promise about the future is kept', () => {
  it('leaves out hedges, misses and work in progress with no finish', () => {
    for (const action of ['I would have to check that', 'I was planning to follow up this week', 'I forgot my promise to call Upper Hill again', 'Forgot my promise to call Upper Hill again', 'I am drafting the costs claim']) {
      expect({ action, kept: worthWritingDown({ action }) }).toEqual({ action, kept: false });
    }
  });

  /* Changed 18 December 2026: "Today. I promise." was refused by a list of English verbs, which also refused real promises in other languages. The read's own instruction now names it. */
  it('tells the read to leave "Today. I promise." and the like, which are not an action', () => {
    expect(READ_WHAT_THEY_PROMISED).toMatch(/"Today\. I promise\."/);
  });

  it('keeps a real promise, and work in progress said with when it will be done', () => {
    expect(worthWritingDown({ action: 'I will call Mrs Achola on Friday about the delivery' })).toBe(true);
    expect(worthWritingDown({ action: 'I am drafting the costs claim', when: 'by Thursday' })).toBe(true);
  });

  /* D-130: a buyer's "all delivered by Friday" was read as a promise, then dropped because no word of a fixed list was in it. */
  it('keeps a dated result in their own work that the reading gave as one clear action, whatever words it is said in', () => {
    expect(worthWritingDown({ action: 'all on site by Tuesday.', clear: 'Have the rest of the cement on site by Tuesday', when: 'by Tuesday' })).toBe(true);
    /* Changed when staging's 6fce19f56 came in: whether a few words are an action at all is the read's to decide (READ_WHAT_THEY_PROMISED), not a list of English verbs. */
    expect(READ_WHAT_THEY_PROMISED).toContain('a few words that are not an action');
    expect(READ_WHAT_THEY_PROMISED).toContain('a result in their own part of the work that they say will be true by a day, however the sentence is built and whatever its tone');
  });

  it('the reading is told the question each answer replied to, and to name who "her" is', () => {
    expect(READ_WHAT_THEY_PROMISED).toMatch(/after the question Groundwork asked/);
    expect(READ_WHAT_THEY_PROMISED).toMatch(/Put the names and things in place of "her", "them", "it", "that" and "then"/);
  });
});

describe('a promise is kept as a clear action, beside their words', () => {
  it('keeps the clear action the model gave, and drops one that still names nobody', () => {
    expect(aClearAction('confirm the delivery time with Mrs Achola on Friday.')).toBe('Confirm the delivery time with Mrs Achola on Friday');
    expect(aClearAction('Follow up with her then')).toBeNull();
    expect(aClearAction('I will call them')).toBeNull();
    expect(theOnesToKeep([{ action: 'I need to confirm that with Mrs. Achola', clear: 'Confirm the delivery date with Mrs Achola', when: 'tomorrow' }])[0]).toMatchObject({ clear: 'Confirm the delivery date with Mrs Achola' });
  });

  /* "Amani Wekesa said they would amani Wekesa will call the school": in the report and on the board in 11 of 18 live chats (2 January 2027). */
  it('never begins with the one who made it, whose name is said before it wherever it is read', () => {
    expect(aClearAction('Amani Wekesa will call the school on 12 January.', 'Amani Wekesa')).toBe('Call the school on 12 January');
    expect(aClearAction('Amani will call the school on 12 January.', 'Amani Wekesa')).toBe('Call the school on 12 January');
    expect(aClearAction('Amani Wekesa circulates the minutes', 'Amani Wekesa')).toBeNull();
    expect(aClearAction('Confirm Grace will come to the school', 'Amani Wekesa')).toBe('Confirm Grace will come to the school');
    expect(READ_WHAT_THEY_PROMISED).toContain('It begins with the verb, never with who will do it');
  });

  it('every page shows the clear action where there is one, and their words where there is not', () => {
    const said = onePromiseOneState([
      { id: 'c1', groundId: 'g', participantId: 'p', text: 'Need to confirm that with Mrs. Achola.', whenSaid: null, status: 'UNKNOWN', action: 'Confirm the delivery date with Mrs Achola', createdAt: new Date('2026-10-14') },
      { id: 'c2', groundId: 'g', participantId: 'p', text: 'I will send the price list to Savannah Cafe', whenSaid: null, status: 'UNKNOWN', createdAt: new Date('2026-10-14') },
    ], [], () => 'Sales team, Q4', new Date('2026-10-15'));
    expect(said.map((p) => p.text)).toEqual(['Confirm the delivery date with Mrs Achola', 'Send the price list to Savannah Cafe']);
    expect(said[0].raw).toBe('Need to confirm that with Mrs. Achola.');
  });
});

