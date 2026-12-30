import { THE_ANSWER_IS_LATE } from './a-late-answer-is-sent-when-ready';
import { GroundScenario, PartyType, CheckInStatus } from '@prisma/client';
import { ConversationService } from './conversation.service';
import { ConversationContextService } from './context.service';
import { engineUnavailable } from './anthropic.service';

/**
 * A REPLY THAT FAILS KEEPS THE WORDS (Halden round 3 fix plan, group 2).
 *
 * Zainab wrote "we missed the FMF pre-budget consultation" on WhatsApp. The reply timed out at 20 seconds, she read "The conversation
 * could not be reached just now... Nothing you have already said has been lost", and her turn was deleted with the failed reply, so
 * nothing reached the record and G1 stayed "waiting" on the board for seven weeks.
 *
 * A real turn through `sendMessage`, with the model failing: what she reads is the plain line, her turn is written and never deleted,
 * and when she sends the same words again they are answered from the kept turn, not written twice and not met with "Still reading".
 */

const ZAINAB_SAID = 'We missed the FMF pre-budget consultation on Tuesday because the invitation went to the old address.';
const WRITES = ['create', 'createMany', 'update', 'updateMany', 'upsert', 'delete', 'deleteMany'];

/** A database that answers empty and keeps every write it is asked for. */
function aDatabase(seed: Record<string, any>, writes: Record<string, any>[]) {
  const nothing = (m: string) => async () => (m.endsWith('Many') || m === 'groupBy' ? [] : null);
  return new Proxy(seed, {
    get: (target: any, model: string) => {
      if (typeof model !== 'string' || model.startsWith('$')) return target[model] ?? (async (f: any) => (typeof f === 'function' ? f(target) : f));
      return new Proxy(target[model] ?? {}, {
        get: (m: any, method: string) => {
          if (WRITES.includes(method)) return async (args: any) => { writes.push({ [`${model}.${method}`]: args }); return m[method] ? m[method](args) : { id: `${model}-1`, count: 0, ...(args?.data ?? {}) }; };
          return m[method] ?? nothing(method);
        },
      });
    },
  });
}

const ZAINAB = {
  id: 'p-zainab', groundId: 'g1', partyType: PartyType.PARTICIPANT, managingOnly: false, userId: 'u-zainab',
  roleAsDescribed: 'government relations', createdAt: new Date('2026-09-02'), nameGiven: null, email: 'z@x.test', user: { firstName: 'Zainab', lastName: 'Okafor' },
};
const EBELE = { ...ZAINAB, id: 'p-ebele', partyType: PartyType.INITIATOR, userId: 'u-ebele', roleAsDescribed: 'I run Halden', email: 'e@x.test', user: { firstName: 'Ebele', lastName: 'Tamuno' } };

/** `turns` is the conversation as stored: the database reads it, and a created turn is added to it. */
function aCheckIn(turns: { id: string; role: 'AI' | 'PERSON'; content: string; createdAt: Date }[]) {
  const ground = {
    id: 'g1', organizationId: 'org1', scenario: GroundScenario.OKR_ALIGNMENT, moment: null, label: 'Federal relations',
    mode: 'SHARED', timelineDays: 90, brief: null, startsAt: null, endsAt: null, status: 'ACTIVE', leadRemit: null,
    cadence: null, resolutionState: null, initiatorId: 'u-ebele', peersVisibleToEachOther: true, expectThemToUnblock: true,
    objectives: [], report: null, leadContextNotes: [], participants: [EBELE, ZAINAB],
  };
  return {
    ground: { findUnique: jest.fn(async () => ground), findFirst: jest.fn(async () => ground) },
    checkIn: {
      findUnique: jest.fn(async () => ({
        id: 'ci1', groundId: 'g1', participantId: 'p-zainab', sessionNumber: 7, status: CheckInStatus.IN_PROGRESS,
        isClarification: false, clarificationTarget: null, isSelfCorrection: false, selfCorrectionTargetSession: null, isFinal: false,
        participant: { ...ZAINAB },
      })),
      count: jest.fn(async () => 0), findMany: jest.fn(async () => []), findFirst: jest.fn(async () => null),
    },
    groundParticipant: {
      count: jest.fn(async () => 2),
      findUnique: jest.fn(async () => ({ specificityHistory: [] })),
      findFirst: jest.fn(async () => ZAINAB),
      findMany: jest.fn(async () => [EBELE, ZAINAB].map((p) => ({ ...p, checkIns: [] }))),
    },
    conversationTurn: {
      count: jest.fn(async () => turns.filter((t) => t.role === 'PERSON').length),
      create: jest.fn(async (args: any) => { const t: any = { id: `t${turns.length + 1}`, role: args.data.role, content: args.data.content, door: args.data.door ?? null, createdAt: new Date() }; turns.push(t); return t; }),
      findMany: jest.fn(async () => turns.map((t) => ({ ...t }))),
      findFirst: jest.fn(async (args: any) => [...turns].reverse().find((t) => !args?.where?.role || t.role === args.where.role) ?? null),
    },
  };
}

