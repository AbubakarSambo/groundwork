import { A_MESSAGE_CARRIED_PROMPT, A_MESSAGE_CARRIED_SCHEMA } from './a-message-is-carried.prompt';
import { WHAT_THEY_MEAN_PART } from './ask-understands-with-the-model';
import { WHAT_A_MESSAGE_IS_PROMPT, WHAT_A_MESSAGE_IS_PROMPT_KEY } from './who-a-message-is-for';
import { SEED_PROMPTS } from '../conversation/prompt-library';

/*
 * D-243M (20-day run, day 02, retest 6). Thandiwe wrote "Can you tell Riaan the supplier statement recon for Coastal Glass is still missing,
 * I need it by 27 January. And put 27 January on Riaan's record as a deadline too please." The message went to Riaan at once, and her first
 * reply said nothing about the deadline.
 *
 * CHANGED (VM-01, 29 December 2026): the reader of a message to pass on had its own split ("rest"), beside the split every message has (asks), and
 * cut what it split off. There is one split now, so it is that one which is told two things about the same person are two things, with her as its example.
 */
describe('a deadline asked beside a message for the same person is a thing of its own, heard in the first reply', () => {
  it('the one split is told so, with Thandiwe as its example', () => {
    expect(WHAT_THEY_MEAN_PART).toContain('Two different things about the same person are two things as well');
    expect(WHAT_THEY_MEAN_PART).toContain("Put 27 January on Riaan's record as a deadline");
  });
  it('the reader of a message to pass on splits nothing', () => {
    expect(A_MESSAGE_CARRIED_PROMPT).not.toMatch(/\brest\b/);
    expect(A_MESSAGE_CARRIED_SCHEMA.input_schema.properties).not.toHaveProperty('rest');
  });
  it('is the version a start stores and runs', () => {
    const seeded = (SEED_PROMPTS as any[]).find((p) => p.key === WHAT_A_MESSAGE_IS_PROMPT_KEY);
    expect(seeded?.content).toBe(WHAT_A_MESSAGE_IS_PROMPT);
  });
});
