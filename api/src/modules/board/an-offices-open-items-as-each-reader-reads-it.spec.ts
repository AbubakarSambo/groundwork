import { writeFileSync } from 'fs';
import { join } from 'path';
import { GroundsService } from '../grounds/grounds.service';
import { GroundworkEvents } from '../../common/events';
import { BoardListener } from './board.listener';
import { theCollectionsBoardFor } from './the-collections-board.service';
import { theCollectionsTypeFor } from './the-collections-record';
import { theRecordsPrompt, THE_KINDS_IN_WORDS_PROMPT } from './the-kind-of-work';
import { whatTheSwitchboardServes } from './the-switchboard';
import { buildTheOfficeItemsBoard } from './an-offices-open-items';
import { whoAnItemWaitsFor } from './an-offices-steps';
import { fileTheProofOnItsItem, WHAT_THE_PROOF_IS_PROMPT } from '../documents/proof-filed-on-its-item';
import { aModelWhoseCheckFindsNothing } from '../account/the-writers-check.stand-in';

/**
 * AN OFFICE'S OPEN ITEMS, ON THE COLLECTIONS BOARD, AS EACH READER READS IT (Hafsah, 27 November 2026). Halden's Abuja office runs weekly
 * check-ins on duty exemption applications, letters and invitations from ministries, bills before the National Assembly and the cash book
 * against the bank. They had fallen to the generic update board. Read here: the kind is read from the lead's words, the finished check-ins
 * are read for their items, and the collections board serves them in the words of an item, ₦ as said, overdue from the due dates, done
 * with proof apart from done on somebody's word, and "What needs you" to the lead alone.
 */
const NOW = new Date('2026-11-27T09:00:00Z');
const at = (day: string) => new Date(`${day}T10:00:00Z`);

const PEOPLE = [
  { id: 'p-ebele', userId: 'u-ebele', nameGiven: null, partyType: 'INITIATOR', user: { firstName: 'Ebele', lastName: 'Dagogo Tamuno' } },
  { id: 'p-amina', userId: 'u-amina', nameGiven: null, partyType: 'PARTICIPANT', user: { firstName: 'Amina', lastName: 'Bello' } },
  { id: 'p-tunde', userId: 'u-tunde', nameGiven: null, partyType: 'PARTICIPANT', user: { firstName: 'Tunde', lastName: 'Okafor' } },
];

const LINES = [
  { id: 'e-5', checkInId: 'c-0', participantId: 'p-amina', createdAt: at('2026-10-20'), text: 'The FMITI phone request for our import figures is logged, and it is due on 30 October.' },
  { id: 'e-1', checkInId: 'c-1', participantId: 'p-amina', createdAt: at('2026-11-18'), text: 'IDEC-2026-030 girth gear for Halden Cement is waiting on the Ministry of Finance, and the certificate must be in by 20 November. The duty at stake is ₦45 million.' },
  { id: 'e-2', checkInId: 'c-1', participantId: 'p-tunde', createdAt: at('2026-11-18'), text: 'The MITI invitation to the Sugar Master Plan meeting is answered. I sent our letter on Monday.' },
  { id: 'e-3', checkInId: 'c-1', participantId: 'p-tunde', createdAt: at('2026-11-18'), text: 'HB. 1423 levy bill is at second reading, and the Finance Committee wants our memorandum by 10 December. Groundwork flagged it.' },
  { id: 'e-4', checkInId: 'c-1', participantId: 'p-amina', createdAt: at('2026-11-18'), text: 'The October cash-book gap of ₦2.3 million against the bank is reconciled.' },
];

/* What the model offers for each check-in's lines, under the labels the office's prompt names. */
const OFFERED: Record<string, any[]> = {
  'c-0': [{ lineId: 'e-5', kind: 'office item', name: 'FMITI phone request', stage: 'Logged', due: '2026-10-30', details: [{ label: 'From', value: 'Federal Ministry of Industry, Trade and Investment' }, { label: 'What is asked', value: 'Our import figures' }] }],
  'c-1': [
    { lineId: 'e-1', kind: 'office item', name: 'IDEC-2026-030 girth gear', stage: 'Waiting on someone else', due: '2026-11-20', details: [{ label: 'From', value: 'Ministry of Finance' }, { label: 'Business unit', value: 'Halden Cement' }, { label: 'Amount at stake', value: '₦45 million' }, { label: 'Raised by', value: 'Amina' }] },
    { lineId: 'e-2', kind: 'office item', name: 'MITI invitation', stage: 'Done', details: [{ label: 'From', value: 'Ministry of Industry, Trade and Investment' }] },
    { lineId: 'e-3', kind: 'office item', name: 'HB. 1423 levy bill', stage: 'In progress', due: '2026-12-10', details: [{ label: 'From', value: 'House of Representatives' }, { label: 'Bill number', value: 'HB. 1423' }, { label: 'Stage in the house', value: 'Second reading' }, { label: 'Committee', value: 'Finance Committee' }, { label: 'How', value: 'A memorandum' }, { label: 'Raised by', value: 'Groundwork' }] },
    { lineId: 'e-4', kind: 'office item', name: 'October cash-book gap', stage: 'Done', details: [{ label: 'Amount at stake', value: '₦2.3 million' }] },
    /* Never kept: its name is not in the words of its line. */
    { lineId: 'e-4', kind: 'office item', name: 'November bank charges', stage: 'Logged' },
  ],
};

function theOffice() {
  const ground: any = {
    id: 'g-abuja', organizationId: 'org-halden', initiatorId: 'u-ebele', scenario: 'TEAM_UPDATES',
    label: 'Abuja office, IDEC applications',
    brief: 'Each week Amina and Tunde tell me where every import duty exemption application stands: request, filed, approved, the business unit paid, certificate received. Each one has a date it must be done by.',
    kindOfWork: null, kindOfWorkSetBy: null, checkInType: null, checkInTypeConfirmedAt: null, workStages: null, participants: PEOPLE,
  };
  const items: any[] = [];
  const evidence: any[] = [];
  const prisma: any = {
    ground: {
      findUnique: jest.fn(async () => ground),
      findMany: jest.fn(async () => [ground]),
      updateMany: jest.fn(async (a: any) => { Object.assign(ground, a.data); return { count: 1 }; }),
    },
    platformSetting: { findUnique: jest.fn(async () => null) },
    organization: { findUnique: jest.fn(async () => ({ billWord: null, timeZone: 'Africa/Lagos' })) },
    checkIn: { findMany: jest.fn(async () => [{ id: 'c-0' }, { id: 'c-1' }]) },
    recordEntry: {
      /* By id too, as the account asks which lines still stand behind its items (theItemsThatStand). */
      findMany: jest.fn(async ({ where }: any) => (where?.checkInId ? LINES.filter((l) => l.checkInId === where.checkInId) : where?.id?.in ? LINES.filter((l) => where.id.in.includes(l.id)) : where?.participant ? LINES : [])),
    },
    workItem: {
      findMany: jest.fn(async ({ where }: any) => items.filter((i) => typeof where?.kind === 'string' ? i.kind === where.kind : true)),
      create: jest.fn(async ({ data }: any) => { const made = { id: `w-${items.length + 1}`, createdAt: NOW, ...data }; items.push(made); return made; }),
      update: jest.fn(async ({ where, data }: any) => Object.assign(items.find((i) => i.id === where.id), data)),
    },
    itemEvidence: { findMany: jest.fn(async ({ where }: any) => evidence.filter((e) => (!where?.countsAsProof || e.countsAsProof) && (!where?.workItemId?.in || where.workItemId.in.includes(e.workItemId)))) },
  };
  return { ground, items, evidence, prisma };
}

