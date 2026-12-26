import { THE_ASSESSMENT_PROMPT } from './the-assessment';
import { ENGINE_RULES, SESSION_CLOSE_MARKER } from './prompt-library';
import { THE_LEAN_CORE } from './the-lean-conversation';
import { THE_PERSON_MAY_BE_DONE } from './a-typed-finish-is-a-finish';
import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * WHAT THE MODEL IS TOLD (end-to-end check of 17 November, issues 3 and M-5). Nothing here matches a person's words: the model reads them.
 */
describe('a courtesy answer', () => {
  it('is read with the question it answered, and is nothing to record, not a claim or a side of a difference', () => {
    expect(THE_ASSESSMENT_PROMPT).toContain('Read each message together with the question it answered');
    /* CHANGED (fix plan 10, D-03-R9-01): "No, nothing is wrong" is a courtesy only after "Is anything wrong?" about a summary read back.
       After the check-in's own "Is anything in the way?", Moses's "Nothing stuck so far and I don't need anything from you this week. Done."
       was marked nothing to record, and his report said he had not reported on it. Such an answer is now on the record. */
    expect(THE_ASSESSMENT_PROMPT).toContain('"No, nothing is wrong" after "Is anything wrong?" about it');
    expect(THE_ASSESSMENT_PROMPT).toContain('never a claim about a topic it does not name (it is not "nothing is wrong with sales progress")');
    expect(THE_ASSESSMENT_PROMPT).toContain('and they never go under everythingElse or stillOpen');
  });
  it('an answer that nothing is stuck and nothing is needed is a real answer, kept on the record (D-03-R9-01)', () => {
    expect(THE_ASSESSMENT_PROMPT).toContain('An answer that nothing is in the way or stuck, or that they need nothing from the lead ("Nothing is stuck and I need nothing from you this week", or "No, nothing is in the way" after "Is anything in the way?"), is a real answer about the work: record it in their words under everythingElse');
  });
  it('a goodbye inside a message is never progress (D-08-R10-01)', () => {
    expect(THE_ASSESSMENT_PROMPT).toContain('"That is all from my side for now"');
    /* CHANGED (fix plan 14, T7, D-12-R14-04): the sentence now goes on to the sign-off that says when they will next be in touch, and
       "never a promise" is said with the rest. */
    expect(THE_ASSESSMENT_PROMPT).toContain('wherever in a message they come.');
    expect(THE_ASSESSMENT_PROMPT).toContain('They are never progress, never a claim, never a promise, nothing to record');
  });
  it('a reply that adds nothing on its own is no line, and a short answer is recorded as what it means (D-12-R14-04, retest 16)', () => {
    /* Changed in fix round 30 (DI, D-02-R28-12): "our target is 15." is given beside "None yet." as a bare answer. */
    expect(THE_ASSESSMENT_PROMPT).toContain('So is a reply that adds nothing a reader could use on its own: a heading with nothing after it ("Update from Masindi:"), or a bare answer such as "None yet." or "our target is 15." that only makes sense beside the question.');
    expect(THE_ASSESSMENT_PROMPT).toContain('the bare reply is never the line on its own');
  });
  it('a sign-off that says when they will next be in touch is a goodbye, never a promise (D-12-R14-04)', () => {
    expect(THE_ASSESSMENT_PROMPT).toContain('"I will speak to you when I am back on Tuesday morning"');
    expect(THE_ASSESSMENT_PROMPT).toContain('it is how they end, not something they will do for the work');
  });
});

describe('a typed "That\'s right, finish." at any point in a check-in', () => {
  it('is a finish: the check-in is told, in the part read last, to close and never to ask what is meant', () => {
    expect(THE_PERSON_MAY_BE_DONE).toContain('"That\u2019s right, finish."');
    expect(THE_PERSON_MAY_BE_DONE).toContain('Do not ask what they mean');
    expect(THE_PERSON_MAY_BE_DONE).toContain(`write ${SESSION_CLOSE_MARKER} at the very end`);
    expect(THE_PERSON_MAY_BE_DONE).toContain('A "No" in answer to "Is anything wrong?"');
  });
  it('is said once: the engine rules and the lean conversation no longer carry a second copy', () => {
    expect(ENGINE_RULES).not.toContain('People often type the words of the button');
    expect(THE_LEAN_CORE).not.toContain('never ask what they mean');
  });
  it('is handed to every turn of the check-in, after everything else', () => {
    const src = readFileSync(join(__dirname, 'conversation.service.ts'), 'utf8');
    expect(src).toMatch(/THE_PERSON_MAY_BE_DONE,\s*\]\.filter\(Boolean\)/);
  });
});

describe('"No, that is right." to "Is anything wrong?" (run 4, 18 November)', () => {
  it('is read as agreement, with the question it answered, not as a correction that needs a line named', async () => {
    const { understandTheMessage, UNDERSTAND_PROMPT } = await import('../assistant/ask-understands-with-the-model');
    expect(UNDERSTAND_PROMPT).toContain('- agreement:');
    expect(UNDERSTAND_PROMPT).toContain('A "no" that answers "Is anything wrong?" is this, not a correction.');
    let handed = '';
    const engine = { extract: async (_p: string, h: { content: string }[]) => { handed = h[0].content; return { kind: 'agreement' }; } };
    const said = await understandTheMessage(engine as any, null, 'No, that is right.', 'Is anything wrong? Tell me and I will put it right.');
    expect(said?.kind).toBe('agreement');
    expect(handed).toBe('Groundwork had just asked them: "Is anything wrong? Tell me and I will put it right."\nThey answered: No, that is right.');
  });
  it('closes the check-in when the model reads it as agreement: "Understood." and the close marker, no question', () => {
    const src = readFileSync(join(__dirname, 'conversation.service.ts'), 'utf8');
    expect(src).toContain("if (understood?.kind === 'agreement') return `Understood. ${SESSION_CLOSE_MARKER}`;");
  });
  /* CHANGED (channels month, run 11, R11-24): the last message before the close is now the model's own, written from the lines, so their
     answer is read against what they were actually asked, and against the fixed question only where nothing was written. */
  it('is read against the question they were actually asked', () => {
    const src = readFileSync(join(__dirname, 'conversation.service.ts'), 'utf8');
    /* Through whatTheyMean since 13 December 2026 (R12-21): the door's reading when it made one, otherwise understandTheMessage, still with the question asked. */
    expect(src).toContain('this.whatTheyMean(message, asked?.content || THE_READ_BACK_ASKS)');
    expect(src).toContain('return understandTheMessage(this.anthropic as any, this.prompts as any, message, asked);');
  });
});
