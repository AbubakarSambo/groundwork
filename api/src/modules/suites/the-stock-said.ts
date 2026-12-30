/**
 * THE OFFICE STOCK LIST, KEPT BY TELLING GROUNDWORK (the 19 December demo recording, 19 December 2026, issue 10).
 *
 * Comfort keeps the office's supplies: printer paper, toner, soap, mops. She sent her stock sheet by email and a photo of the paper list on
 * WhatsApp, then "5 boxes of printer paper in" and "2 boxes of printer paper out to the front desk." Each was passed to the admins, nothing
 * was counted, and Hajiya Fatima was told 12 boxes from the January sheet when the right count was 15.
 *
 * Now the model reads what she says, or the sheet or photo she sends, beside the list as it stands, and says what changes: items in, items
 * out, or a count set (a list, or a correction). It never guesses an item: it names one from the list by its number, or gives a new name.
 * The stock list's own writer (StockService.applyStock) checks and writes each change with who and when, and what is said back is
 * written here from what was written, never by the model. The list is the one count: Ask reads it (stockSaidForAsk), and so does the board.
 */
import type { TextBlock } from '../assistant/a-reply-is-a-payload-not-a-string';

/** One item on the list as the model and the sentences read it. */
export interface AStockItem { id: string; name: string; count: number | null; unit: string | null; place: string | null; lowAt: number | null; details?: Record<string, string>; /** How one of it is said after "1". */ oneSaid?: string | null }

/**
 * One change the model read. `id` is the item on the list it is, by meaning, or null for a new one named in `name`. The model names an item by
 * its number on the list it was shown, and that number is turned into the item here, against that same list, so a list that grew or was
 * re-sorted before the change is written can never move it onto another item.
 */
export interface AStockChange { id: string | null; name: string | null; how: 'in' | 'out' | 'count'; amount: number; unit: string | null; place: string | null; lowAt: number | null; note: string | null; details?: Record<string, string>; /** How one of it is said after "1", such as "shredder". */ one?: string | null; /** The move this puts right, by its id, where they corrected an amount they gave before. */ corrects?: string | null }

/**
 * What the message is about the stock: changes to make, a wish to set the list up, a question about it, or none of these. `records` is what
 * they said each item should record, where they said it: count, unit, place or lowAt, or a few words of their own for anything else.
 */
export interface TheStockRead { kind: 'change' | 'setup' | 'keeper' | 'question' | 'other'; changes: AStockChange[]; records?: string[]; keeper?: string }

export const STOCK_PROMPT = `Somebody wrote to Groundwork, their office assistant, about the office's stock list: its supplies, such as printer paper, toner, soap and mops. Read what they wrote, and any stock sheet or photo of a list that came with it, beside the stock list as it stands, and say what it means for the list.

- change: it changes the list. Items came in ("5 boxes of printer paper in", "we received 10 soaps") are how in, with how many. Items went out or were used ("2 boxes of printer paper out to the front desk") are how out, with how many. A list or a sheet of what is in stock, or a count they give or correct ("the toner cartridges are 6, not 8", "we have 4 mops"), is how count, with the count as it is now. When they put right how many came in or went out in a move they told before ("sorry, we used 2 toner, not 4"), it is that move put right, not a count: the same how as that move, amount the right number, and corrects the number of that move from the newest moves. A sheet or a photo of a list is one count for every line on it.
- setup: they want to keep a stock list here, or say what each item should record, and give no items or counts. When they say what each item should record, give records: count for how many there are, unit for what they are counted in, place for where they are kept, low_at for when it is running low, and a few words of their own for anything else, such as Supplier.
- keeper: they say who keeps the stock list, or ask for somebody to keep it ("Comfort Adaji keeps our stock list now"). Give keeper as that person's name as they wrote it.
- question: they ask how much of something there is, or what is on the list, and change nothing.
- other: none of these.

For each change, give item as the number of the item on the list it is about, by meaning, or leave item empty when it is not on the list, and then give its name in a few words with a capital first letter, the way people say it in a sentence after a count, such as "A4 printer paper", "HP 26A toner cartridges" or "Large brown envelopes": never what it is counted in, which is its unit, and never turned around with a comma or brackets, so a sheet's "A4 printer paper (boxes)" is "A4 printer paper" in boxes, and "Toner, HP 26A" is "HP 26A toner cartridges". The same thing in other words or another order is the same item: "printer paper" is "A4 printer paper", and "Large brown envelopes" is "Envelopes (large brown)". Only a thing the list does not hold at all is new. Give unit as what it is counted in, in the plural, such as boxes, reams, packs, bottles or pieces, only when they say one or the list has one; leave it empty for things counted one by one, such as mops or toner cartridges. Give place only when they say where it is kept. Give note as what they said about the change, in a few words that follow the count: where it went or came from, such as "to the front desk" or "from the supplier", what it was used for, such as "for the big printer", or, for a count, why it is different, such as "after counting them again" or "after a mistake on the sheet": never when, which the record keeps. Give low_at only when they say the count at which it is running low or should be reordered. Where the list records details of the keeper's own, such as Supplier, give details for each one the message or sheet says, by that name. Give one as how a single one of it is said after the number 1, with its unit where it has one, such as "box of A4 printer paper", "shredder" or "HP 26A toner cartridge". Never invent an item, a count or a place.`;