const EBELE = { runsIt: true, participantId: 'p-ebele' };
const AMINA = { runsIt: false, participantId: 'p-amina' };

async function theOfficeWithItsItems() {
  const o = theOffice();
  /* The kind is read from Ebele's words; a kind where there was none sends the finished check-ins to be read. */
  const emitted: any[] = [];
  const svc = new GroundsService(o.prisma, {} as any, {} as any, { emit: (name: string, e: any) => emitted.push({ name, e }) } as any, {} as any, {} as any, { extract: jest.fn(async () => ({ scenario: 'TEAM_UPDATES', confidence: 'high', kind: "an office's open items" })) } as any);
  await svc.readTheKindOfWork('g-abuja');
  const extract = jest.fn(async (_system: string, messages: any[]) => {
    const said = String(messages[0]?.content ?? '');
    return { records: said.includes('[e-5]') ? OFFERED['c-0'] : OFFERED['c-1'] };
  });
  const listener = new BoardListener(o.prisma, aModelWhoseCheckFindsNothing({ extract }) as any);
  if (emitted.some((x) => x.name === GroundworkEvents.KIND_OF_WORK_READ)) await listener.onKindOfWorkRead({ groundId: 'g-abuja' });
  /* Tunde added the letter he sent; it is filed on the MITI invitation, and it shows the invitation answered (change D: the step it shows is what it counts as). */
  o.evidence.push({ workItemId: o.items.find((i) => i.name === 'MITI invitation')?.id, readAs: 'The letter sent', countsAs: 'Done', shows: 'It shows that Halden will attend the Sugar Master Plan meeting on 15 September.', countsAsProof: true, createdAt: at('2026-11-19'), participantId: 'p-tunde' });
  return { ...o, emitted, extract };
}

describe("an office's open items is a kind, and it is the collections board", () => {
  it('the kind is described in its own words, and an office dealing with a ministry or a legislature is no longer sent to none', () => {
    expect(THE_KINDS_IN_WORDS_PROMPT).toContain('"an office\'s open items": an office tracking items it must act on by a date');
    expect(THE_KINDS_IN_WORDS_PROMPT).toContain('is not running one: it is an office\'s open items.');
    /* (b), day 01 retest 16: Kevin's carpet clean offer was read as an office's open items and its terms filed as items. */
    expect(THE_KINDS_IN_WORDS_PROMPT).toContain('An offer or an agreement with another company, whose terms the two sides set out (a price, a visit day, a term, notice), is not an office\'s open items: its terms are the two sides of the agreement.');
    /* Changed 18 December 2026: HOW_A_KIND_IS_CHOSEN was never read and is gone; how the board is chosen is HOW_THE_BOARD_IS_CHOSEN in entry/, tested in grounds/a-check-in-that-tracks-work-gets-the-closest-board.spec.ts. */
  });

  it('the reading of its lines asks for each item, its stage, its due day and its details under the office\'s labels', () => {
    const p = theRecordsPrompt("an office's open items");
    expect(p).toContain("about an office's open items, to pick out");
    expect(p).toContain('Stages, in order: Logged, In progress, Waiting on someone else, Done');
    for (const label of ['From', 'What is asked', 'Business unit', 'Amount at stake', 'Raised by', 'Bill number', 'Sponsor', 'Stage in the house', 'Committee', 'Who must respond', 'How', 'By when']) expect(p).toContain(label);
    expect(p).toContain('never changed into another currency');
  });

  it('the switchboard serves the collections board for it, set up as getting updates from the team (the situation its row implies since 27 November), and the money readers leave it alone', async () => {
    const { prisma, ground, emitted, items } = await theOfficeWithItsItems();
    expect(ground.kindOfWork).toBe("an office's open items");
    expect(emitted).toEqual([{ name: GroundworkEvents.KIND_OF_WORK_READ, e: { groundId: 'g-abuja' } }]);
    expect(await whatTheSwitchboardServes(prisma, ground)).toEqual({ type: 'office items', typeConfirmed: false, board: 'the collections board', drawnAs: "an office's open items", reports: 'short' });
    /* Not a bill or a loan: the morning, the reports and the bill writer read money types only. */
    expect(await theCollectionsTypeFor(prisma, 'g-abuja')).toBeNull();
    /* Each line's item is kept, in the line's own words; one whose name is not in its line is not. */
    expect(items.map((i) => i.name).sort()).toEqual(['FMITI phone request', 'HB. 1423 levy bill', 'IDEC-2026-030 girth gear', 'MITI invitation', 'October cash-book gap']);
    expect(items.every((i) => i.kind === 'office item')).toBe(true);
  });
});

