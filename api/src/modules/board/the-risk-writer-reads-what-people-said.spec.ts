import { readFileSync } from 'fs';
import { join } from 'path';
import { whatTheRiskWriterReads, onlyTheRisksThatHold, THE_RISK_WRITER_PROMPT, THE_RISK_WRITER_SCHEMA, THE_TEAM_SENTENCE_PROMPT } from './the-risk-writer';
import { onlyRecordsTheLinesSay } from './the-kind-of-work';

/**
 * THE RISK WRITER READS WHAT PEOPLE SAID, ON EVERY RUN (Msingi round 6, U1, U2, U10; issues R5-9, R6-3, R6-6).
 *
 * Baraka's morning WhatsApp on 10 and 11 November said "Kisumu count missed its due date of 7 November" and "Kisumu missed its due date of
 * 9 November ... Tobi is the one to act", after Lerato said on 9 November the count was done and loaded and Tobi said on 11 November
 * "Kisumu live 9 Nov". Tobi's own email said "One risk needs acting on by Monday 23 November", after he moved the Mombasa cutover to
 * 4 December. The writer read each item's row (Logged, due 7 November, nothing filed) and only on a run straight after somebody spoke ever
 * saw their words; the morning run never did.
 *
 * These play the pack's own lines (tests/second-org/pack/manifest.json, w02-stock-01, 04, 05 and 06) on the record of the stock check-in,
 * and check what the model is handed on the morning of 12 November, with nothing just said: Lerato's and Tobi's words with their days, the
 * stage with no row day, and both sentences read what was said.
 *
 * Changed 24 December 2026 (one-source plan, step 4, part 1). The writer reads the account as JSON: each item's facts and what people said
 * are its fields, so these read the fields rather than the writer's own lines. How a stage is known is the account's `known`, so the
 * prompts' sentences "What people said is the record" and "A thing somebody said is done ... is said and not yet proven" are gone.
 */

const PACK = JSON.parse(readFileSync(join(__dirname, '../../../../tests/second-org/pack/manifest.json'), 'utf8'));
const event = (id: string) => PACK.events.find((e: any) => e.id === id);
const words = (id: string) => String(event(id).text).replace(/\s+/g, ' ').trim();

const BARAKA = 'u-baraka';
const PEOPLE = [
  { id: 'p-baraka', userId: BARAKA, nameGiven: null, leftAt: null, managingOnly: true, user: { firstName: 'Baraka' } },
  { id: 'p-lerato', userId: 'u-lerato', nameGiven: null, leftAt: null, managingOnly: false, user: { firstName: 'Lerato' } },
  { id: 'p-tobi', userId: 'u-tobi', nameGiven: null, leftAt: null, managingOnly: false, user: { firstName: 'Tobi' } },
  { id: 'p-imani', userId: 'u-imani', nameGiven: null, leftAt: null, managingOnly: false, user: { firstName: 'Imani' } },
];
const who: Record<string, string> = { lerato: 'p-lerato', tobi: 'p-tobi', imani: 'p-imani' };

/* The lines on record, each on the day it was said, as the pack plays them. */
const LINES = ['w02-stock-01', 'w02-stock-04', 'w02-stock-05', 'w02-stock-06'].map((id) => ({
  participantId: who[event(id).from], text: event(id).text, type: 'PROGRESS', aboutParticipantId: null, standing: null, disputedAt: null,
  createdAt: new Date(event(id).at), checkIn: { completedAt: new Date('2026-11-13T15:00:00Z') },
}));
/* And two the writer must never be handed: a line Baraka said about Tobi, which only he and Tobi read, and a line since disputed. */
const NOT_GIVEN = [
  { participantId: 'p-baraka', text: 'Tobi has been slow on every depot so far.', type: 'PROGRESS', aboutParticipantId: 'p-tobi', standing: null, disputedAt: null, createdAt: new Date('2026-11-10T07:00:00Z'), checkIn: null },
  { participantId: 'p-imani', text: 'Mombasa went live on 1 November.', type: 'PROGRESS', aboutParticipantId: null, standing: null, disputedAt: new Date('2026-11-11T16:00:00Z'), createdAt: new Date('2026-11-11T15:30:00Z'), checkIn: null },
];

