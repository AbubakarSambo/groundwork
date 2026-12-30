import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * THE YARDSTICK IS THE ROLE AS DESCRIBED, SO IT IS NEVER SWAPPED (Halden round 3, group 13, R100).
 *
 * This file used to check that the board said so when the account's words outranked the stated title: a hire whose role read "New
 * sales hire, outbound" was read against support work because her sessions were full of being blocked. The cause was reading a function
 * from the words in an account. That reading is gone: the function is the role as described, mapped by the model, and confirmed by the
 * person. There is no second reading of the title for it to disagree with, so the sentence that reported the swap is gone with it.
 */
const SRC = readFileSync(join(__dirname, 'reads.ts'), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

describe('the board reads each person against the role they were given', () => {
  it('no second reading of the title sits beside the function', () => {
    expect(SRC).not.toMatch(/priorFunctionFromRole/);
    expect(SRC).not.toContain('Their stated role reads as');
  });

  it('and a read nobody has confirmed is still called provisional', () => {
    expect(SRC).toContain('This read of their function is still provisional.');
  });
});

/**
 * AND THE PARAGRAPH NO LONGER CONTRADICTS ITSELF.
 *
 * `peersWorkTogether` is a setting; `corroborations` is a count of the times somebody actually named
 * this person's work. Both conditions could fire, so one read said "7 of these were independently
 * named by someone else" and then, two sentences later, "Nobody else on this ground sees this
 * person's work, so there is no second account to check any of this against."
 */
describe('the no-second-account caveat', () => {
  it('only fires where there genuinely is no second account', () => {
    expect(SRC).toMatch(/if \(!peopleWorkTogether && completed >= 3 && corroborations === 0\)/);
  });

  it('and where there is one, says what that is worth instead', () => {
    /* "ground" is never on screen (release test, 21 November 2026, bug 41): the sentence says "a check-in". */
    expect(SRC).toContain('carries more than it would in a check-in where everybody watches everybody');
  });
});
