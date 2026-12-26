/**
 * A STOCK SHEET IS READ BEFORE A QUESTION ABOUT THE STOCK IS ANSWERED, AND THE LIST IS PART OF WHERE THE OFFICE STANDS (the 21 December demo run,
 * F3.7, F5.I5, F5.I3), proved on what each person reads.
 *
 * F5.I5. Hajiya Fatima emailed "How much printer paper do we have?" while Comfort's spreadsheet was still being read. The list was empty, so Ask
 *   read no stock list at all and she was told "Nothing about printer paper has come to you here". A minute later it held 17 boxes. Now the
 *   sheet is being read from the moment it reaches the stock list until its list is written, and the one reader of the list waits for it.
 * F3.7. Her snapshot of where the office stands said nothing about stock: the list was read as one of her own blocks, beside her to-dos, and
 *   not as a part of the office. It is now read as a record, "the record of the office stock list", beside each check-in's.
 * F5.I3. The list Comfort checks ended "for example the toner cartridges are 6, not 8", which matched no line of her list.
 */
import { AssistantService } from './assistant.service';
import { StockService } from '../suites/the-stock.service';
import { ANSWER_FROM_THE_DOCUMENTS_PROMPT, answerFromTheDocuments } from './a-question-is-answered-from-the-documents';
import { aModelWhoseCheckFindsNothing } from '../account/the-writers-check.stand-in';

const ORG = 'org-halden';
const roles: Record<string, string> = { 'u-fatima': 'ADMIN', 'u-comfort': 'MEMBER', 'u-tomas': 'GUEST' };
const bodyOf = (r: any) => (r?.blocks ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.body).join('\n');

function aStockList() {
  const items: any[] = [];
  const pick = (i: any) => ({ id: i.id, name: i.name, count: i.count ?? null, unit: i.unit ?? null, place: i.place ?? null, lowAt: i.lowAt ?? null, details: i.details ?? {} });
  const prisma: any = {
    organizationSuite: { findUnique: jest.fn(async () => ({ isOn: true, answers: { keeper: 'u-comfort', records: ['count', 'unit', 'place'] } })) },
    organization: { findUnique: jest.fn(async () => ({ timeZone: 'Africa/Lagos' })) },
    user: {
      findUnique: jest.fn(async ({ where }: any) => (where.id === 'u-comfort' ? { firstName: 'Comfort', lastName: 'Adaji' } : null)),
      findMany: jest.fn(async () => [{ id: 'u-comfort', firstName: 'Comfort', lastName: 'Adaji' }]),
    },
    organizationMembership: { findUnique: jest.fn(async ({ where }: any) => (roles[where.userId_organizationId.userId] ? { role: roles[where.userId_organizationId.userId] } : null)) },
    stockMove: { create: jest.fn(async () => ({})), findMany: jest.fn(async () => []) },
    $transaction: jest.fn(async (f: any) => f(prisma)),
    stockItem: {
      /* In name order, as the database gives it, so a list that grows moves the numbers of the items after the new ones. */
      findMany: jest.fn(async () => [...items].sort((a, b) => a.name.localeCompare(b.name)).map(pick)),
      update: jest.fn(async ({ where, data }: any) => { const i = items.find((x) => x.id === where.id); Object.assign(i, data); return pick(i); }),
      upsert: jest.fn(async ({ create }: any) => { const i = { id: `s-${items.length + 1}`, ...create }; items.push(i); return pick(i); }),
    },
  };
  return { prisma, stock: new StockService(prisma) };
}

