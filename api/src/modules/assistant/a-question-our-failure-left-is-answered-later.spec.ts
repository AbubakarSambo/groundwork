import { AssistantService, A_QUESTION_LEFT_WITHOUT_A_REPLY } from './assistant.service';
import { notReachedNow } from './a-reply-is-a-payload-not-a-string';
import { GroundworkEvents } from '../../common/events';
import { theAssistantsAddress } from '../email/the-assistants-address';
import { AN_ANSWER_IS_LATE } from '../conversation/a-late-answer-is-sent-when-ready';

/*
 * A FAILURE ON OUR SIDE IS NEVER THE PERSON'S TO FIX (channels month, run 8). Ask said "Please ask me again in a minute" when the model could
 * not be reached. Now the question is kept, nothing is said, and the job that answers words left without a reply brings it in again
 * through the door it came by.
 */
function aKeeper(turns: any[]) {
  const prisma: any = {
    assistantTurn: {
      create: jest.fn(async ({ data }: any) => { const t = { id: `t${turns.length + 1}`, ...data }; turns.push(t); return t; }),
      createMany: jest.fn(async ({ data }: any) => { data.forEach((d: any) => turns.push({ id: `t${turns.length + 1}`, ...d })); }),
      findMany: jest.fn(async ({ where }: any) => turns.filter((t) => t.role === where.role && String(t.lane ?? '').startsWith(where.lane.startsWith) && t.createdAt < where.createdAt.lt && t.createdAt > where.createdAt.gt)),
      findFirst: jest.fn(async ({ where }: any) => turns.find((t) => t.id === where.id && t.organizationId === where.organizationId && t.personExternalId === where.personExternalId) ?? null),
      delete: jest.fn(async ({ where }: any) => { const i = turns.findIndex((t) => t.id === where.id); turns.splice(i, 1); }),
    },
    person: { findFirst: jest.fn(async ({ where }: any) => ({ id: `pid-${where.externalId}`, phone: '+254 711 200 001', email: 'amani@example.com' })) },
    organization: { findUnique: jest.fn(async () => ({ slug: 'msingi' })) },
  };
  const handle = jest.fn(async () => undefined);
  const events: any = { emit: jest.fn() };
  const svc: any = Object.create(AssistantService.prototype);
  Object.assign(svc, { prisma, events, moduleRef: { get: () => ({ handle }) }, logger: { warn: jest.fn(), log: jest.fn() } });
  svc.respond = jest.fn(async () => ({ blocks: [] }));
  return { svc, prisma, handle, events };
}

const anHourAgo = new Date(Date.now() - 3600_000);
const kept = (door: string, content: string, extra: any = {}) => ({ id: `k-${door}`, organizationId: 'org', personExternalId: 'amani', role: 'person', content, lane: A_QUESTION_LEFT_WITHOUT_A_REPLY(door), createdAt: anHourAgo, ...extra });