describe("the office's board, as Ebele reads it (she runs the check-in)", () => {
  it('says each item, its owner, who sent it, its due day, where it stands and who raised it, in the words of an item, with ₦ as said', async () => {
    const { prisma } = await theOfficeWithItsItems();
    const b = (await theCollectionsBoardFor(prisma, 'g-abuja', EBELE, NOW))!;
    /* What a person reads: every served word, without the group keys the screen tones by. */
    const words = JSON.stringify(b).replace(/"group":"[a-z-]+"/g, '');
    expect(b.type).toBe('office items');
    expect(b.question).toBe('Is each item being dealt with by the day it is due, and why not where it isn’t?');
    expect(b.answer).toBe('Five items are on record. Two are done, and documents show one of them. Two are overdue. Nobody has spoken of one of them for 3 weeks.');
    expect(b.every.columns).toEqual(['Item', 'Owner', 'From', 'Due', 'Where it stands', 'Raised by']);
    expect(b.stand.groups.map((g) => `${g.label} ${g.count}`)).toEqual(['Done 2', 'Due and on track 1', 'Overdue 1', 'Waiting on someone else 0', 'Not heard from 1']);

    const row = (name: string) => b.every.rows.find((r) => r.who === name)!;
    expect(row('IDEC-2026-030 girth gear')).toMatchObject({ followsUp: 'Amina', from: 'Ministry of Finance', amount: '₦45 million', fallsDue: '20 November, 7 days ago', payment: { says: 'Waiting on someone else, and overdue', mark: 'none' }, raisedBy: 'Amina', group: 'behind-in-touch' });
    expect(row('FMITI phone request')).toMatchObject({ group: 'not-heard', fallsDue: '30 October, 28 days ago', payment: { says: 'Written down, and overdue', mark: 'none' } });
    expect(row('MITI invitation').payment).toMatchObject({ mark: 'proven' });
    expect(row('MITI invitation').payment.says).toMatch(/^Done on \d{1,2} \w+, with proof$/);
    expect(row('MITI invitation').proof).toEqual(['The letter sent was added on 19 November. It shows that Halden will attend the Sugar Master Plan meeting on 15 September.']);
    expect(row('October cash-book gap')).toMatchObject({ amount: '₦2.3 million', payment: { says: 'Done, as Amina said, and nothing shows it yet', mark: 'said' } });
    expect(row('HB. 1423 levy bill')).toMatchObject({ followsUp: 'Tunde', fallsDue: '10 December', raisedBy: 'Groundwork', payment: { says: 'In progress', mark: 'none' } });
    expect(row('HB. 1423 levy bill').details).toEqual([
      { label: 'Bill number', value: 'HB. 1423' }, { label: 'Stage in the house', value: 'Second reading' }, { label: 'Committee', value: 'Finance Committee' }, { label: 'How', value: 'A memorandum' },
    ]);

    expect(b.needsYou.rows).toEqual([
      { title: 'Nobody has spoken of FMITI phone request for 3 weeks', says: 'It was due on 30 October, 28 days ago. Amina has it. Nobody has said where it stands since 20 October.' },
      { title: 'IDEC-2026-030 girth gear is overdue', says: 'It was due on 20 November, 7 days ago. Amina has it. It is waiting on someone else.' },
      { title: 'October cash-book gap is said to be done, and nothing shows it yet', says: 'Amina said it is done. Filing a document that shows it is done would show it here.' },
    ]);
    expect(b.heading?.whoDecides).toBe('You decide.');
    expect(b.followUp).not.toBeNull();
    /* Recording 15, F2.3: a field nobody gave is left out, never "Not said", and what chasing did is said in whole sentences. */
    expect(row('October cash-book gap').from).toBeUndefined();
    expect(row('October cash-book gap').raisedBy).toBeUndefined();
    expect(words).not.toMatch(/"Not said"|Logged/);
    expect(b.followUp!.rows.map((f) => `${f.what}. ${f.howMany}. ${f.whatFollowed}`)).toEqual(FOLLOW_UP_SAID);

    /* No money words, no KES, no client, and no colon joining pieces in anything served. */
    expect(words).not.toMatch(/\bKES\b|\bpaid\b|\bclient|invoice|fee note|borrower|repay/i);
    for (const s of [b.answer, b.answerFrom, ...b.needsYou.rows.flatMap((r) => [r.title, r.says]), ...b.stand.groups.map((g) => g.says)]) expect(s).not.toMatch(/:\s/);

    if (process.env.WRITE_OFFICE_FIXTURE) {
      const amina = await theCollectionsBoardFor(prisma, 'g-abuja', AMINA, NOW);
      writeFileSync(join(__dirname, '../../../../client/src/pages/board/pictured/__fixtures__/office-items-served.json'), `${JSON.stringify({ ebele: b, amina }, null, 1)}\n`);
    }
  });
});

const FOLLOW_UP_SAID = [
  'Somebody started work on it. This happened to one item. It is not done yet.',
  'It was passed to someone else to act or answer. This happened to one item. It is not done yet.',
];

describe('an item as the board says it (recording 15, F2.3)', () => {
  it('keeps the capital of its name, says "Written down" for a step nobody moved, and drops a column nobody gave anything for', () => {
    const b = buildTheOfficeItemsBoard({
      rows: [{ id: 'w-1', kind: 'office item', name: 'two 40-foot containers of sugar refinery spare parts', stage: 'Logged', ownerParticipantId: 'p-tunde', dueAt: '2027-01-07', fields: {}, createdAt: '2027-01-04', proof: [], saidIn: ['c-1'], lastSaidOn: '2027-01-05' } as any],
      people: [{ id: 'p-tunde', firstName: 'Tunde' } as any], now: new Date('2027-01-05T09:00:00Z'), zone: 'Africa/Lagos', reader: { runsIt: true, participantId: null },
    });
    expect(b.every.rows[0].who).toBe('Two 40-foot containers of sugar refinery spare parts');
    expect(b.every.rows[0].payment.says).toBe('Written down');
    expect(b.every.columns).toEqual(['Item', 'Owner', 'Due', 'Where it stands']);
    expect(JSON.stringify(b)).not.toMatch(/"Not said"|Logged/);
  });
});

describe("the office's board, as Amina reads it (she is in the check-in)", () => {
  it('reads only her own items, as "you", and is never served what needs the lead, the follow-up or where this is heading', async () => {
    const { prisma } = await theOfficeWithItsItems();
    const b = (await theCollectionsBoardFor(prisma, 'g-abuja', AMINA, NOW))!;
    expect(b.question).toBe('Are your items being dealt with by the day they are due?');
    expect(b.every.rows.map((r) => r.who).sort()).toEqual(['FMITI phone request', 'IDEC-2026-030 girth gear', 'October cash-book gap']);
    expect(b.every.rows.every((r) => r.followsUp === 'You')).toBe(true);
    expect(b.every.rows.find((r) => r.who === 'October cash-book gap')?.payment.says).toBe('Done, as you said, and nothing shows it yet');
    expect(b.needsYou).toEqual({ heading: 'What needs you', rows: [], empty: null });
    expect(b.heading).toBeNull();
    expect(b.followUp).toBeNull();
    expect(b.systems).toBeNull();
    expect(JSON.stringify(b)).not.toMatch(/Tunde|MITI invitation|HB\. 1423/);
  });

  it('a person outside the check-in reads no item at all', async () => {
    const { prisma } = await theOfficeWithItsItems();
    const b = (await theCollectionsBoardFor(prisma, 'g-abuja', { runsIt: false, participantId: null }, NOW))!;
    expect(b.every.rows).toEqual([]);
    expect(b.answer).toBe('You have no items yet.');
  });
});