/** Comfort's spreadsheet, read by a model that answers only when `release` is called, as a slow read does. */
function anAssistant() {
  const { prisma, stock } = aStockList();
  let release: () => void = () => undefined;
  const slow = new Promise<void>((go) => { release = go; });
  const s: any = Object.create(AssistantService.prototype);
  s.prisma = prisma;
  s.stock = stock;
  s.logger = { warn: jest.fn(), log: jest.fn() };
  s.engine = aModelWhoseCheckFindsNothing({ extract: jest.fn(async () => { await slow; return { kind: 'change', changes: [
    { name: 'Printer paper (A4)', how: 'count', amount: 17, unit: 'boxes', place: 'Store room' },
    { name: 'Toner, HP 26A', how: 'count', amount: 3, place: 'Store room' },
  ] }; }) });
  return { s, stock, release };
}

describe('F5.I5: Hajiya Fatima asks about paper while Comfort’s sheet is being read', () => {
  it('her question waits for the sheet and reads the 17 boxes it wrote; Comfort reads her list back with no made-up example', async () => {
    const { s, stock, release } = anAssistant();
    const comfort = s.theStockList(ORG, 'comfort', 'u-comfort', 'Here is our current stock list.', { name: 'stock-list.xlsx', words: 'Item, How many, Where\nPrinter paper (A4), 17 boxes, Store room\nToner, HP 26A, 3, Store room' });
    await new Promise((go) => setImmediate(go));
    const fatima = stock.theStockListSaid(ORG, 'u-fatima');
    release();
    const [toComfort, forFatima] = await Promise.all([comfort, fatima]);
    const comfortReads = bodyOf(toComfort);
    console.log(`WHAT COMFORT READS\n${comfortReads}\n\nWHAT ASK READS FOR FATIMA\n${forFatima}`);
    expect(comfortReads.split('\n')).toEqual([
      'Done. The stock list now has 2 items.',
      '- The store room has 17 boxes of printer paper (A4)',
      '- The store room has 3 toner, HP 26A',
      'If any line is wrong, tell me the item and its right count.',
    ]);
    expect(forFatima).toContain('The store room has 17 boxes of printer paper (A4).');
    expect(forFatima).not.toContain('being read');
  });

  it('a sheet still being read when the wait ends is said to be being read, and the list is said once it is read', async () => {
    const { s, stock, release } = anAssistant();
    const comfort = s.theStockList(ORG, 'comfort', 'u-comfort', 'Here is our current stock list.', { name: 'stock-list.xlsx', words: 'Printer paper (A4), 17 boxes' });
    await new Promise((go) => setImmediate(go));
    expect(await stock.theStockListSaid(ORG, 'u-fatima', 5)).toBe('Comfort Adaji keeps the office stock list. Comfort Adaji has sent a stock sheet, and it is still being read into the list. Its counts will be on the list once it is read.');
    release();
    await comfort;
    expect(await stock.theStockListSaid(ORG, 'u-fatima', 5)).toContain('The store room has 17 boxes of printer paper (A4)');
  });

  /* Recording 10, F4.E6: a report written in the background said the stock sheet was still being read, and the list was set up before it went. */
  it('a reader nobody waits on, a report written in the background, waits for the sheet however long it takes, and never says it is being read', async () => {
    const { s, stock, release } = anAssistant();
    const comfort = s.theStockList(ORG, 'comfort', 'u-comfort', 'Here is our current stock list.', { name: 'stock-list.xlsx', words: 'Printer paper (A4), 17 boxes' });
    await new Promise((go) => setImmediate(go));
    let said: string | null | undefined;
    const forTheReport = stock.theStockListSaid(ORG, 'u-fatima', Infinity).then((x) => { said = x; return x; });
    await new Promise((go) => setTimeout(go, 50));
    expect(said).toBeUndefined();
    release();
    await comfort;
    const read = (await forTheReport)!;
    console.log(`WHAT THE REPORT IS GIVEN FOR THE STOCK\n${read}`);
    expect(read).toContain('The store room has 17 boxes of printer paper (A4)');
    expect(read).not.toContain('being read');
  });

  it('a message that is not for the list, sent with a file, stops being read at once, so nobody waits on it', async () => {
    const { s, stock } = anAssistant();
    s.engine.extract = jest.fn(async () => ({ kind: 'other' }));
    s.aQuestionAnsweredFromTheDocuments = jest.fn(async () => ({ blocks: [], composedBy: 'rules', lane: 'answer_from_documents' }));
    await s.theStockList(ORG, 'tomas', 'u-tomas', 'What is this?', { name: 'note.txt', words: 'nothing about stock' });
    expect(await stock.theStockListSaid(ORG, 'u-fatima', 5)).toBe('Comfort Adaji keeps the office stock list. The list has no counts on it yet.');
  });
});

