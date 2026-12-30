import { assessTheConversation } from './assess-the-conversation';
import { whenItWasSaid, type TheAssessment } from './the-assessment';
import { ConversationService } from './conversation.service';
import { BoardListener } from '../board/board.listener';
import { theStagesKept } from '../board/a-deals-stages-are-kept';
import { whatTheRiskWriterReads } from '../board/the-risk-writer';
import { theDaySaid, whenALineWasSaid } from '../reports/an-item-and-its-history';
import { inTheOrganisationsDay } from '../../common/the-organisations-own-day';

/**
 * A LINE SAID AFTER A CHECK-IN WAS OPENED AGAIN IS DATED BY ITS OWN MESSAGE (Msingi round 7, R7-1; U1, U13, N6, N9).
 *
 * Lerato's session 1 opened on Wednesday 4 November with her plan, "Kisumu count is planned for Saturday 7th, all hands.", and closed that
 * night. On Monday 9 November she wrote "Kisumu stock count done and loaded into Ledgerline on Saturday. Going live today." on WhatsApp,
 * which went into the same session, opened again. The assessment read her done line into the open items with both messages, the plan and
 * the done, and the line took the earlier of the two: it was stored at 4 November 07:40, the moment of her plan. Baraka's morning on
 * 10 November said "no update since 4 November", and the Team boards and the report put her "done" in check-in 1, on 4 November.
 *
 * Played here as it ran: the model's answer of round 7 (the done words read once from message 2 alone and once from messages 1 and 2),
 * through the assessment, the record's writer, the board's item reader and the risk writer, read in Nairobi.
 */
const DAY_1 = '2026-11-04T07:40:28.685Z';
const DAY_6 = '2026-11-09T05:30:06.981Z';
const PLAN = 'Kisumu count is planned for Saturday 7th, all hands.';
const DONE = 'Kisumu stock count done and loaded into Ledgerline on Saturday. Going live today.';
const TURNS = [
  { id: 't0', role: 'AI', content: 'What would you like to add?', createdAt: new Date('2026-11-04T07:40:09.159Z') },
  { id: 't1', role: 'PERSON', content: PLAN, createdAt: new Date(DAY_1) },
  { id: 't2', role: 'AI', content: 'This check-in closes in 30 minutes if nothing else is said.', createdAt: new Date('2026-11-04T18:45:00.017Z') },
  { id: 't3', role: 'PERSON', content: DONE, createdAt: new Date(DAY_6) },
];
/* What the model answered in round 7 (gw_sweep_msingi_r7b, check-in d4e0b96c), cut to the items about Kisumu. */
const THE_MODELS_ANSWER = {
  summary: 'Lerato planned the Kisumu count for Saturday and then said it was done and loaded.',
  claims: [
    { words: PLAN, from: [1], claim: 'The Kisumu count is planned for Saturday 7th.', proof: 'said' },
    { words: 'Kisumu stock count done and loaded into Ledgerline on Saturday.', from: [2], claim: 'The Kisumu count is done and loaded.', proof: 'said' },
  ],
  workUpdates: [{ words: PLAN, from: [1] }, { words: DONE, from: [2] }],
  stillOpen: [{ words: DONE, from: [1, 2], what: 'Kisumu going live on Ledgerline' }],
  nothingToRecord: [],
};
const inNairobi = <T>(work: () => T): T => inTheOrganisationsDay('Africa/Nairobi', work);

async function theAssessment(): Promise<TheAssessment> {
  let stored: any = null;
  const prisma: any = {
    checkIn: {
      findUnique: jest.fn(async () => ({
        id: 'c-lerato', groundId: 'g-stock', participantId: 'p-lerato', sessionNumber: 1, startedAt: new Date('2026-11-04T07:40:09.164Z'), completedAt: new Date('2026-11-04T20:00:54.795Z'),
        whatWeHave: null, sessionReport: null, turns: TURNS,
        participant: { partyType: 'PARTICIPANT', nameGiven: null, roleAsDescribed: null, user: { firstName: 'Lerato', lastName: 'Nkosi', jobTitle: null } },
        ground: { label: 'Depot move to Ledgerline', initiator: { firstName: 'Baraka', lastName: 'Mwangi' } },
      })),
      findMany: jest.fn(async () => []),
      update: jest.fn(async (x: any) => { stored = x.data.sessionReport; return {}; }),
    },
  };
  const a = await assessTheConversation({ prisma, anthropic: { extract: jest.fn(async (_s: string, _h: any[], tool?: any) => (tool?.name === 'record_what_is_said_against_the_lead' ? { aboutTheLead: [] } : THE_MODELS_ANSWER)) as any }, prompts: null }, 'c-lerato', { howItEnded: 'closed by the clock', closedAt: new Date('2026-11-10T03:00:00Z') });
  expect(stored).toBeTruthy();
  return a!;
}