/*
 * A FILE ON AN ITEM IS CALLED WHAT IT IS (Halden quarter test, R48, 27 November 2026). Musa's IDEC tracker, a spreadsheet that says "paid",
 * was introduced on every item as "A payment was added on 15 October. It reads, “--- Sheet: Tracker --- HALDEN ABUJA OFFICE (TEST) - IDEC
 * TRACKER,,,,,,,,”". What it is and what it shows are now the model's reading of it (a stand-in here). Updated for change D of fix-plan-round-2:
 * on an office's item it counts as the step it shows (here, the application waiting on the ministry), no longer as a payment.
 */
describe('a file filed on an office item, as each reader reads it', () => {
  const TRACKER = '--- Sheet: Tracker --- HALDEN ABUJA OFFICE (TEST) - IDEC TRACKER,,,,,,,,\nIDEC-2026-030,girth gear,Halden Cement,paid,,,,,\nIDEC-2026-031,kiln shell,Halden Cement,filed,,,,,';
  async function theTrackerFiled() {
    const o = await theOfficeWithItsItems();
    o.prisma.conversationTurn = { findFirst: jest.fn(async () => null) };
    o.prisma.itemEvidence.create = jest.fn(async ({ data }: any) => { const e = { id: `ev-${o.evidence.length + 1}`, createdAt: NOW, ...data }; o.evidence.push(e); return e; });
    const reader = { extract: jest.fn(async (_s: string, h: any[]) => ({
      itemId: (String(h[0].content).match(/- id (\S+): IDEC-2026-030 girth gear/) ?? [])[1] ?? '',
      step: 'Waiting on someone else',
      whatItIs: 'The IDEC tracker',
      whatItShows: 'It lists the Abuja office\'s duty exemption applications, and shows the duty on IDEC-2026-030 for the girth gear as paid.',
    })) };
    const owner = o.items.find((i) => i.name === 'IDEC-2026-030 girth gear')!.ownerParticipantId ?? 'p-amina';
    await fileTheProofOnItsItem(o.prisma, reader, { id: 'd-tracker', groundId: 'g-abuja', participantId: owner, fileName: 'IDEC tracker.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', content: TRACKER }, NOW);
    return { ...o, owner };
  }

  it('is called the IDEC tracker and says what it shows, never "A payment" and never the sheet\'s cells, for Ebele and for the person who added it', async () => {
    const o = await theTrackerFiled();
    /* On an office's item it counts as the step it shows, never as a payment (change D: the sales patterns are no longer the office board's test of proof). */
    expect(o.evidence.find((e) => e.documentId === 'd-tracker')).toMatchObject({ readAs: 'The IDEC tracker', countsAs: 'Waiting on someone else' });
    const said = 'The IDEC tracker was added on 27 November. It lists the Abuja office\'s duty exemption applications, and shows the duty on IDEC-2026-030 for the girth gear as paid.';
    for (const reader of [EBELE, { runsIt: false, participantId: o.owner }]) {
      const b = (await theCollectionsBoardFor(o.prisma, 'g-abuja', reader, NOW))!;
      const row = b.every.rows.find((r: any) => r.who === 'IDEC-2026-030 girth gear')!;
      console.log(`${reader.runsIt ? 'EBELE' : 'THE PERSON WHO ADDED IT'} READS ON IDEC-2026-030 girth gear\n${row.proof.join('\n')}`);
      expect(row.proof).toEqual([said]);
      expect(JSON.stringify(row.proof)).not.toMatch(/A payment|,,|Sheet:|“/);
    }
  });

  it('a colleague who did not add it reads none of it', async () => {
    const o = await theTrackerFiled();
    const other = ['p-amina', 'p-tunde'].find((p) => p !== o.owner)!;
    const b = (await theCollectionsBoardFor(o.prisma, 'g-abuja', { runsIt: false, participantId: other }, NOW))!;
    expect(JSON.stringify(b)).not.toContain('IDEC tracker');
  });
});

/*
 * THE PETITION, READ WHOLE AND IN THE RIGHT YEAR, AND THE PATTERNS READ BY THE MODEL (Halden quarter test, run 2, R49 and R50). Ibrahim
 * said "next sitting 2nd Dec" in September 2026 and the board read 2 December 2024, "728 days ago". His three later adjournments of the
 * same petition, worded differently each time, never reached the petition, so the board said nobody had spoken of it since September. And
 * the patterns were a counting rule over empty From and Business unit fields, so after thirteen weeks every board said nothing had come up.
 * Here the model is a stand-in that reads the way the prompt asks; what is checked is what each reader reads.
 */