function aService(turns: Parameters<typeof aCheckIn>[0], respond: jest.Mock) {
  const writes: Record<string, any>[] = [];
  const prisma: any = aDatabase(aCheckIn(turns), writes);
  const anthropic: any = {
    respond,
    extract: jest.fn(async () => null),
    respondStream: jest.fn(),
    respondWithMedia: jest.fn(async () => ''),
    keepTheFixedInstructions: jest.fn(),
  };
  const context = new ConversationContextService(prisma);
  const promptStore: any = { getActiveContent: jest.fn(async (k: string) => (k === 'system' ? 'SYS' : null)) };
  const nothing: any = { get: () => undefined, emit: jest.fn(() => Promise.resolve()) };
  return { service: new ConversationService(prisma, promptStore, anthropic, context, nothing, nothing, nothing, nothing, nothing, nothing), writes };
}

const theirTurnsWritten = (writes: Record<string, any>[]) => writes.map((w) => w['conversationTurn.create']?.data).filter((d) => d?.role === 'PERSON');
const turnsDeleted = (writes: Record<string, any>[]) => writes.filter((w) => w['conversationTurn.delete'] || w['conversationTurn.deleteMany']);

describe('a reply that fails keeps the words', () => {
  const asked = { id: 't0', role: 'AI' as const, content: 'What happened with the FMF consultation this week?', createdAt: new Date(Date.now() - 60 * 60_000) };

  it('the model fails: she reads the plain line, and her turn is written and never deleted', async () => {
    const turns: Parameters<typeof aCheckIn>[0] = [asked];
    const { service, writes } = aService(turns, jest.fn(async () => { throw engineUnavailable(new Error('Gemini respond() timed out after 45s')); }));
    const failed = await service.sendMessage('ci1', 'u-zainab', ZAINAB_SAID).catch((e) => e);
    await new Promise((r) => setTimeout(r, 20));

    const said = failed?.response?.message ?? failed?.message;
    console.log(`ZAINAB READS, WHEN THE REPLY FAILED\n${said}`);
    /* Fix round 5, F1 (D-03-R4-03): her words are kept and the answer follows when the model can, so she is told that, not to try again. */
    expect(said).toBe(THE_ANSWER_IS_LATE);
    expect(said).not.toMatch(/try again/i);
    expect(theirTurnsWritten(writes).map((d) => d.content)).toEqual([ZAINAB_SAID]);
    expect(turnsDeleted(writes)).toEqual([]);
    /* On the conversation as stored, which is what the assessment at the close reads for the record. */
    expect(turns.filter((t) => t.role === 'PERSON').map((t) => t.content)).toEqual([ZAINAB_SAID]);
  });

  it('building the reply fails before the model is asked: her words are already kept (20-day run, D-194, Achieng on Add something)', async () => {
    const turns: Parameters<typeof aCheckIn>[0] = [{ ...asked, content: 'What would you like to add?' }];
    const { service, writes } = aService(turns, jest.fn(async () => 'unused'));
    const ACHIENG_ADDED = 'Musa owns the Namanga bond renewal, due 29 January. Proof is the renewed bond letter from the insurer.';
    (service as any).composeSystemPrompt = jest.fn(async () => { throw engineUnavailable(new Error('Gemini extract() timed out after 45s')); });
    await service.sendMessage('ci1', 'u-zainab', ACHIENG_ADDED).catch(() => undefined);
    /* What the check-in holds when it is opened again in another tab: her words, under the question. */
    expect(turns.map((t) => t.content)).toEqual(['What would you like to add?', ACHIENG_ADDED]);
    expect(turnsDeleted(writes)).toEqual([]);
  });

  it('she sends the same words again: they are answered from the kept turn, not written twice, and not met with "Still reading"', async () => {
    const turns: Parameters<typeof aCheckIn>[0] = [asked];
    const respond = jest.fn()
      .mockImplementationOnce(async () => { throw engineUnavailable(new Error('Gemini respond() timed out after 45s')); })
      .mockImplementation(async () => 'Who sent the invitation to the old address, and has the FMF been told the new one?');
    const { service, writes } = aService(turns, respond);
    await service.sendMessage('ci1', 'u-zainab', ZAINAB_SAID).catch(() => undefined);
    const again: any = await service.sendMessage('ci1', 'u-zainab', ZAINAB_SAID);
    await new Promise((r) => setTimeout(r, 20));

    console.log(`ZAINAB READS, WHEN SHE SENDS IT AGAIN\n${again.reply}`);
    expect(again.reply).toMatch(/old address/);
    expect(again.reply).not.toMatch(/Still reading/i);
    expect(theirTurnsWritten(writes).map((d) => d.content)).toEqual([ZAINAB_SAID]);
    expect(turns.map((t) => t.role)).toEqual(['AI', 'PERSON', 'AI']);
    expect(turnsDeleted(writes)).toEqual([]);
  });
});

