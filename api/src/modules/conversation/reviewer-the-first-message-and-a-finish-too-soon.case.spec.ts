import * as aFinishTooSoonModule from './a-finish-too-soon-is-said-plainly';
import { isADeadEnd } from './a-reply-that-asks-nothing-is-a-dead-end';
import { withAQuestion, aTurnTheyCanAnswer, askedOnceMoreBecause, WHY_IT_WAS_CUT } from './nobody-is-left-looking-at-a-paragraph';
import { readFileSync } from 'fs';
import { join } from 'path';

/** REVIEWER, 14 OCTOBER (THIRD PASS): Kevin's first WhatsApp message asked nothing; Grace's "finish" was read as an answer. */
const withoutComments = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

describe('the first message ends on a question', () => {
  const KEVIN = "This is our first check-in, and it's about getting a regular read on the work you're doing.";
  it('Kevin\'s opening is a dead end, and is given a question', () => {
    expect(isADeadEnd(KEVIN, false)).toBe(true);
    const fixed = withAQuestion(KEVIN, { opening: true });
    expect(fixed.startsWith(KEVIN)).toBe(true);
    expect(fixed.trim().endsWith('?')).toBe(true);
  });
  it('the opening is checked after every guard that can take a question out', () => {
    const src = withoutComments(readFileSync(join(__dirname, 'conversation.service.ts'), 'utf8'));
    /* Wrapped since 26 October 2026 in anOpeningWithNothingLeftOver, which only takes out a stray quote mark and a question pointing at nothing. */
    /* Changed for D-317A: an opening a cut emptied is not a dead end to isADeadEnd, so the check is aTurnTheyCanAnswer, which counts empty too. */
    expect(src).toMatch(/const opening = anOpeningWithNothingLeftOver\(!aTurnTheyCanAnswer\(guarded\) \? withAQuestion\(guarded, \{ opening: true \}\) : guarded\);/);
  });
  /*
   * D-317A (20-day run, day 01, retest 15, Halima). Her opener quoted the lead's brief, the sentence was cut, and nothing was left: she read
   * only "This takes about ten minutes. You can stop any time." and waited three minutes. An opener a cut left with no question is written
   * again by the model, told why, and saved by the same steps; a fixed question is only the last resort, and never nothing.
   */
  it('an opener a cut emptied is written again with the reason, before anything is sent', () => {
    expect(aTurnTheyCanAnswer('')).toBe(false);
    expect(withAQuestion('', { opening: true }).trim().endsWith('?')).toBe(true);
    const src = withoutComments(readFileSync(join(__dirname, 'conversation.service.ts'), 'utf8'));
    const rewrite = src.indexOf("{ role: 'user', content: askedOnceMoreBecause(whyCut, { mayClose: false }) }");
    expect(rewrite).toBeGreaterThan(0);
    expect(rewrite).toBeLessThan(src.indexOf('const opening = anOpeningWithNothingLeftOver('));
    expect(askedOnceMoreBecause([WHY_IT_WAS_CUT.theLeadsSetup], { mayClose: false })).toMatch(/setup words of the person who runs this check-in/);
  });
});

/*
 * "FINISH" TOO SOON. Until 3 November 2026 Grace read "You can finish after one more answer." Since then there is no floor of answers
 * (Hafsah: no question limits and no forced close): "finish" is a person finishing, in the check-in and in setup alike.
 */
describe('"finish" is never too soon', () => {
  it('nothing says "You can finish after N more answers" any more', () => {
    expect(Object.keys(aFinishTooSoonModule)).not.toContain('aFinishTooSoon');
    expect(Object.keys(aFinishTooSoonModule)).not.toContain('youCanFinishAfter');
    const conv = withoutComments(readFileSync(join(__dirname, 'conversation.service.ts'), 'utf8'));
    const entry = withoutComments(readFileSync(join(__dirname, '..', 'entry', 'entry.service.ts'), 'utf8'));
    for (const src of [conv, entry]) expect(src).not.toMatch(/aFinishTooSoon|You can finish after/);
  });
  it('in setup, "finish" after one answer closes the conversation on what they said', () => {
    const entry = withoutComments(readFileSync(join(__dirname, '..', 'entry', 'entry.service.ts'), 'utf8'));
    /* The redundant "personSaid.length >= 1" went with the setup path's rewrite (fix plan, group 5): a last message means somebody spoke. */
    /* Changed 17 December 2026: D-341W (76dc6bc21) turned the check round into an early return for anything that is not a finish, then the
       close; what it does is the same, so the pattern reads the new shape. */
    expect(entry).toMatch(/if \(!theirLast \|\| !\(askedToFinish\(\[theirLast\]\) \|\| isTheWordFinish\(theirLast\)\)\) return guarded;[\s\S]{0,300}closed: true/);
  });
});