describe('the petition and the patterns, as each reader reads them', () => {
  const NOV30 = new Date('2026-11-30T09:00:00Z');
  const PETITION_LINES = [
    { id: 'n-1', checkInId: 'k-1', participantId: 'p-tunde', createdAt: at('2026-09-30'), text: 'Petition hearing on the Fertilizer plant land, next sitting 2nd Dec.' },
    { id: 'n-2', checkInId: 'k-2', participantId: 'p-tunde', createdAt: at('2026-10-07'), text: 'Petition adjourned again, to 21st Oct. Community lawyer asked for time.' },
    { id: 'n-3', checkInId: 'k-2', participantId: 'p-amina', createdAt: at('2026-10-07'), text: 'IDEC-2026-031 kiln shell is waiting on Halden Fertilizer to pay the duty, due 9 October.' },
    { id: 'n-4', checkInId: 'k-3', participantId: 'p-amina', createdAt: at('2026-10-21'), text: 'IDEC-2026-034 urea dryer is waiting on Halden Fertilizer to pay again, due 28 October.' },
  ];
  async function thePetitionOffice(patterns: any[] = [], checkIns = ['k-1', 'k-2', 'k-3']) {
    const o = theOffice();
    o.ground.kindOfWork = "an office's open items";
    o.ground.brief = 'For each open item I want the sender, the business unit (Cement, Fertilizer or Sugar), the due date and what must be done.';
    /* Her set-up questions are never handed to the item reader, which filled them as labels with counts nobody gave (D-03-R12-01). */
    o.ground.whatACompleteAnswerHolds = [{ id: 'count', asks: 'How many letters came in this week?', shape: 'COUNT' }];
    o.prisma.checkIn.findMany = jest.fn(async () => checkIns.map((id) => ({ id })));
    /* And by id, as the account reads which lines still stand under the items (one-source plan, step 3: the follower reads the account). */
    o.prisma.recordEntry.findMany = jest.fn(async ({ where }: any) => (where?.checkInId ? PETITION_LINES.filter((l) => l.checkInId === where.checkInId) : where?.id?.in ? PETITION_LINES.filter((l: any) => where.id.in.includes(l.id)) : where?.participant ? PETITION_LINES : []));
    const idOf = (name: string) => o.items.find((i) => i.name === name)?.id;
    const seen: { system: string; content: string }[] = [];
    const extract = jest.fn(async (system: string, messages: any[]) => {
      const said = String(messages[0]?.content ?? '');
      seen.push({ system, content: said });
      /* A pointer names its item here by the item's name, as the stand-in cannot know the id it will be given. */
      const pointing = (x: unknown) => (Array.isArray(x) ? x.map((y: any) => ({ ...y, about: y.about.map((f: any) => ({ ...f, ref: idOf(f.ref) ?? f.ref })) })) : x);
      if (system.includes('name the patterns')) return { patterns: patterns.map((p) => ({ ...p, title: pointing(p.title), says: pointing(p.says), items: p.items.map((n: string) => idOf(n) ?? n) })) };
      if (said.includes('[n-1]')) return { records: [{ lineId: 'n-1', kind: 'office item', name: 'Petition hearing', stage: 'Waiting on someone else', due: '2024-12-02', details: [{ label: 'Business unit', value: 'Halden Fertilizer' }] }] };
      if (said.includes('[n-2]')) return { records: [
        /* The model reads the adjournment as the petition on record (sameAs), with its new day and no year said. */
        { lineId: 'n-2', kind: 'office item', name: 'Petition', sameAs: idOf('Petition hearing'), stage: 'Waiting on someone else', due: '2025-10-21' },
        { lineId: 'n-3', kind: 'office item', name: 'IDEC-2026-031 kiln shell', stage: 'Waiting on someone else', due: '2026-10-09', details: [{ label: 'Business unit', value: 'Halden Fertilizer' }] },
      ] };
      return { records: [{ lineId: 'n-4', kind: 'office item', name: 'IDEC-2026-034 urea dryer', stage: 'Waiting on someone else', due: '2026-10-28', details: [{ label: 'Business unit', value: 'Halden Fertilizer' }] }] };
    });
    const listener = new BoardListener(o.prisma, aModelWhoseCheckFindsNothing({ extract }) as any);
    /* Changed 24 December (one-source plan, step 3): the patterns are read by the follower of the one "the record changed" event when an
       item moved, not by the records reader itself; the app's reports listener runs the follower, and here it is run directly. */
    require('../account/the-record-changed').theRecordChangedIsToldBy({ emitAsync: async (_e: string, p: any) => [await require('./the-risk-writer').afterTheRecordChanged({ prisma: o.prisma, anthropic: aModelWhoseCheckFindsNothing({ extract }) }, p.groundId, p.heard, !!p.everything)] });
    await listener.onKindOfWorkRead({ groundId: 'g-abuja' });
    return { ...o, extract, seen };
  }

  it('a "2nd Dec" said on 30 September 2026 is 2 December 2026, and the board says it is still to come', async () => {
    const o = await thePetitionOffice([], ['k-1']);
    expect(new Date(o.items[0].dueAt).toISOString().slice(0, 10)).toBe('2026-12-02');
    /* The reading is told the day each line was said, and what the check-in is for in the lead's words, never her questions as labels to fill. */
    expect(o.seen[0].content).toContain('[n-1] On 2026-09-30, Tunde Okafor said: Petition hearing');
    expect(o.seen[0].content).toContain("What the check-in is for, in the lead's own words: For each open item I want the sender, the business unit");
    expect(o.seen[0].content).not.toContain('How many letters came in this week?');
    expect(theRecordsPrompt("an office's open items")).toContain('a date the line gives without a year ("next sitting 2nd Dec") is in the year that puts it nearest that day');
    const b = (await theCollectionsBoardFor(o.prisma, 'g-abuja', EBELE, at('2026-10-01')))!;
    const row = b.every.rows.find((r) => r.who === 'Petition hearing')!;
    console.log(`EBELE READS ON THE PETITION, 1 OCTOBER\nDue ${row.fallsDue}. ${row.payment.says}.`);
    expect(row.fallsDue).toBe('2 December');
    expect(JSON.stringify(b)).not.toMatch(/2024|728 days/);
  });

  it('"Petition adjourned again, to 21st Oct" moves the petition on record to 21 October 2026, and is never a second item', async () => {
    const o = await thePetitionOffice();
    const petitions = o.items.filter((i) => /petition/i.test(i.name));
    expect(petitions.map((i) => i.name)).toEqual(['Petition hearing']);
    expect(new Date(petitions[0].dueAt).toISOString().slice(0, 10)).toBe('2026-10-21');
    expect(petitions[0].sourceEntryId).toBe('n-2');
    const b = (await theCollectionsBoardFor(o.prisma, 'g-abuja', EBELE, NOV30))!;
    const need = b.needsYou.rows.find((r) => r.title.includes('Petition hearing'))!;
    console.log(`EBELE READS ON 30 NOVEMBER\n${need.title}\n${need.says}`);
    expect(need).toEqual({ title: 'Nobody has spoken of Petition hearing for 3 weeks', says: 'It was due on 21 October, 40 days ago. Tunde has it. Nobody has said where it stands since 7 October.' });
  });

  const UNIT = (item: string) => ({ fact: 'detail', ref: item, label: 'Business unit' });
  it('the patterns are the model\'s reading, kept when the items change, with their instances, and opening the board reads nothing again', async () => {
    const o = await thePetitionOffice([
      /* Changed 24 December 2026 (one-source plan, step 4, part 2): a pattern says each fact as a pointer to the account (the business unit,
         each item's name and due day), and no figure or day in its own words, so the stand-in writes it in parts. Changed again the same
         day: a title and a says are sentences, each its facts said by Groundwork and then its own words, so a title is the model's words.
         Changed again (the correction of direction): the stand-in writes each sentence whole, in the record's words, as the real writer
         now does; what each reader reads is unchanged. */
      { kind: 'One business unit', title: [{ about: [], says: 'One business unit has left its duty unpaid again and again' }], says: [{ about: [{ fact: 'due', ref: 'IDEC-2026-031 kiln shell' }, { fact: 'due', ref: 'IDEC-2026-034 urea dryer' }], says: 'IDEC-2026-031 kiln shell was due on Friday 9 October, which has passed. IDEC-2026-034 urea dryer was due on Wednesday 28 October, which has passed. Both still wait on their business unit to pay.' }, { about: [UNIT('IDEC-2026-031 kiln shell')], says: 'For IDEC-2026-031 kiln shell, the business unit is Halden Fertilizer.' }], items: ['IDEC-2026-031 kiln shell', 'IDEC-2026-034 urea dryer'] },
      { kind: 'How the office works', title: [{ about: [], says: 'Items wait on others across the office.' }], says: 'The petition and the kiln shell both wait on somebody outside the office.', items: ['Petition hearing', 'IDEC-2026-031 kiln shell'] },
      /* Never kept: one item, said of once, and a kind that is not one of the three. */
      { kind: 'One sender', title: 'One letter.', says: 'Once.', items: ['IDEC-2026-034 urea dryer'] },
      { kind: 'A person', title: 'Tunde is slow.', says: 'He is.', items: ['Petition hearing', 'IDEC-2026-034 urea dryer'] },
    ]);
    const calls = o.extract.mock.calls.length;
    const b = (await theCollectionsBoardFor(o.prisma, 'g-abuja', EBELE, NOV30))!;
    expect(o.extract.mock.calls.length).toBe(calls);
    console.log(`EBELE READS UNDER "${b.patterns.heading}"\n${b.patterns.rows.map((r) => `${r.tag}. ${r.title} ${r.says}`).join('\n')}`);
    /* Recording 21, F1.2: the heading in plain words, never "One sender, one business unit, or how the office works?". */
    expect(b.patterns.heading).toBe('What keeps coming up across the items');
    expect(b.patterns.note).toBe('Patterns read from the items and what was said about them');
    expect(b.patterns.rows).toEqual([
      { tag: 'One business unit', title: 'One business unit has left its duty unpaid again and again.', says: 'IDEC-2026-031 kiln shell was due on Friday 9 October, which has passed. IDEC-2026-034 urea dryer was due on Wednesday 28 October, which has passed. Both still wait on their business unit to pay. For IDEC-2026-031 kiln shell, the business unit is Halden Fertilizer. The items are IDEC-2026-031 kiln shell and IDEC-2026-034 urea dryer.' },
      { tag: 'How the office works', title: 'Items wait on others across the office.', says: 'The petition and the kiln shell both wait on somebody outside the office. The items are IDEC-2026-031 kiln shell and Petition hearing.' },
    ]);
    expect(JSON.stringify(b.patterns)).not.toMatch(/Tunde is slow|One letter|three check-ins in a row/);

    /* Amina reads the pattern whose items are all hers; never one that holds Tunde's petition. */
    const a = (await theCollectionsBoardFor(o.prisma, 'g-abuja', AMINA, NOV30))!;
    console.log(`AMINA READS UNDER "${a.patterns.heading}"\n${a.patterns.rows.map((r) => `${r.tag}. ${r.title} ${r.says}`).join('\n')}`);
    expect(a.patterns.rows.map((r) => r.tag)).toEqual(['One business unit']);
    expect(JSON.stringify(a)).not.toMatch(/Petition|Tunde/);
  });
});