/*
 * F3.3. Comfort emailed her spreadsheet, and a minute later, while it was still being read, sent a photo of the paper list on WhatsApp. The photo
 * was read beside the list as it stood before the spreadsheet was written, so none of its lines were on it, and six rows were added beside the
 * spreadsheet's eight: "Printer paper (A4)" beside "A4 printer paper", "Envelopes (large brown)" beside "Large brown envelopes".
 */
describe('F3.3: the photo of the paper list sent while the spreadsheet is being read sets the same items', () => {
  const SHEET = [
    ['A4 printer paper', 12, 'boxes', 'Store room'], ['HP 26A toner cartridges', 3, null, 'Store room'], ['Bottled water', 20, 'cartons', 'Kitchen'],
    ['Large brown envelopes', 4, 'packs', 'Front desk'], ['Visitor badges', 50, null, 'Front desk'], ['Tea bags', 6, 'boxes', 'Kitchen'],
    ['Hand sanitiser', 8, 'bottles', 'Washrooms'], ['Staplers', 5, null, 'Front desk'],
  ] as const;
  /* The photo's lines, and the item on the list each one is, as the model reads them by meaning when it is shown the list. */
  const PHOTO = [['Printer paper (A4)', 'A4 printer paper', 12], ['Toner, HP 26A', 'HP 26A toner cartridges', 3], ['Envelopes (large brown)', 'Large brown envelopes', 4], ['Tea bags', 'Tea bags', 6]] as const;

  function theTwoReadings() {
    const { prisma, stock } = aStockList();
    let releaseSheet: () => void = () => undefined;
    const sheetIsSlow = new Promise<void>((go) => { releaseSheet = go; });
    const shown: string[] = [];
    const s: any = Object.create(AssistantService.prototype);
    Object.assign(s, { prisma, stock, logger: { warn: jest.fn(), log: jest.fn() } });
    s.engine = aModelWhoseCheckFindsNothing({ extract: jest.fn(async (_system: string, history: any[]) => {
      const content: string = history[0].content;
      if (content.includes('stock-list.xlsx')) {
        await sheetIsSlow;
        return { kind: 'change', changes: SHEET.map(([name, amount, unit, place]) => ({ name, how: 'count', amount, ...(unit ? { unit } : {}), place })) };
      }
      shown.push(content);
      const lines = content.split('\n').filter((l) => /^\d+\. /.test(l)).map((l) => l.replace(/^\d+\. /, '').split(',')[0]);
      return { kind: 'change', changes: PHOTO.map(([said, is, amount]) => (lines.includes(is) ? { item: lines.indexOf(is) + 1, name: is, how: 'count', amount } : { name: said, how: 'count', amount })) };
    }) });
    return { s, stock, shown, releaseSheet };
  }

  it('the photo is read beside the eight items the spreadsheet wrote, and Comfort reads eight items back, not fourteen', async () => {
    const { s, stock, shown, releaseSheet } = theTwoReadings();
    const bySheet = s.theStockList(ORG, 'comfort', 'u-comfort', 'Here is the office stock list as a spreadsheet.', { name: 'stock-list.xlsx', words: 'Item | How many | Where it is kept' });
    await new Promise((go) => setImmediate(go));
    const byPhoto = s.theStockList(ORG, 'comfort', 'u-comfort', 'This is our paper stock list from the store room.', { name: 'stock-list-paper-photo.jpg', words: 'Printer paper (A4), 12 boxes, store room' });
    await new Promise((go) => setImmediate(go));
    expect(shown).toEqual([]);
    releaseSheet();
    const [toSheet, toPhoto] = await Promise.all([bySheet, byPhoto]);
    expect(shown[0]).toContain('The stock list as it stands:');
    expect(shown[0]).toContain('1. A4 printer paper, 12 boxes. The store room has them.');
    const list = await stock.theStock(ORG);
    expect(list.map((i) => i.name)).toEqual(['A4 printer paper', 'Bottled water', 'Hand sanitiser', 'HP 26A toner cartridges', 'Large brown envelopes', 'Staplers', 'Tea bags', 'Visitor badges']);
    const photoReads = bodyOf(toPhoto);
    console.log(`WHAT COMFORT READS AFTER HER PHOTO\n${photoReads}`);
    expect(bodyOf(toSheet).split('\n')[0]).toBe('Done. The stock list now has 8 items.');
    /* The photo's counts all match what the spreadsheet wrote, so nothing changed and the reply says so (the 21 December demo run, F3.3). */
    expect(photoReads.split('\n')).toEqual([
      'Every count you sent matches the stock list, so nothing has changed. It has 8 items.',
      '- The store room has 12 boxes of A4 printer paper',
      '- The kitchen has 20 cartons of bottled water',
      '- The washrooms have 8 bottles of hand sanitiser',
      '- The store room has 3 HP 26A toner cartridges',
      '- The front desk has 4 packs of large brown envelopes',
      '- The front desk has 5 staplers',
      '- The kitchen has 6 boxes of tea bags',
      '- The front desk has 50 visitor badges',
      'If any line is wrong, tell me the item and its right count.',
    ]);
  });

  it('an item the model named by its number is that item, even when the list grew before it was written', async () => {
    const { stock } = theTwoReadings();
    await stock.applyStock(ORG, 'u-comfort', [{ name: 'Tea bags', how: 'count', amount: 6, unit: 'boxes' }]);
    const shownTheModel = await stock.theStock(ORG);
    const read = await import('../suites/the-stock-said').then((m) => m.readWhatTheStockSays(jest.fn(async () => ({ kind: 'change', changes: [{ item: 1, how: 'in', amount: 2 }] })), shownTheModel, { words: '2 boxes of tea bags in' }));
    /* Somebody else adds "Bottled water", which comes before "Tea bags" on the list, before the change is written. */
    await stock.applyStock(ORG, 'u-fatima', [{ name: 'Bottled water', how: 'count', amount: 20, unit: 'cartons' }]);
    const { done } = await stock.applyStock(ORG, 'u-comfort', read!.changes);
    expect(done[0]).toMatchObject({ done: 'in', amount: 2, item: { name: 'Tea bags', count: 8 } });
    expect((await stock.theStock(ORG)).find((i) => i.name === 'Bottled water')!.count).toBe(20);
  });
});

