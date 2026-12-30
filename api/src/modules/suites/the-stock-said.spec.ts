import { STOCK_PROMPT, readWhatTheStockSays, stockSaidForAsk, theListForTheModel, whatWasDoneSaid, whatWasDoneSaidInBlocks, WHAT_THE_STOCK_LIST_KEEPS, ONLY_THE_KEEPER, anItemSaid, howMany, type AStockItem } from './the-stock-said';
import { asAnEmail, asATextMessage } from '../public-api/a-reply-reads-as-a-text-message';
import { inParagraphs } from '../email/the-email-parts';
import { greeted } from '../email/a-forward-from-a-team-member';
import { thePlaces, whatAFileIsFor } from '../assistant/what-a-file-is-for';

/**
 * THE OFFICE STOCK LIST, KEPT BY TELLING GROUNDWORK, AS COMFORT AND HAJIYA FATIMA READ IT (the 19 December demo recording, 19 December 2026, issue 10).
 *
 * Comfort keeps the office supplies. Her list had 10 boxes of A4 printer paper in the store room; "5 boxes of printer paper in" and "2 boxes of
 * printer paper out to the front desk." followed, so the count is 13, and Ask answers from the list, never from the sheet sent before it.
 * The model is stubbed: what is checked is what the product does with its reading, and what each person reads.
 */

const PAPER: AStockItem = { id: 'e-paper', name: 'A4 printer paper', count: 10, unit: 'boxes', place: 'the store room', lowAt: null };
const TONER: AStockItem = { id: 'e-toner', name: 'Toner cartridges', count: 8, unit: null, place: 'the store room', lowAt: 2 };
const plain = (s: string) => expect(s).not.toMatch(/\w:\s|→|\bAI\b|account/);

describe('an item is named the way a person says it after a count (the 21 December demo run, F3.3 and F3.6)', () => {
  /*
   * The sheet's "Printer paper (A4), boxes" and "Toner, HP 26A" were kept as their names, so Comfort read "15 boxes of A4 printer paper (boxes)"
   * and "3 toner, HP 26A". The name is the model's to give, so the instruction asks for it as said after a count, with what it is counted in
   * as its unit. Checked against the real model on that sheet on 21 December: "12 boxes of A4 printer paper" and "3 HP 26A toner cartridges".
   */
  it('the instruction asks for the name without its unit and never turned around', () => {
    expect(STOCK_PROMPT).toContain('never what it is counted in, which is its unit, and never turned around with a comma or brackets');
    expect(STOCK_PROMPT).not.toContain('"printer paper" is "A4 printer paper (boxes)"');
  });

  it('a count, its unit and the item are each said once', () => {
    const list: AStockItem[] = [{ ...PAPER, count: 12 }, { id: 'e-t', name: 'HP 26A toner cartridges', count: 3, unit: null, place: 'the store room', lowAt: null }];
    expect(whatWasDoneSaid(list.map((item) => ({ done: 'count' as const, item, amount: item.count!, before: null, note: null, isNew: true })), list).split('\n').slice(1, 3)).toEqual([
      '- The store room has 12 boxes of A4 printer paper',
      '- The store room has 3 HP 26A toner cartridges',
    ]);
  });
});

