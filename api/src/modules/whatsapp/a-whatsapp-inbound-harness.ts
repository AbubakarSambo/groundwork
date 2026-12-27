import { WhatsAppForAnOrganisationService } from '../public-api/whatsapp-for-an-organisation.service';
import { looksLikeARequest } from '../public-api/a-whatsapp-message-is-routed';

/**
 * ONE PERSON WRITING ON WHATSAPP, WITH EVERYTHING AROUND THEM MOCKED, so a spec can read what the
 * person is sent back word for word. Test-only; nothing in the product imports it.
 */
export interface AnOpenRow {
  id: string;
  status?: 'NOT_STARTED' | 'IN_PROGRESS';
  sessionNumber?: number;
  label: string;
  scenario?: string;
  overWhatsApp?: boolean | null;
  /** For "the one closing soonest first" (decision 106 item 1). */
  createdAt?: Date;
  cadence?: string;
  /** The check-in this session is of. */
  groundId?: string;
}

export function anInboundHarness(opts: {
  open?: AnOpenRow[];
  thread?: { checkInId: string | null; pickPendingAt?: Date | null; requestKind?: string | null; requestWords?: string | null; requestAskedAt?: Date | null; questionAskedAbout?: string | null } | null;
  who?: { personId: string | null; userId: string | null; externalId?: string | null };
  /** The organisation's name, which Ask is named for (decision 100). Left out, there is no organisation yet. */
  organisationName?: string | null;
  completed?: { overWhatsApp?: boolean | null; scenario?: string; label?: string };
  personPhone?: string | null;
  /** Something waits for this person to approve or decline (decision 82, item 1). */
  decisionWaiting?: boolean;
  /** A question about this person's own request waits for their answer (decision 85, build step 7). */
  questionWaiting?: { id: string; suite: 'leave' | 'spend'; ref: string; askedBy: string; about: string } | null;
  /** Messages Groundwork sent this number, for a reply's context and the last opening notice (decision 106 item 1). */
  sends?: { providerMessageId?: string; checkInId: string | null; kind: string; createdAt: Date }[];
} = {}) {
  const said: string[] = [];
  const sent: { org: string | null; via?: string; to: string; text: string; context?: any }[] = [];
  let thread = opts.thread === undefined ? null : opts.thread ? { organizationId: 'org-1', phone: '+2348012345678', pickPendingAt: null, ...opts.thread } : null;
  const prisma: any = {
    organization: { findUnique: jest.fn(async () => (opts.organisationName ? { name: opts.organisationName } : null)) },
    whatsAppInboundMessage: { create: jest.fn(async () => ({})), findFirst: jest.fn(async () => null) },
    whatsAppConnection: { update: jest.fn(async () => ({})), findUnique: jest.fn(async () => null) },
    person: { update: jest.fn(async () => ({})), findUnique: jest.fn(async () => ({ whatsappStoppedAt: null })), findFirst: jest.fn(async () => (opts.personPhone === null ? null : { phone: opts.personPhone ?? '+2348012345678', email: 'amina@example.com' })) },
    groundParticipant: { findFirst: jest.fn(async () => null), update: jest.fn(async () => ({})), updateMany: jest.fn(async () => ({ count: 0 })) },
    conversationTurn: { create: jest.fn(async (q: any) => ({ id: 't-1', ...q.data })) },
    checkIn: {
      findMany: jest.fn(async () => (opts.open ?? []).map((r) => ({
        id: r.id, status: r.status ?? 'IN_PROGRESS', sessionNumber: r.sessionNumber ?? 1,
        availableFrom: null, createdAt: r.createdAt ?? new Date(), groundId: r.groundId ?? null,
        ground: { label: r.label, scenario: r.scenario ?? 'PULSE_CHECK', overWhatsApp: r.overWhatsApp ?? null, cadence: r.cadence ?? 'WEEKLY' },
      }))),
      findUnique: jest.fn(async (q: any) => (opts.completed
        ? { id: q.where.id, sessionNumber: 2, status: 'COMPLETED', groundId: 'g-1', ground: { id: 'g-1', organizationId: 'org-1', label: opts.completed.label ?? 'Performance plan for Amina', scenario: opts.completed.scenario ?? 'PIP', overWhatsApp: opts.completed.overWhatsApp ?? null }, participant: { userId: 'u-1', email: 'amina@example.com', language: 'en' } }
        : { groundId: 'g-1', participantId: 'p-1', participant: { language: 'en' } })),
    },
    whatsAppThread: {
      findUnique: jest.fn(async () => thread),
      upsert: jest.fn(async (q: any) => { thread = { ...(thread ?? { organizationId: 'org-1', phone: '+2348012345678', checkInId: null, pickPendingAt: null }), ...(thread ? q.update : q.create) }; return thread; }),
      update: jest.fn(async (q: any) => { thread = { ...(thread as any), ...q.data }; return thread; }),
      /* Clearing a waiting request: everybody's past its time, or this number's on an answer. */
      updateMany: jest.fn(async (q: any) => {
        const before = q.where?.requestAskedAt?.lt;
        const matches = thread && (before ? thread.requestAskedAt && new Date(thread.requestAskedAt) < before : true);
        if (matches) thread = { ...(thread as any), ...q.data };
        return { count: matches ? 1 : 0 };
      }),
      deleteMany: jest.fn(async () => ({})),
    },
    whatsAppSend: {
      findFirst: jest.fn(async (q: any) => {
        const w = q?.where ?? {};
        const rows = (opts.sends ?? []).filter((x) => (!w.providerMessageId || x.providerMessageId === w.providerMessageId)
          && (!w.kind?.startsWith || x.kind.startsWith(w.kind.startsWith))
          /* The last opening notice is now an opening notice or the catch-up with its words (engagement/a-person-the-opening-never-reached.ts). */
          && (!w.OR || w.OR.some((c: any) => !c.kind?.startsWith || x.kind.startsWith(c.kind.startsWith)))
          && (!w.checkInId?.in || w.checkInId.in.includes(x.checkInId))
          && (!w.createdAt?.gt || x.createdAt > w.createdAt.gt));
        return rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0] ?? null;
      }),
      /* A note that something was said once (said-once-to-a-number.ts) is kept, so the next message reads it. */
      create: jest.fn(async (q: any) => { (opts.sends ??= []).push({ checkInId: q.data.checkInId ?? null, kind: q.data.kind, createdAt: new Date() }); return q.data; }),
    },
  };
  /* What Groundwork says about a check-in is on the send record with it, as whatsapp.service writes it, so the next reply comes back to it. */
  const record = (org: string | null, to: string, text: string, context?: any, via?: string) => {
    said.push(text); sent.push({ org, via, to, text, context });
    if (context?.checkInId) (opts.sends ??= []).push({ checkInId: context.checkInId, kind: context.kind ?? 'reply', createdAt: new Date(Date.now() + sent.length) });
    return { sent: true };
  };
  const whatsapp: any = {
    whoIsWritingTo: jest.fn(async () => opts.who ?? { personId: 'person-1', userId: 'u-1', externalId: 'ext-1' }),
    sendFor: jest.fn(async (org: string, to: string, text: string, context?: any) => record(org, to, text, context, 'theirs')),
    sendMessage: jest.fn(async (to: string, text: string, context?: any) => record(null, to, text, context, 'ours')),
    sendOn: jest.fn(async (via: string, org: string, to: string, text: string, context?: any) => record(org, to, text, context, via)),
    sendListFor: jest.fn(async (_org: string, _to: string, _body: string, _rows: any[], asText: string) => { said.push(asText); return true; }),
    sendListOn: jest.fn(async (_via: string, _org: string, _to: string, _body: string, _rows: any[], asText: string) => { said.push(asText); return true; }),
    fetchMediaFor: jest.fn(async () => null),
    fetchMediaOn: jest.fn(async () => null),
    lastWroteTo: jest.fn(async () => null),
    notNow: jest.fn(async () => undefined),
    stopOrResume: jest.fn(async () => undefined),
    hasSaidStop: jest.fn(async () => false),
  };
  const conversation: any = {
    open: jest.fn(async () => ({ reply: 'What moved since last time?' })),
    sendMessage: jest.fn(async () => ({ reply: 'Thank you. What happens next?', sessionComplete: false })),
    complete: jest.fn(async () => ({})),
  };
  const assistant: any = {
    respond: jest.fn(async () => ({ blocks: [{ type: 'text', body: 'Ask Groundwork answered.' }] })),
    somethingWaitsForYouToDecide: jest.fn(async () => !!opts.decisionWaiting),
    aQuestionWaitsForYourAnswer: jest.fn(async () => opts.questionWaiting ?? null),
    answerAQuestionOnWhatsApp: jest.fn(async () => `I have sent your answer to ${opts.questionWaiting?.askedBy ?? 'them'}. Your leave request is still waiting for ${opts.questionWaiting?.askedBy ?? 'them'} to decide.`),
  };
  /* On WhatsApp the router asks through this door (decision 82, item 7); it is the same answer, so it is counted as `respond`. */
  /* Ask is waiting for this person's answer once it has said something back for a yes, as the one reading is told of the proposal it parked (whatAskIsWaitingOn). */
  let askIsWaiting = false;
  /* respondOnWhatsApp also takes the message's reading (Halden round 3, group 5); `respond` is the
     answer to the person's own words, so it is counted with those three. */
  assistant.respondOnWhatsApp = jest.fn(async (organizationId: string, personId: string, message: string) => {
    const reply = await assistant.respond(organizationId, personId, message);
    askIsWaiting = !!reply?.blocks?.some((b: any) => b?.type === 'proposal');
    return reply;
  });
  /*
   * THE ONE READING (assistant/who-a-message-is-for.ts), standing in for the model: Ask's while Ask waits for their answer, for a plain leave, hours
   * or spending request, and for an approver's decision while one waits for her; otherwise an answer, in the check-in the message they replied
   * to, or the last message sent to them, was about, as the model is told and reads it. A spec that needs another reading sets its own.
   */
  assistant.whatTheMessageIs = jest.fn(async (_org: string, _person: string | null, input: any) => {
    const words = String(input?.message ?? '');
    if (askIsWaiting || looksLikeARequest(words) || (opts.decisionWaiting && /\b(?:approve|decline)/i.test(words))) return { is: 'request', checkInId: null, stops: false };
    const named = [...(input?.recent ?? [])].reverse().map((r: any) => /check-in "([^"]+)"/.exec(String(r.said))?.[1]).find(Boolean);
    return { is: 'answer', checkInId: (input?.open ?? []).find((c: any) => c.label === named)?.id ?? null, stops: false };
  });
  assistant.aNoteForTheRecord = jest.fn(async () => ({ blocks: [{ type: 'text', body: 'Ask Groundwork kept a note.' }] }));
  const reports: any = { sessionReport: jest.fn(async () => ({ whereThingsStand: { saying: 'Amina met two of the three goals.' } })) };
  const anthropic: any = { extract: jest.fn(async () => ({ language: 'en' })), respond: jest.fn(async (_s: string, m: any[]) => m[0].content) };
  const aCopy = () => {
    const copy = new WhatsAppForAnOrganisationService(prisma, whatsapp, conversation, assistant, {} as any, {} as any, reports, anthropic);
    (copy as any).logger = { log: jest.fn(), warn: jest.fn(), error: jest.fn() };
    return copy;
  };
  const service = aCopy();
  const message = (text: string, from = '2348012345678', id?: string, repliesTo?: string) => ({ entry: [{ changes: [{ value: { messages: [{ id: id ?? `wamid.${Math.random()}`, from, type: 'text', text: { body: text }, ...(repliesTo ? { context: { id: repliesTo } } : {}) }] } }] }] });
  /* Another copy of the API on the same database, or this one after a restart: nothing in memory carries over. */
  return { service, aFreshCopy: aCopy, prisma, whatsapp, conversation, assistant, reports, anthropic, said, sent, message, thread: () => thread };
}
