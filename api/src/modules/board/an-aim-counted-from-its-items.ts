import { STAGE_DONE } from './an-offices-open-items';
import { theStagesKept } from './a-deals-stages-are-kept';
import { inWords } from '../../common/how-long-a-check-in-takes';
import { whatItCounts } from './a-target-said-again-is-that-target';

/**
 * AN AIM THAT COUNTS THINGS ON RECORD IS COUNTED FROM THOSE THINGS, AND EACH IS HELD BY WHOEVER THE LEAD GAVE IT TO (Msingi rounds 5 to 7,
 * U5 and U6; fix plan before round 8, group D).
 *
 * Baraka's check-in aims to move 4 depots onto Ledgerline. Tobi and Lerato said Nairobi, Nakuru and Kisumu went live, the board's own
 * items read Done for all three, and the target read "0 of 4" and "It has not moved since check-in 1", because nothing ever counted the
 * items against it: a number is landed only where the lead says it, and nobody says "we are at 3". And Baraka gave each person their
 * depots when he set the check-in up (Kito, depot supervisor at Nakuru; Lerato, logistics officer for Kisumu and Mombasa), yet the board
 * said "Nobody holds an individual target or share of the 4 depots".
 *
 * So the model reads, from the record, which items on record are the things each target counts, what it calls one counted (a depot is
 * "live"), and who the lead gave each one to at setup, in the words she described their work with. It reads; the code only keeps what
 * is on record (a real target, a real item, a real person) and counts: an item at Done is said done, and it is proven where a document
 * filed on it counts as proof. The count is the one counter every page reads (an-aim-is-counted-now.ts), so the board, the forecast,
 * the reports and My work all move when an item moves. Nothing is a lead's own number until she says it; this is what people said.
 */

/** Kept on each item the reading linked to a target (`fields._aim`), never shown as a detail (underscore). */
export const AIM_KEPT = '_aim';
export interface AnAimOnAnItem {
  /** The target it counts toward, or null where the reading said it counts toward none (read, so it is not asked again). */
  objectiveId: string | null;
  /** Who the lead gave it to at setup, or null where she gave it to nobody. */
  heldBy: string | null;
  /** What the target counts, plural, in the record's own word ("depots"). */
  thing: string | null;
  /** What one counted is called ("live"). */
  done: string | null;
  /** The one thing this item is, named as the target and the lead's setup name it ("Mombasa" for the item "Mombasa cutover"). */
  called?: string | null;
  /** What one of the things is, singular ("depot"). */
  one?: string | null;
}

export interface ATargetToCount { id: string; name: string; target: number | null; ownerParticipantId?: string | null; direction?: string | null; unit?: string | null }

/**
 * A TARGET ITEMS CAN COUNT IS ONE WHOSE NUMBER IS HOW MANY THINGS ARE DONE (fix plan 14, T1: D-02-R14-01). D2U2's "Yard overtime a week"
 * is a limit of 900 dollars, and "Reefer plug-in downtime a week" a limit of 4 hours. The reading linked the items "Overtime" and "Reefer
 * downtime" to them, the counter counted those items said done (none), and the stored figure read "0 dollars so far" beside Joy's 730.
 * A limit, a share, a date or a count kept at zero is not a count of things done, as the lead set it; nor is an amount of money. Such a
 * target is never put to the reading, so no item is ever linked to it, and it is never counted from items: its figure is the one people
 * gave. Whether any other amount (hours, kilos) is a count of things is the reading's to say; it is given each target's unit.
 */
export function aTargetItemsCanCount(t: Pick<ATargetToCount, 'name' | 'target' | 'direction' | 'unit'>): boolean {
  if (typeof t.target !== 'number' || !(t.target > 0)) return false;
  if (t.direction && t.direction !== 'AIM') return false;
  return whatItCounts(`${t.name ?? ''} ${t.unit ?? ''}`).kind !== 'money';
}
export interface AnItemToCount { id: string; name: string; stage: string | null; ownerParticipantId?: string | null; fields?: unknown }
export interface APersonWithTheirWork { id: string; name: string; work: string | null }

