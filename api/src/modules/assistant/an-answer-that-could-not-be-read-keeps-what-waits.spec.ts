import { AssistantService } from './assistant.service';
import { resolveConfirmation } from './something-said-in-passing';
import { THEIR_ANSWER_WAS_NOT_READ } from './a-reply-for-someone-with-no-screen';

/*
 * D-363M (20-day run, day 02, retest 9, Kwabena by email). "Yes, keep it.", sent while the model could not be reached, was taken as neither a
 * yes nor a no: the waiting proposal to keep his reason went DROPPED and he heard nothing. Decided 17 December 2026: a reply nobody could read
 * is never a drop. What waits stays waiting, and he is told plainly to send it again.
 */
const SAY_BACK = 'I will keep this with Nana Ama Asantewaa’s “Certificate renewals filed with GRA” as the reason for it. Both are her clients from last year. Nothing else about the goal changes. Is that right? When you say yes, I keep it.';

function asKwabena(extract: (prompt: string, history: any[], tool: any) => Promise<any>) {
  const parked: any = { id: 'pr-reason', kind: 'goal_change', state: 'PARKED', summary: SAY_BACK, createdAt: new Date(), payload: { groundId: 'g-tax', message: 'Nana Ama has 2 of the renewals because both are her clients from last year.', said: {} } };
  const s: any = Object.create(AssistantService.prototype);
  s.logger = { warn: () => undefined, log: () => undefined, error: () => undefined };
  s.prompts = null;
  s.engine = { extract: jest.fn(extract) };
  s.prisma = {
    assistantProposal: {
      update: jest.fn(async ({ data }: any) => Object.assign(parked, data)),
      updateMany: jest.fn(async () => ({ count: 0 })),
      findFirst: jest.fn(async () => null),
      findMany: jest.fn(async () => []),
    },
  };
  s.signedInAs = async () => 'u-kwabena';
  s.answer = jest.fn(async () => ({ lane: 'add_context', composedBy: 'rules', blocks: [{ type: 'text', body: 'Answered as itself.' }] }));
  return { s, parked };
}
const textOf = (r: any) => (r?.blocks ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.body).join('\n');

describe('D-363M: an answer the model could not read keeps what waits', () => {
  const REPLY = 'That’s right, keep it.';
  it('is not a plain yes, so it needs the model', () => {
    expect(resolveConfirmation(REPLY)).toBe('drop');
  });

  it('with the model out of reach, the say-back stays waiting and he is told to send his reply again', async () => {
    const k = asKwabena(async () => { throw new Error('getaddrinfo ENOTFOUND oauth2.googleapis.com'); });
    const reply = await k.s.resolveParked('org-mba', 'p-kwabena', 'x-kwabena', k.parked, REPLY);
    console.log(`KWABENA READS WHEN HIS REPLY COULD NOT BE READ (D-363M)\n${textOf(reply)}`);
    expect(textOf(reply)).toBe(THEIR_ANSWER_WAS_NOT_READ);
    expect(textOf(reply)).toBe('I could not read your reply just now, so nothing has changed and it is still waiting for your answer. Please send your reply again.');
    expect(k.parked.state).toBe('PARKED');
    expect(k.s.answer).not.toHaveBeenCalled();
  });

  it('when the model reads it as about something else, it is let go as before', async () => {
    const k = asKwabena(async (_p, _h, tool) => (tool?.name === 'her_answer' ? { answer: 'other' } : null));
    expect(await k.s.theirAnswerToWhatWasAsked(k.parked, 'When does D2W2 VAT returns first ask the team?')).toBe('drop');
  });
});