describe('F3.7: the stock list is one of the office’s parts, beside each check-in', () => {
  /** What the model reads for one person asking for a snapshot on WhatsApp, and the answer the model gives back. */
  async function whatTheModelReads(userId: string) {
    const { prisma, stock } = aStockList();
    await stock.applyStock(ORG, 'u-comfort', [
      { name: 'Printer paper (A4)', how: 'count', amount: 15, unit: 'boxes', place: 'Store room', lowAt: 5 },
      { name: 'Toner, HP 26A', how: 'count', amount: 2, place: 'Store room', lowAt: 3 },
    ]);
    let read = '';
    const engine = aModelWhoseCheckFindsNothing({ extract: jest.fn(async (_system: string, history: any[]) => { read = history[0].content; return { found: true, lead: 'Here is where the office stands.', points: [] }; }) });
    await answerFromTheDocuments({ prisma, engine }, { organizationId: ORG, userId, question: 'Give me a snapshot of where the office stands right now.' });
    return read;
  }

  it('Fatima and Comfort read the list as the record of the office stock list, with where it stands; Tomas, a guest, reads none of it', async () => {
    const fatima = await whatTheModelReads('u-fatima');
    console.log(`WHAT THE MODEL READS FOR FATIMA\n${fatima}`);
    expect(fatima).toContain('DOCUMENT "the record of the office stock list":');
    expect(fatima).toContain('15 boxes of printer paper (A4)');
    expect(await whatTheModelReads('u-comfort')).toContain('DOCUMENT "the record of the office stock list":');
    const tomas = await whatTheModelReads('u-tomas');
    expect(tomas).not.toMatch(/stock|printer paper/i);
  });

  it('the answer’s rules make each record one part of the organisation, the stock list among them, with no rule of its own', () => {
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toContain('Each block named "the record of" something is one part of the organisation: a check-in, or the office stock list.');
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toContain('so an answer about the whole organisation covers each one');
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).not.toContain('"THE OFFICE STOCK LIST"');
  });
});