/* The record's writer, on Lerato's check-in, with the assessment just made. */
async function theRecordFrom(a: TheAssessment) {
  const lines: any[] = [];
  const prisma: any = new Proxy({
    conversationTurn: {
      findMany: jest.fn(async () => TURNS.filter((t) => t.role === 'PERSON')),
      findFirst: jest.fn(async () => ({ createdAt: new Date(DAY_1) })),
    },
    groundParticipant: { findMany: jest.fn(async () => [{ nameGiven: null, user: { firstName: 'Lerato', lastName: 'Nkosi' } }]) },
    checkIn: { findUnique: jest.fn(async () => ({ sessionReport: a, startedAt: new Date(DAY_1) })), findMany: jest.fn(async () => []) },
    recordEntry: {
      findMany: jest.fn(async () => []),
      createMany: jest.fn(async (x: any) => { lines.push(...x.data.map((d: any, i: number) => ({ id: `line-${i}`, ...d }))); return { count: x.data.length }; }),
    },
  }, {
    get(target: any, prop: string) {
      if (!(prop in target) && typeof prop === 'string' && !prop.startsWith('$') && prop !== 'then') {
        target[prop] = { findMany: jest.fn(async () => []), findFirst: jest.fn(async () => null), findUnique: jest.fn(async () => null), count: jest.fn(async () => 0), update: jest.fn(async (x: any) => x), updateMany: jest.fn(async () => ({ count: 0 })), createMany: jest.fn(async () => ({ count: 0 })) };
      }
      return target[prop];
    },
  });
  const svc: any = new ConversationService(prisma, {} as any, {} as any, {} as any, { emit: jest.fn() } as any, {} as any, {} as any, {} as any, { emit: jest.fn(() => Promise.resolve()) } as any, {} as any);
  await svc.writeTheRecordFromTheAssessment({ id: 'c-lerato', participantId: 'p-lerato', groundId: 'g-stock' }, a);
  return lines;
}

/* The board's reading of the done line into the Kisumu count item, as the item reader does after the close (board.listener.ts). */
async function theItemFrom(line: any) {
  const items: any[] = [];
  const prisma: any = {
    ground: { findUnique: jest.fn(async () => ({ id: 'g-stock', organizationId: 'org-msingi', kindOfWork: "an office's open items", workStages: null, brief: null, whatACompleteAnswerHolds: null, participants: [{ id: 'p-lerato', nameGiven: null, partyType: 'PARTICIPANT', user: { firstName: 'Lerato', lastName: 'Nkosi' } }] })), findMany: jest.fn(async () => []) },
    platformSetting: { findUnique: jest.fn(async () => null) },
    organization: { findUnique: jest.fn(async () => ({ billWord: null, timeZone: 'Africa/Nairobi' })) },
    user: { findMany: jest.fn(async () => []) },
    person: { findMany: jest.fn(async () => []) },
    recordEntry: { findMany: jest.fn(async ({ where }: any) => (where?.checkInId ? [line] : [])) },
    workItem: {
      findMany: jest.fn(async () => items.map((i) => ({ ...i }))),
      create: jest.fn(async ({ data }: any) => { const made = { id: `w-${items.length + 1}`, createdAt: new Date(), ...data }; items.push(made); return made; }),
      update: jest.fn(async ({ where, data }: any) => Object.assign(items.find((i) => i.id === where.id), data)),
    },
    itemEvidence: { findMany: jest.fn(async () => []) },
  };
  const extract = jest.fn(async () => ({ records: [{ lineId: line.id, kind: 'office item', name: 'Kisumu stock count', stage: 'Done' }] }));
  await (new BoardListener(prisma, { extract } as any) as any).readTheRecordsFrom({ groundId: 'g-stock', checkInId: 'c-lerato' });
  return { items, asked: String((extract.mock.calls[0] as any)?.[1]?.[0]?.content ?? '') };
}

