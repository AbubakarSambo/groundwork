import { WHAT_A_MESSAGE_IS_PROMPT } from './who-a-message-is-for';
import { UNDERSTAND_PROMPT } from './ask-understands-with-the-model';
import { THE_GUIDE } from './what-the-assistant-can-do';

/**
 * WANTING TO HEAR FROM PEOPLE REGULARLY IS ASKING FOR A CHECK-IN (the Brightwater demo, 30 December 2026). "I want to know every day who my three
 * field agents visited, how many lamps they sold" was read as a question and looked up in the record. The model reads what they mean, from what
 * each kind of message is said to be, so this holds the meaning it is given in the one reading every channel uses. No rule matches words.
 */
describe('what the model is told about wanting to hear from people regularly', () => {
  const kind = (prompt: string, name: string) => prompt.split('\n').find((l) => l.startsWith(`- ${name}:`)) ?? '';

  it('it is a request to set up check-ins, and a question is answered now from what is held', () => {
    expect(kind(WHAT_A_MESSAGE_IS_PROMPT, 'request')).toMatch(/setting up check-ins, which includes saying what they want to hear from people regularly/);
    expect(kind(WHAT_A_MESSAGE_IS_PROMPT, 'question')).toMatch(/answered now, from what Groundwork holds/);
  });

  it('it is wanting set_up_a_check_in, whose own line in the guide says what it is for', () => {
    expect(kind(UNDERSTAND_PROMPT, 'wants')).toMatch(/Wanting to hear something from people regularly is wanting a check-in set up with them \(set_up_a_check_in\)/);
    expect(THE_GUIDE.find((g) => g.key === 'set_up_a_check_in')?.does).toBe('set up a check-in to hear from people regularly about their work');
  });
});
