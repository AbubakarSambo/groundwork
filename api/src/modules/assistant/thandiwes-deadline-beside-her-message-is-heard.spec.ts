import { A_MESSAGE_CARRIED_PROMPT, A_MESSAGE_CARRIED_PROMPT_KEY } from './a-message-is-carried.prompt';
import { SEED_PROMPTS } from '../conversation/prompt-library';

/*
 * D-243M (20-day run, day 02, retest 6). Thandiwe wrote "Can you tell Riaan the supplier statement recon for Coastal Glass is still missing,
 * I need it by 27 January. And put 27 January on Riaan's record as a deadline too please." The message went to Riaan at once, and her first
 * reply said nothing about the deadline: the reader gave "rest" only for something for another person, so the deadline for Riaan himself was
 * dropped until she asked again. Rest is now anything else asked, for the same person or another, and the door answers it in the same reply.
 */
describe('a deadline asked beside a message for the same person is the rest, heard in the first reply', () => {
  it('the reader is told a deadline for the same person is rest, with Thandiwe as its example', () => {
    expect(A_MESSAGE_CARRIED_PROMPT).toContain('for the same person or another');
    expect(A_MESSAGE_CARRIED_PROMPT).toContain('rest "put 27 January on Riaan\'s record as a deadline"');
  });
  it('is the version a start stores and runs', () => {
    const seeded = (SEED_PROMPTS as any[]).find((p) => p.key === A_MESSAGE_CARRIED_PROMPT_KEY);
    expect(seeded?.content).toBe(A_MESSAGE_CARRIED_PROMPT);
  });
});