export const STOCK_SCHEMA = {
  name: 'what_it_means_for_the_stock',
  description: 'What the message means for the office stock list.',
  input_schema: {
    type: 'object',
    properties: {
      kind: { type: 'string', enum: ['change', 'setup', 'keeper', 'question', 'other'] },
      keeper: { type: 'string', description: 'For keeper: the name of the person who keeps the stock list.' },
      records: { type: 'array', items: { type: 'string' }, description: 'For setup: what each item should record, where they said it.' },
      changes: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            item: { type: 'integer', description: 'The number of the item on the list, or leave it out for a new item.' },
            name: { type: 'string' },
            how: { type: 'string', enum: ['in', 'out', 'count'] },
            amount: { type: 'integer', description: 'How many came in or went out, or for a count, the count now.' },
            unit: { type: 'string' },
            place: { type: 'string' },
            low_at: { type: 'integer' },
            note: { type: 'string' },
            one: { type: 'string', description: 'How a single one of it is said after the number 1, such as "box of A4 printer paper" or "shredder".' },
            corrects: { type: 'integer', description: 'The number of the move this puts right, from the newest moves, where they corrected how many came in or went out.' },
            details: { type: 'array', items: { type: 'object', properties: { detail: { type: 'string' }, value: { type: 'string' } }, required: ['detail', 'value'] }, description: 'Details of the keeper\'s own the message gives for this item.' },
          },
          required: ['how', 'amount'],
        },
      },
    },
    required: ['kind'],
  },
};

type Extract = (system: string, messages: { role: 'user'; content: string }[], tool: any, opts?: any) => Promise<any>;

const clean = (v: unknown, max: number): string | null => (typeof v === 'string' && v.replace(/\s+/g, ' ').trim() ? v.replace(/\s+/g, ' ').trim().slice(0, max) : null);
const whole = (v: unknown): number | null => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 1_000_000 ? v : null);

/** The list as the model reads it: one numbered line per item, and the details of the keeper's own each item records. */
export function theListForTheModel(list: AStockItem[], own: string[] = []): string {
  const theirOwn = own.length ? [`Each item also records these details of the keeper's own: ${own.join(', ')}.`] : [];
  if (!list.length) return ['The stock list is empty.', ...theirOwn].join('\n');
  const detailsOf = (i: AStockItem) => Object.entries(i.details ?? {}).filter(([, v]) => v).map(([k, v]) => ` Its ${k.toLowerCase()} is ${v}.`).join('');
  /* Each line starts with the item's own name, which the model matches a message to; where it is kept is said the keeper's way (thePlaceHasIt). */
  return ['The stock list as it stands:', ...list.map((i, n) => `${n + 1}. ${itsName(i)}${i.count !== null ? `, ${i.count}${i.unit ? ` ${i.unit}` : ''}` : ', no count yet'}.${i.place ? ` ${thePlaceHasIt(i)}` : ''}${detailsOf(i)}`), ...theirOwn].join('\n');
}

