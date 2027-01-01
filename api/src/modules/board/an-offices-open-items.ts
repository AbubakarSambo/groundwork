import { mayReadWhatAFileShows } from '../account/the-account-for-this-reader';
import { OFFICE_ITEMS, theStagesKept, aDay } from './the-collections-record';
import { theDifferenceSaid, whatWasSaidOfIt, money, isADocumentsOwnCheck, type ADifferenceKept } from '../alignment/a-statement-and-a-cash-book-are-reconciled';
import { thePatternsKeptOn, THE_THREE_KINDS, type APatternKept } from './the-patterns-in-an-offices-items';
import type { ASentenceKept } from '../account/the-facts-said';
import { aDayInWords, theDayOf, NOT_HEARD_DAYS, withNothingOfWhatItDoesNotHold, type AGroup, type ABillOnTheBoard, type ACollectionsRow, type ACollectionsPerson, type TheCollectionsBoard } from './the-collections-board';

/**
 * AN OFFICE'S OPEN ITEMS, DRAWN BY THE COLLECTIONS BOARD (Hafsah, 27 November 2026). A government-affairs office keeps letters,
 * invitations and requests from ministries, import duty exemption applications, bills and hearings before a legislature, and payments
 * to reconcile against the bank. Each is an item with an owner and a day it must be acted on, and it is done only when it is shown.
 * The collections board's shape fits it (what needs the lead, where things stand, every item and what shows it, patterns, follow-up),
 * so it is served in that shape, in the words of an item: done, never paid; an amount in the currency it was said in, never KES.
 *
 * PURE. The caller (the-collections-board.service) has already walled the rows: whoever runs the check-in reads every item, a person
 * only the items that are theirs. "What needs you", "Follow-up given" and "Where this is heading" are the lead's, and are served to
 * whoever runs the check-in only.
 *
 * WHERE THE WORDS COME FROM. Each item is a `WorkItem` of kind "office item", written from a check-in line by the kind of work's own
 * reading, with its details under the labels below, as said.
 */

import { STAGE_DONE, STAGE_WAITING, theStepSaid, theItemsCounted, type WhoItWaitsFor } from './an-offices-steps';
export { STAGE_DONE, STAGE_WAITING, STAGE_IN_PROGRESS, THE_STEPS_A_DOCUMENT_SHOWS, theItemsCounted, type TheItemsCounted } from './an-offices-steps';

/** The details an item keeps, by the labels the reading is given (the-kind-of-work.ts, AN_OFFICES_OPEN_ITEM_PROMPT). */
export const OFFICE_F = {
  from: 'From',
  asked: 'What is asked',
  unit: 'Business unit',
  amount: 'Amount at stake',
  raisedBy: 'Raised by',
} as const;

/** A bill's own details, shown beside it in this order, each only where it was said. */
const THE_DETAILS_SHOWN = ['What is asked', 'Business unit', 'Bill number', 'Sponsor', 'Stage in the house', 'Committee', 'Who must respond', 'How', 'By when'];

/** The headings of "Where the items stand". The keys are the collections board's own groups, so the screen tones them the same. */
export const OFFICE_GROUP_LABEL: Partial<Record<AGroup, string>> = {
  paid: 'Done',
  'on-track': 'Due and on track',
  'behind-in-touch': 'Overdue',
  'on-event': 'Waiting on someone else',
  'not-heard': 'Not heard from',
};
const OFFICE_GROUPS: readonly AGroup[] = ['paid', 'on-track', 'behind-in-touch', 'on-event', 'not-heard'];
const ROW_ORDER: readonly AGroup[] = ['not-heard', 'behind-in-touch', 'on-event', 'on-track', 'paid'];

/** An item as the board reads it: the collections board's row, with the last day somebody spoke of it in a check-in. */
export type AnOfficeItemOnTheBoard = ABillOnTheBoard & { lastSaidOn: string | null; /** Who it waits for, as the account reads it (whoAnItemWaitsFor). */ waitsFor?: WhoItWaitsFor | null };