/* The two items as the run kept them: the Kisumu count still Logged and due 7 November with nothing filed, and the Mombasa cutover due 23 November. */
const ITEMS = [
  {
    id: 'i-kisumu', kind: 'depot task', name: 'Kisumu count', stage: 'Logged', dueAt: new Date('2026-11-07T00:00:00Z'), ownerParticipantId: 'p-lerato',
    fields: { Depot: 'Kisumu', _stages: [{ stage: 'Planned', on: '2026-11-04T20:01:00.000Z', by: 'check-in' }, { stage: 'Logged', on: '2026-11-10T09:00:00.000Z', by: 'check-in' }] },
  },
  {
    id: 'i-mombasa', kind: 'depot task', name: 'Mombasa cutover', stage: 'Planned', dueAt: new Date('2026-11-23T00:00:00Z'), ownerParticipantId: 'p-tobi',
    fields: { Depot: 'Mombasa', Scanners: 'at the port' },
  },
];

function theStockCheckIn() {
  const asked: any[] = [];
  const tables: Record<string, any> = {
    ground: {
      findUnique: async () => ({ id: 'g-stock', label: 'Ledgerline stock system move', organizationId: 'org-msingi', initiatorId: BARAKA, brief: 'Move all four depots to Ledgerline.', whatACompleteAnswerHolds: null, whoSeesTargets: 'THEIR_OWN', participants: PEOPLE }),
    },
    workItem: { findMany: async () => ITEMS },
    recordEntry: {
      findMany: async (q: any) => {
        asked.push(q);
        return [...LINES, ...NOT_GIVEN].filter((r) => !(q?.where?.disputedAt === null && r.disputedAt));
      },
    },
    organization: { findUnique: async () => ({ timeZone: 'Africa/Nairobi' }) },
  };
  const prisma: any = new Proxy(tables, {
    get: (t, model: string) => t[model] ?? new Proxy({}, { get: (_x, method: string) => async () => (/^findMany|groupBy/.test(method) ? [] : /count/.test(method) ? 0 : null) }),
  });
  return { prisma, asked };
}

const THE_MORNING = new Date('2026-11-12T03:00:00Z');
/** The account the writer was handed, as JSON on one line. */
const theAccountGiven = (content: string) => JSON.parse(content.split('\n').find((l) => l.startsWith('{"items"'))!);
const anItemGiven = (content: string, id: string) => theAccountGiven(content).items.find((i: any) => i.id === id);
const theLineGiven = (by: string, on: string, said: string) => expect.objectContaining({ by, on, said });