/** The one reading of a message about the stock. Null when the model was not reached. `moves` are the newest moves, as the history says them. */
export async function readWhatTheStockSays(extract: Extract | undefined, list: AStockItem[], said: { words: string; file?: { name: string; words: string } | null }, own: string[] = [], moves: { id: string; said: string }[] = []): Promise<TheStockRead | null> {
  if (typeof extract !== 'function') return null;
  const content = [
    theListForTheModel(list, own),
    ...(moves.length ? ['', 'The newest moves, newest first:', ...moves.map((m, n) => `${n + 1}. ${m.said}`)] : []),
    '',
    `What they wrote: "${String(said.words ?? '').slice(0, 2000)}"`,
    ...(said.file ? ['', `The file that came with it, ${said.file.name}, says:`, String(said.file.words ?? '').slice(0, 12_000)] : []),
  ].join('\n');
  const raw = await extract(STOCK_PROMPT, [{ role: 'user', content }], STOCK_SCHEMA, { thinkingBudget: 1024 }).catch(() => null);
  if (!raw || typeof raw !== 'object') return null;
  const kind = (['change', 'setup', 'keeper', 'question', 'other'] as const).find((k) => k === raw.kind) ?? 'other';
  const changes: AStockChange[] = [];
  for (const c of Array.isArray(raw.changes) ? raw.changes : []) {
    const how = (['in', 'out', 'count'] as const).find((h) => h === c?.how);
    const amount = whole(c?.amount);
    const id = Number.isInteger(c?.item) && c.item >= 1 && c.item <= list.length ? list[c.item - 1].id : null;
    const name = clean(c?.name, 120);
    if (!how || amount === null || (id === null && !name)) continue;
    const details = Object.fromEntries((Array.isArray(c?.details) ? c.details : []).map((d: any) => [clean(d?.detail, 60), clean(d?.value, 200)]).filter(([k, v]: any) => k && v && own.some((o) => o.toLowerCase() === String(k).toLowerCase())));
    const corrects = Number.isInteger(c?.corrects) && c.corrects >= 1 && c.corrects <= moves.length ? moves[c.corrects - 1].id : null;
    changes.push({ id, name, how, amount, unit: clean(c?.unit, 40), place: clean(c?.place, 120), lowAt: whole(c?.low_at), note: clean(c?.note, 200), ...(clean(c?.one, 160) ? { one: clean(c?.one, 160) } : {}), ...(Object.keys(details).length ? { details } : {}), ...(corrects ? { corrects } : {}) });
  }
  const records = (Array.isArray(raw.records) ? raw.records : []).map((r: unknown) => clean(r, 60)).filter((r: string | null): r is string => !!r).map((r: string) => (r === 'low_at' ? 'lowAt' : r));
  const keeper = clean(raw.keeper, 120);
  return { kind: (kind === 'change' && !changes.length) || (kind === 'keeper' && !keeper) ? 'other' : kind, changes, ...(records.length ? { records } : {}), ...(keeper ? { keeper } : {}) };
}

/** "Toner cartridges" reads "toner cartridges" inside a sentence, and "Store room" reads "store room"; "A4 printer paper" stays as it is. */
const inASentence = (name: string) => (/^[A-Z][a-z]/.test(name) ? `${name.charAt(0).toLowerCase()}${name.slice(1)}` : name);

/**
 * "15 boxes of A4 printer paper", or "6 toner cartridges" where there is no unit, and one of it as it is said for one: "1 shredder", never
 * "1 shredders" (recording 21, F3.6A).
 */
