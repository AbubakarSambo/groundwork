import { readFileSync } from 'fs';
import { join } from 'path';
import { ConversationService } from './conversation.service';
import { assessTheConversation } from './assess-the-conversation';
import { theFactsIn, aFactAsALine } from './the-facts-on-record';
import { BoardListener } from '../board/board.listener';
import { theStagesKept } from '../board/a-deals-stages-are-kept';
import { aDaySaidInFull } from '../board/a-day-said-in-full';
import { theDaySaid, whenALineWasSaid } from '../reports/an-item-and-its-history';
import { inTheOrganisationsDay } from '../../common/the-organisations-own-day';

/**
 * A LINE SAID AFTER A CHECK-IN WAS OPENED AGAIN IS DATED BY THE MESSAGE ITS WORDS ARE IN (Msingi round 7, R7-1; findings U13 and N9).
 *
 * Lerato's stock check-in closed on Wednesday 4 November after her one answer, "Kisumu count is planned for Saturday 7th, all hands."
 * On Monday 9 November she wrote "Kisumu stock count done and loaded into Ledgerline on Saturday. Going live today.", which went into
 * the same check-in, opened again, and it closed again on 10 November. The line was stored at 4 November 07:40, the moment of her
 * plan, and Baraka read on the Team boards "On 4 November, Lerato Nkosi reported ... that the count was done". The read had named her
 * plan as well as her 9 November message for the done (or a shorter reading of the plan sat inside the done line), and the earliest
 * moment was taken. Played here with the real pack messages and read in Nairobi, as Baraka reads them.
 */
const PACK = JSON.parse(readFileSync(join(__dirname, '../../../../tests/second-org/pack/manifest.json'), 'utf8'));
const theEvent = (id: string) => (PACK.events ?? PACK).find((e: any) => e.id === id);
const PLAN = theEvent('w01-stock-03');
const DONE = theEvent('w02-stock-01');
const DONE_WORDS = 'Kisumu stock count done and loaded into Ledgerline on Saturday.';
const PLAN_WORDS = 'Kisumu count is planned for Saturday 7th, all hands.';
const NINE_NOVEMBER = '2026-11-09T05:30:00.000Z';
const CLOSED_AGAIN = new Date('2026-11-10T08:18:00Z');
const inNairobi = <T>(work: () => T): T => inTheOrganisationsDay('Africa/Nairobi', work);

/* Her check-in's turns as they are stored: her 4 November answer, the close, then her 9 November message in the same check-in. */
const TURNS = [
  { id: 't0', role: 'AI', content: 'How is the stock system going at your depots this week?', createdAt: new Date('2026-11-04T07:30:00Z') },
  { id: 't1', role: 'PERSON', content: PLAN.text, createdAt: new Date(PLAN.at) },
  { id: 't2', role: 'AI', content: 'Thank you, Lerato. That is everything for this week.', createdAt: new Date('2026-11-04T07:41:00Z') },
  { id: 't3', role: 'PERSON', content: DONE.text, createdAt: new Date(DONE.at) },
  { id: 't4', role: 'AI', content: 'Thank you. What happens next?', createdAt: new Date('2026-11-09T05:31:00Z') },
];