/*
 * F5.I5, AGAIN. Comfort's "5 boxes of printer paper in" (sent at 07:32) waited behind her spreadsheet in her own mail, and Hajiya Fatima, who asked
 * at 07:33, was told 12 boxes 28 seconds before it was read. A message from the keeper is marked as it arrives and cleared once read; an answer
 * about the stock waits for her marks, never for the asker's own, and a message from anybody else marks nothing.
 */
describe("F5.I5: Hajiya Fatima asks about paper while Comfort's message is still waiting to be read", () => {
  function withComfortsAddress() {
    const { prisma, stock } = aStockList();
    prisma.user.findUnique = jest.fn(async ({ where, select }: any) => (where.id === 'u-comfort' ? (select?.email ? { email: 'comfort.mail@halden.test' } : { firstName: 'Comfort', lastName: 'Adaji' }) : null));
    prisma.person = { findMany: jest.fn(async () => [{ email: null, phone: '+234 803 000 0001' }]) };
    return { prisma, stock };
  }

  it('her answer reads the list after Comfort\'s message is read: 17 boxes, not 12', async () => {
    const { stock } = withComfortsAddress();
    await stock.applyStock(ORG, 'u-comfort', [{ name: 'Printer paper (A4)', how: 'count', amount: 12, unit: 'boxes', place: 'Store room' }] as any);
    const read = await stock.aKeepersMessageCameIn({ id: ORG }, 'Comfort.Mail@halden.test');
    const fatima = stock.theStockListSaid(ORG, 'u-fatima');
    await new Promise((go) => setImmediate(go));
    await stock.applyStock(ORG, 'u-comfort', [{ name: 'Printer paper (A4)', how: 'in', amount: 5 }] as any);
    read();
    const forFatima = await fatima;
    console.log(`WHAT ASK READS FOR FATIMA\n${forFatima}`);
    expect(forFatima).toContain('The store room has 17 boxes of printer paper (A4).');
  });

  it('Comfort never waits on her own message, and nobody waits on a message from anybody else', async () => {
    const { stock } = withComfortsAddress();
    const hers = await stock.aKeepersMessageCameIn({ id: ORG }, '2348030000001');
    const notHers = await stock.aKeepersMessageCameIn({ id: ORG }, 'tunde@halden.test');
    const started = Date.now();
    await stock.theStockListSaid(ORG, 'u-comfort', 2_000);
    expect(Date.now() - started).toBeLessThan(1_000);
    notHers();
    /* Somebody else does wait on Comfort's message still unread, up to the wait. */
    const waited = Date.now();
    await stock.theStockListSaid(ORG, 'u-fatima', 300);
    expect(Date.now() - waited).toBeGreaterThanOrEqual(250);
    hers();
  });
});