describe('the risk writer reads what people said, on the morning run too (U1, U2, U10)', () => {
  it('hands the model Lerato\'s and Tobi\'s words, each with the day they said it, with nothing just said', async () => {
    const { prisma } = theStockCheckIn();
    const reading = (await whatTheRiskWriterReads({ prisma, anthropic: null, history: async () => null }, 'g-stock', THE_MORNING))!;
    const said = theAccountGiven(reading.content).said;
    expect(said).toContainEqual(theLineGiven('[p-lerato] Lerato', 'Monday 9 November', words('w02-stock-01')));
    expect(said).toContainEqual(theLineGiven('[p-tobi] Tobi', 'Wednesday 11 November', words('w02-stock-04')));
    expect(said).toContainEqual(theLineGiven('[p-lerato] Lerato', 'Wednesday 11 November', words('w02-stock-05')));
    expect(said).toContainEqual(theLineGiven('[p-imani] Imani', 'Wednesday 11 November', words('w02-stock-06')));
    /* Oldest first. */
    expect(said.findIndex((l: any) => l.said === words('w02-stock-01'))).toBeLessThan(said.findIndex((l: any) => l.said === words('w02-stock-04')));
    expect(reading.content).toContain('cutover moves to 4 Dec');
    expect(reading.content).not.toContain('JUST SAID IN A CHECK-IN');
  });

  it('never hands it a line about one person, or a line since disputed', async () => {
    const { prisma, asked } = theStockCheckIn();
    const reading = (await whatTheRiskWriterReads({ prisma, anthropic: null, history: async () => null }, 'g-stock', THE_MORNING))!;
    expect(reading.content).not.toContain('slow on every depot');
    expect(reading.content).not.toContain('Mombasa went live on 1 November');
    /* The account's one read of the lines leaves out a line since disputed. */
    expect(asked.some((q) => q?.where?.participant?.groundId === 'g-stock' && q.where.disputedAt === null)).toBe(true);
  });

  it('gives each item where it stands and where it stood before, with no row day, and its due day', async () => {
    const { prisma } = theStockCheckIn();
    const reading = (await whatTheRiskWriterReads({ prisma, anthropic: null, history: async () => null }, 'g-stock', THE_MORNING))!;
    const kisumu = anItemGiven(reading.content, 'i-kisumu');
    /* Changed 27 December 2026, here and in the due days below: this file could not load without its pack, so it missed two changes of
       wording the rest of the suite already holds. An item stands "on record", and its due day names it (account/the-account.ts). */
    expect(kisumu).toMatchObject({ name: 'Kisumu count', kind: 'depot task', stands: "on record, and nobody has said since that it has moved, with nothing filed that shows it yet", stoodBefore: ['last said to be planned'], owner: '[p-lerato] Lerato', due: 'Kisumu count was due on Saturday 7 November, which has passed' });
    expect(JSON.stringify(kisumu)).not.toMatch(/Tuesday 10 November|2026-11-10|2026-11-04/);
    expect(anItemGiven(reading.content, 'i-mombasa').due).toBe('Mombasa cutover is due on Monday 23 November');
    /* Every day in words, never in figures, so none is copied in figures into what Baraka reads (R7-9). Today's own line keeps its figures for the code. */
    expect(reading.content.split('\n').filter((l) => !l.startsWith('TODAY:')).join('\n')).not.toMatch(/\b\d{4}-\d{2}-\d{2}\b/);
  });

  it('tells the model both sentences read what was said, and the team\'s never quotes anybody or says who said what (R7-b)', () => {
    /* Changed 22 December 2026 (fix plan 18, X4): a moved day is moved on the item, whose due day is the one given; the writer never moves one itself. */
    expect(THE_TEAM_SENTENCE_PROMPT).toContain('The day each item is due is the one given with it: never work out, move or add a due day yourself.');
    /* Changed 6 December 2026 (round 8, group E review): the team's sentence has its own prompt, which carries this rule. */
    expect(THE_TEAM_SENTENCE_PROMPT).toContain('Never quote anybody and never say who said what.');
    expect(THE_RISK_WRITER_PROMPT).not.toContain('Use what people said only to write says_to_the_lead');
  });

  it('tells the model how a stage is known, from the account, and that a moved day replaces the old one', () => {
    /* Changed 24 December 2026 (one-source plan, step 4): "their word" is the account's `known`, never a sentence of the prompt's own. */
    expect(THE_RISK_WRITER_PROMPT).not.toContain('What people said is the record.');
    /* Changed in recording 13, F4: the writer is handed where an item stands and what that rests on as the one sentence the stands fact is said in, with no `known` label beside it (the writer pasted "as shown by a file" into Ngozi's message). */
    expect(THE_RISK_WRITER_PROMPT).toContain('where it stands and what shows it, in one sentence: as somebody said, with what is filed');
    /* Changed 22 December 2026 (fix plan 18, X4): the moved day is the item's own due day, handed as its one date. */
    expect(THE_RISK_WRITER_PROMPT).toContain('That is its only due day, whatever its details, the words it came from or a weekday say');
    expect(THE_RISK_WRITER_PROMPT).toContain('an item whose risk is over with nothing more to lose, have none');
    expect(THE_TEAM_SENTENCE_PROMPT).toContain('Never quote anybody and never say who said what.');
  });

  it('keeps the newest lines on a big check-in, oldest first', async () => {
    const { prisma } = theStockCheckIn();
    const many = Array.from({ length: 300 }, (_, n) => ({ participantId: 'p-lerato', text: `Line ${n} ${'x'.repeat(100)}`, type: 'PROGRESS', aboutParticipantId: null, standing: null, disputedAt: null, createdAt: new Date(Date.UTC(2026, 10, 1, 0, n)), checkIn: null }));
    prisma.recordEntry.findMany = async () => many.slice(-200).reverse();
    const reading = (await whatTheRiskWriterReads({ prisma, anthropic: null, history: async () => null }, 'g-stock', THE_MORNING))!;
    const given = theAccountGiven(reading.content).said.map((l: any) => l.said as string);
    expect(given.some((l: string) => l.startsWith('Line 299 '))).toBe(true);
    expect(given.some((l: string) => l.startsWith('Line 100 '))).toBe(false);
    expect(given.findIndex((l: string) => l.startsWith('Line 298 '))).toBeLessThan(given.findIndex((l: string) => l.startsWith('Line 299 ')));
    /* The words given come to about 15,000 characters at most, however many lines there are. */
    expect(given.join('').length).toBeLessThanOrEqual(15_000);
    expect(given.length).toBeLessThan(200);
  });
});