/*
 * WHAT A DOCUMENT SHOWS MOVES ITS ITEM (fix-plan-round-2, change D; Halden quarter test, round 1). Every office board said "0% of the items
 * due are done with proof" although certificates and letters came in; the girth gear stayed waiting after its certificate came on 30
 * October; and "048 filed today." made 048 Done. The model is a stand-in that reads the way the prompt asks; what is checked is where the
 * document lands, what it does to its item, and what each reader reads.
 */
describe('a document that shows a step of an office item moves it, as each reader reads it', () => {
  const CERT = 'FEDERAL MINISTRY OF INDUSTRY, TRADE AND INVESTMENT\nIMPORT DUTY EXEMPTION CERTIFICATE IDEC/MITI/2026/1296\nApplication IDEC-2026-030\nIssued to Halden Cement Limited for the girth gear and pinion. Issued 26 November 2026.';
  const QUERY = 'FEDERAL MINISTRY OF INDUSTRY, TRADE AND INVESTMENT\nQUERY on your request for import figures. Provide the 2025 volumes by HS code.';
  /* Reads the document it is given: the girth gear by its number, the FMITI request by who sent it, and nothing it cannot tell. */
  const theModel = () => ({ extract: jest.fn(async (system: string, h: any[]) => {
    const said = String(h[0].content);
    const id = (name: string) => (said.match(new RegExp(`- id (\\S+): ${name}`)) ?? [])[1] ?? '';
    const text = said.split('ITS TEXT:')[1] ?? '';
    if (text.includes('IDEC-2026-030')) return { itemId: id('IDEC-2026-030 girth gear'), step: 'Done', whatItIs: 'The duty exemption certificate', whatItShows: 'It is the duty exemption certificate for IDEC-2026-030, the girth gear, issued on 26 November.' };
    if (text.includes('QUERY')) return { itemId: id('FMITI phone request'), step: 'Waiting on someone else', whatItIs: 'The ministry’s query letter', whatItShows: 'It is the ministry’s query on the request for import figures, asking for the 2025 volumes.' };
    return { itemId: '', step: '', whatItIs: 'A photo', whatItShows: 'It shows a desk.' };
  }) });
  async function withADocument(content: string, by: string) {
    const o = await theOfficeWithItsItems();
    o.prisma.conversationTurn = { findFirst: jest.fn(async () => null) };
    o.prisma.itemEvidence.create = jest.fn(async ({ data }: any) => { const e = { id: `ev-${o.evidence.length + 1}`, createdAt: NOW, ...data }; o.evidence.push(e); return e; });
    const model = theModel();
    await fileTheProofOnItsItem(o.prisma, model, { id: `d-${o.evidence.length}`, groundId: 'g-abuja', participantId: by, fileName: 'IMG_0412.jpg', mimeType: 'image/jpeg', content }, NOW);
    return { ...o, model };
  }

  it('the girth gear certificate Tunde sends moves Amina’s item to done with proof, and the headline, the counts and the row all say so', async () => {
    const o = await withADocument(CERT, 'p-tunde');
    const gear = o.items.find((i) => i.name === 'IDEC-2026-030 girth gear')!;
    /* Filed on Amina's item although Tunde sent it: any item in the check-in may be the one. */
    expect(o.evidence[o.evidence.length - 1]).toMatchObject({ workItemId: gear.id, participantId: 'p-tunde', countsAs: 'Done', readAs: 'The duty exemption certificate' });
    expect(gear.stage).toBe('Done');
    expect(gear.fields._stages.slice(-1)[0]).toMatchObject({ stage: 'Done', by: 'document' });
    /* The model was given every item in the check-in, Amina's and Tunde's. */
    expect(o.model.extract.mock.calls[0][1][0].content).toContain('HB. 1423 levy bill');

    const b = (await theCollectionsBoardFor(o.prisma, 'g-abuja', EBELE, NOW))!;
    const row = b.every.rows.find((r) => r.who === 'IDEC-2026-030 girth gear')!;
    console.log(`EBELE READS\n${b.answer}\n${row.who}. ${row.payment.says}. ${row.proof.join(' ')}`);
    expect(b.answer).toBe('Five items are on record. Three are done, and documents show two of them. One is overdue. Nobody has spoken of it for 3 weeks.');
    expect(row.payment).toEqual({ says: 'Done on 27 November, with proof', mark: 'proven' });
    expect(row.proof).toEqual(['The duty exemption certificate was added on 27 November. It is the duty exemption certificate for IDEC-2026-030, the girth gear, issued on 26 November.']);
    expect(b.stand.groups.find((g) => g.label === 'Done')).toMatchObject({ count: 3, says: 'Two shown by a document, and one on somebody’s word only.' });
    /* Of every item on record, as the headline counts them. Changed 31 December: it was out of the items due so far (50 and 25), so the bar was longer than its words. */
    expect(b.bar).toEqual({ proven: 40, said: 20 });
    expect(JSON.stringify(b)).not.toMatch(/IMG_0412|IDEC\/MITI\/2026\/1296\\nApplication/);

    /* Amina reads her item done with proof; the words of the certificate Tunde added are his and the lead's. */
    const a = (await theCollectionsBoardFor(o.prisma, 'g-abuja', AMINA, NOW))!;
    const hers = a.every.rows.find((r) => r.who === 'IDEC-2026-030 girth gear')!;
    expect(hers.payment).toEqual({ says: 'Done on 27 November, with proof', mark: 'proven' });
    expect(JSON.stringify(a)).not.toContain('duty exemption certificate');
  });

  it('a query letter moves its item to waiting on someone else, and it is not done', async () => {
    const o = await withADocument(QUERY, 'p-amina');
    const req = o.items.find((i) => i.name === 'FMITI phone request')!;
    expect(req.stage).toBe('Waiting on someone else');
    const b = (await theCollectionsBoardFor(o.prisma, 'g-abuja', EBELE, NOW))!;
    const row = b.every.rows.find((r) => r.who === 'FMITI phone request')!;
    console.log(`EBELE READS\n${row.who}. ${row.payment.says}. ${row.proof.join(' ')}`);
    expect(row.payment.says).toBe('Waiting on someone else, and overdue');
    expect(row.proof).toEqual(['The ministry’s query letter was added on 27 November. It is the ministry’s query on the request for import figures, asking for the 2025 volumes.']);
    expect(b.answer).toBe('Five items are on record. Two are done, and documents show one of them. Two are overdue. Nobody has spoken of one of them for 3 weeks.');
  });

  it('a document the model cannot place stays on no item and moves nothing', async () => {
    const o = await withADocument('A desk with papers on it.', 'p-amina');
    expect(o.evidence[o.evidence.length - 1]).toMatchObject({ workItemId: null, countsAs: null });
    expect(o.items.map((i) => i.stage).sort()).toEqual(['Done', 'Done', 'In progress', 'Logged', 'Waiting on someone else']);
  });

  it('a later line that only says it waits does not undo the done the certificate shows; a done said with no document stays on somebody’s word', async () => {
    const o = await withADocument(CERT, 'p-tunde');
    const gear = o.items.find((i) => i.name === 'IDEC-2026-030 girth gear')!;
    const gap = o.items.find((i) => i.name === 'October cash-book gap')!;
    o.prisma.recordEntry.findMany = jest.fn(async ({ where }: any) => (where?.checkInId === 'c-2' ? [
      { id: 'e-6', checkInId: 'c-2', participantId: 'p-amina', createdAt: at('2026-11-28'), text: 'Tunde is waiting for the final invoice from the shipping line on the girth gear.' },
      { id: 'e-7', checkInId: 'c-2', participantId: 'p-amina', createdAt: at('2026-11-28'), text: 'The October cash-book gap is open again, the bank has not cleared it.' },
    ] : where?.participant ? LINES : []));
    const listener = new BoardListener(o.prisma, aModelWhoseCheckFindsNothing({ extract: jest.fn(async () => ({ records: [
      { lineId: 'e-6', kind: 'office item', name: 'girth gear', sameAs: gear.id, stage: 'Waiting on someone else' },
      { lineId: 'e-7', kind: 'office item', name: 'October cash-book gap', sameAs: gap.id, stage: 'In progress' },
    ] })) }) as any);
    await (listener as any).readTheRecordsFrom({ groundId: 'g-abuja', checkInId: 'c-2' });
    expect(gear.stage).toBe('Done');
    /* Done on a person's word alone is moved by a later word, as before. */
    expect(gap.stage).toBe('In progress');
  });

  it('the readings say what makes a step, so a filed application is never done', () => {
    const p = theRecordsPrompt("an office's open items");
    expect(p).toContain('Filing an application or sending a request is not Done: the item then waits for the answer.');
    /* Recording 18, F5.E6: the ministry's 6 January letter asked the office for the bill of lading by 12 January, and Ask said the spare
       parts were still "waiting on somebody else to act" and due on 12 January. A request to the office puts the move with the office. */
    expect(p).toContain('Waiting on someone else (the office filed it, sent it or queried it and an answer is still to come');
    expect(p).toContain("When the other side asks the office for something on it, such as documents by a day, the next move is the office's: the item is In progress where the office has already worked on it, and Logged where no line says anybody has started, with that day as its due date and what was asked as dueFor.");
    expect(p).toContain('A line that does not say which item it is about, where more than one item on record could be the one');
    expect(WHAT_THE_PROOF_IS_PROMPT).toContain('The item may be anybody’s in the check-in, not only the person’s who added it.'.replace(/’/g, "'"));
    expect(WHAT_THE_PROOF_IS_PROMPT).toContain('A step somebody only says is not a step the document shows.');
  });
});