/* What the risk writer is handed on the morning of 10 November, from the lines written. */
async function whatTheRiskWriterIsHanded(lines: any[]) {
  const prisma: any = new Proxy({
    ground: { findUnique: async () => ({ id: 'g-stock', label: 'Depot move to Ledgerline', organizationId: 'org-msingi', initiatorId: 'u-baraka', brief: 'Move all four depots to Ledgerline.', whatACompleteAnswerHolds: null, whoSeesTargets: 'THEIR_OWN', participants: [
      { id: 'p-baraka', userId: 'u-baraka', nameGiven: null, leftAt: null, managingOnly: true, user: { firstName: 'Baraka' } },
      { id: 'p-lerato', userId: 'u-lerato', nameGiven: null, leftAt: null, managingOnly: false, user: { firstName: 'Lerato' } },
    ] }) },
    workItem: { findMany: async () => [{ id: 'i-kisumu', kind: 'depot task', name: 'Kisumu count', stage: 'Done', dueAt: null, ownerParticipantId: 'p-lerato', fields: {} }] },
    recordEntry: { findMany: async () => lines.map((l) => ({ ...l, disputedAt: null, checkIn: { completedAt: new Date('2026-11-04T20:00:54.795Z') } })) },
    organization: { findUnique: async () => ({ timeZone: 'Africa/Nairobi' }) },
  } as Record<string, any>, {
    get: (t, model: string) => t[model] ?? new Proxy({}, { get: (_x, method: string) => async () => (/^findMany|groupBy/.test(method) ? [] : /count/.test(method) ? 0 : null) }),
  });
  return (await whatTheRiskWriterReads({ prisma, anthropic: null, history: async () => null }, 'g-stock', new Date('2026-11-10T03:00:00Z')))!.content;
}

describe('a line said after a check-in was opened again reads the day of its own message', () => {
  it('the assessment knows which message the done words are in, though the model said they came from both', async () => {
    const a = await theAssessment();
    const open = a.stillOpen.find((i) => i.words === DONE)!;
    expect(open.from).toEqual([1, 2]);
    expect(open.saidIn).toEqual([2]);
    expect(whenItWasSaid(a, open, null)).toBe(DAY_6);
    /* Her plan stays on day 1. */
    expect(whenItWasSaid(a, a.workUpdates.find((i) => i.words === PLAN), null)).toBe(DAY_1);
  });

  it('the record holds the done line on 9 November and the plan on 4 November', async () => {
    const lines = await theRecordFrom(await theAssessment());
    const done = lines.find((l) => l.text === DONE);
    const plan = lines.find((l) => l.text === PLAN);
    expect(done.createdAt.toISOString()).toBe(DAY_6);
    expect(plan.createdAt.toISOString()).toBe(DAY_1);
    expect(inNairobi(() => theDaySaid(whenALineWasSaid(done)))).toBe('9 November');
  });

  it("the Kisumu count item is put at Done on 9 November, and the item reader is told she said it that day", async () => {
    const lines = await theRecordFrom(await theAssessment());
    const done = lines.find((l) => l.text === DONE);
    const { items, asked } = await inNairobi(() => theItemFrom(done));
    expect(asked).toContain(`[${done.id}] On 2026-11-09, Lerato Nkosi said: ${DONE}`);
    expect(items).toHaveLength(1);
    expect(items[0].createdAt.toISOString()).toBe(DAY_6);
    const stages = theStagesKept(items[0].fields);
    expect(stages.length).toBeGreaterThan(0);
    for (const s of stages) expect(inNairobi(() => theDaySaid(s.on))).toBe('9 November');
  });

  /* Changed 24 December 2026 (one-source plan, step 4, part 1): what people said is handed in the account's JSON, each line with its day. */
  it("the risk writer is handed her done line on 9 November", async () => {
    const lines = await theRecordFrom(await theAssessment());
    const content = await whatTheRiskWriterIsHanded(lines);
    const said = JSON.parse(content.split('\n').find((l) => l.startsWith('{"items"'))!).said;
    expect(said).toContainEqual(expect.objectContaining({ by: '[p-lerato] Lerato', on: 'Monday 9 November', said: DONE }));
    expect(said).toContainEqual(expect.objectContaining({ by: '[p-lerato] Lerato', on: 'Wednesday 4 November', said: PLAN }));
    expect(said).not.toContainEqual(expect.objectContaining({ on: 'Wednesday 4 November', said: DONE }));
  });
});