describe('a question Ask could not answer because of our failure is answered later, never with "ask me again"', () => {
  it('keeps only the question, marked with the door it came by, and no answer', async () => {
    const turns: any[] = [];
    const { svc } = aKeeper(turns);
    await svc.remember('org', 'amani', 'What did finance spend in December?', notReachedNow(A_QUESTION_LEFT_WITHOUT_A_REPLY('whatsapp')), anHourAgo);
    expect(turns.map((t) => [t.role, t.content, t.lane])).toEqual([['person', 'What did finance spend in December?', 'left_without_a_reply:whatsapp']]);
  });

  /* Retest 26, D-10-R25-01: Rashid's question on the web was kept and never answered, because only the scheduler's minute ran the job, and on a
     copy whose scheduler is held it never ran. Keeping it asks for the job, as every other door that keeps words the model was late on does. */
  it('asks for the job that answers it to run as soon as the question is old enough', async () => {
    const turns: any[] = [];
    const { svc, events } = aKeeper(turns);
    await svc.remember('org', 'rashid', 'Who is held up waiting on Achieng?', notReachedNow(A_QUESTION_LEFT_WITHOUT_A_REPLY('web')), anHourAgo);
    expect(events.emit).toHaveBeenCalledWith(AN_ANSWER_IS_LATE, { organizationId: 'org' });
  });

  it('on WhatsApp, the question comes in again through the WhatsApp door from their number, and is taken off so it is kept only once', async () => {
    const turns = [kept('whatsapp', 'What did finance spend in December?')];
    const { svc, handle } = aKeeper(turns);
    const out = await svc.answerTheAskTurnsLeftWithoutAReply(new Date(), new Date(0));
    expect(out).toEqual({ answered: ['k-whatsapp'], stillWaiting: [] });
    expect(handle).toHaveBeenCalledWith('org', { entry: [{ changes: [{ value: { messages: [{ from: '254711200001', type: 'text', text: { body: 'What did finance spend in December?' } }] } }] }] }, 'ours');
    expect(turns).toEqual([]);
  });

  it('by email, it comes in again as their mail to the organisation\'s assistant', async () => {
    const turns = [kept('email', 'What did finance spend in December?')];
    const { svc, events } = aKeeper(turns);
    await svc.answerTheAskTurnsLeftWithoutAReply(new Date(), new Date(0));
    const [name, payload] = events.emit.mock.calls[0];
    expect(name).toBe(GroundworkEvents.MAIL_FOR_AN_ASSISTANT);
    expect(payload.event.data).toMatchObject({ from: 'amani@example.com', to: [theAssistantsAddress({ slug: 'msingi' })], text: 'What did finance spend in December?' });
  });

  it('in the app, it is asked again and the answer kept, where the app shows it', async () => {
    const turns = [kept('web', 'What did finance spend in December?')];
    const { svc } = aKeeper(turns);
    await svc.answerTheAskTurnsLeftWithoutAReply(new Date(), new Date(0));
    /* CHANGED (recording 14, F2.8): it is asked with the time it was first asked, so it keeps its place; this pinned the call without it. */
    expect(svc.respond).toHaveBeenCalledWith('org', 'pid-amani', 'What did finance spend in December?', undefined, false, undefined, anHourAgo);
  });

  /* Recording 14, F2.8: Fatima's snapshot question was asked again by the sweep as if new, so it left her screen while it was tried and came
     back under the report she had asked for before it. It is kept where she asked it, and its answer right under it. */
  it('in the app, the question and its answer are kept where she asked it, before what was said since', async () => {
    const turns: any[] = [];
    const { svc } = aKeeper(turns);
    const answer = { blocks: [{ type: 'text', body: 'Here is where things stand.' }], composedBy: 'model', lane: 'answer_from_documents' };
    await svc.remember('org', 'fatima', 'Give me a snapshot of where things stand right now.', answer, anHourAgo, true);
    expect(turns.map((t) => [t.role, t.createdAt.getTime()])).toEqual([['person', anHourAgo.getTime()], ['assistant', anHourAgo.getTime() + 1]]);
  });

  /* Changed in fix round 25 (cause F, D-10-R25-01): this test held the defect. A kept question was left alone once they had asked
     anything else, so Amani's was never answered. A reply owed stays owed until it is answered. */
  it('is still answered when they have asked something else since: the reply is owed until it goes', async () => {
    const turns = [kept('whatsapp', 'What did finance spend in December?'), { id: 'later', organizationId: 'org', personExternalId: 'amani', role: 'assistant', content: 'Something else.', createdAt: new Date() }];
    const { svc, handle } = aKeeper(turns);
    expect(await svc.answerTheAskTurnsLeftWithoutAReply(new Date(), new Date(0))).toEqual({ answered: ['k-whatsapp'], stillWaiting: [] });
    expect(handle).toHaveBeenCalledTimes(1);
  });

  it('reads only that person\'s own kept turn, never another person\'s by the same id', async () => {
    const turns = [kept('web', 'What did finance spend in December?')];
    const { svc, prisma } = aKeeper(turns);
    await svc.answerTheAskTurnsLeftWithoutAReply(new Date(), new Date(0));
    expect(prisma.assistantTurn.findFirst).toHaveBeenCalledWith({ where: { id: 'k-web', organizationId: 'org', personExternalId: 'amani' }, select: expect.any(Object) });
  });
});