/*
 * AND NOBODY HAS TO SEND IT AGAIN (Msingi round 6, R6-7). Zainab wrote on WhatsApp, the reply timed out, and she read "That could not be
 * answered just now". Nothing answered her unless she typed it all again. Now the clock answers her kept words through the same reply
 * path, and the reply goes to her phone, where she was talking.
 */
describe('words left without a reply are answered by the clock, on their own channel', () => {
  it('the first model call times out; five minutes on, the sweep answers her kept turn once and sends the reply to her phone', async () => {
    const { GroundsCron } = await import('../grounds/grounds.cron');
    const asked = { id: 't0', role: 'AI' as const, content: 'What happened with the FMF consultation this week?', createdAt: new Date(Date.now() - 60 * 60_000) };
    const turns: Parameters<typeof aCheckIn>[0] = [asked];
    const respond = jest.fn()
      .mockImplementationOnce(async () => { throw engineUnavailable(new Error('Gemini respond() timed out after 45s')); })
      .mockImplementation(async () => 'Who sent the invitation to the old address, and has the FMF been told the new one?');
    const { service, writes } = aService(turns, respond);
    await service.sendMessage('ci1', 'u-zainab', ZAINAB_SAID, { door: 'whatsapp' }).catch(() => undefined);
    expect(turns.map((t) => t.role)).toEqual(['AI', 'PERSON']);

    const sendFor = jest.fn(async (..._a: any[]) => ({ sent: true }));
    const clock: any = {
      checkIn: { findMany: jest.fn(async () => [{ id: 'ci1', participant: { userId: 'u-zainab' }, ground: { simplerWords: false } }]) },
      conversationTurn: { findFirst: jest.fn(async () => { const t = turns[turns.length - 1]; return { role: t.role, content: t.content, createdAt: t.createdAt }; }) },
      whatsAppThread: { findFirst: jest.fn(async () => ({ organizationId: 'org1', phone: '+2348030000001' })) },
    };
    const cron = new GroundsCron(clock, {} as any, {} as any, { emit: jest.fn() } as any, {} as any, { sendFor } as any, service as any);
    (cron as any).logger = { log: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() };

    const fiveMinutesOn = new Date(Date.now() + 6 * 60_000);
    const swept = await cron.answerTheTurnsLeftWithoutAReply(fiveMinutesOn);
    await new Promise((r) => setTimeout(r, 20));
    console.log(`ZAINAB READS ON HER PHONE, WITHOUT SENDING ANYTHING AGAIN\n${sendFor.mock.calls[0]?.[2]}`);

    expect(swept).toEqual({ answered: ['ci1'], stillWaiting: [] });
    expect(sendFor).toHaveBeenCalledTimes(1);
    /* Her words are on record once, and answered once: what her phone reads is the reply the check-in keeps. */
    expect(theirTurnsWritten(writes).map((d) => d.content)).toEqual([ZAINAB_SAID]);
    expect(turns.map((t) => t.role)).toEqual(['AI', 'PERSON', 'AI']);
    expect(sendFor.mock.calls[0].slice(0, 3)).toEqual(['org1', '+2348030000001', turns[2].content]);
    expect(turns[2].content).toBe('Who sent the invitation to the old address?');

    /* The next sweep finds nothing left to answer. */
    await cron.answerTheTurnsLeftWithoutAReply(new Date(Date.now() + 11 * 60_000));
    expect(sendFor).toHaveBeenCalledTimes(1);
  });
});

