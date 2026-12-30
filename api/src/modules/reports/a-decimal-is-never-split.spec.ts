import { theSentencesOf, theSentenceSpansOf, theSentencesAndTheSpacesOf, theSentencesWithTheSpaceAfter } from '../../common/sentences';
import { withoutLiftedSentences } from './said-in-its-own-words';
import { withoutTheirWords } from '../conversation/what-an-account-shows';
import { differencesHeldToOneWeek } from './a-difference-is-within-one-week';
import { withoutComparisons } from './no-comparison-between-people';
import { inParts } from '../reports-on-request/the-report-on-request';
import { withoutRepeatedSentences } from './no-field-names-on-the-page';
import { firstSentence } from './a-report-at-a-glance';

/**
 * A DECIMAL IS NEVER SPLIT (Halden round 3, group 15; M19).
 *
 * Msingi's shared picture read "Margin fell 0. 8 percent". A report splitter matched `[^.!?]+[.!?]+`, which cut "0.8" at its point, and
 * the pieces were joined with a space. About thirty splitters in the reports each had a rule of their own; every one now reads the one in
 * common/sentences.ts. This reads what a person would read after each of them: a decimal, a naira amount, a short abbreviation before a
 * number ("HB. 1423") and a version number all come through whole.
 */
const HARD = 'Margin fell 0.8 percent in March. Msingi Foods paid ₦1.5m on 3 November. The Senate passed HB. 1423 on Tuesday. Version 2.3.1 is the one in use.';
const WHOLE = ['Margin fell 0.8 percent in March.', 'Msingi Foods paid ₦1.5m on 3 November.', 'The Senate passed HB. 1423 on Tuesday.', 'Version 2.3.1 is the one in use.'];
const BROKEN = /\d\. \d|₦1\. 5|2\. 3|3\. 1/;

describe('the one splitter', () => {
  it('keeps 0.8 percent, ₦1.5m, HB. 1423 and 2.3.1 whole, and ends each sentence where it ends', () => {
    expect(theSentencesOf(HARD)).toEqual(WHOLE);
    expect(theSentenceSpansOf(HARD).map((s) => s.text)).toEqual(WHOLE);
  });

  it('gives back the text exactly as it was when its pieces are joined again', () => {
    const t = `  ${HARD}\n\nThe cash book is higher by ₦41,265.64.  `;
    expect(theSentencesAndTheSpacesOf(t).join('')).toBe(t);
    expect(theSentencesWithTheSpaceAfter(t).join('')).toBe(t);
    expect(theSentencesWithTheSpaceAfter(t, { linesOnTheirOwn: true }).join('')).toBe(t);
  });

  it('keeps a decimal whole for a reader that lets a sentence start in lower case too', () => {
    expect(theSentencesOf('Margin fell 0.8 percent. the officers counted 64.', { anyStart: true })).toEqual(['Margin fell 0.8 percent.', 'the officers counted 64.']);
    expect(theSentencesOf('Margin fell 0.8 percent. the officers counted 64.')).toEqual(['Margin fell 0.8 percent. the officers counted 64.']);
  });

  it('ends a sentence at a line break where the text keeps its lines', () => {
    expect(theSentenceSpansOf('First line\nSecond line.').map((s) => s.text)).toEqual(['First line', 'Second line.']);
  });

  it('still ends a sentence before a quotation or a bracket', () => {
    expect(theSentencesOf('It rose 0.8 percent. "Good," she said. (It was.)')).toEqual(['It rose 0.8 percent.', '"Good," she said.', '(It was.)']);
  });
});

describe('what a person reads after each report splitter', () => {
  it('a report sentence checked for lifted words (said-in-its-own-words)', () => {
    const { text } = withoutLiftedSentences(HARD, []);
    expect(text).toBe(WHOLE.join(' '));
    expect(text).not.toMatch(BROKEN);
  });

  it('an account read at the read (what-an-account-shows)', () => {
    const { text } = withoutTheirWords(HARD, []);
    expect(text).toBe(WHOLE.join(' '));
  });

  it('a passage held to the week rule (a-difference-is-within-one-week)', () => {
    const out = differencesHeldToOneWeek(HARD, [{ who: 'Ebele', text: 'something else entirely', saidOn: new Date('2026-11-03T10:00:00Z') } as any]);
    expect(out).not.toMatch(BROKEN);
    expect(out).toContain('0.8 percent');
  });

  it('a text read for comparisons between people (no-comparison-between-people)', () => {
    const out = withoutComparisons(`Musa answered more than the others. ${HARD}`);
    expect(out).toBe(WHOLE.join(' '));
  });

  it('a long report sent on WhatsApp in parts (the-report-on-request inParts)', () => {
    const long = Array.from({ length: 40 }, () => HARD).join(' ');
    const parts = inParts(long, 400);
    expect(parts.length).toBeGreaterThan(1);
    for (const p of parts) expect(p).not.toMatch(BROKEN);
    expect(parts.join(' ')).toContain('Margin fell 0.8 percent in March.');
  });

  it('a sentence said twice, and the first sentence of a paragraph', () => {
    expect(withoutRepeatedSentences(`${HARD} Margin fell 0.8 percent in March.`)).toBe(WHOLE.join(' '));
    expect(firstSentence(HARD)).toBe('Margin fell 0.8 percent in March');
  });
});