export const WHICH_ITEMS_AN_AIM_COUNTS_PROMPT = `You are reading a team's check-in record to say which of the things on record each target counts, and who the lead gave each one to.

You will be given the targets, each with its id, its name and its number with its unit where it has one; the items on record, each with its id, its name and its stage; and the people in the check-in, each with the work the lead gave them when the check-in was set up, in the lead's own words.

For each item, say:
- the target it is one of the things counted by, where it is. "Fit out 3 classrooms (Room A, Room B and the library) for the new term" counts the classrooms: the item "Room A" is one of them, and so is "Library fit-out", which is the library's fitting out. An item about something else, such as an order, a report, a form or a repair, is not one of the things the target counts, even where it names a classroom. Leave it with no target.
- what the thing is called, in the words the target and the lead's setup use for it: the item "Library fit-out" is "the library", and "Room A" is "Room A".
- who the lead gave that thing to at setup, read from the work the lead described for each person: "site lead for Room A" was given Room A; "facilities officer for Room B and the library" was given Room B and the library. Who said it, or who is doing the work now, is not who it was given to. Where the lead gave it to nobody, leave it empty.

A target whose number is an amount measured, such as hours, kilometres or kilos, rather than how many things are done, counts no items. Leave every item off it.

For each target that counts items, also say what it counts, as one plural word or short phrase from the record ("classrooms"), the same word for one of them ("classroom"), and the word for one that is counted ("finished", "signed", "delivered"). Where nothing says, use "done".

Only from what is given. An item may count toward one target at most. Never make up a target, an item or a person.`;

export const WHICH_ITEMS_AN_AIM_COUNTS_SCHEMA = {
  name: 'emit_which_items_each_target_counts',
  description: 'Emit, for each item, the target it is counted by and who the lead gave it to; and, for each target that counts items, its words.',
  input_schema: {
    type: 'object',
    properties: {
      items: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            itemId: { type: 'string', description: 'The id of the item.' },
            targetId: { type: 'string', description: 'The id of the target it is one of the things counted by. Empty where none.' },
            called: { type: 'string', description: 'The thing it is, named as the target and the setup name it ("the library"). Empty where it counts toward no target.' },
            givenTo: { type: 'string', description: 'The id of the person the lead gave it to at setup. Empty where nobody.' },
          },
          required: ['itemId'],
        },
      },
      targets: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            targetId: { type: 'string' },
            thing: { type: 'string', description: 'What it counts, plural ("classrooms").' },
            one: { type: 'string', description: 'The same word for one of them ("classroom").' },
            done: { type: 'string', description: 'The word for one that is counted ("live"), or "done".' },
          },
          required: ['targetId'],
        },
      },
    },
    required: ['items'],
  },
};

/** The targets, the items and the people, as the model is given them. */
export function theQuestionAboutWhichItems(targets: ATargetToCount[], items: AnItemToCount[], people: APersonWithTheirWork[]): string {
  return [
    'TARGETS',
    ...targets.map((t) => `- id ${t.id}: "${t.name}"${t.target != null ? `, ${t.target}${t.unit ? ` ${t.unit}` : ''}` : ''}`),
    '',
    'ITEMS ON RECORD',
    ...items.map((i) => `- id ${i.id}: "${i.name}"${i.stage ? `, at ${i.stage}` : ''}`),
    '',
    'PEOPLE, WITH THE WORK THE LEAD GAVE THEM AT SETUP',
    ...people.map((p) => `- id ${p.id}: ${p.name}${p.work ? `, ${p.work}` : ', no work given'}`),
  ].join('\n');
}

const aWord = (w: unknown): string | null => {
  const s = typeof w === 'string' ? w.trim().replace(/[.]+$/, '') : '';
  return s && s.length <= 40 && !/[\n:]/.test(s) ? s : null;
};

/**
 * WHAT HOLDS: a target on record with a number, an item on record, a person in the check-in. Every item read gets an answer, its target
 * or none, so an item is read once; one the model left out is not answered and is read again next time.
 */
export function onlyWhatIsOnRecord(
  answer: { items?: { itemId?: string; targetId?: string; givenTo?: string; called?: string }[]; targets?: { targetId?: string; thing?: string; one?: string; done?: string }[] } | null | undefined,
  targets: ATargetToCount[],
  items: AnItemToCount[],
  people: APersonWithTheirWork[],
): Map<string, AnAimOnAnItem> {
  const out = new Map<string, AnAimOnAnItem>();
  const counted = new Set(targets.filter(aTargetItemsCanCount).map((t) => t.id));
  const words = new Map<string, { thing: string | null; one: string | null; done: string | null }>();
  for (const t of answer?.targets ?? []) if (t?.targetId && counted.has(t.targetId)) words.set(t.targetId, { thing: aWord(t.thing), one: aWord(t.one), done: aWord(t.done) });
  for (const r of answer?.items ?? []) {
    if (!r?.itemId || !items.some((i) => i.id === r.itemId) || out.has(r.itemId)) continue;
    const objectiveId = r.targetId && counted.has(r.targetId) ? r.targetId : null;
    const heldBy = objectiveId && r.givenTo && people.some((p) => p.id === r.givenTo) ? r.givenTo : null;
    const w = objectiveId ? words.get(objectiveId) : undefined;
    out.set(r.itemId, { objectiveId, heldBy, thing: w?.thing ?? null, done: w?.done ?? null, called: objectiveId ? aWord(r.called) : null, one: w?.one ?? null });
  }
  return out;
}