export interface TheOfficeItemsInput {
  rows: AnOfficeItemOnTheBoard[];
  /**
   * THE DIFFERENCES BETWEEN THE CASH BOOK AND THE BANK STATEMENT STILL OPEN (Halden round 3, group 10), from the reconciliation's rows
   * (alignment/the-reconciliation-runs.ts), already walled: whoever runs the check-in reads them all, a person only those about the cash
   * book they keep. Each is an open item until it is explained; the closing difference is what needs the lead.
   */
  differences?: ADifferenceKept[] & { ownerParticipantId?: string | null }[];
  /**
   * THE RISK ON EACH ITEM (Halden round 3, group 11), from the risk writer's one store (the-risk-writer.ts), already walled and said for
   * this reader: what it is, its latest useful day, its cost, what it rests on and who should act. By the item's id.
   */
  risks?: ReadonlyMap<string, { text: string; actBy: string; says?: string; because?: string }>;
  people: ACollectionsPerson[];
  now: Date;
  zone: string;
  reader: { runsIt: boolean; participantId: string | null };
  /** What was said at set-up is still being read onto the record (theSetUpIsStillBeingRead), so an empty board is not yet known to be empty. */
  stillReadingTheSetUp?: boolean;
  /** A pattern's sentence as this reader reads it, its facts filled from the account (theFillerFor). A string kept before is served as it is. */
  said?: (s: ASentenceKept) => string;
}

const NUMBER_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
const count = (n: number) => (n <= 10 ? NUMBER_WORDS[n] : String(n));
const countLower = (n: number) => count(n).toLowerCase();
const Cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const field = (r: { fields?: Record<string, unknown> | null }, k: string) => String((r.fields ?? {})[k] ?? '').trim();
const daysBetween = (a: string, b: string) => Math.round((new Date(`${b}T12:00:00Z`).getTime() - new Date(`${a}T12:00:00Z`).getTime()) / 86_400_000);
const items = (n: number) => `${count(n)} ${n === 1 ? 'item' : 'items'}`;
const isAre = (n: number) => (n === 1 ? 'is' : 'are');

/** The day it must be acted on, as YYYY-MM-DD, from the record. */
const theDueDay = (r: ABillOnTheBoard): string | null => (r.dueAt ? aDay(new Date(r.dueAt).toISOString().slice(0, 10)) : null);

/** Which group an item stands in: done; past its day, heard of lately or not; waiting on someone else; or due and on track. */
export function theOfficeGroupOf(r: AnOfficeItemOnTheBoard, today: string): AGroup {
  if (r.stage === STAGE_DONE) return 'paid';
  const due = theDueDay(r);
  if (due && due < today) return !r.lastSaidOn || daysBetween(r.lastSaidOn, today) > NOT_HEARD_DAYS ? 'not-heard' : 'behind-in-touch';
  if (r.stage === STAGE_WAITING) return 'on-event';
  return 'on-track';
}

