import { THE_QUESTIONS_ANSWERED_PROMPT, THE_QUESTIONS_ANSWERED_TOOL, THE_SAME_WAIT_PROMPT, THE_SAME_WAIT_TOOL } from './conversation.service';

/**
 * A prompt teaches the model how to read, not the answers to one test (fix rule 4, understand, don't match). The examples in these prompts
 * come from other work, never from the people, places or tools of the Msingi test pack, so a run on that pack cannot pass by recognition.
 */
const THE_TEST_PACKS_WORDS = ['Ledgerline', 'depot', 'Nakuru', 'Kisumu', 'Mombasa', 'cold room', 'scanners', 'Kito', 'Lerato', 'Tobi', 'Imani', 'Fatuma', 'Baraka', 'Msingi'];

describe('the prompts hold no words from the test pack', () => {
  it.each([
    ['whether a question was answered', THE_QUESTIONS_ANSWERED_PROMPT, THE_QUESTIONS_ANSWERED_TOOL],
    ['whether two waits are the same', THE_SAME_WAIT_PROMPT, THE_SAME_WAIT_TOOL],
  ])('the prompt for %s', (_what, prompt, tool) => {
    const text = `${prompt}\n${JSON.stringify(tool)}`.toLowerCase();
    expect(THE_TEST_PACKS_WORDS.filter((w) => text.includes(w.toLowerCase()))).toEqual([]);
  });
});
