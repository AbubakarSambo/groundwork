import { inShortParagraphs, theSentencesOf } from './sentences';

/** Hafsah, 31 December 2026, on the web and Ask: "it looks like a lot at once". The words are the ones the tutorial film showed. */
describe('a long passage is read in short paragraphs', () => {
  const long = 'In Savings groups for dairy farmers, Kenya 2025, written for Highland Dairy Trust in June 2025, Brightwater Group worked for eight months with 24 savings groups of 480 dairy farmers in Meru County as they moved from paper to phone records. Average monthly savings rose from 1,150 to 1,900 Kenyan shillings, women saved more often than men, and the report recommended training one treasurer in every group before phone savings begin.';

  it('is broken where a sentence ends, with every word kept', () => {
    const said = inShortParagraphs(long);
    expect(said.split('\n\n')).toEqual(theSentencesOf(long));
    expect(said.replace(/\n\n/g, ' ')).toBe(long);
  });

  it('keeps short sentences together, and never breaks inside a quotation', () => {
    expect(inShortParagraphs('Batch 8 is at customs. Nobody has sent proof yet.')).toBe('Batch 8 is at customs. Nobody has sent proof yet.');
    const quoted = `Halima wrote "${'The letter came today. '.repeat(14).trim()}" on Monday.`;
    expect(inShortParagraphs(quoted)).toBe(quoted);
  });
});