/*
 * A MOVED DAY IS IN THE ITEM'S OWN FACTS (reviewer, fix A: "says_to_the_team uses the item's own facts alone", so could Tobi's team
 * sentence still say 23 November?). It cannot: the item reader moves the item's due day when somebody says it moved, and the risk writer
 * runs after it (board.listener: the items are written, then afterTheRecordChanged). The reading below is the real model's, three runs on
 * 5 December 2026 of the records prompt with Tobi's week-2 email and the Mombasa cutover on record due 2026-11-23; all three gave the same.
 */
describe("a day somebody moved is the item's own due day, so the team's sentence carries it without anybody's words", () => {
  const THE_MODELS_READING = { records: [
    { stage: 'Done', lineId: 'l2', sameAs: 'w-kisumu', thing: 'Kisumu go-live', name: 'Kisumu', kind: 'office item' },
    { stage: 'Waiting on someone else', lineId: 'l2', sameAs: 'w-mombasa', thing: 'Mombasa cutover', due: '2026-12-04', kind: 'office item', name: 'Mombasa' },
  ] };

  it("the item reader takes Tobi's line as the Mombasa cutover's new due day, 4 December", () => {
    const kept = onlyRecordsTheLinesSay("an office's open items", THE_MODELS_READING.records,
      [{ id: 'l2', participantId: 'p-tobi', text: event('w02-stock-04').text, createdAt: new Date(event('w02-stock-04').at) }], null,
      [{ id: 'p-tobi', firstName: 'Tobi' }], [], [{ id: 'w-mombasa', kind: 'office item', name: 'Mombasa cutover' }, { id: 'w-kisumu', kind: 'office item', name: 'Kisumu go-live' }]);
    const mombasa = kept.find((r) => r.sameAs === 'w-mombasa')!;
    expect(mombasa.dueAt!.toISOString().slice(0, 10)).toBe('2026-12-04');
  });

  it('the risk writer then reads the cutover due 4 December, and the team\'s facts hold none of Tobi\'s words', async () => {
    const moved = ITEMS.map((i) => (i.id === 'i-mombasa' ? { ...i, dueAt: new Date('2026-12-04T00:00:00Z') } : i));
    const { prisma } = theStockCheckIn();
    (prisma as any).workItem.findMany = async () => moved;
    const reading = (await whatTheRiskWriterReads({ prisma, anthropic: null, history: async () => null }, 'g-stock', THE_MORNING))!;
    const mombasa = anItemGiven(reading.content, 'i-mombasa');
    expect(mombasa.due).toBe('Mombasa cutover is due on Friday 4 December');
    expect(JSON.stringify(mombasa)).not.toContain('23 November');
  });

  it('the prompt says neither sentence gives a day somebody moved, and its example is not the test\'s own line', () => {
    /* Changed 22 December 2026 (fix plan 18, X4): the day somebody moved is on the item (as above), and the writer never works out a due day itself. */
    expect(THE_RISK_WRITER_PROMPT).toContain('never work out, move or add a due day yourself');
    expect(THE_RISK_WRITER_PROMPT).not.toMatch(/cutover|4 December|Mombasa/);
  });
});

