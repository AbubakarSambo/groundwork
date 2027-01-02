import { readFileSync } from 'fs';
import { join } from 'path';
import { understandTheMessage, UNDERSTAND_PROMPT, whatTheModelSaid } from '../assistant/ask-understands-with-the-model';
import { SESSION_CLOSE_MARKER, ENGINE_RULES } from './prompt-library';
import { WHAT_A_MESSAGE_IS_PROMPT } from '../assistant/who-a-message-is-for';

/** Run 9: two rounds stayed open after a typed finish because the model kept asking. The model that reads what a message means is asked first, and the one close marker closes. */
describe('a typed finish', () => {
  it('is a kind the model reads, told apart from agreement and thanks', async () => {
    expect(UNDERSTAND_PROMPT).toContain('- finished:');
    expect(whatTheModelSaid({ kind: 'finished' })?.kind).toBe('finished');
    const asked: string[] = [];
    const engine = { extract: jest.fn(async (_p: string, h: { content: string }[]) => { asked.push(h[0].content); return { kind: 'finished' }; }) };
    const said = await understandTheMessage(engine, null, 'That is all from me', 'What else should I know?');
    expect(said?.kind).toBe('finished');
    expect(asked[0]).toContain('What else should I know?');
    expect(asked[0]).toContain('That is all from me');
  });
  it('closes the round through the one close marker, with no question, only when it is short and the person has already said something', () => {
    const src = readFileSync(join(__dirname, 'conversation.service.ts'), 'utf8');
    expect(src).toContain("understood?.kind === 'finished' ? `Understood. ${SESSION_CLOSE_MARKER}`");
    expect(src).toMatch(/\?\? \(oneCall \? null : await this\.aTypedFinish\(turns, message, whatTheyMeant\)/);
    expect(SESSION_CLOSE_MARKER).toBeTruthy();
  });

  /*
   * "DONE." IS NEVER A FINISH (the 19 December demo run, F4.E3 and F5.E4). Tunde answered a question with "Done." and read "Understood. Your
   * check-in is finished." on WhatsApp and by email, 160 milliseconds later: the one reading of what a message means (who-a-message-is-for,
   * the WhatsApp and email door, and Ask) read "Done." as "they say they are done", and the typed finish closed on that reading before the
   * conversation, which holds the record of his open items, ever read it. The reading is told what "Done." means, wherever it is read, and
   * the conversation says back which thing it settles, or asks.
   */
  it('a bare "Done." is read as a piece of work done, never as finishing, in every reading that decides a finish', () => {
    for (const prompt of [UNDERSTAND_PROMPT, WHAT_A_MESSAGE_IS_PROMPT]) {
      const finished = prompt.split('\n').find((l) => l.startsWith('- finished:')) ?? '';
      expect(finished).toContain('"Done." or "It\'s done" on its own says a piece of their work is done, whatever was asked just before: that is an update, never this.');
      expect(finished).not.toMatch(/they say they are done,/);
    }
    expect(ENGINE_RULES).toContain('A word or two ("Done.", "It came") never ends the check-in, whatever you asked just before.');
    /* It says back what it takes it to mean, and never that it marked anything: the record is changed by the record's own readers. */
    expect(ENGINE_RULES).not.toContain('I have marked the packaging machinery reply as received');
  });
});