describe('a check-in read again puts its stages again (20-day run, retest 8, D-12-R3-02)', () => {
  /* Lilian's board said "Chemka 2 is under way" for a kiosk that failed its inspection: an older reading of a condition had put it at In
     progress, and the reading now gives it no stage, which left the old one in place. */
  it('a stage this check-in put, which its reading no longer gives, is taken off, and what the lead reads follows', async () => {
    const o = await theOfficeWithItsItems();
    const bill = o.items.find((i) => i.name === 'HB. 1423 levy bill')!;
    const gear = o.items.find((i) => i.name === 'IDEC-2026-030 girth gear')!;
    expect(bill.stage).toBe('In progress');
    const listener = new BoardListener(o.prisma, aModelWhoseCheckFindsNothing({ extract: jest.fn(async () => ({ records: [
      { lineId: 'e-3', kind: 'office item', name: 'HB. 1423 levy bill', sameAs: bill.id },
      { lineId: 'e-1', kind: 'office item', name: 'IDEC-2026-030 girth gear', sameAs: gear.id, stage: 'Waiting on someone else' },
    ] })) }) as any);
    await (listener as any).readTheRecordsFrom({ groundId: 'g-abuja', checkInId: 'c-1' });
    expect(bill.stage).toBeNull();
    expect(bill.fields._stages).toBeUndefined();
    /* Read again with the same stage, it stands where it stood, once. */
    expect(gear.stage).toBe('Waiting on someone else');
    expect(gear.fields._stages.map((s: any) => s.stage)).toEqual(['Waiting on someone else']);
    /* The done a document shows is the document's, never the check-in's to take back. */
    expect(o.items.find((i) => i.name === 'MITI invitation')!.stage).toBe('Done');
    const b = (await theCollectionsBoardFor(o.prisma, 'g-abuja', EBELE, NOW))!;
    const row = b.every.rows.find((r) => r.who === 'HB. 1423 levy bill')!;
    console.log(`EBELE READS\n${row.who}. ${row.payment.says}.`);
    expect(JSON.stringify(row)).not.toMatch(/In progress|under way/i);
  });

  /* D-03-R7-02: Ruth's Kigulya fridge was kept as an office's item before her check-in was read as distribution operations, and every
     reading after it named the same item, so "Every incident" stayed empty. What an item is follows the latest reading too. */
  it('an item read again under another kind of work becomes that kind', async () => {
    const o = await theOfficeWithItsItems();
    o.ground.kindOfWork = 'distribution operations';
    const gap = o.items.find((i) => i.name === 'October cash-book gap')!;
    const listener = new BoardListener(o.prisma, aModelWhoseCheckFindsNothing({ extract: jest.fn(async () => ({ records: [
      { lineId: 'e-4', kind: 'incident', name: 'October cash-book gap', sameAs: gap.id },
    ] })) }) as any);
    await (listener as any).readTheRecordsFrom({ groundId: 'g-abuja', checkInId: 'c-1' });
    expect(gap.kind).toBe('incident');
    expect(o.items.filter((i) => i.name === 'October cash-book gap')).toHaveLength(1);
  });

  it('a reading that failed takes no stage off', async () => {
    const o = await theOfficeWithItsItems();
    const bill = o.items.find((i) => i.name === 'HB. 1423 levy bill')!;
    const listener = new BoardListener(o.prisma, aModelWhoseCheckFindsNothing({ extract: jest.fn(async () => null) }) as any);
    await (listener as any).readTheRecordsFrom({ groundId: 'g-abuja', checkInId: 'c-1' });
    expect(bill.stage).toBe('In progress');
  });
});