/*
 * MSINGI ROUND 7, R7-2 AND R7-3. The morning of 6 November, before any depot count, and of 13 November, after Kito's photo.
 *
 * R7-3: Imani's item was kept as "variance report template, Waiting on someone else", with no day, from her line of 4 November, and her
 * line soon fell out of the newest lines the writer is given. Baraka was told on 6, 7, 8, 10 and 11 November that it needed him today.
 * Now the item carries her own words and their day, and the prompt says a promise tied to something that must happen first is not due
 * before it, and one with no day has no deadline.
 *
 * R7-2: Kito's temperature log photo, once filed on the cold room (documents/proof-sent-before-its-deal.spec.ts), is read on its item.
 */
describe('Msingi round 7: what was promised and when, and what is filed, as the risk writer reads them', () => {
  const imani = event('w01-stock-05');
  const kito = event('w02-stock-02');
  const promise = { id: 'l-imani', participantId: 'p-imani', text: imani.text, type: 'COMMITMENT', aboutParticipantId: null, standing: null, disputedAt: null, createdAt: new Date(imani.at), checkIn: { completedAt: new Date(imani.at) } };
  const warm = { id: 'l-kito', participantId: 'p-kito', text: kito.text, type: 'PROGRESS', aboutParticipantId: null, standing: null, disputedAt: null, createdAt: new Date(kito.at), checkIn: { completedAt: new Date(kito.at) } };
  const TEMPLATE = { id: 'i-template', kind: 'office item', name: 'variance report template', stage: 'Waiting on someone else', dueAt: null, ownerParticipantId: 'p-imani', sourceEntryId: 'l-imani', fields: { 'What is asked': 'Run after each depot count, Nakuru first' } };
  const COLD = { id: 'i-cold', kind: 'office item', name: 'Cold room', stage: 'Logged', dueAt: null, ownerParticipantId: 'p-kito', sourceEntryId: 'l-kito', fields: { 'Amount at stake': 'About 2.3m' } };
  const withKito = [...PEOPLE, { id: 'p-kito', userId: 'u-kito', nameGiven: null, leftAt: null, managingOnly: false, user: { firstName: 'Kito' } }];

  const theCheckIn = (items: any[], lines: any[], evidence: any[] = []) => {
    const { prisma } = theStockCheckIn();
    prisma.ground.findUnique = async () => ({ id: 'g-stock', label: 'Ledgerline stock system move', organizationId: 'org-msingi', initiatorId: BARAKA, brief: 'Move all four depots to Ledgerline.', whatACompleteAnswerHolds: null, whoSeesTargets: 'THEIR_OWN', participants: withKito });
    prisma.workItem.findMany = async () => items;
    /* The account reads every line, so the line an item came from is on it however old it is (its `cameFrom`). */
    prisma.recordEntry.findMany = async (q: any) => (q?.where?.id?.in ? lines.filter((l) => q.where.id.in.includes(l.id)) : lines);
    (prisma as any).itemEvidence = { findMany: async () => evidence };
    return prisma;
  };

  it("hands the model Imani's promise in her words, with its day and what it waits for, though it is not among the newest lines", async () => {
    const prisma = theCheckIn([TEMPLATE], [promise]);
    const reading = (await whatTheRiskWriterReads({ prisma, anthropic: null, history: async () => null }, 'g-stock', new Date('2026-11-06T03:00:00Z')))!;
    const template = anItemGiven(reading.content, 'i-template');
    expect(template.cameFrom).toMatchObject({ by: '[p-imani] Imani', on: 'Wednesday 4 November', said: words('w01-stock-05') });
    /* Changed 22 December 2026 (fix plan 18, X4): an item with no day says so, so the writer never gives it one. */
    expect(template.due).toBe('Variance report template has no due day');
  });

  it('never hands it the words of a line since disputed, or one about one person', async () => {
    const prisma = theCheckIn([TEMPLATE], [{ ...promise, aboutParticipantId: 'p-tobi' }]);
    const reading = (await whatTheRiskWriterReads({ prisma, anthropic: null, history: async () => null }, 'g-stock', new Date('2026-11-06T03:00:00Z')))!;
    expect(anItemGiven(reading.content, 'i-template').cameFrom).toBeNull();
    expect(reading.content).not.toContain(words('w01-stock-05'));
  });

  it('tells the model a promise tied to something that must happen first is not due before it, and one with no day has no deadline', () => {
    /* Changed 22 December 2026 (fix plan 18, X4): the day is the item's one due day, so "nobody gave a day" is an item with none. */
    expect(THE_RISK_WRITER_PROMPT).toContain('An item that says it has no due day has no deadline: it is never late or overdue');
    expect(THE_RISK_WRITER_PROMPT).toContain('so it carries no risk of being late');
    expect(THE_RISK_WRITER_PROMPT).toContain('the wait can be a risk like any other');
    expect(THE_RISK_WRITER_PROMPT).toContain('it is not due before somebody has said that very thing has happened and the time the work needs after it has passed');
    expect(THE_RISK_WRITER_PROMPT).toContain('Never make up a day for a promise');
    /* Its examples are not the test's own words. */
    expect(THE_RISK_WRITER_PROMPT).not.toMatch(/depot count|variance|Nakuru/);
  });

  it('reads the cold room with the temperature log photo filed on it, never "Nothing is filed on it"', async () => {
    const prisma = theCheckIn([COLD], [warm], [{ workItemId: 'i-cold', readAs: 'A temperature log', countsAs: null }]);
    const reading = (await whatTheRiskWriterReads({ prisma, anthropic: null, history: async () => null }, 'g-stock', new Date('2026-11-13T03:00:00Z')))!;
    const cold = anItemGiven(reading.content, 'i-cold');
    expect(cold.files.map((f: any) => f.name)).toEqual(['the temperature log']);
    expect(cold.cameFrom).toMatchObject({ by: '[p-kito] Kito', on: 'Wednesday 11 November' });
  });
});

