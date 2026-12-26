import { theRecordsPrompt } from './the-kind-of-work';

/**
 * A DEADLINE NAMES A WHOLE THING, WITH THE DATE SAID (20-day run, retest 8, D-08-R8-02). Amani's Every deadline read "the 24 pages. No date
 * said yet.", "retouch the rest. No date said yet." though Baraka said mid-February, and "R4-08 Diani spa rebrand. No date said yet." from
 * "the job is worth 240,000 shillings". The rule that a name is the thing itself was told to an office's items only. It is now told to
 * every kind's reading, once. The reader is built from the kind of work each time (no stored prompt), so these words are the ones that run.
 */
describe('every kind of work is told that a name is a whole thing, and a date said loosely is a date', () => {
  it.each(["an office's open items", 'a funded project', 'client delivery', 'a law firm matter'] as const)('for %s', (kind) => {
    const prompt = theRecordsPrompt(kind as any);
    expect(prompt).toContain('It is the thing itself, never what the line says about it');
    expect(prompt).toContain('never an item named "retouch the rest"');
    expect(prompt).toContain('The check-in\'s own name, or the job as a whole, is never an item of it.');
    expect(prompt).toContain('"mid-February" is the 15th of February');
    /* Said once, not twice for an office. */
    expect(prompt.split('It is the thing itself').length).toBe(2);
  });
});