export function howMany(count: number, i: { name: string; unit: string | null; oneSaid?: string | null }): string {
  if (count === 1 && i.oneSaid) return `1 ${i.oneSaid}`;
  return i.unit ? `${count} ${i.unit} of ${inASentence(itsName(i))}` : `${count} ${inASentence(itsName(i))}`;
}

/**
 * AN ITEM'S NAME WITHOUT ITS UNIT, as it is written to the list: the unit has its own field, so "A4 printer paper (boxes)" counted in boxes is
 * kept as "A4 printer paper" (the 21 December demo run, F3.5 and F3.6; recording 21, F3.6A). A bracket that is not its unit stays.
 */
export function aNameWithoutItsUnit(name: string, unit: string | null | undefined): string {
  const u = (unit ?? '').trim().toLowerCase();
  return u ? name.replace(/\s*\(([^()]*)\)\s*$/, (all, inside: string) => (inside.trim().toLowerCase() === u ? '' : all)) : name;
}

/**
 * AN ITEM'S NAME AS IT IS SAID, THE ONE OWNER (recording 22, F3.3 to F3.6A). Applied only when a name was written, so an item set up before
 * kept "A4 printer paper (boxes)", and Comfort read "17 boxes of A4 printer paper (boxes)". Every sentence and list sent back names an item
 * through this, whatever its stored name holds.
 */
export function itsName(i: { name: string; unit: string | null }): string {
  return aNameWithoutItsUnit(i.name, i.unit);
}

/**
 * THE PLACE HAS THEM: "The front desk has 5 staplers.", "Ngozi's office has 2 boxes of A4 printer paper." Said this way there is no "in" or "at"
 * to choose, so it reads right for any place (recording 15, F3.6: "kept in front desk", then "kept in the front desk"). "The" goes in front where
 * the name has no word of its own there, such as "the", "our" or "Ngozi's", and a person's name keeps its capital.
 */