/*
 * R7-3, WHAT IS KEPT (reviewer, 6 December 2026). A first version asked the model whether an item was "a promise nobody gave a day" and
 * dropped every risk on it in code where it said yes. That was a fixed rule that could drop real risks: Kisumu went live on 9 November, but
 * the Kisumu report still waits for the count file, with Lerato to act. The model decides from the words each item came from; code drops
 * nothing for it.
 */
describe('the risk writer decides by reading, and code drops no risk for being a promise (R7-3)', () => {
  const reading = { itemIds: new Set(['i-kisumu-report', 'i-scanners']), people: new Set(['p-imani', 'p-lerato']), rules: new Map() };
  const KISUMU = {
    item: 'i-kisumu-report', latest_useful_date: '2026-11-14', rests_on: 'record', who_acts: 'p-lerato',
    says_to_the_lead: 'The Kisumu report is still waiting for the count file from Lerato, though Kisumu went live on 9 November.',
    says_to_the_team: 'The Kisumu report is still waiting for the count file.',
  };

  it('keeps the Kisumu count-file risk the model wrote, on an item nobody gave a day', () => {
    const kept = onlyTheRisksThatHold([KISUMU as any], reading as any, new Date('2026-11-13T03:00:00Z'));
    expect([...kept.keys()]).toEqual(['i-kisumu-report']);
  });

  it('asks the model nothing it would drop a risk for, and never says a promise tied to something stays one with no day once it happened', () => {
    const risk = (THE_RISK_WRITER_SCHEMA as any).input_schema.properties.risks.items;
    expect(Object.keys(risk.properties)).not.toContain('a_promise_nobody_gave_a_day');
    /* Changed 6 December 2026 (round 8, group E review): the team's sentence is asked for in its own call (THE_TEAM_SENTENCE_SCHEMA). */
    expect(risk.required).toEqual(['item', 'says_to_the_lead', 'latest_useful_date', 'rests_on', 'who_acts']);
    expect(THE_RISK_WRITER_PROMPT).not.toContain('even once that thing has happened');
    expect(THE_RISK_WRITER_PROMPT).not.toContain('a_promise_nobody_gave_a_day');
  });

  /* Changed 22 December 2026 (fix plan 18, X4): R9-08's map was due 20 January, and the writer took 26 January from a detail. The item's due day
     is the one date; a notice or expiry date on a filed document stays that document's own day, read for the latest useful day. */
  it('reads the item\'s one due day, never one from its details, and a notice or expiry date as the document\'s own day', () => {
    expect(THE_RISK_WRITER_PROMPT).toContain('A notice date or an expiry date in a document filed on an item is that document\'s own day, never the item\'s due day.');
    expect(THE_RISK_WRITER_PROMPT).not.toContain('A day said loosely');
  });
});

