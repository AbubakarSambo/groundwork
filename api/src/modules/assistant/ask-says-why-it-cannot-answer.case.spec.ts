import { HOW_A_COLLEAGUE_SAYS_IT } from '../conversation/plain-words';
import { withOneVoice } from '../conversation/anthropic.service';
import { answerFromTheDocuments, ANSWER_FROM_THE_DOCUMENTS_PROMPT } from './a-question-is-answered-from-the-documents';

/**
 * ASK SAYS WHY IT CANNOT ANSWER, AND WHAT IT CAN DO (fix plan 16 November, group 9; end-to-end check I-15).
 *
 * The lead asked about one person and a performance plan and read "I could not find the answer to that in the documents you can open",
 * which does not say what was looked at or why there is no answer, and talks about documents when she asked about a person. The model
 * says why in its own words, and what it can tell them instead where that helps (Hafsah, 11 December 2026: no fixed line is added). Read here as the lead reads it.
 */
const people = [{ id: 'p-lead', userId: 'u-lead', email: 'lucy@x.test', nameGiven: 'Lucy' }];
const prisma: any = {
  ground: { findMany: jest.fn(async () => [{ id: 'g1', label: 'Sales updates', initiatorId: 'u-lead', participants: [{ id: 'p-lead' }] }]) },
  groundParticipant: { findMany: jest.fn(async () => people) },
  groundDocument: { findMany: jest.fn(async () => []) },
};
const ask = (reply: any, question: string) => answerFromTheDocuments({ prisma, engine: { extract: jest.fn(async () => reply) } }, { organizationId: 'o', userId: 'u-lead', groundId: 'g1', question });

describe('when Ask cannot answer, the lead is told why and what Ask can do', () => {
  it('says the model\'s own reason, then what it can do, and never "documents you can open"', async () => {
    const said = await ask(
      { found: false, answer: '', whyNot: 'You asked what Joseph needs to do to avoid a performance plan. I do not give a view on how well one person is doing, and nothing on record says it either.' },
      'What does Joseph need to do to avoid a performance plan?',
    );
    /* The model's own reason, whole, with no fixed line after it (Hafsah, 11 December 2026: the line was added to every reason and read as a machine). */
    expect(said).toBe('You asked what Joseph needs to do to avoid a performance plan. I do not give a view on how well one person is doing, and nothing on record says it either.');
    expect(said).not.toMatch(/what is proven and what is still open/);
    expect(said).not.toMatch(/documents you can open|The document/);
  });

  it('with no reason from the model, still says what was looked at', async () => {
    const said = await ask({ found: false, answer: '' }, 'What is the weather?');
    expect(said).toBe('I do not have an answer to that. If you tell me who might know, I can ask them for you.');
  });

  /* Changed 31 December 2026: what helps comes first, and what it does not have after it, because answers opened with "I cannot". */
  it('the model is asked to begin with what helps, and to say after it what it does not have', () => {
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toContain('the step that gets them closer to it, and then, in a few words, what you do not have.');
  });

  it('the model is asked for the reason, and told never to start with "the document does not state"', () => {
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toMatch(/whyNot/);
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toMatch(/never begin with "The document/i);
  });
});

/* RE-TEST, 22 NOVEMBER 2026 EVENING (bug 33): Grace asked "how is Wairimu doing?" and read "There is no record of Wairimu Njoroge's check-ins
   or performance in the files." The prompt was then told to say "the record" instead, and 156 live replies of 31 December said "nothing on record
   here" and "I only read the record". Hafsah: people need words they understand. So neither is ordered now: the one instruction every writer reads
   (HOW_A_COLLEAGUE_SAYS_IT) says it as a person would, and what is only said is still said to be unproven. */
describe('where something comes from is said as a colleague would', () => {
  it('what people said is never called documents or files, and the model is not told to say "the record"', () => {
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toContain('never call what people have said "documents" or "files"');
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).not.toContain('say "what the team has said" or "the record"');
  });
  it('the one instruction is in Ask once, and is added to every call that lacks it', () => {
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT.split(HOW_A_COLLEAGUE_SAYS_IT).length).toBe(2);
    expect(withOneVoice('Write one line.').split(HOW_A_COLLEAGUE_SAYS_IT).length).toBe(2);
    expect(HOW_A_COLLEAGUE_SAYS_IT).toContain('Say once in a reply what is not proven yet');
    expect(HOW_A_COLLEAGUE_SAYS_IT).toContain('Never leave somebody with nothing useful');
  });
});
