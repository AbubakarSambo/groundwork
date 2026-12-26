import { THE_ASSESSMENT_PROMPT, THE_ASSESSMENT_SCHEMA } from './the-assessment';

/**
 * A PROMPT'S EXAMPLES ARE NEVER THE TEST'S OWN LINES (fix rule 4, group H, 6 December 2026). The assessment prompt taught "says
 * otherwise" with "a file from a count said to be done", the Msingi run's own words, and its greeting rule with "Hi Baraka, it is
 * Lerato". A read that passes because the prompt holds the test's lines proves nothing, so the prompt and the schema the model reads
 * hold none of the test pack's names, places or lines; their examples come from other work.
 */
/* The 20-day pack's Sahel words too (D-130): its promises are taught by a buyer and a planner from other work. */
const THE_TEST_PACKS_WORDS = /\b(?:Kisumu|count file|Ledgerline|depots?|Nakuru|Mombasa|Lerato|Imani|Tobi|Kito|Baraka|Fatuma|Tolu|Tolulope|Zainab|Bashir|Aminu|Sahel|Ibadan|Kano|maize|tonnes|aggregators|Sule Grains)\b|\b0\.8\b|normal when it.s hot|Wednesday became Saturday/i;

describe('the assessment prompt holds none of the test pack\'s own words', () => {
  it('in the instructions', () => {
    expect(THE_ASSESSMENT_PROMPT).not.toMatch(THE_TEST_PACKS_WORDS);
  });
  it('in the schema the model fills', () => {
    expect(JSON.stringify(THE_ASSESSMENT_SCHEMA)).not.toMatch(THE_TEST_PACKS_WORDS);
  });
  it('and still teaches "says otherwise" by somebody still waiting on what was said to be done', () => {
    expect(THE_ASSESSMENT_PROMPT).toContain('or that they are still waiting on that person for it or for what it should have given them, such as the signed delivery note for a delivery said to be made');
  });
});