/*
 * ONE ANSWER, WHILE ONE IS BEING WORKED ON, AND THE WAY THEY WROTE (Msingi round 7 review of R6-7). The clock used to answer any words
 * five minutes old with no reply after them, so a reply still being worked on (round 7's took up to 56 minutes) was answered twice, and
 * somebody who only writes by email was answered "in the app", which they never open. The clock now goes through the one entry every
 * message goes through: the entry marks an answer as being worked on (answeringSince, seen by every copy of the API), the clock leaves
 * those alone, and it replies the way the person last wrote.
 *
 * One database, two copies of the API: the person's message is answered on one, the clock runs on another, which shares nothing with it
 * but the database.
 */
function oneDatabase(turns: any[], person: { email: string; firstName: string }) {
  const base: any = aCheckIn(turns);
  const row: any = { answeringSince: null as Date | null };
  const matches = (where: any): boolean => {
    if (!where) return true;
    if (where.OR) return where.OR.some((w: any) => matches(w));
    if ('answeringSince' in where) {
      const want = where.answeringSince;
      if (want === null) return row.answeringSince === null;
      if (want instanceof Date) return row.answeringSince?.getTime() === want.getTime();
      if (want?.lt) return !!row.answeringSince && row.answeringSince < want.lt;
    }
    return true;
  };
  const checkIn = base.checkIn;
  const findUnique = checkIn.findUnique;
  checkIn.findUnique = jest.fn(async (args: any) => ({ ...(await findUnique(args)), answeringSince: row.answeringSince }));
  checkIn.update = jest.fn(async ({ data }: any) => { Object.assign(row, data); return { id: 'ci1', ...row }; });
  checkIn.updateMany = jest.fn(async ({ where, data }: any) => {
    const rest = { ...where }; delete rest.id;
    if (rest.OR ? !matches({ OR: rest.OR }) : !matches(rest)) return { count: 0 };
    Object.assign(row, data);
    return { count: 1 };
  });
  /* The clock's question: open sessions with no answer being worked on. Every other findMany of the reply reads nothing. */
  checkIn.findMany = jest.fn(async (args: any) => {
    if (!args?.where?.turns) return [];
    return matches({ OR: args.where.OR }) ? [{
      id: 'ci1', participant: { userId: 'u-zainab', email: person.email, user: { firstName: person.firstName, email: person.email } },
      ground: { simplerWords: false, organization: { slug: 'halden' } },
    }] : [];
  });
  base.whatsAppThread = { findFirst: jest.fn(async () => null) };
  base.inboundForward = { findFirst: jest.fn(async () => ({ subject: 'Your check-in this week' })) };
  return { base, row };
}

function twoCopies(turns: any[], respond: jest.Mock, person = { email: 'z@x.test', firstName: 'Zainab' }) {
  const { base, row } = oneDatabase(turns, person);
  const writes: Record<string, any>[] = [];
  const prisma: any = aDatabase(base, writes);
  const make = () => {
    const anthropic: any = { respond, extract: jest.fn(async () => null), respondStream: jest.fn(), respondWithMedia: jest.fn(async () => ''), keepTheFixedInstructions: jest.fn() };
    const promptStore: any = { getActiveContent: jest.fn(async (k: string) => (k === 'system' ? 'SYS' : null)) };
    const nothing: any = { get: () => undefined, emit: jest.fn(() => Promise.resolve()) };
    return new ConversationService(prisma, promptStore, anthropic, new ConversationContextService(prisma), nothing, nothing, nothing, nothing, nothing, nothing);
  };
  return { prisma, row, writes, thePersonsCopy: make(), theClocksCopy: make() };
}

async function aClockOn(prisma: any, service: any) {
  const { GroundsCron } = await import('../grounds/grounds.cron');
  const sendFor = jest.fn(async (..._a: any[]) => ({ sent: true }));
  const sendTheAssistantsReply = jest.fn(async (..._a: any[]) => 'sent');
  const cron = new GroundsCron(prisma, { sendTheAssistantsReply } as any, {} as any, { emit: jest.fn() } as any, {} as any, { sendFor } as any, service);
  (cron as any).logger = { log: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() };
  return { cron, sendFor, sendTheAssistantsReply };
}