/** The link a reading kept on an item, or null where it has not been read. */
export function theAimOnAnItem(fields: unknown): AnAimOnAnItem | null {
  const a = fields && typeof fields === 'object' ? (fields as any)[AIM_KEPT] : null;
  return a && typeof a === 'object' && 'objectiveId' in a ? (a as AnAimOnAnItem) : null;
}

const listed = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
/** A small number as a word at the start of a sentence ("Three"). */
const AtTheStart = (n: number) => { const w = inWords(n); return w.charAt(0).toUpperCase() + w.slice(1); };
/** What an item is called in a sentence: the thing as the target and the setup name it, else the item's own name. */
const calledOf = (i: AnItemToCount) => theAimOnAnItem(i.fields)?.called || i.name;

export interface ACountFromTheItems {
  counts: 'items';
  /** How many of the things it counts are said done. */
  count: number;
  /** Of those, how many a document filed on them proves. */
  proven: number;
  shown: number;
  leftOut: number;
  thing: string;
  /** The word for one that is counted ("live"). */
  done: string;
  /** What one of them is, singular ("depot"), where the reading said. */
  one: string | null;
  /** The target's number. */
  of: number;
  currency: null;
  window: null;
  /**
   * How far it is, naming none of the things: "Three of the four depots are said to be live. Proof is in for none of them yet." What every
   * reader may read. Which ones reach a reader only through `theCountThisReaderReads`, behind the check-in's wall.
   */
  says: string;
  /** Which ones are said done, in the order they were, as the target names them. Read through `theCountThisReaderReads`, never served whole. */
  saidDone: string[];
  /** Who the lead gave each thing to, with where each stands. Read through `theSharesThisReaderReads`, never served whole. */
  shares: { participantId: string; items: { name: string; said: boolean; proven: boolean }[] }[];
}

/**
 * HOW FAR A TARGET IS, FROM ITS ITEMS (U6). Said, never proven, unless a document is filed on it: "Three of the four depots are said to be
 * live (Nairobi, Nakuru and Kisumu). Proof is in for none of them yet." Never "0 of 4" where people said otherwise. Small numbers are words.
 */
export function theCountFromTheItems(
  target: ATargetToCount,
  items: (AnItemToCount & { proven: boolean })[],
): ACountFromTheItems | null {
  if (!aTargetItemsCanCount(target)) return null;
  const mine = items.filter((i) => theAimOnAnItem(i.fields)?.objectiveId === target.id);
  if (!mine.length || typeof target.target !== 'number') return null;
  const words = mine.map((i) => theAimOnAnItem(i.fields)!).find((a) => a.thing) ?? null;
  const thing = words?.thing ?? 'things';
  const done = words?.done ?? 'done';
  const one = mine.map((i) => theAimOnAnItem(i.fields)?.one).find(Boolean) ?? null;
  /* In the order they were said done (the day each reached Done on its kept stages), so the list reads as it happened. */
  const doneOn = (i: AnItemToCount) => { const d = theStagesKept(i.fields).filter((x) => x.stage === STAGE_DONE).map((x) => new Date(x.on).getTime()); return d.length ? Math.min(...d) : Number.MAX_SAFE_INTEGER; };
  const said = mine.filter((i) => i.stage === STAGE_DONE).map((i, n) => ({ i, n })).sort((a, b) => doneOn(a.i) - doneOn(b.i) || a.n - b.n).map((x) => x.i);
  const proven = said.filter((i) => i.proven).length;
  const n = said.length;
  const says = theCountSaid({ count: n, proven, of: target.target, thing, done }, []);
  const byHolder = new Map<string, { name: string; said: boolean; proven: boolean }[]>();
  for (const i of mine) {
    const h = theAimOnAnItem(i.fields)?.heldBy;
    if (!h) continue;
    byHolder.set(h, [...(byHolder.get(h) ?? []), { name: calledOf(i), said: i.stage === STAGE_DONE, proven: i.stage === STAGE_DONE && i.proven }]);
  }
  return {
    counts: 'items', count: n, proven, shown: 0, leftOut: 0, thing, done, one, currency: null, window: null, says, saidDone: said.map(calledOf), of: target.target,
    shares: [...byHolder.entries()].map(([participantId, its]) => ({ participantId, items: its })),
  };
}