/*
 * WHO AN ITEM WAITS FOR (the demo of 31 December): a form waiting for the lead's signature said "Waiting on someone else" on her own board.
 */
describe('an item waiting for the reader says it waits for them', () => {
  const people = [{ id: 'p-ebele', firstName: 'Ebele', isTheLead: true }, { id: 'p-amina', firstName: 'Amina', isTheLead: false }];
  const item = (waitsFor: any, dueAt = '2026-12-20T12:00:00Z') => ({ id: 'i-1', kind: 'office item', name: 'Waste permit renewal form', stage: 'Waiting on someone else', ownerParticipantId: 'p-amina', dueAt, fields: {}, createdAt: NOW, proof: [], saidIn: [], lastSaidOn: '2026-11-26', waitsFor });
  const read = (waitsFor: any, me = 'p-ebele') => buildTheOfficeItemsBoard({ rows: [item(waitsFor)] as any, people, now: NOW, zone: 'Africa/Lagos', reader: { runsIt: me === 'p-ebele', participantId: me } });
  const waiting = (b: any) => b.stand.groups.find((g: any) => g.group === 'on-event');

  it('the lead reads that it waits on her, in its row, its group and what needs her, days before it is due', () => {
    const b = read({ participantId: 'p-ebele', label: null });
    expect(b.every.rows[0].payment.says).toBe('Waiting on you');
    expect(waiting(b)).toMatchObject({ label: 'Waiting on you', count: 1 });
    expect(b.needsYou.rows).toEqual([{ title: 'Waste permit renewal form is waiting on you', says: 'It is due on Sunday 20 December. Amina has it.' }]);
  });
  it('its owner reads who it waits on, and an item waiting on nobody named still says someone else', () => {
    expect(read({ participantId: 'p-ebele', label: null }, 'p-amina').every.rows[0].payment.says).toBe('Waiting on Ebele');
    expect(read({ participantId: null, label: 'State Fire Service' }).every.rows[0].payment.says).toBe('Waiting on State Fire Service');
    expect(read(null).every.rows[0].payment.says).toBe('Waiting on someone else');
    expect(read(null).needsYou.rows).toEqual([]);
  });
  it('who it is, from the open wait on it, else as the record names them, and nobody once the wait is over', () => {
    const who = [{ id: 'p-ebele', firstName: 'Ebele', name: 'Ebele Dagogo Tamuno' }, { id: 'p-amina', firstName: 'Amina', name: 'Amina Bello' }];
    const waits = [{ open: true, onParticipantId: 'p-amina', onLabel: null }];
    const named = { stage: 'Waiting on someone else', fields: { 'Waiting on': 'Ebele' } };
    expect(whoAnItemWaitsFor(named, [], who)).toEqual({ participantId: 'p-ebele', label: null });
    expect(whoAnItemWaitsFor(named, waits, who)).toEqual({ participantId: 'p-amina', label: null });
    expect(whoAnItemWaitsFor({ ...named, fields: {} }, [{ ...waits[0], open: false }], who)).toBeNull();
    expect(whoAnItemWaitsFor({ ...named, stage: 'In progress' }, waits, who)).toBeNull();
  });
});