describe('the clock answers only words nobody is answering, and the way they wrote', () => {
  const asked = () => ({ id: 't0', role: 'AI' as const, content: 'What happened with the FMF consultation this week?', createdAt: new Date(Date.now() - 60 * 60_000) });

  it('a reply still being worked on on another copy gets one answer: the clock leaves it, and its own reply is the only one', async () => {
    const turns: any[] = [asked()];
    let finish!: (s: string) => void;
    const respond = jest.fn(() => new Promise<string>((r) => { finish = r; }));
    const { prisma, row, thePersonsCopy, theClocksCopy } = twoCopies(turns, respond);
    const working = thePersonsCopy.sendMessage('ci1', 'u-zainab', ZAINAB_SAID, { door: 'whatsapp' });
    await new Promise((r) => setTimeout(r, 50));
    expect(row.answeringSince).toBeInstanceOf(Date);

    /* Twenty minutes on, her reply is still being worked on: the clock, on the other copy, answers nothing and sends nothing. */
    const { cron, sendFor, sendTheAssistantsReply } = await aClockOn(prisma, theClocksCopy);
    expect(await cron.answerTheTurnsLeftWithoutAReply(new Date(Date.now() + 20 * 60_000))).toEqual({ answered: [], stillWaiting: [] });
    expect(sendFor).not.toHaveBeenCalled();
    expect(sendTheAssistantsReply).not.toHaveBeenCalled();
    expect(respond).toHaveBeenCalledTimes(1);

    finish('Who sent the invitation to the old address?');
    const r: any = await working;
    await new Promise((res) => setTimeout(res, 20));
    expect(r.reply).toMatch(/old address/);
    expect(turns.map((t) => t.role)).toEqual(['AI', 'PERSON', 'AI']);
    expect(row.answeringSince).toBeNull();

    /* And once it is answered, the clock has nothing to say. */
    await cron.answerTheTurnsLeftWithoutAReply(new Date(Date.now() + 25 * 60_000));
    expect(sendFor).not.toHaveBeenCalled();
    expect(turns.filter((t) => t.role === 'AI')).toHaveLength(2);
  });

  it('somebody who only writes by email, whose reply failed, is answered by email, never in the app or on WhatsApp', async () => {
    const turns: any[] = [asked()];
    const respond = jest.fn()
      .mockImplementationOnce(async () => { throw engineUnavailable(new Error('Gemini respond() timed out after 45s')); })
      .mockImplementation(async () => 'Who sent the invitation to the old address?');
    const { prisma, row, writes, thePersonsCopy, theClocksCopy } = twoCopies(turns, respond, { email: 'tunde@x.test', firstName: 'Tunde' });
    await thePersonsCopy.sendMessage('ci1', 'u-zainab', ZAINAB_SAID, { door: 'email' }).catch(() => undefined);
    await new Promise((r) => setTimeout(r, 20));
    expect(row.answeringSince).toBeNull();
    expect(turns[1]).toMatchObject({ role: 'PERSON', door: 'email' });

    const { cron, sendFor, sendTheAssistantsReply } = await aClockOn(prisma, theClocksCopy);
    expect(await cron.answerTheTurnsLeftWithoutAReply(new Date(Date.now() + 6 * 60_000))).toEqual({ answered: ['ci1'], stillWaiting: [] });
    await new Promise((r) => setTimeout(r, 20));
    console.log(`TUNDE READS IN HIS EMAIL, WITHOUT SENDING ANYTHING AGAIN\nSubject: ${sendTheAssistantsReply.mock.calls[0]?.[1]}\n${sendTheAssistantsReply.mock.calls[0]?.[2]}`);
    expect(sendFor).not.toHaveBeenCalled();
    expect(sendTheAssistantsReply).toHaveBeenCalledTimes(1);
    const [to, subject, text] = sendTheAssistantsReply.mock.calls[0];
    expect(to).toBe('tunde@x.test');
    expect(subject).toBe('Re: Your check-in this week');
    expect(text).toContain(turns[2].content);
    expect(theirTurnsWritten(writes).map((d) => d.content)).toEqual([ZAINAB_SAID]);
    expect(turns.map((t) => t.role)).toEqual(['AI', 'PERSON', 'AI']);
    expect(row.answeringSince).toBeNull();
  });
});
