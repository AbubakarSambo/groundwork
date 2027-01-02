import { whoseIsIt } from '../grounds/a-blocker-that-says-her-or-his';
import { theDayOnItsOwn, whenAWaitBegan } from '../grounds/when-a-wait-began';
import { theDayZone } from '../../common/the-organisations-own-day';
import { theWaitSaid } from './a-wait-said-in-full';
import { inOurVoice } from '../reports/what-the-record-shows-over-time';
import { theReaderSaidAsYou, aThingWithoutItsHolder } from './a-holder-in-their-own-words';
import { aDayPeopleRead } from './one-count-for-the-sessions';
import {
  type ACommitment, type AHandoff, type WhoIsReading,
  whoIs, whoIsWaitedOn, thatWaitsOn, aClaimOnlyTheSpeakerMakes, theirAccountOfTheWait, theTimeGivenSaid,
} from './the-switchboards-own-sections';
import { aPartyOutside } from './a-thing-is-not-somebody';
import { inASentence } from './a-phrase-inside-a-sentence';
import { A_NUMBER } from '../../common/a-number-as-written';
import { aWaitIsStillWaitedFor } from '../account/a-wait-is-open';

/**
 * BLOCKERS, ONE SECTION, ONE ENTRY PER BLOCKER (request 105; the prototype's "Blockers. Each with its
 * history and the one thing that would clear it", in eng.txt, founder.txt, ops.txt, programme.txt,
 * salesorg.txt and support.txt).
 *
 * The same facts were spread across "Waiting on" (`whoWaitedOnWhom`) and "What could go wrong"
 * (`risks`). This gathers one blocker's whole story in one place: who is waiting on whom for what,
 * when the wait began, the time given for it, and what would clear it. It says nothing of proof:
 * a wait row is not linked to the item it is about (fix plan 16, V3).
 *
 * NEVER INVENTED. Every sentence is read from rows the record already holds:
 *  - when the wait began (whenTheWaitBegan, read from whenAWaitBegan);
 *  - what would clear it: only an open commitment, from somebody this reader may read, whose words
 *    name the thing waited for. Where nobody has said, the entry says so. Groundwork never suggests
 *    an action here, because a suggestion is not something the record holds;
 *  - what it is holding up: the `then` that was said with it, where one was.
 *
 * THE SAME WALL AS EVERY OTHER WAIT: `handoffMayBeRead`, decided once by the caller. Nothing here
 * rates or labels anybody: each line says what was said and what happened.
 */
export interface ABlocker {
  id: string;
  /** Who is waiting, as this reader reads them: "You", a name, or "A colleague". */
  who: string;
  /** The same two people as the handoff row on this board, so a reader's own blockers can be told apart. */
  fromParticipantId: string;
  onParticipantId: string | null;
  /** The thing waited for, as it was stored, for a heading: "the bank statements". */
  name: string;
  /** "blocking" where it stops the work, "waiting" where the work can go on meanwhile. */
  state: 'blocking' | 'waiting';
  /** Who is waiting on whom, for what, as one full sentence. */
  says: string;
  /**
   * When the wait began, from the one owner (whenAWaitBegan): "This wait began on 16 January." The field keeps its old name, which the
   * screens and their fixtures read; `firstRaisedAt` is the day the wait began. How often is not said until a row knows its check-ins.
   */
  raised: {
    firstRaisedAt: string | null;
    /** Whether somebody said that day, or it is only the day we were told (theDayOfAWait). */
    theDayWasSaid: boolean;
    says: string;
  } | null;
  /** The time given for it, in a full sentence. */
  timeGiven: string;
  /** What would clear it, only where somebody said so. */
  wouldClearIt: string | null;
  /** Said always: what would clear it, or that nobody has said. */
  wouldClearItSays: string | null;
  /** What it is holding up, where that was said with it. */
  holdingUp: string | null;
}