describe('the model reads what a message means for the list, and the product keeps only what is sound', () => {
  it('names an item on the list by its number, turned into that item, a new one by name, and drops a line with no amount', async () => {
    const extract = jest.fn(async () => ({ kind: 'change', changes: [
      { item: 1, how: 'in', amount: 5 },
      { name: 'Liquid soap', how: 'count', amount: 10, unit: 'bottles' },
      { item: 2, how: 'out' },
      { item: 9, how: 'in', amount: 1 },
    ] }));
    const read = await readWhatTheStockSays(extract, [PAPER, TONER], { words: '5 boxes of printer paper in' });
    expect(read).toEqual({ kind: 'change', changes: [
      { id: 'e-paper', name: null, how: 'in', amount: 5, unit: null, place: null, lowAt: null, note: null },
      { id: null, name: 'Liquid soap', how: 'count', amount: 10, unit: 'bottles', place: null, lowAt: null, note: null },
    ] });
    const content = (extract.mock.calls[0] as any)[1][0].content as string;
    expect(content).toContain('1. A4 printer paper, 10 boxes. The store room has them.');
    expect(content).toContain('What they wrote: "5 boxes of printer paper in"');
  });

  it('a change with nothing sound in it is not a change, and no model is no reading', async () => {
    expect(await readWhatTheStockSays(jest.fn(async () => ({ kind: 'change', changes: [] })), [PAPER], { words: 'x' })).toEqual({ kind: 'other', changes: [] });
    expect(await readWhatTheStockSays(undefined, [PAPER], { words: 'x' })).toBeNull();
  });

  it('a sheet sent with it is read with the words', async () => {
    const extract = jest.fn(async () => ({ kind: 'change', changes: [] }));
    await readWhatTheStockSays(extract, [], { words: 'Here is our current stock list.', file: { name: 'stock-list.xlsx', words: 'Item | Count | Place\nA4 printer paper | 10 boxes | Store room' } });
    const content = (extract.mock.calls[0] as any)[1][0].content as string;
    expect(content).toContain('The stock list is empty.');
    expect(content).toContain('stock-list.xlsx');
    expect(content).toContain('A4 printer paper | 10 boxes');
  });
});