/**
 * The count in a sentence, with the things said done named in brackets where `names` holds them. Where no item is said done there is no
 * sentence: whether anybody reported against the target, and what they said ("Brian Okello says 5 of the 14 so far"), is the card's own
 * line, read from the figures people gave. "None of the 14 solar vaccine fridges is said to be installed yet" stood above it (D-03-R5-03).
 */
function theCountSaid(c: { count: number; proven: number; of: number; thing: string; done: string }, names: string[]): string {
  const { count: n, proven, thing, done } = c;
  const of = inWords(c.of);
  if (n === 0) return '';
  const which = names.length ? ` (${listed(names)})` : '';
  const proof = proven === 0 ? `Proof is in for none of ${n === 1 ? 'it' : 'them'} yet.` : proven === n ? (n === 1 ? 'Proof is in for it.' : `Proof is in for all ${inWords(n)} of them.`) : `Proof is in for ${inWords(proven)} of them.`;
  return `${AtTheStart(n)} of the ${of} ${thing} ${n === 1 ? 'is' : 'are'} said to be ${done}${which}. ${proof}`;
}

/**
 * THE COUNT AS THIS READER READS IT, behind the check-in's wall. Whoever runs it, and anybody in a check-in where people see each other,
 * reads which ones are said done: "Three of the four depots are said to be live (Nairobi, Nakuru and Kisumu)." Where people do not see each
 * other, a person reads how many and never which, because which depot is live is a colleague's work: "Three of the four depots are said to
 * be live." Their own share follows, from `theSharesThisReaderReads`, as theirs.
 */
export function theCountThisReaderReads(
  c: ACountFromTheItems,
  reader: { runsIt: boolean; participantId: string | null; peersSeeEachOther: boolean },
  nameOf: (participantId: string) => string | null,
): { says: string; shares: string[] } {
  const mayReadWhich = reader.runsIt || reader.peersSeeEachOther;
  return {
    says: theCountSaid(c, mayReadWhich ? c.saidDone ?? [] : []),
    shares: theSharesThisReaderReads(c, reader, nameOf),
  };
}

/**
 * EACH PERSON'S SHARE, AS THEIRS (U5), named as the lead gave it at setup. Whoever runs the check-in reads every share; anybody else reads
 * their own and nobody else's, as `targetsFor` keeps a person's number to them. "Kito Dube holds the Nakuru depot, which is said to be
 * live." "You hold the Kisumu and Mombasa depots. Kisumu is said to be live, and Mombasa is not yet."
 */
export function theSharesThisReaderReads(
  c: Pick<ACountFromTheItems, 'shares' | 'done' | 'thing'> & { one?: string | null },
  reader: { runsIt: boolean; participantId: string | null },
  nameOf: (participantId: string) => string | null,
): string[] {
  const done = c.done;
  /* "the Nakuru depot", "the Kisumu and Mombasa depots"; just the names where the reading gave no word for the thing. */
  const theThings = (names: string[]) => {
    const noun = names.length === 1 ? c.one : c.one ? c.thing : null;
    return noun ? `the ${listed(names)} ${noun}` : listed(names);
  };
  return c.shares
    .filter((s) => reader.runsIt || s.participantId === reader.participantId)
    .map((s) => {
      const you = s.participantId === reader.participantId;
      const who = you ? 'You' : nameOf(s.participantId);
      if (!who) return null;
      const holds = `${who} ${you ? 'hold' : 'holds'} ${theThings(s.items.map((i) => i.name))}`;
      if (s.items.length === 1) return `${holds}, which ${s.items[0].said ? `is said to be ${done}` : `is not said to be ${done} yet`}.`;
      const yes = s.items.filter((i) => i.said).map((i) => i.name);
      const no = s.items.filter((i) => !i.said).map((i) => i.name);
      const all = s.items.length === 2 ? 'Both' : `All ${inWords(s.items.length)}`;
      const where = !yes.length
        ? `${s.items.length === 2 ? 'Neither is' : 'None of them is'} said to be ${done} yet.`
        : !no.length
          ? `${all} are said to be ${done}.`
          : `${listed(yes)} ${yes.length === 1 ? 'is' : 'are'} said to be ${done}, and ${listed(no)} ${no.length === 1 ? 'is' : 'are'} not yet.`;
      return `${holds}. ${where}`;
    })
    .filter((x): x is string => !!x);
}