const STOP = new Set(['the', 'a', 'an', 'for', 'of', 'on', 'to', 'from', 'with', 'and', 'or', 'my', 'our', 'their', 'his', 'her', 'its', 'this', 'that', 'these', 'those', 'some', 'any', 'about', 'in', 'at', 'by', 'it', 'is', 'be', 'we', 'i', 'you', 'they', 'them', 'us']);
const wordsOf = (t: string) => (t ?? '').toLowerCase().replace(/[‘’“”'"]/g, '').replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean);
const contentWords = (t: string) => wordsOf(t).filter((w) => w.length >= 3 && !STOP.has(w));
const stem = (w: string) => w.replace(/(?:ies|es|s)$/, '');

/**
 * WHETHER A SENTENCE IS ABOUT THE THING WAITED FOR. The last word of what is waited for (its head:
 * "statements" in "the bank statements") must be in it, and at least half of the thing's own words.
 * Strict on purpose: a wrong match would put somebody's promise under a blocker it is not about.
 */
export function isAboutTheThing(text: string, what: string): boolean {
  const thing = contentWords(what);
  if (!thing.length) return false;
  const said = new Set(wordsOf(text).map(stem));
  const head = stem(thing[thing.length - 1]);
  if (!said.has(head)) return false;
  const found = thing.filter((w) => said.has(stem(w))).length;
  return found * 2 >= thing.length;
}

/*
 * A PROMISE IS PAIRED WITH A WAIT BY PERSON AND SUBJECT, NEVER BY A SHARED WORD (Hafsah's point 8, Drop Access, 17 October).
 * Kevin's wait on Paul for "a response to their calls" read "Would clear it: Kevin Omondi committed to give Ali a call.", and
 * Mercy's wait on Joseph for "the sample units" read "Would clear it: Mercy Wairimu committed to send Peter the quote for 30
 * units by Friday.", because "call" and "units" were in both. Behind Release 1's switch, a promise is what would clear a wait
 * only when:
 *  - it is the promise of the one waiting or the one holding it;
 *  - it names the thing itself: the thing's own words, never a word every wait shares ("units", "an answer", "a call"), and
 *    never a number or a currency;
 *  - where the wait is on somebody outside the team (a customer), it names them;
 *  - it names nobody else: a promise to Ali or to Peter is about Ali's or Peter's business, not this wait.
 * Otherwise it says nothing, and the entry says nobody has said what would clear it.
 */
const SAID_OF_EVERY_WAIT = new Set(['unit', 'answer', 'reply', 'response', 'decision', 'update', 'call', 'message', 'word', 'news', 'kes', 'ksh', 'ngn', 'usd', 'thing', 'information', 'info']);
const NEVER_A_NAME = /^(?:I|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|KES|KSh|Ksh|NGN|USD|OK)$/;
/* One word, said once or many times: "samples" is "sample", "calls" is "call", "deliveries" is "delivery". */
const one = (w: string) => w.replace(/ies$/, 'y').replace(/([^s])s$/, '$1');
const theThingsOwnWords = (what: string): string[] => {
  const all = contentWords(what).filter((w) => !/^\d/.test(w));
  const own = all.filter((w) => !SAID_OF_EVERY_WAIT.has(w) && !SAID_OF_EVERY_WAIT.has(one(w))).map(one);
  return own.length ? own : all.map(one);
};
/** Capitalised words after the first, as names: "Ali", "Peter", "Juja Hardware". */
const theNamesIn = (text: string): string[] => {
  const words = String(text ?? '').replace(/[‘’“”"]/g, '').split(/\s+/).map((w) => w.replace(/^[^\p{L}]+|[^\p{L}'-]+$/gu, '')).filter(Boolean);
  return words.slice(1).filter((w) => /^\p{Lu}/u.test(w) && !NEVER_A_NAME.test(w)).map((w) => one(w.toLowerCase().replace(/['’]s$/, '')));
};

export function aPromiseAboutThisWait(
  promise: { participantId: string | null; text: string },
  wait: { fromParticipantId: string; onParticipantId: string | null; onLabel: string | null; what: string },
  namesOfThePeopleInIt: string[],
): boolean {
  if (!promise.participantId || (promise.participantId !== wait.fromParticipantId && promise.participantId !== wait.onParticipantId)) return false;
  const said = new Set(wordsOf(promise.text).map(one));
  const thing = theThingsOwnWords(wait.what);
  if (!thing.length || !said.has(thing[thing.length - 1])) return false;
  if (thing.filter((w) => said.has(w)).length * 2 < thing.length) return false;
  const party = wait.onParticipantId ? [] : contentWords(wait.onLabel ?? '').map(one);
  if (party.length && !party.some((w) => said.has(w))) return false;
  const known = new Set([...contentWords(wait.what), ...contentWords(wait.onLabel ?? ''), ...namesOfThePeopleInIt.flatMap((n) => wordsOf(n))].map(one));
  return theNamesIn(promise.text).every((n) => known.has(n));
}

const listed = (ns: string[]) => (ns.length <= 1 ? ns.join('') : `${ns.slice(0, -1).join(', ')} and ${ns[ns.length - 1]}`);
const isAre = (who: string) => (who === 'You' ? 'are' : 'is');
const mid = (who: string) => (who === 'You' ? 'you' : /^(A|Another|One) colleague/.test(who) ? who.charAt(0).toLowerCase() + who.slice(1) : who);


export interface ALineForTheBlockers {
  id: string;
  participantId: string | null;
  text: string;
  /** The same mark every line carries: 'proven' where a document backs it, 'confirmed' where a colleague did. */
  mark: string;
  /** Whether this reader may read this person's words. */
  wordsMayBeRead: boolean;
  /** When it was said, and in which check-in (Release 1's raised count). */
  createdAt?: Date | string | null;
  checkInId?: string | null;
}

/**
 * RELEASE 1'S SALES BOARD, THE KIT'S BLOCKER CARD (Hafsah's quality pass, 18 October, Q4, B-10, B-17 to B-20). What the card needs
 * that the waits alone do not hold: the deals (so "Affects" names the deal and what it holds), each person's first name, and the
 * waits as each was said (so a second "then" can say who decides).
 */
export interface TheKitsBlockerCard {
  deals: { name: string; fields?: Record<string, string> | null; buyingDate?: string | null; units?: number | null }[];
  firstName: (pid: string | null) => string | null;
  waitsAsSaid: { fromParticipantId: string | null; onParticipantId: string | null; what?: string | null; then?: string | null; dueSaid?: string | null; dueOn?: Date | string | null; createdAt: Date | string }[];
  /** Whether the wait on the lead is a yes or a no (aWaitTheLeadCanAnswer). */
  isAYesOrNo: (d: { what?: string | null }) => boolean;
  /** A person's own lines, to date what they said they tried. */
  linesOf?: (pid: string | null) => { text: string; createdAt: Date | string }[];
}

/** A line that names the thing waited for by its own word ("samples"), for the kit's card only: no deal name or common word counts. */
const GENERIC = new Set(['unit', 'units', 'answer', 'price', 'promised', 'thing', 'things', 'reply', 'decision']);
function namesTheThing(text: string, what: string): boolean {
  const words = contentWords(what).filter((w) => !GENERIC.has(w) && !/^[A-Z]/.test(w));
  const said = wordsOf(text);
  return words.some((w) => w.length >= 4 && said.some((x) => x.slice(0, 5) === w.slice(0, 5)));
}
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const capitalised = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const dayInFull = (d: Date) => {
  const key = d.getUTCHours() === 0 && d.getUTCMinutes() === 0 ? d.toISOString().slice(0, 10) : new Intl.DateTimeFormat('en-CA', { timeZone: theDayZone(), year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  const [y, m, day] = key.split('-').map(Number);
  const W = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${W[new Date(Date.UTC(y, m - 1, day, 12)).getUTCDay()]} ${day} ${M[m - 1]}`;
};
/** "I'll call him back" said as theirs: "Joseph calls Mr Kariuki back". Null where it is not said as their own next step. */
const theirNextStep = (then: string, first: string, them: string | null): string | null => {
  const m = then.trim().replace(/[.\s]+$/, '').match(/^(?:then\s+)?I(?:['’]ll| will)\s+(\w+)\s*(.*)$/i);
  if (!m) return null;
  const verb = m[1].toLowerCase();
  const third = /(?:s|sh|ch|x|o)$/.test(verb) ? `${verb}es` : /[^aeiou]y$/.test(verb) ? `${verb.slice(0, -1)}ies` : `${verb}s`;
  const rest = them ? m[2].replace(/\b(?:him|her|them)\b/i, them) : m[2];
  return `${first} ${third}${rest ? ` ${rest}` : ''}`;
};

/** A word that says the sentence is somebody speaking for themselves. */
const FIRST_PERSON = /(?<![\p{L}'’])(?:I|I'm|I’m|I'll|I’ll|I've|I’ve|I'd|I’d|me|my|mine|myself|we|we'll|we’ll|we're|we’re|our|ours|us)(?![\p{L}'’])/iu;

/**
 * WHAT A BLOCKER IS HOLDING UP, SAID WHOLE (fix plan 15, U7, D-02-R15-05; request 115 e, item 18, run-26, B-093).
 *
 * The board used to build "Once it is cleared, X will ..." from pieces of the stored line, and every new shape of line needed a new rule:
 * "Once it is cleared, Otieno Barasa will if socket 22 trips at night, Otieno can call the electrician directly." The extraction writer now
 * gives `then` as one whole sentence with the work as its own subject ("The night shift can run the reefers again."), and it is said as it
 * is. A line stored before that, a piece or a line in somebody's own "I", is not a sentence the product can say, and the wait above it
 * already says what is in the way, so nothing is added.
 */
export function whatItIsHoldingUp(then: string): string | null {
  const t = then.trim();
  return /^[A-Z0-9]/.test(t) && /[.!?]["”]?$/.test(t) && !FIRST_PERSON.test(t) ? t : null;
}

/**
 * When a wait began, from the one owner, in the organisation's own day: "This wait began on 16 January.", or, where nobody gave its first day,
 * the day it was said: "Femi told us on 10 September." (fix plan 17, W2; 2 January 2027). The card said
 * "This was first raised on 18 January" (the row's own day) under a "since 13 January" read elsewhere, so one wait carried two days.
 */
export function whenTheWaitBegan(d: Parameters<typeof whenAWaitBegan>[0], now: Date, who: string): ABlocker['raised'] {
  const began = whenAWaitBegan(d);
  return began ? { firstRaisedAt: began.toISOString(), theDayWasSaid: !!d?.waitingSince, says: theDayOnItsOwn(d, (x) => aDayPeopleRead(x, now), who)! } : null;
}

export function theBlockers(
  handoffs: (AHandoff & { then?: string | null })[],
  commitments: ACommitment[],
  lines: ALineForTheBlockers[],
  sessionOf: (checkInId: string | null | undefined) => number | null,
  r: WhoIsReading,
  now = new Date(),
  /** Release 1's switch: a promise is paired with a wait by person and subject (aPromiseAboutThisWait). */
  opts: { byPersonAndSubject?: boolean; theKitsCard?: TheKitsBlockerCard | null } = {},
): ABlocker[] {
  const kit = opts.theKitsCard ?? null;
  const out: (ABlocker & { order: number })[] = [];
  for (const d of handoffs) {
    if (!aWaitIsStillWaitedFor(d)) continue;
    if (d.onParticipantId && d.onParticipantId === d.fromParticipantId) continue;
    if (!r.handoffMayBeRead(d)) continue;
    const who = whoIs(r, d.fromParticipantId);
    const on = whoIsWaitedOn(r, d);
    const what = inASentence(on ? aThingWithoutItsHolder(d.what, d.onLabel) : d.what);
    /* A claim only the speaker makes is their account, with the note beside it (decision 137; change 4). */
    const says = on && aClaimOnlyTheSpeakerMakes(d) ? theirAccountOfTheWait(who, on, what, d, r) : `${theWaitSaid(who, isAre(who), on, what)}${thatWaitsOn(d)}`;

    /*
     * WHEN THE WAIT BEGAN, AND NOTHING ELSE (fix plan 15, U2b; fix plan 17, W2). How often it was raised has no source, so it is not said;
     * the one day said is when the wait began, from the owner every other reader reads.
     */
    const raised = whenTheWaitBegan(d as any, now, who);

    /*
     * A WAIT MAKES NO PROOF CLAIM (fix plan 16, V3: D-12-R16-05; decided for the client). The wait's proof was any proved line whose words
     * loosely matched the thing (isAboutTheThing), so the Chemka 1 and Chemka 3 checklists read as "A document backs what Peter Langat said
     * about it" under the Chemka 4 inspection. A wait row has no link to the item it is about, so the proof owner cannot say whether this
     * thing is proved; the card says nothing of proof until it can.
     */
    const people = new Set([d.fromParticipantId, d.onParticipantId].filter(Boolean) as string[]);

    /* The time given. */
    const timeGiven = theTimeGivenSaid(d, who) ?? 'No time has been given for it.';

    /* What would clear it: only what somebody said they would do about it. */
    /* Somebody this reader may read about, or the person who holds it (never the lead, whose commitments are the
       lead's own): both people in a wait read what the one holding it promised to do about it. */
    const theHolderPromised = (c: ACommitment) => !!c.participantId && c.participantId === d.onParticipantId && c.participantId !== r.theLeadsId;
    const promise = commitments.find((c) => String(c.status ?? '').toUpperCase() === 'UNKNOWN'
      && ((r.personMayBeRead(c.participantId) && r.commitmentMayBeRead(c)) || theHolderPromised(c))
      /* And only a promise by somebody in the wait: Kevin's "follow up with Jane" was what would clear Mercy's wait on Mama Mboga Mart. */
      && (opts.byPersonAndSubject
        ? aPromiseAboutThisWait(c, d, [d.fromParticipantId, d.onParticipantId].map((id) => (id ? r.nameOf(id) ?? '' : '')).concat(r.myNames ?? []))
        : (!c.participantId || people.has(c.participantId)) && isAboutTheThing(c.text, d.what)));
    let wouldClearIt: string | null = null;
    if (promise) {
      const by = whoIs(r, promise.participantId);
      const clause = theReaderSaidAsYou(inOurVoice(promise.text, by === 'You' ? 'you' : 'them') ?? '', r.myNames) || null;
      const words = String(promise.text ?? '').trim();
      wouldClearIt = clause
        ? `${by} committed to ${clause}.`
        : promise.saidWordForWord && words
          ? `${by} said, "${/[.!?]$/.test(words) ? words : `${words}.`}"`
          : `${by} made a commitment about it. It is in the work plan.`;
    }
    /*
     * WHAT WOULD CLEAR IT IS SAID ONLY WHERE SOMEBODY SAID IT, OR NOT AT ALL (fix plan 10, M2: D-03-R9-03). "Nobody has said what would clear it
     * yet." sat on R9-03's sheets card beside its own "Once it is cleared, Florence Akello can keep to two schools every week", on a card that
     * says it waits on Patrick's approval: the thing it waits for is what clears it, and the card already says it.
     */
    const nobodyNamed = !d.onParticipantId && !aPartyOutside(d);
    const wouldClearItSays = wouldClearIt ?? (nobodyNamed ? 'Nobody has been named as holding it.' : null);

    const then = (d.then ?? '').trim();
    /* The holder's own word that they will bring it ("I'll also drop samples off for Mercy on Thursday."), for the kit's card. */
    const theHolderSaidTheyWould = !!kit && !!d.onParticipantId && lines.some((l) => l.participantId === d.onParticipantId && l.wordsMayBeRead
      && /\b(?:I['’]ll|I will|I am going to|I'm going to|I promised)\b/i.test(l.text) && namesTheThing(l.text, d.what));
    const card = kit ? theKitsCard(d, kit, r, now, { aPromiseIsKept: !!promise, theHolderSaidTheyWould }) : null;
    out.push({
      id: d.id,
      who,
      fromParticipantId: d.fromParticipantId,
      onParticipantId: d.onParticipantId ?? null,
      /* Its name stands on its own, on the card and in the top line, so "their documents" says whose, as the glance does (whoseIsIt). */
      name: d.onParticipantId ? d.what : whoseIsIt(d.what, null, { onLabel: d.onLabel }),
      state: String(d.status).toUpperCase() === 'BLOCKING' ? 'blocking' : 'waiting',
      says,
      raised,
      timeGiven,
      wouldClearIt,
      wouldClearItSays,
      holdingUp: then ? whatItIsHoldingUp(then) : null,
      ...(card ?? {}),
      order: new Date(d.createdAt).getTime(),
    });
  }
  /* The oldest first. */
  return out
    .sort((a, b) => a.order - b.order)
    .map(({ order, ...b }) => b);
}

/**
 * THE KIT'S CARD FOR ONE WAIT (Release 1's sales board; Hafsah's quality pass, 18 October, Q4, B-10, B-18 to B-20), in first names:
 *   Waiting on: Joseph
 *   Raised: 3 times, from 12 to 14 October.
 *   Affects: Tuskys Westgate. Peter can make a decision once the samples come.   /   Juja Hardware, 5 units, KES 22,500.
 *   Promised: Joseph said Thursday 15 October. That day has passed, and nothing since says they came.
 *   Would clear it: Joseph brings the samples to Mercy. Then Peter at Tuskys Westgate can make a decision.
 *                   Your yes or no. Then Joseph calls Mr Kariuki back for a buying date.
 * Every part from the record: the waits as each was said, the deal it is about, and what each person said they would do.
 */
function theKitsCard(
  d: AHandoff & { then?: string | null },
  kit: TheKitsBlockerCard,
  r: WhoIsReading,
  now: Date,
  said: { aPromiseIsKept: boolean; theHolderSaidTheyWould: boolean } = { aPromiseIsKept: false, theHolderSaidTheyWould: false },
): Partial<ABlocker> & { on: string | null; tried?: string } {
  const onTheLead = !!d.onParticipantId && d.onParticipantId === r.theLeadsId;
  const readerIsTheHolder = !!d.onParticipantId && d.onParticipantId === r.meId;
  const holder = (onTheLead && r.theLeadsId === r.meId) || readerIsTheHolder ? 'You' : (d.onParticipantId ? kit.firstName(d.onParticipantId) : null) ?? (d.onLabel ?? null);
  const from = kit.firstName(d.fromParticipantId) ?? 'They';
  const what = String(d.what ?? '').trim();
  const deal = kit.deals.find((x) => what.toLowerCase().includes(x.name.toLowerCase()))
    ?? kit.deals.find((x) => {
      const amounts = (what.match(new RegExp(String.raw`${A_NUMBER}`, 'g')) ?? []).map((a) => a.replace(/,/g, ''));
      const held = `${x.fields?.['Price each'] ?? ''} ${x.fields?.Value ?? ''}`.replace(/,/g, '');
      return amounts.some((a) => a.length >= 3 && held.includes(a));
    });
  const thing = what.replace(/^(?:the|a|an|some)\s+/i, '').replace(deal ? new RegExp(`\\s+for\\s+${escapeRe(deal.name)}$`, 'i') : /$^/, '');
  const many = /s$/i.test(thing.split(/\s+/).pop() ?? '');
  const contact = String(deal?.fields?.Contact ?? '').trim() || null;
  /* The waits as each was said, by the same two people: a "then" that names who decides ("Peter can make a decision"). */
  const thens = kit.waitsAsSaid.filter((w) => w.fromParticipantId === d.fromParticipantId && w.onParticipantId === d.onParticipantId).map((w) => String(w.then ?? '').trim()).filter(Boolean);
  const aPersonDecides = thens.find((t) => /^[A-Z][a-z]+\s+(?:can|will|could)\b/.test(t) && !/^I\b/.test(t)) ?? null;
  const withTheirPlace = (t: string) => (deal && contact && t.startsWith(`${contact} `) ? t.replace(`${contact} `, `${contact} at ${deal.name} `) : t);
  const out: Partial<ABlocker> & { on: string | null; tried?: string } = { on: holder };
  /* First names, as the kit names people on the lead's board (B-10). */
  const waiter = d.fromParticipantId === r.meId ? 'You' : from;
  out.who = waiter;
  out.raised = whenTheWaitBegan(d as any, now, waiter);
  const forWhat = holder === 'You' ? what.replace(/^(?:her|his|their)\s+/i, 'your ') : what;
  if (holder) out.says = `${waiter} ${waiter === 'You' ? 'are' : 'is'} waiting on ${holder === 'You' ? 'you' : holder} for ${forWhat.charAt(0).toLowerCase()}${forWhat.slice(1).replace(/[.\s]+$/, '')}.`;
  /* Affects: the deal, and what it holds; or, where it holds no number, who decides once it comes. */
  if (deal) {
    const units = deal.units ?? null;
    const value = String(deal.fields?.Value ?? '').trim();
    out.holdingUp = units && value
      ? `${deal.name}, ${units} ${units === 1 ? 'unit' : 'units'}, ${value}.`
      : aPersonDecides
        ? `${deal.name}. ${aPersonDecides.replace(/[.\s]+$/, '')} once the ${thing} ${many ? 'come' : 'comes'}.`
        : `${deal.name}.`;
  }
  /* Promised: the day the one holding it gave, from the wait as it was said. */
  const due = kit.waitsAsSaid.filter((w) => w.fromParticipantId === d.fromParticipantId && w.onParticipantId === d.onParticipantId && w.dueOn).map((w) => new Date(w.dueOn as any)).sort((a, b) => b.getTime() - a.getTime())[0];
  if (due && holder && !onTheLead) {
    const passed = due.getTime() < new Date(new Intl.DateTimeFormat('en-CA', { timeZone: theDayZone(), year: 'numeric', month: '2-digit', day: '2-digit' }).format(now) + 'T00:00:00Z').getTime();
    const said = readerIsTheHolder ? 'You said' : `${holder} said`;
    out.timeGiven = passed
      ? `${said} ${dayInFull(due)}. That day has passed, and nothing since says ${many ? 'they' : 'it'} came.`
      : `${said} ${dayInFull(due)}.`;
  }
  /*
   * WHAT WAS TRIED, IN A FULL SENTENCE (Q4; the kit has no "Tried:" label): from the waits as said, the person waiting's own words
   * ("I called Joseph yesterday"), dated by the line they said it in: "Mercy called Joseph on 13 October."
   */
  for (const w of kit.waitsAsSaid.filter((x) => x.fromParticipantId === d.fromParticipantId && x.onParticipantId === d.onParticipantId)) {
    const t = String((w as any).triedSaid ?? '').trim().replace(/[.\s]+$/, '');
    const m = t.match(/^I\s+(called|rang|phoned|messaged|texted|emailed|visited|asked|reminded)\s+(.+?)(?:\s+(yesterday|today|this morning))?$/i);
    if (!m) continue;
    const saidIn = (kit.linesOf?.(d.fromParticipantId) ?? []).find((l) => l.text.toLowerCase().includes(t.toLowerCase().slice(0, 16)));
    const at = saidIn ? new Date(saidIn.createdAt) : new Date(w.createdAt);
    const day = /yesterday/i.test(m[3] ?? '') ? new Date(at.getTime() - 86_400_000) : at;
    const whom = holder && m[2].toLowerCase() === 'him' ? holder : m[2];
    out.tried = `${waiter} ${m[1].toLowerCase()} ${whom === 'You' ? 'you' : whom} on ${new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: theDayZone() }).format(day)}.`;
    break;
  }

  /* Would clear it. */
  if (onTheLead && kit.isAYesOrNo(d)) {
    const next = d.then ? (d.fromParticipantId === r.meId ? theirNextStep(d.then, 'You', contact)?.replace(/^You (\w+?)(?:e?s)\b/, (_m, v) => `you ${v}`) ?? null : theirNextStep(d.then, from, contact)) : null;
    const forADate = next && deal && !deal.buyingDate ? ' for a buying date' : '';
    const yours = r.theLeadsId === r.meId ? 'Your' : `${kit.firstName(r.theLeadsId ?? null) ?? 'The lead'}'s`;
    out.wouldClearIt = next ? `${yours} yes or no. Then ${next}${forADate}.` : `${yours} yes or no.`;
    out.wouldClearItSays = out.wouldClearIt;
  } else if (d.onParticipantId && holder && !onTheLead && !said.aPromiseIsKept && said.theHolderSaidTheyWould) {
    /* Only where the one holding it said they would bring it: never made up from the wait alone. */
    const verb = /\bsample|\bunit|\bstock|\bgoods\b/i.test(thing) ? 'brings' : 'gives';
    const to = d.fromParticipantId === r.meId ? 'you' : from;
    const by = readerIsTheHolder ? 'You' : holder;
    const action = `${by} ${readerIsTheHolder ? verb.replace(/s$/, '') : verb} the ${thing} to ${to}.`;
    out.wouldClearIt = aPersonDecides ? `${action} Then ${withTheirPlace(aPersonDecides.replace(/[.\s]+$/, ''))}.` : action;
    out.wouldClearItSays = out.wouldClearIt;
  }
  return out;
}
