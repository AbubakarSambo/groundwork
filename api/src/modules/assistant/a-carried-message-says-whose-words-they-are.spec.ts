import { theCarriedMessage, theCarrySaidBack } from './a-message-is-carried';

/* D-348M (20-day run, day 02, retest 6): Riaan read "Thandiwe asked me to pass this to you today, in my words. ... I need it by 27 January."
   The "I" was Thandiwe, and "in my words" said it was Groundwork. The message Riaan reads says whose words they are.
   D-12-R16-06, D-08-R16-02 (retest 16): "in your words" sat before the model's third-person version, and "today" before a message the night
   held to 7am. Words not word for word are called a summary, on both sides, and nothing says when before the send. */
describe('a message passed on says whose words it carries', () => {
  it('Riaan reads that it is a summary of what Thandiwe said, so her "I" is hers', () => {
    const said = theCarriedMessage({ toFirst: 'Riaan', fromFirst: 'Thandiwe', words: 'The supplier statement recon for Coastal Glass is still missing, I need it by 27 January.', lines: [], share: false, link: null, exact: false });
    expect(said).toBe('Riaan, Thandiwe asked me to pass this to you. This is my summary of what Thandiwe said. The supplier statement recon for Coastal Glass is still missing, I need it by 27 January.\n\nTo answer, write to Thandiwe, or tell me what to pass on.');
    expect(said).not.toContain('in my words');
    expect(said).not.toContain('today');
  });
  it('Grace is told it is a summary, never "in your words", and never "today"', () => {
    const said = theCarrySaidBack({ first: 'Grace', to: 'Lilian', words: 'Grace Chelimo says the branch manager has not replied to her two letters.', lines: [], share: false, exact: false });
    expect(said).toBe('Grace, I will send Lilian this summary of your message. Grace Chelimo says the branch manager has not replied to her two letters. Shall I send it?');
  });
  it('her own words, word for word, are called hers', () => {
    expect(theCarrySaidBack({ first: 'Grace', to: 'Lilian', words: 'Please phone the branch.', lines: [], share: false, exact: true }))
      .toBe('Grace, I will send Lilian your message, as you wrote it. “Please phone the branch.” Shall I send it?');
    expect(theCarriedMessage({ toFirst: 'Lilian', fromFirst: 'Grace', words: 'Please phone the branch.', lines: [], share: false, link: null, exact: true }))
      .toBe('Lilian, Grace asked me to pass this to you, as Grace wrote it. “Please phone the branch.”\n\nTo answer, write to Grace, or tell me what to pass on.');
  });
});