const thePlace = (place: string) => (/^[^\s]+['’]s\s/.test(place) ? place : /^(the|a|an|our|my|your|his|her|their|its)\s/i.test(place) ? inASentence(place) : `the ${inASentence(place)}`);
const Cap = (s: string) => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;
/** A place as it stands in a list's column, the page's and the email's: a name with a capital and no "the", so every row reads alike ("Store room"
    beside "Kitchen", recording 18, F3). "The" belongs to a sentence, which thePlace gives. Kept as it was said; only how it is listed is this. */
export const aPlaceAsListed = (place: string | null | undefined): string | null => {
  const p = (place ?? '').trim().replace(/^the\s+/i, '');
  return p ? Cap(p) : null;
};
/* "has" or "have" by the place's own word: "The washrooms have", "The store room has", "Ngozi's office has". */
const hasOrHave = (place: string) => (/[^s's’]s$/i.test(place.trim()) ? 'have' : 'has');
/** "The store room has them.", for a line that has already named the item. */
const thePlaceHasIt = (i: AStockItem) => `${Cap(thePlace(i.place!))} ${hasOrHave(i.place!)} ${i.count === 1 ? 'it' : 'them'}.`;
/** What is there, as a sentence: the place that has it where one is kept, else what there is. */
const whatThereIs = (i: AStockItem): string => {
  const what = i.count !== null ? howMany(i.count, i) : `${inASentence(itsName(i))}, with no count yet`;
  return i.place ? `${Cap(thePlace(i.place))} ${hasOrHave(i.place)} ${what}` : Cap(i.count !== null ? what : `${itsName(i)}, with no count yet`);
};

/** A move of stock as the record holds it: in, out, or a count set, with how many and where it went or came from. */
export interface AMove { kind: string; change: number; countAfter?: number | null; note: string | null; correctedFrom?: number | null }

/**
 * A MOVE OF STOCK IN ONE CLAUSE, THE ONE OWNER OF HOW IT IS SAID: the stock list's history and Ask both say it this way (recording 21,
 * F3.6A). "Comfort Adaji added 10 cartons of bottled water from the supplier", "took 2 boxes of A4 printer paper out to the front desk", and
 * a count set where nothing was before is an item added: "added 3 packs of A3 paper to the stock list", never "set the count of A3 paper to 3".
 */
export function aMoveSaid(m: AMove, item: { name: string; unit: string | null }, by: string): string {
  const where = (m.note ?? '').trim().replace(/^(?:in|out)\s+/i, '');
  const tail = where ? ` ${where}` : '';
  if (m.kind === 'in') return `${by} added ${howMany(m.change, item)}${tail}`;
  if (m.kind === 'out') return `${by} took ${howMany(-m.change, item)} out${tail}`;
  const now = m.countAfter ?? m.change;
  /* A count set over one already there is the keeper putting the count right, said as that, with the count it was and her reason where she
     gave one: "set the count of visitor badges to 45" read to the report writer as five badges gone with no explanation, beside her "i count
     them today", and her correction of the toner from 3 to 6 as a jump with no note (recording 22, F3.7). */
  return m.change === now ? `${by} added ${howMany(now, item)} to the stock list` : `${by} put the count of ${inASentence(itsName(item))} right, from ${now - m.change} to ${now}${where ? `, ${where}` : ''}`;
}

/**
 * A MOVE PUT RIGHT, said after it (recording 21, F3.6A: "took 4 toner out" stood after "we used 2, not 4"): the move says the right amount,
 * and this says what was first given. Empty for a move nobody corrected.
 */
export function aCorrectionSaid(m: AMove): string {
  return typeof m.correctedFrom === 'number' ? ` It was first given as ${m.correctedFrom}, and the person who told it corrected it to ${Math.abs(m.change)}.` : '';
}

/** One item as a line of the list sent back. */
export function anItemSaid(i: AStockItem): string {
  return whatThereIs(i);
}

/** What one change did, as written by the stock's own writer. */
export type AStockChangeDone =
  | { done: 'in' | 'out' | 'count'; item: AStockItem; amount: number; before: number | null; note: string | null; isNew: boolean }
  | { done: 'not enough'; item: AStockItem; amount: number }
  /** A move told before, put right: `amount` is the right number, `before` what was first said. */
  | { done: 'corrected'; item: AStockItem; amount: number; before: number; note: string | null; kind: 'in' | 'out' };

const isLow = (i: AStockItem) => i.lowAt !== null && i.count !== null && i.count <= i.lowAt;
const lowSaid = (i: AStockItem) => (isLow(i) ? ` That is at or below ${i.lowAt}, the count at which it is running low.` : '');

/** What the keeper reads back, from what was written. A list of several counts is sent back whole, to be checked. */
export function whatWasDoneSaid(done: AStockChangeDone[], list: AStockItem[]): string {
  return whatWasDoneSaidInBlocks(done, list).map((b) => b.body).join('\n');
}

/**
 * THE SAME, AS THE REPLY'S BLOCKS: a list sent back whole is its own block, its lines for a message and the same items as a table for an email,
 * with the columns the Stock list page has (the 20 December demo re-record, F5.I3: by email the list came back as plain lines).
 */
export function whatWasDoneSaidInBlocks(done: AStockChangeDone[], list: AStockItem[]): TextBlock[] {
  const counts = done.filter((d) => d.done === 'count');
  if (counts.length > 1) {
    const own = [...new Set(list.flatMap((i) => Object.keys(i.details ?? {}).filter((k) => String(i.details?.[k] ?? '').trim())))];
    const table = {
      heads: ['Item', 'How many', 'Where it is kept', ...own],
      rows: list.map((i) => [itsName(i), i.count !== null ? `${i.count}${i.unit ? ` ${i.unit}` : ''}` : 'No count yet', aPlaceAsListed(i.place) ?? '', ...own.map((k) => String(i.details?.[k] ?? ''))]),
    };
    /* What it did, said as it was: a list that only matched what was kept changed nothing, and is not "Done" (the 21 December demo run, F3.3). */
    const n = `${list.length} ${list.length === 1 ? 'item' : 'items'}`;
    const changed = counts.some((d) => d.done === 'count' && (d.isNew || d.before !== d.item.count));
    return [
      { type: 'text', body: changed ? `Done. The stock list now has ${n}.` : `Every count you sent matches the stock list, so nothing has changed. It has ${n}.` },
      { type: 'text', body: list.map((i) => `- ${anItemSaid(i)}`).join('\n'), table },
      /* No made-up example: "6, not 8" matched no line of Comfort's list (the 21 December demo run, F5.I3). */
      { type: 'text', body: 'If any line is wrong, tell me the item and its right count.' },
    ];
  }
  return [{ type: 'text', body: theChangesSaid(done) }];
}

function theChangesSaid(done: AStockChangeDone[]): string {
  return done.map((d) => {
    if (d.done === 'not enough') return `I did not take out ${howMany(d.amount, d.item)}, because the list has only ${d.item.count ?? 0}. Tell me the right count, and I will set it.`;
    if (d.done === 'corrected') {
      const where = (d.note ?? '').trim();
      /* Two sentences, never two parts joined by a colon (recording 22, F3.6A). */
      return `Done. I put it right. It was ${howMany(d.amount, d.item)} that ${d.kind === 'in' ? 'came in' : 'went out'}${where ? ` ${where}` : ''}, not ${d.before}. There ${d.item.count === 1 ? 'is' : 'are'} now ${howMany(d.item.count ?? 0, d.item)} in stock.${lowSaid(d.item)}`;
    }
    const now = `There ${d.item.count === 1 ? 'is' : 'are'} now ${howMany(d.item.count ?? 0, d.item)} in stock.`;
    if (d.done === 'count') return `Done. ${d.before !== null && d.before !== d.item.count ? `I changed the count from ${d.before} to ${d.item.count}. ` : ''}${now}${lowSaid(d.item)}`;
    const went = d.done === 'out' && d.note ? ` ${d.amount} went out ${d.note.replace(/^out\s+/i, '')}.` : '';
    return `Done.${d.isNew ? ` I added ${itsName(d.item)} to the stock list.` : ''}${went} ${now}${lowSaid(d.item)}`;
  }).join('\n\n');
}

/** What each item records, said in words: "its name, how many there are, and where they are kept". */
export function whatEachItemRecordsSaid(records: string[]): string {
  const said: Record<string, string> = { count: 'how many there are', unit: 'what they are counted in', place: 'where they are kept', lowAt: 'when it is running low' };
  const parts = ['its name', ...records.map((r) => said[r] ?? `its ${r.charAt(0).toLowerCase()}${r.slice(1)}`)];
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0];
}

/**
 * Asked to keep a list, or told what it records. Until the keeper has said what each item records, she is asked, as the brief for the office
 * asks: "What should I record for each item?" Once she has, it is said back, with the list asked for.
 */
export const WHAT_THE_STOCK_LIST_KEEPS = (items: number, records: string[] | null, justChosen = false) => {
  const theList = `${items ? `It has ${items} ${items === 1 ? 'item' : 'items'} now. ` : ''}Please send me your current stock list, as a spreadsheet, a photo of the paper list, or typed out, and I will set it up and send it back to you to check. After that, tell me what comes in and goes out, for example “5 boxes of printer paper in”.`;
  if (!records) return `What should I record for each item? For example its name, how many there are, what they are counted in, and where they are kept. Tell me in your own words, and add anything else you want kept, such as the supplier. ${theList}`;
  return `${justChosen ? 'Done. ' : ''}Each item on the stock list ${justChosen ? 'now records' : 'records'} ${whatEachItemRecordsSaid(records)}. ${theList}`;
};

/** Somebody who does not keep the list, telling it a change. */
export const ONLY_THE_KEEPER = (keeper: string | null) => keeper
  ? `${keeper} keeps the office stock list, so please tell ${keeper.split(' ')[0]} what came in or went out, or ask an admin. Nothing on the list has changed.`
  : 'Only an admin keeps the office stock list here, so please tell one of your admins what came in or went out. Nothing on the list has changed.';

/** Nothing on the list could be read from it. */
export const NOT_READ_FOR_THE_STOCK = 'I could not tell which item or how many from that, so nothing on the stock list has changed. Say it like “3 boxes of printer paper out”, or send the stock sheet.';

/** Who keeps the list, and a sheet still being read into it, as the one reader of the list knows them (StockService.theStockListSaid). */
/** `at`: when the list was read, so whatever is written from it says when the counts stood, not "now" (the 21 December demo run, F4.E6). */
export interface TheStockListNow { keeper: string | null; beingRead: { by: string | null; since: Date } | null; at?: Date | null }

/**
 * THE STOCK LIST FOR ASK AND THE REPORTS (one source). Every question about the stock, and every report, is answered from this, the count as it stands after every move in and
 * out, never from a sheet or photo sent before it. Said while the list is empty too, and while a sheet is still being read into it, so nobody
 * is told that nothing about the stock has come to them (the 21 December demo run, F5.I5).
 */
export function stockSaidForAsk(list: AStockItem[], last: Map<string, AMove & { at: Date; by: string | null }>, zone: string, now: TheStockListNow = { keeper: null, beingRead: null }): string {
  const counted = list.filter((i) => i.count !== null);
  const kept = now.keeper ? `${now.keeper} keeps the office stock list.` : 'The office stock list is kept by the admins.';
  const sheet = now.beingRead
    ? `${now.beingRead.by ?? 'Somebody'} has sent a stock sheet, and it is still being read into the list. ${counted.length ? 'Once it is read, the counts below may change.' : 'Its counts will be on the list once it is read.'}`
    : '';
  if (!counted.length) return [kept, sheet || 'The list has no counts on it yet.'].join(' ');
  const day = (d: Date) => `${d.toLocaleDateString('en-GB', { weekday: 'long', timeZone: zone })} ${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: zone })}`;
  const atTime = (d: Date) => `${d.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: zone }).replace(/\s/g, '')} on ${day(d)}`;
  /*
   * EACH ITEM WITH ITS OWN TIME (the 21 December demo run, G). Fatima's snapshot said the supplies were "fully stocked after Comfort Adaji
   * updated all eight items at 9:05am": the counts were set at 8:53am and only the paper moved at 9:05am, and the list gave one time for all of
   * it. Each item now says when it was last set or moved, and by whom, and its running-low level only where it has one.
   */
  const lines = counted.map((i) => {
    const m = last.get(i.id);
    const moved = m ? ` It last changed at ${atTime(m.at)}, when ${aMoveSaid(m, i, m.by ?? 'somebody')}.${aCorrectionSaid(m)}` : '';
    const own = Object.entries(i.details ?? {}).filter(([, v]) => v).map(([k, v]) => ` Its ${k.toLowerCase()} is ${v}.`).join('');
    const low = i.lowAt === null ? '' : isLow(i) ? ` It is running low, at or below ${i.lowAt}.` : ` It counts as running low at ${i.lowAt} or fewer.`;
    return `${i.place ? whatThereIs(i) : `There ${i.count === 1 ? 'is' : 'are'} ${howMany(i.count!, i)}`}.${low}${own}${moved}`;
  });
  /*
   * WHEN THE COUNTS STOOD, SAID WITH THEM (the 21 December demo run, F4.E6). A report is written from the list as it was read at her yes, and
   * takes minutes to write: Comfort logged 5 boxes of paper in a minute later, and the report, saying "stock on hand", gave 12 while Ask gave
   * 17. Both read this one list, and each says the time of its last move (`at`), so a report is true about the moment its counts are from.
   */
  const when = now.at ? `as it stood at ${atTime(now.at)}` : 'as it stands now';
  const standing = now.beingRead
    ? `This is the office stock list ${when}, after every item logged in and out.`
    : `This is the office stock list ${when}, after every item logged in and out. It is the count to answer from, and it is newer than any stock sheet or photo of a list sent before.`;
  return [[kept, sheet].filter(Boolean).join(' '), standing, ...lines].join('\n');
}