export function buildTheOfficeItemsBoard(input: TheOfficeItemsInput): TheCollectionsBoard {
  const { now, zone, reader } = input;
  const today = theDayOf(now, zone);
  const nameOf = (pid: string | null | undefined) => {
    if (!pid) return 'Nobody';
    if (reader.participantId && pid === reader.participantId) return 'You';
    return input.people.find((p) => p.id === pid)?.firstName || 'A colleague';
  };
  /* One reading of each item, which the headline, the counts, what needs you and each row all read: done with proof is done, with proof
     on it from the one owner of proof (the-proof-on-each-item.ts); anything else at Done is on somebody's word. */
  const rows = input.rows.map((r) => { const group = theOfficeGroupOf(r, today); return { r, group, shown: group === 'paid' && r.proof.length > 0 }; });
  /* The one count of the items on this board (theItemsCounted): its headline says it, and Ask reads it from the board. */
  const counted = theItemsCounted(input.rows);
  /* The reconciliation's open differences: the closing one needs the lead, each cause is an open item with no day set until it is explained. */
  const differences = (input.differences ?? []) as (ADifferenceKept & { id?: string; ownerParticipantId?: string | null })[];
  const closing = differences.find((d) => d.cause === 'the closing balances') ?? null;
  const causes = differences.filter((d) => d.cause !== 'the closing balances');
  const ofGroup = (g: AGroup) => rows.filter((x) => x.group === g);
  const done = ofGroup('paid');
  const shown = done.filter((x) => x.shown);
  const saidOnly = done.filter((x) => !x.shown);
  const overdue = ofGroup('behind-in-touch');
  const silent = ofGroup('not-heard');
  const waiting = ofGroup('on-event');
  const hasOrHave = (pid: string | null) => (nameOf(pid) === 'You' ? 'You have it.' : `${nameOf(pid)} has it.`);
  /* Who it waits for, as this reader reads it: "you" for the person it waits for, a name, or someone else where nobody said who. */
  const whoItWaitsFor = (r: AnOfficeItemOnTheBoard) => {
    const w = r.waitsFor;
    const who = w?.participantId ? nameOf(w.participantId) : w?.label ?? null;
    return who === 'You' ? 'you' : who && who !== 'A colleague' ? who : 'someone else';
  };
  const waitsForYou = (r: AnOfficeItemOnTheBoard) => r.stage === STAGE_WAITING && whoItWaitsFor(r) === 'you';
  const stepSaid = (r: AnOfficeItemOnTheBoard) => (r.stage === STAGE_WAITING ? `Waiting on ${whoItWaitsFor(r)}` : theStepSaid(r.stage as string));
  const stepInASentence = (r: AnOfficeItemOnTheBoard) => { const s = stepSaid(r); return ` It is ${s.charAt(0).toLowerCase()}${s.slice(1)}.`; };
  const dueWords = (due: string) => {
    const ago = daysBetween(due, today);
    return `${aDayInWords(due, zone)}, ${ago === 1 ? 'yesterday' : `${ago} days ago`}`;
  };

  /* ------------------------------------------------------------ the headline: how many are done, shown, and late */
  const question = reader.runsIt
    ? 'Is each item being dealt with by the day it is due, and why not where it isn’t?'
    : 'Are your items being dealt with by the day they are due?';
  const dueOrDone = rows.filter(({ r, group }) => group === 'paid' || (() => { const d = theDueDay(r); return !!d && d <= today; })());
  let answer: string;
  let bar: TheCollectionsBoard['bar'] = null;
  if (!rows.length && !causes.length) {
    answer = input.stillReadingTheSetUp ? 'The items you gave when you set this up are being put on the board now.' : reader.runsIt ? 'There are no items yet.' : 'You have no items yet.';
  } else {
    const onRecord = `${items(rows.length + causes.length)} ${isAre(rows.length + causes.length)} on record.`;
    const [doneN, shownN] = [counted.doneWithProof + counted.doneOnTheirWord, counted.doneWithProof];
    const doneWords = !doneN
      ? 'None is done yet.'
      : `${count(doneN)} ${isAre(doneN)} done, and ${!shownN ? 'nothing shows it yet' : shownN === doneN ? (doneN === 1 ? 'a document shows it' : 'documents show all of them') : `documents show ${countLower(shownN)} of them`}.`;
    const late = overdue.length + silent.length;
    const weeks = `for ${NOT_HEARD_DAYS / 7} weeks`;
    const lateWords = !late ? 'None is overdue.'
      : `${count(late)} ${isAre(late)} overdue.${!silent.length ? '' : silent.length === late ? ` Nobody has spoken of ${late === 1 ? 'it' : 'them'} ${weeks}.` : ` Nobody has spoken of ${countLower(silent.length)} of them ${weeks}.`}`;
    answer = `${onRecord} ${doneWords} ${lateWords}${closing ? ` ${theDifferenceSaid(closing).title}` : ''}`;
    /* Out of every item on record, as the sentence beside it counts them: out of the few due so far, two done of ten drew a bar nearly half full. */
    const of = rows.length + causes.length;
    if (done.length) bar = { proven: Math.round((shown.length / of) * 100), said: Math.round((saidOnly.length / of) * 100) };
  }
  const answerFrom = 'An item counts as done with proof where a document or a colleague shows it is done. Everything else is from what people said in their check-ins.';

  /* ------------------------------------------------------------ what needs you, to whoever runs it only */
  const need: { rank: number; title: string; says: string; ref: string }[] = [];
  for (const { r, group, shown: isShown } of rows) {
    const due = theDueDay(r);
    const ref = `item-${r.id}`;
    /*
     * AN ITEM WITH A RISK IS SAID HERE, IN THE RISK'S OWN WORDS, FOR WHOEVER READS THE BOARD (recording 22, F5.E5A). It was left to Today's share,
     * which carries a check-in's risks only to the person it is led by (whatTheirBoardsAsk): Abubakar, an admin who runs both check-ins without
     * leading them, read "Nothing needs you on the items right now" on National Assembly while the Sugar bill memo was overdue, and his
     * Federal board listed an item that had no risk. The board's row is the item's row (item-<id>), so Today's risk on it is not drawn a second
     * time beside it (theShareLessTheBoardsOwnRows), and nothing is said twice (D-12-R12-03).
     */
    const risk = group !== 'paid' ? input.risks?.get(r.id) : undefined;
    if (risk) {
      need.push({ ref, rank: 0, title: (risk.says ?? risk.text).trim(), says: (risk.because ?? '').trim() });
      continue;
    }
    if (group === 'not-heard' && due) {
      need.push({ ref, rank: 1, title: `Nobody has spoken of ${r.name} for ${NOT_HEARD_DAYS / 7} weeks`, says: `It was due on ${dueWords(due)}. ${hasOrHave(r.ownerParticipantId)} Nobody has said where it stands${r.lastSaidOn ? ` since ${aDayInWords(r.lastSaidOn, zone)}` : ''}.` });
    } else if (group === 'behind-in-touch' && due) {
      need.push({ ref, rank: 2, title: `${Cap(r.name)} is overdue`, says: `It was due on ${dueWords(due)}. ${hasOrHave(r.ownerParticipantId)}${r.stage === STAGE_WAITING ? stepInASentence(r) : ''}` });
    } else if (group === 'paid' && !isShown) {
      need.push({ ref, rank: 3, title: `${Cap(r.name)} is said to be done, and nothing shows it yet`, says: `${nameOf(r.ownerParticipantId) === 'You' ? 'You said' : `${nameOf(r.ownerParticipantId)} said`} it is done. Filing a document that shows it is done would show it here.` });
    } else if (waitsForYou(r)) {
      need.push({ ref, rank: 1, title: `${Cap(r.name)} is waiting on you`, says: `${due ? `It is due ${due === today ? 'today' : `on ${aDayInWords(due, zone, true)}`}. ` : ''}${hasOrHave(r.ownerParticipantId)}` });
    } else if (group !== 'paid' && due && daysBetween(today, due) <= 3) {
      need.push({ ref, rank: 4, title: `${Cap(r.name)} is due ${due === today ? 'today' : `on ${aDayInWords(due, zone, true)}`}`, says: `${hasOrHave(r.ownerParticipantId)}${r.stage ? stepInASentence(r) : ''}` });
    }
  }
  if (closing) {
    const c = theDifferenceSaid(closing);
    const n = causes.filter((d) => d.cause !== 'not explained by any line' && !isADocumentsOwnCheck(d)).length;
    const said = whatWasSaidOfIt(closing.saidSettled ?? null, nameOf(closing.saidSettled?.participantId ?? null));
    need.push({ ref: `difference-${closing.id ?? 'closing'}`, rank: 2, title: c.title.replace(/\.$/, ''), says: `${c.says}${n ? ` ${count(n)} ${n === 1 ? 'thing explains' : 'things explain'} the difference, and ${n === 1 ? 'it is' : 'each is'} listed with the items.` : ''}${said ? ` ${said}` : ''}` });
  }
  need.sort((a, b) => a.rank - b.rank);
  const needsYou: TheCollectionsBoard['needsYou'] = reader.runsIt
    ? { heading: 'What needs you', rows: need.map(({ title, says }) => ({ title, says })), ...(need.length ? { refs: need.map((n) => n.ref) } : {}), empty: need.length ? null : 'Nothing needs you on the items right now.' }
    : { heading: 'What needs you', rows: [], empty: null };

  /* ------------------------------------------------------------ where they stand */
  const yours = waiting.filter(({ r }) => waitsForYou(r)).length;
  const groupSays = (g: AGroup, n: number): string => {
    if (!n) return 'None at the moment.';
    switch (g) {
      case 'paid': {
        const p = shown.length;
        if (!p) return n === 1 ? 'Said to be done, and nothing shows it yet.' : 'All said to be done, and nothing shows them yet.';
        return p === n ? (n === 1 ? 'Done, and a document shows it.' : 'All done, and documents show them.') : `${count(p)} shown by a document, and ${countLower(n - p)} on somebody’s word only.`;
      }
      case 'on-track': return 'The day it is due has not passed, or no day is set yet.';
      case 'behind-in-touch': return 'Past the day it was due, and somebody has spoken of it in the last three weeks.';
      case 'on-event': if (yours) return yours === n ? 'Waiting for you to act or answer, and its day has not passed.' : `${count(yours)} of them ${yours === 1 ? 'waits' : 'wait'} for you to act or answer.`;
        return 'Waiting for another office, a ministry or a business unit to act or answer, and its day has not passed.';
      case 'not-heard': return `Past the day it was due, and nobody has spoken of it for ${NOT_HEARD_DAYS / 7} weeks.`;
      default: return 'None at the moment.';
    }
  };
  const stand = {
    heading: reader.runsIt ? 'Where the items stand' : 'Where your items stand',
    total: `${rows.length + causes.length} ${rows.length + causes.length === 1 ? 'item' : 'items'}`,
    groups: OFFICE_GROUPS.map((g) => {
      const n = ofGroup(g).length;
      const m = n + (g === 'on-track' ? causes.length : 0);
      return { group: g, label: g === 'on-event' && yours ? (yours === n ? 'Waiting on you' : 'Waiting on you or someone else') : OFFICE_GROUP_LABEL[g] as string, count: m, says: groupSays(g, m) };
    }),
  };

  /* ------------------------------------------------------------ every item, and what shows it */
  const eachRow: ACollectionsRow[] = rows.map(({ r, group, shown: isShown }): ACollectionsRow => {
    const due = theDueDay(r);
    const doneDay = (() => { const kept = theStagesKept(r.fields).filter((s) => s.stage === STAGE_DONE).slice(-1)[0]; return kept ? theDayOf(new Date(kept.on), zone) : null; })();
    const said = nameOf(r.ownerParticipantId);
    const where: ACollectionsRow['payment'] = group === 'paid'
      ? (isShown
        ? { says: `Done${doneDay ? ` on ${aDayInWords(doneDay, zone)}` : ''}, with proof`, mark: 'proven' }
        : { says: `Done, as ${said === 'You' ? 'you' : said === 'A colleague' ? 'a colleague' : said} said, and nothing shows it yet`, mark: 'said' })
      : { says: r.stage ? (group === 'behind-in-touch' || group === 'not-heard' ? `${stepSaid(r)}, and overdue` : stepSaid(r)) : group === 'behind-in-touch' || group === 'not-heard' ? 'Overdue' : 'Not said yet', mark: 'none' };
    const proofWords = r.proof
      .filter((p) => mayReadWhatAFileShows(reader, p.addedBy))
      .map((p) => `${p.name ? `${p.name.charAt(0).toUpperCase()}${p.name.slice(1)}` : p.readAs} was added on ${aDayInWords(new Date(p.on), zone)}.${p.shows ? ` ${String(p.shows).trim().replace(/[.\s]+$/, '')}.` : ''}`);
    return {
      id: r.id, group,
      who: Cap(r.name),
      matter: null,
      number: null,
      /* As said, in its own currency: "₦45 million" stays "₦45 million". */
      amount: field(r, OFFICE_F.amount) || null,
      followsUp: said,
      fallsDue: due ? (due < today && group !== 'paid' ? dueWords(due) : aDayInWords(due, zone)) : 'Not said yet',
      payment: where,
      /* The risk on it, as this reader may read it, from the one store; else what was said in the way. */
      inTheWay: (group !== 'paid' && input.risks?.get(r.id)?.text) || 'Nothing said.',
      next: group === 'paid' ? 'Nothing more.' : 'Nothing booked yet.',
      proof: proofWords,
      from: field(r, OFFICE_F.from) || undefined,
      raisedBy: field(r, OFFICE_F.raisedBy) || undefined,
      details: THE_DETAILS_SHOWN.map((label) => ({ label, value: field(r, label) })).filter((d) => d.value),
    };
  }).concat(causes.map((d, i): ACollectionsRow => {
    const said = theDifferenceSaid(d);
    return {
      id: `difference-${d.id ?? i}`, group: 'on-track',
      who: said.title.replace(/\.$/, ''),
      matter: null,
      number: null,
      amount: money(d.minorUnits, d.currency),
      followsUp: nameOf(d.ownerParticipantId ?? null),
      fallsDue: 'Not said yet',
      payment: { says: 'Not corrected yet', mark: 'none' },
      inTheWay: said.says,
      next: 'Nothing booked yet.',
      proof: [],
      from: isADocumentsOwnCheck(d) ? Cap(`the ${d.lines?.[0]?.document ?? 'document'}`) : 'The bank statement and the cash book',
      raisedBy: 'Groundwork',
      details: [],
    };
  })).sort((a, b) => ROW_ORDER.indexOf(a.group) - ROW_ORDER.indexOf(b.group) || a.who.localeCompare(b.who));
  const every = {
    heading: reader.runsIt ? 'Every item, and what shows it' : 'Your items, and what shows them',
    note: 'Filled is proven; ringed is their word',
    /* A column nobody gave anything for is not drawn: "From: Not said" on every row told nobody anything (recording 15, F2.3). */
    columns: ['Item', 'Owner', 'From', 'Due', 'Where it stands', 'Raised by'].filter((h) => (h !== 'From' || eachRow.some((x) => x.from)) && (h !== 'Raised by' || eachRow.some((x) => x.raisedBy))),
    rows: eachRow,
    empty: eachRow.length ? null : answer,
    foot: !eachRow.length ? null
      : eachRow.length === 1 ? (eachRow[0].proof.length || eachRow[0].payment.mark === 'proven' ? 'What shows it is filed on it, from the documents people added.' : 'Nothing is filed on it yet. A document added to it shows here.')
      : `${eachRow.length === 2 ? 'Both' : `All ${countLower(eachRow.length)}`} are shown. What shows each one is filed on it, from the documents people added.`,
  };

  /* ------------------------------------------------------------ what keeps coming up across the items */
  /*
   * READ BY THE MODEL WHEN THE ITEMS CHANGE, AND KEPT ON THE ITEMS THAT SHOW EACH ONE (the-patterns-in-an-offices-items.ts; Halden quarter
   * test, R50). The board only reads what is kept. Whoever runs the check-in reads every pattern; a person in it reads a pattern only
   * where every item that shows it is one of theirs, so nothing about a colleague's items reaches them.
   */
  const mayRead = new Set(rows.map(({ r }) => r.id));
  const standsNow = new Map(rows.map(({ r }) => [r.id, r.stage ?? null]));
  const said = input.said ?? ((s: ASentenceKept) => (typeof s === 'string' ? s : ''));
  const named = new Map<string, { p: { title: string; says: string; tag: APatternKept['tag'] }; names: string[] }>();
  for (const { r } of rows) {
    for (const p of thePatternsKeptOn(r.fields, (id) => standsNow.get(id)).filter((x) => reader.runsIt || x.items.every((id) => mayRead.has(id)))) {
      const title = said(p.title);
      const at = named.get(title) ?? { p: { title, says: said(p.says), tag: p.tag }, names: [] };
      at.names.push(Cap(r.name));
      if (title && at.p.says) named.set(title, at);
    }
  }
  const andList = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
  const patternRows = [...named.values()]
    .sort((a, b) => THE_THREE_KINDS.indexOf(a.p.tag) - THE_THREE_KINDS.indexOf(b.p.tag) || a.p.title.localeCompare(b.p.title))
    .map(({ p, names }) => [p, [...names].sort((x, y) => x.localeCompare(y))] as const)
    .map(([p, names]) => ({
    title: p.title,
    says: `${p.says} ${names.length === 1 ? `The item is ${names[0]}.` : `The items are ${andList(names)}.`}`,
    tag: p.tag,
  }));
  const patterns = {
    /* In plain words (recording 21, F1.2: "One sender, one business unit, or how the office works?" was hard to follow). */
    heading: 'What keeps coming up across the items',
    note: 'Patterns read from the items and what was said about them',
    rows: patternRows,
    empty: patternRows.length ? null : 'Nothing has come up again and again across the items yet.',
    foot: reader.runsIt ? 'Each of these is read from the items. You decide whether it comes from one person, one other office or the way your office works.' : null,
  };

  /* ------------------------------------------------------------ follow-up given, and whether it helped: the lead's */
  const reached = (stage: string) => rows.filter(({ r }) => r.stage === stage || theStagesKept(r.fields).some((s) => s.stage === stage));
  const followRows: { what: string; howMany: string; whatFollowed: string }[] = [];
  for (const [stage, what] of [['In progress', 'Somebody started work on it'], [STAGE_WAITING, 'It was passed to someone else to act or answer']] as const) {
    const xs = reached(stage);
    if (!xs.length) continue;
    const after = xs.filter(({ r }) => r.stage === STAGE_DONE).length;
    const one = xs.length === 1;
    followRows.push({ what, howMany: `This happened to ${countLower(xs.length)} ${one ? 'item' : 'items'}`, whatFollowed: one ? (after ? 'It is done now.' : 'It is not done yet.') : after ? `${count(after)} of them ${isAre(after)} done now.` : 'None of them is done yet.' });
  }

  /* ------------------------------------------------------------ where this is heading, for whoever runs it */
  let heading: TheCollectionsBoard['heading'] = null;
  if (reader.runsIt) {
    const outcomes: { says: string; more: string }[] = [];
    if (overdue.length) outcomes.push({ says: 'Deal with the items that are overdue', more: `${items(overdue.length)}.` });
    if (silent.length) outcomes.push({ says: 'Find out where the items nobody has spoken of stand', more: `${items(silent.length)}.` });
    if (saidOnly.length) outcomes.push({ says: 'Ask for what shows the items said to be done', more: `${items(saidOnly.length)}.` });
    const signals: NonNullable<TheCollectionsBoard['heading']>['signals'] = [];
    if (dueOrDone.length) signals.push({ says: `${Math.round((shown.length / dueOrDone.length) * 100)}% of the items due are done with proof`, from: 'From the documents and confirmations on each one', tone: 'watch' });
    if (overdue.length + silent.length) signals.push({ says: `${items(overdue.length + silent.length)} ${isAre(overdue.length + silent.length)} overdue`, from: 'From the due dates people gave in their check-ins', tone: 'concern' });
    if (waiting.length) signals.push({ says: `${items(waiting.length)} ${isAre(waiting.length)} waiting on ${!yours ? 'someone else' : yours === waiting.length ? 'you' : 'you or someone else'}`, from: 'From what people said in their check-ins', tone: 'watch' });
    heading = {
      heading: 'Where this is heading',
      outcomes,
      outcomesSays: outcomes.length ? null : 'Nothing is overdue or unshown, so there is nothing to decide yet.',
      signals,
      signalsSays: signals.length ? null : 'There are no signals yet.',
      whatWouldSettleIt: 'A day from whoever has each overdue item, and a document for each item said to be done.',
      whoDecides: 'You decide.',
    };
  }

  return withNothingOfWhatItDoesNotHold({
    type: OFFICE_ITEMS, billWord: 'item', counted, question, answer, answerFrom, bar, needsYou, stand, every, patterns,
    followUp: reader.runsIt ? { heading: 'Follow-up given, and whether it helped', rows: followRows, empty: followRows.length ? null : 'Nobody has followed up yet.' } : null,
    /* About these items only (recording 22: an empty board read a generic "the bank's or a government office's system"). */
    systems: reader.runsIt ? { heading: 'What the systems show', says: 'No other system is connected to these items yet. Connect the system that keeps them, and what it shows will appear here beside what people said.' } : null,
    heading,
  }, rows.length + causes.length > 0);
}
