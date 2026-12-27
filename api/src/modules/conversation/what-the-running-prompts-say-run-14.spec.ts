import { ENGINE_RULES } from './prompt-library';
import { ASK_ONE_THING } from './a-turn-asks-one-thing';
import { A_FIGURE_THAT_DOES_NOT_FIT } from './a-figure-that-does-not-fit';
import { A_FIRST_CONVERSATION } from '../public-api/somebody-new-writes.service';
import { ANSWER_FROM_THE_DOCUMENTS_PROMPT } from '../assistant/a-question-is-answered-from-the-documents';

/**
 * WHAT THE RUNNING PROMPTS SAY (channels month, run 14). These are the instructions the model runs on: ENGINE_RULES is the stored
 * "system" prompt, seeded from this file on start; the others are code-only.
 */
describe('run 14: the instructions behind what people read', () => {
  it('R14-8: a question is asked as a person asks it, with no currency bolted on', () => {
    for (const prompt of [ENGINE_RULES, ASK_ONE_THING]) {
      expect(prompt).toContain('"Which was bigger, the fuel or the pump service, and how much was it?"');
      expect(prompt).toMatch(/Never add a currency or a unit to the end of a question/);
    }
  });

  it('R14-10: a figure that does not fit the person is asked about, in every conversation that takes their word', () => {
    expect(A_FIGURE_THAT_DOES_NOT_FIT).toContain('"10,000 bags in a day is a lot for the shop. Was that 10,000 bags, or 10,000 shillings\' worth?"');
    expect(ENGINE_RULES).toContain(A_FIGURE_THAT_DOES_NOT_FIT);
    expect(A_FIRST_CONVERSATION('whatsapp', 'Monday 8 February 2027', null)).toContain(A_FIGURE_THAT_DOES_NOT_FIT);
    expect(A_FIRST_CONVERSATION('email', 'Monday 8 February 2027', null)).toContain(A_FIGURE_THAT_DOES_NOT_FIT);
  });

  it('R14-9: asked how to get somebody they lead to do better, Ask names the pattern and gives the how-to', () => {
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toContain('WHEN THEY ASK HOW TO HELP, GET OR COACH SOMEBODY THEY LEAD');
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toMatch(/lead: the pattern, named plainly in one sentence/);
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toMatch(/each time it happened, with its day and their own words/);
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toContain('what to say to them: begin it with "You could say," and then the words the person asking can use, in quotation marks, and say the one thing to agree with them');
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toMatch(/what Groundwork will do/);
  });
});