/* Lerato's check-in read again at its second close, with what the model answered. */
async function theAssessmentAtTheSecondClose(read: object) {
  const prisma: any = {
    checkIn: {
      findUnique: jest.fn(async () => ({
        id: 'c-lerato', groundId: 'g-stock', participantId: 'p-lerato', sessionNumber: 1,
        startedAt: new Date('2026-11-04T07:30:00Z'), completedAt: new Date('2026-11-04T07:45:00Z'), whatWeHave: null, sessionReport: null, turns: TURNS,
        participant: { partyType: 'PARTICIPANT', nameGiven: null, roleAsDescribed: null, user: { firstName: 'Lerato', lastName: 'Nkosi', jobTitle: 'Depot supervisor' } },
        ground: { label: 'The new stock system, four depots', initiator: { firstName: 'Baraka', lastName: 'Mwangi' } },
      })),
      findMany: jest.fn(async () => []),
      update: jest.fn(async () => ({})),
    },
    groundObjective: { findMany: jest.fn(async () => []) },
    groundParticipant: { findMany: jest.fn(async () => []) },
    groundCommitment: { findMany: jest.fn(async () => []) },
  };
  const answers = [{ summary: 'Lerato planned the Kisumu count for Saturday and then said it was done and loaded.', nothingToRecord: [], ...read }];
  const deps: any = {
    prisma,
    anthropic: { extract: jest.fn(async (_s: string, _h: any[], tool?: any) => (tool?.name === 'record_what_is_said_against_the_lead' ? { aboutTheLead: [] } : answers.shift() ?? null)) },
    prompts: { getActive: async () => null },
    events: { emit: () => undefined },
    logger: { log: () => undefined, warn: () => undefined },
  };
  const a = await assessTheConversation(deps, 'c-lerato', { howItEnded: 'closed by the clock', closedAt: CLOSED_AGAIN } as any);
  return a!;
}