/*
 * AN ITEM READ FROM THE SET-UP OR FROM A FILE IS IN WHAT THE WRITER READS (the 21 December demo run, recording 9, F2.6 and F5.E5). The bill
 * the lead listed at set-up, and the exemption a file was read for, came from no line on record, so the one rule for which items stand took
 * each for an item whose line was taken away: the writer was never handed the sugar bill due the next day, so no risk was kept on it and
 * the morning left it out, and an office whose items all came from files had a morning with nothing to say. An item whose line really was
 * taken away is still left out.
 */
describe('an item read from the set-up or from a file stands, and one whose line was taken away does not', () => {
  it('hands the writer the set-up bill and the filed exemption, and not the item from a line taken away', async () => {
    const { prisma } = theStockCheckIn();
    (prisma as any).workItem.findMany = async () => [
      ...ITEMS,
      { id: 'i-bill', kind: 'office item', name: 'Halden licence renewal bill', stage: 'Logged', dueAt: new Date('2026-11-13T00:00:00Z'), ownerParticipantId: null, sourceEntryId: 'set-up:g-stock', fields: {} },
      { id: 'i-exemption', kind: 'office item', name: 'Halden duty exemption', stage: 'Waiting on someone else', dueAt: null, ownerParticipantId: 'p-tobi', sourceEntryId: 'doc-letter', fields: {} },
      { id: 'i-gone', kind: 'office item', name: 'A depot a later read no longer held', stage: 'Logged', dueAt: null, ownerParticipantId: 'p-tobi', sourceEntryId: 'line-taken-away', fields: {} },
    ];
    (prisma as any).groundDocument = { findMany: async (q: any) => (q?.where?.id?.in ?? []).includes('doc-letter') ? [{ id: 'doc-letter' }] : [] };
    const reading = (await whatTheRiskWriterReads({ prisma, anthropic: null, history: async () => null }, 'g-stock', THE_MORNING))!;
    expect(anItemGiven(reading.content, 'i-bill')).toMatchObject({ name: 'Halden licence renewal bill', due: 'Halden licence renewal bill is due on Friday 13 November' });
    expect(anItemGiven(reading.content, 'i-exemption')).toMatchObject({ name: 'Halden duty exemption' });
    expect(anItemGiven(reading.content, 'i-gone')).toBeUndefined();
    expect([...reading.itemIds]).toEqual(expect.arrayContaining(['i-bill', 'i-exemption']));
  });
});
