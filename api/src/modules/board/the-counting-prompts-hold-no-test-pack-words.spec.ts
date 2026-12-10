import { WHICH_ITEMS_AN_AIM_COUNTS_PROMPT, WHICH_ITEMS_AN_AIM_COUNTS_SCHEMA } from './an-aim-counted-from-its-items';
import { WHAT_WAS_SAID_OF_A_PROMISE_PROMPT, WHAT_WAS_SAID_OF_A_PROMISE_SCHEMA } from './what-was-said-of-a-promise';

/**
 * A PROMPT'S EXAMPLES ARE NEVER THE TEST PACK'S OWN WORDS (fix rule 4: understand, don't match). The two readings written for Msingi's
 * rounds 5 to 7 (which items an aim counts, and what was said of a promise since) first carried Msingi's own depots, people and figures as
 * their examples, which would teach the model the answers to the test it is scored on. Their examples now come from another kind of work.
 */
const MSINGI = /depot|Nairobi|Nakuru|Kisumu|Mombasa|Ledgerline|StockPro|Imani|Lerato|Kito|Tobi|Baraka|variance|0\.8|cold room|scanner|cutover|Msingi/i;

describe('the counting prompts hold no word from the Msingi test pack', () => {
  it.each([
    ['which items an aim counts', WHICH_ITEMS_AN_AIM_COUNTS_PROMPT, WHICH_ITEMS_AN_AIM_COUNTS_SCHEMA],
    ['what was said of a promise', WHAT_WAS_SAID_OF_A_PROMISE_PROMPT, WHAT_WAS_SAID_OF_A_PROMISE_SCHEMA],
  ])('%s', (_name, prompt, schema) => {
    expect(prompt).not.toMatch(MSINGI);
    expect(JSON.stringify(schema)).not.toMatch(MSINGI);
  });
});