/* The record's writer, as it runs at the second close (conversation.service.ts, writeTheRecordFromTheAssessment). */
async function theLinesWritten(a: any) {
  const lines: any[] = [];
  const prisma: any = new Proxy({
    ground: { findMany: jest.fn(async () => []), findUnique: jest.fn(async () => ({ mode: 'SHARED', scenario: 'PULSE_CHECK', organizationId: 'org-msingi', participants: [{ id: 'p-lerato', email: 'l@x.test', user: { firstName: 'Lerato', lastName: 'Nkosi' } }] })) },
    conversationTurn: {
      findMany: jest.fn(async () => TURNS.filter((t) => t.role === 'PERSON')),
      findFirst: jest.fn(async () => ({ createdAt: TURNS[1].createdAt })),
    },
    groundParticipant: { findMany: jest.fn(async () => [{ nameGiven: null, user: { firstName: 'Lerato', lastName: 'Nkosi' } }]) },
    checkIn: {
      findUnique: jest.fn(async ({ select }: any) => (select?.sessionReport ? { sessionReport: a } : { sessionNumber: 1, completedAt: CLOSED_AGAIN, startedAt: TURNS[0].createdAt, createdAt: TURNS[0].createdAt })),
      findMany: jest.fn(async () => []),
    },
    recordEntry: {
      findMany: jest.fn(async () => []),
      createMany: jest.fn(async (x: any) => { lines.push(...x.data.map((d: any, i: number) => ({ id: `line-${i}`, checkInId: 'c-lerato', ...d }))); return { count: x.data.length }; }),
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

/* The board's reading of the done line onto the Kisumu count item, which stood at Logged from her plan (board.listener.ts). */
async function theKisumuItemAfter(line: any) {
  const items: any[] = [{ id: 'w-kisumu', kind: 'office item', name: 'Kisumu stock count', stage: 'Logged', ownerParticipantId: 'p-lerato', sourceEntryId: null, createdAt: new Date(PLAN.at), fields: { _stages: [{ stage: 'Logged', on: new Date(PLAN.at).toISOString(), by: 'check-in' }] } }];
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
  const extract = jest.fn(async () => ({ records: [{ lineId: line.id, kind: 'office item', name: 'Kisumu stock count', stage: 'Done', sameAs: 'w-kisumu' }] }));
  await (new BoardListener(prisma, { extract } as any) as any).readTheRecordsFrom({ groundId: 'g-stock', checkInId: 'c-lerato' });
  return { item: items[0], asked: String((extract.mock.calls[0] as any)?.[1]?.[0]?.content ?? '') };
}

/* What Baraka reads of it: the day of the line, the line as Ask and the reports are given it, the board item's Done and its day. */
async function whatBarakaReads(a: any) {
  const lines = await theLinesWritten(a);
  const line = lines.find((l) => l.text.startsWith('Kisumu stock count done'));
  const fact = theFactsIn(a, { kind: 'the lead', judgements: false }).find((f) => f.words.startsWith('Kisumu stock count done'))!;
  const { item, asked } = await inNairobi(() => theKisumuItemAfter(line));
  const done = theStagesKept(item.fields).find((s) => s.stage === 'Done');
  return inNairobi(() => ({
    line,
    dayOfTheLine: theDaySaid(whenALineWasSaid(line)),
    toAsk: aFactAsALine(fact, (d) => aDaySaidInFull(d)),
    asked,
    doneOn: done ? theDaySaid(done.on) : null,
  }));
}

describe('a line said after a check-in was opened again is dated by the message its words are in', () => {
  it('the pack holds her plan on Wednesday 4 November and the done on Monday 9 November, in Nairobi', () => {
    expect(PLAN).toMatchObject({ from: 'lerato', at: '2026-11-04T10:40:00+03:00', text: expect.stringContaining(PLAN_WORDS) });
    expect(DONE).toMatchObject({ from: 'lerato', at: '2026-11-09T08:30:00+03:00', text: expect.stringContaining(DONE_WORDS) });
  });

  it('where the read names her plan as well as her 9 November message for the done, Baraka reads 9 November', async () => {
    const a = await theAssessmentAtTheSecondClose({
      workUpdates: [
        { words: PLAN_WORDS, from: [1] },
        { words: DONE_WORDS, from: [1, 2] },
        { words: 'Going live today.', from: [2] },
      ],
    });
    const read = await whatBarakaReads(a);
    expect(read.line.createdAt.toISOString()).toBe(NINE_NOVEMBER);
    expect(read.dayOfTheLine).toBe('9 November');
    expect(read.toAsk).toBe('- Monday 9 November, Lerato Nkosi said, work updates, their word: Kisumu stock count done and loaded into Ledgerline on Saturday.');
    expect(read.asked).toContain(`[${read.line.id}] On 2026-11-09, Lerato Nkosi said: ${DONE_WORDS}`);
    expect(read.doneOn).toBe('9 November');
  });

  it('where her plan is read only as its day, "Saturday", which sits inside the done line, the line keeps the day of its own words, 9 November', async () => {
    const a = await theAssessmentAtTheSecondClose({
      workUpdates: [
        { words: DONE_WORDS, from: [2] },
        { words: 'Going live today.', from: [2] },
      ],
      dates: [{ words: 'Saturday', from: [1], when: 'Saturday 7th', what: 'the Kisumu count' }],
    });
    const read = await whatBarakaReads(a);
    expect(read.line.createdAt.toISOString()).toBe(NINE_NOVEMBER);
    expect(read.dayOfTheLine).toBe('9 November');
    expect(read.asked).toContain(`On 2026-11-09, Lerato Nkosi said: ${DONE_WORDS}`);
    expect(read.doneOn).toBe('9 November');
  });

  it('her plan is still dated 4 November, the day she said it', async () => {
    const a = await theAssessmentAtTheSecondClose({ workUpdates: [{ words: PLAN_WORDS, from: [1] }, { words: DONE_WORDS, from: [1, 2] }] });
    const lines = await theLinesWritten(a);
    const plan = lines.find((l) => l.text === PLAN_WORDS);
    expect(inNairobi(() => theDaySaid(whenALineWasSaid(plan)))).toBe('4 November');
  });

  it('words that are in none of the messages it came from are dated by the earliest of them, as before', async () => {
    const a = await theAssessmentAtTheSecondClose({ workUpdates: [{ words: 'The Kisumu count went ahead as planned.', from: [1, 2] }] });
    const lines = await theLinesWritten(a);
    expect(lines[0].createdAt.toISOString()).toBe(new Date(PLAN.at).toISOString());
  });
});