describe('what Comfort reads back', () => {
  it('paper in, then out to the front desk, said with the count now', () => {
    const in5 = whatWasDoneSaid([{ done: 'in', item: { ...PAPER, count: 15 }, amount: 5, before: 10, note: null, isNew: false }], []);
    expect(in5).toBe('Done. There are now 15 boxes of A4 printer paper in stock.');
    const out2 = whatWasDoneSaid([{ done: 'out', item: { ...PAPER, count: 13 }, amount: 2, before: 15, note: 'to the front desk', isNew: false }], []);
    expect(out2).toBe('Done. 2 went out to the front desk. There are now 13 boxes of A4 printer paper in stock.');
    plain(in5); plain(out2);
  });

  it('a correction says the count it replaced, and running low when it is', () => {
    const said = whatWasDoneSaid([{ done: 'count', item: { ...TONER, count: 2 }, amount: 2, before: 8, note: null, isNew: false }], []);
    expect(said).toBe('Done. I changed the count from 8 to 2. There are now 2 toner cartridges in stock. That is at or below 2, the count at which it is running low.');
    plain(said);
  });

  it('a list sent whole comes back whole, to be checked', () => {
    const list = [{ ...PAPER, count: 12 }, { ...TONER, count: 8 }];
    const said = whatWasDoneSaid(list.map((item) => ({ done: 'count' as const, item, amount: item.count!, before: null, note: null, isNew: true })), list);
    expect(said.split('\n')).toEqual([
      'Done. The stock list now has 2 items.',
      '- The store room has 12 boxes of A4 printer paper',
      '- The store room has 8 toner cartridges',
      'If any line is wrong, tell me the item and its right count.',
    ]);
  });

  /* The 21 December demo run, F3.3: the photo of the paper list matched every count kept, and Comfort read "Done. The stock list now has 8 items." */
  it('a list that only matches what is kept says it matched, never "Done"', () => {
    const list = [{ ...PAPER, count: 12 }, { ...TONER, count: 8 }];
    const same = whatWasDoneSaid(list.map((item) => ({ done: 'count' as const, item, amount: item.count!, before: item.count, note: null, isNew: false })), list);
    expect(same.split('\n')[0]).toBe('Every count you sent matches the stock list, so nothing has changed. It has 2 items.');
    /* One count that moved is a change. */
    const one = whatWasDoneSaid([{ done: 'count' as const, item: list[0], amount: 12, before: 10, note: null, isNew: false }, { done: 'count' as const, item: list[1], amount: 8, before: 8, note: null, isNew: false }], list);
    expect(one.split('\n')[0]).toBe('Done. The stock list now has 2 items.');
  });

  /* The 20 December demo re-record, F5.I3: by email the list came back as plain lines. The email Comfort reads now draws it as a table, with the
     Stock list page's columns; on WhatsApp and in the app she still reads the lines. */
  it('a list sent back by email is a table, and the same list on WhatsApp is its lines', () => {
    const list = [{ ...PAPER, count: 12 }, { ...TONER, name: 'HP 26A toner cartridges', count: 3, details: { Supplier: 'Kano Stationers' } }];
    const reply = { blocks: whatWasDoneSaidInBlocks(list.map((item) => ({ done: 'count' as const, item, amount: item.count!, before: null, note: null, isNew: true })), list), composedBy: 'rules' as const, lane: 'keep_the_stock' };
    const mail = greeted('Comfort', asAnEmail(reply));
    expect(mail).toBe([
      'Hello Comfort,',
      '',
      'Done. The stock list now has 2 items.',
      '',
      '| Item | How many | Where it is kept | Supplier |',
      /* CHANGED (recording 18, F3): a place in a list's column is a name with a capital and no "the", on the page and in the email, from one owner (aPlaceAsListed). */
      '| A4 printer paper | 12 boxes | Store room |  |',
      '| HP 26A toner cartridges | 3 | Store room | Kano Stationers |',
      '',
      'If any line is wrong, tell me the item and its right count.',
    ].join('\n'));
    const html = inParagraphs(mail);
    expect(html).toMatch(/>Done\. The stock list now has 2 items\.<\/p><table/);
    expect(html.match(/<th [^>]*>([^<]*)<\/th>/g)!.map((t) => t.replace(/<[^>]+>/g, ''))).toEqual(['Item', 'How many', 'Where it is kept', 'Supplier']);
    expect(html.match(/<tr><td [^>]*>([^<]*)<\/td>/g)!.map((t) => t.replace(/<[^>]+>/g, ''))).toEqual(['A4 printer paper', 'HP 26A toner cartridges']);
    expect(html).toMatch(/>3<\/td><td [^>]*>Store room<\/td>/);
    expect(html).not.toContain('| Item');
    expect(asATextMessage(reply)).toBe([
      'Done. The stock list now has 2 items.',
      '- The store room has 12 boxes of A4 printer paper',
      '- The store room has 3 HP 26A toner cartridges',
      'If any line is wrong, tell me the item and its right count.',
    ].join('\n\n').replace('\n\n- The store room has 3', '\n- The store room has 3'));
  });

  it('an email with no table is drawn as paragraphs, as before', () => {
    /* Changed 30 December 2026 (every email looks right): each paragraph carries the design's own size and colour, so the style is left out of what is compared. */
    expect(inParagraphs('Hello Ada,\n\nDone. There are now 17 boxes of printer paper in stock.\nThank you.').replace(/ style="[^"]*"/g, '')).toBe('<p>Hello Ada,</p><p>Done. There are now 17 boxes of printer paper in stock.<br>Thank you.</p>');
  });

  it('more out than the list holds is refused in a sentence', () => {
    const said = whatWasDoneSaid([{ done: 'not enough', item: { ...TONER, count: 1 }, amount: 3 }], []);
    expect(said).toBe('I did not take out 3 toner cartridges, because the list has only 1. Tell me the right count, and I will set it.');
  });

  it('what the list keeps, asked for the list, and who keeps it, in full sentences', () => {
    for (const s of [WHAT_THE_STOCK_LIST_KEEPS(0, null), WHAT_THE_STOCK_LIST_KEEPS(3, ['count', 'place']), ONLY_THE_KEEPER('Comfort Adaji'), ONLY_THE_KEEPER(null)]) plain(s);
    expect(WHAT_THE_STOCK_LIST_KEEPS(0, null)).toContain('Please send me your current stock list');
    expect(ONLY_THE_KEEPER('Comfort Adaji')).toBe('Comfort Adaji keeps the office stock list, so please tell Comfort what came in or went out, or ask an admin. Nothing on the list has changed.');
  });
});

describe('the keeper chooses what each item records (the 19 December demo run, issue 12, F3.2 and F4.I1)', () => {
  it('until she has chosen, she is asked what to record for each item', () => {
    expect(WHAT_THE_STOCK_LIST_KEEPS(0, null)).toMatch(/^What should I record for each item\? For example its name, how many there are, what they are counted in, and where they are kept\./);
  });

  it('what she chose is said back in words, her own details included', () => {
    expect(WHAT_THE_STOCK_LIST_KEEPS(2, ['count', 'place', 'Supplier'], true)).toBe('Done. Each item on the stock list now records its name, how many there are, where they are kept and its supplier. It has 2 items now. Please send me your current stock list, as a spreadsheet, a photo of the paper list, or typed out, and I will set it up and send it back to you to check. After that, tell me what comes in and goes out, for example “5 boxes of printer paper in”.');
  });

  it('the model reads what she wants recorded, and a detail of her own on a change', async () => {
    const setup = await readWhatTheStockSays(jest.fn(async () => ({ kind: 'setup', records: ['count', 'place', 'low_at', 'Supplier'] })), [], { words: 'Its name, how many, where it is kept, when to reorder, and the supplier.' });
    expect(setup).toEqual({ kind: 'setup', changes: [], records: ['count', 'place', 'lowAt', 'Supplier'] });
    const change = await readWhatTheStockSays(jest.fn(async () => ({ kind: 'change', changes: [{ item: 1, how: 'count', amount: 6, details: [{ detail: 'Supplier', value: 'Kano Stationers' }, { detail: 'Colour', value: 'Black' }] }] })), [PAPER], { words: 'x' }, ['Supplier']);
    expect(change!.changes[0].details).toEqual({ Supplier: 'Kano Stationers' });
  });

  it('the model is told the same thing in other words is the same item, and is shown her own details', async () => {
    const extract = jest.fn(async () => ({ kind: 'other' }));
    await readWhatTheStockSays(extract, [{ ...PAPER, details: { Supplier: 'Kano Stationers' } }], { words: 'x' }, ['Supplier']);
    expect((extract.mock.calls[0] as any)[0]).toContain('"Large brown envelopes" is "Envelopes (large brown)"');
    const content = (extract.mock.calls[0] as any)[1][0].content as string;
    expect(content).toContain('1. A4 printer paper, 10 boxes. The store room has them. Its supplier is Kano Stationers.');
    expect(content).toContain("Each item also records these details of the keeper's own: Supplier.");
  });

  it('an admin saying who keeps it is read as the keeper, by name', async () => {
    const read = await readWhatTheStockSays(jest.fn(async () => ({ kind: 'keeper', keeper: 'Comfort Adaji' })), [], { words: 'Comfort Adaji keeps our stock list now.' });
    expect(read).toEqual({ kind: 'keeper', changes: [], keeper: 'Comfort Adaji' });
    expect((await readWhatTheStockSays(jest.fn(async () => ({ kind: 'keeper' })), [], { words: 'x' }))!.kind).toBe('other');
  });
});

describe('what Ask reads for Hajiya Fatima', () => {
  it('the count as it stands, with who changed it last, and that it is newer than any sheet', () => {
    const last = new Map([['e-paper', { at: new Date('2026-12-18T10:00:00Z'), by: 'Comfort Adaji', kind: 'out', change: -2, note: 'to the front desk' }]]);
    const said = stockSaidForAsk([{ ...PAPER, count: 13 }, { ...TONER, count: 2 }, { ...TONER, id: 'e-mop', name: 'Mops', count: null }], last, 'Africa/Lagos')!;
    expect(said).toContain('newer than any stock sheet or photo of a list sent before');
    /* Changed 24 December 2026 (the 21 December demo run, G): each item says the time it last changed, not only the day. */
    expect(said).toContain('The store room has 13 boxes of A4 printer paper. It last changed at 11:00am on Friday 18 December 2026, when Comfort Adaji took 2 boxes of A4 printer paper out to the front desk.');
    expect(said).toContain('The store room has 2 toner cartridges. It is running low, at or below 2.');
    expect(said).not.toContain('Mops');
  });

  /* The 21 December demo run, F4.E6: a report written from the list at her yes said "on hand" for counts that changed while it was being
     written. Whoever reads the list is told when the counts stood, in the office's own day and time. */
  it('says the time the list was read, so a report written from it is true about when', () => {
    const at = new Date('2027-01-08T07:29:40Z');
    const said = stockSaidForAsk([{ ...PAPER, count: 12 }], new Map(), 'Africa/Lagos', { keeper: 'Comfort Adaji', beingRead: null, at });
    expect(said).toContain('This is the office stock list as it stood at 8:29am on Friday 8 January 2027, after every item logged in and out.');
    plain(said);
  });

  /* The 21 December demo run, F5.I5: Hajiya Fatima asked about printer paper while Comfort's sheet was still being read, Ask had no stock
     block at all, and she read "Nothing about printer paper has come to you here". What she is read now, in each state of the list. */
  it('an empty list says who keeps it and that it has no counts yet, never nothing', () => {
    const said = stockSaidForAsk([], new Map(), 'Africa/Lagos', { keeper: 'Comfort Adaji', beingRead: null });
    expect(said).toBe('Comfort Adaji keeps the office stock list. The list has no counts on it yet.');
    expect(stockSaidForAsk([], new Map(), 'Africa/Lagos')).toBe('The office stock list is kept by the admins. The list has no counts on it yet.');
    plain(said);
  });

  it('a sheet still being read is said, with who sent it, empty list or not', () => {
    const now = { keeper: 'Comfort Adaji', beingRead: { by: 'Comfort Adaji', since: new Date('2027-01-11T07:31:00Z') } };
    expect(stockSaidForAsk([], new Map(), 'Africa/Lagos', now)).toBe('Comfort Adaji keeps the office stock list. Comfort Adaji has sent a stock sheet, and it is still being read into the list. Its counts will be on the list once it is read.');
    const said = stockSaidForAsk([{ ...PAPER, count: 12 }], new Map(), 'Africa/Lagos', now);
    expect(said.split('\n')).toEqual([
      'Comfort Adaji keeps the office stock list. Comfort Adaji has sent a stock sheet, and it is still being read into the list. Once it is read, the counts below may change.',
      'This is the office stock list as it stands now, after every item logged in and out.',
      'The store room has 12 boxes of A4 printer paper.',
    ]);
    plain(said);
  });

  it('the model is shown the list numbered', () => {
    expect(theListForTheModel([PAPER])).toBe('The stock list as it stands:\n1. A4 printer paper, 10 boxes. The store room has them.');
  });
});

describe('a stock sheet or a photo of the list goes into it, only for whoever keeps it', () => {
  const could = { checkIn: null, receipt: null, report: false, desk: null, spending: false, history: { organisation: 'Halden' } };
  it('the stock list is a place only for its keeper', () => {
    expect(thePlaces(could)).toEqual(['history']);
    expect(thePlaces({ ...could, stock: true })).toEqual(['stock', 'history']);
  });

  it('the model picks it, and the decision keeps it', async () => {
    const extract = jest.fn(async () => ({ for: 'stock' }));
    expect(await whatAFileIsFor(extract, { ...could, stock: true }, { fileName: 'stock-list.xlsx', named: true, caption: 'Here is our current stock list.', words: 'Item Count Place' })).toBe('stock');
    const offered = (extract.mock.calls[0] as any)[1][0].content as string;
    expect(offered).toContain('stock (into the office stock list)');
  });
});

/* The 21 December demo run, F3.3, F3.5 and F3.6: Comfort read "17 boxes of A4 printer paper (boxes)" and "kept in Store room". */
describe('an item said in a sentence, as Comfort reads it', () => {
  const paper: AStockItem = { id: 'paper', name: 'A4 printer paper (boxes)', count: 17, unit: 'boxes', place: 'Store room', lowAt: null };
  it('says its unit once, and its place as it reads inside a sentence', () => {
    expect(anItemSaid(paper)).toBe('The store room has 17 boxes of A4 printer paper');
    expect(anItemSaid({ ...paper, place: 'Front desk' })).toBe('The front desk has 17 boxes of A4 printer paper');
    expect(anItemSaid({ ...paper, place: "Ngozi's office" })).toBe("Ngozi's office has 17 boxes of A4 printer paper");
    expect(whatWasDoneSaid([{ done: 'in', item: paper, amount: 5, before: 12, note: null, isNew: false }], [paper])).toBe('Done. There are now 17 boxes of A4 printer paper in stock.');
  });
  it('keeps a bracket that is not its unit', () => {
    expect(howMany(3, { name: 'Printer paper (A4)', unit: 'boxes' })).toBe('3 boxes of printer paper (A4)');
  });
});
