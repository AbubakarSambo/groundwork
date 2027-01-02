import { checksInOnlyWhenTheyChoose } from '../grounds/the-lead-checks-in-when-they-choose';
import { THE_FIELDS_A_SESSION_IS_TOLD_BY } from '../grounds/the-sessions-done';
import { PartyType } from '@prisma/client';
import { theDealsOnRecord, itsPaymentIsTheirsToShow, theUnitsOf, type ADealOnRecord } from '../board/a-sales-aim-is-counted-from-the-deals';
import { thePromisesCarriedOver } from '../board/a-promise-carried-over';
import { notAnsweringSince, theContactOf, theNamesOnOurSide, thePeopleAtEachCustomer } from '../board/a-deal-that-has-stalled';
import { theBillsOnRecord, theBillsThisReaderMayRead } from '../board/the-collections-board.service';
import { STAGE_WAITING } from '../board/an-offices-open-items';
import { anAmount, money, theDueDay, type ABillOnTheBoard } from '../board/the-collections-board';
import { F, FOLLOWS_UP_ID } from '../board/the-collections-record';
import { peersAreNamedOn } from '../reports/peers-are-named';
import { isEvaluationCheckIn } from '../reports/is-this-an-evaluation-check-in';
import { cleanText } from '../reports/what-the-record-actually-holds';
import { theOrganisationsZone, THE_PRODUCTS_OWN_ZONE } from '../../common/the-organisations-own-day';
import { aCheckInStartedFromTheAnchor } from './the-anchor-weekly-check-in';
import { forHumans } from '../presentation/outbound';
import { theDraftNothingHasChangedSince, theOpeningAsRead } from './the-opening-prepared-in-advance';
import { A_NUMBER } from '../../common/a-number-as-written';
import { theAccountOf, theDueSentence } from '../account/the-account';
import type { ADueDay } from '../board/where-each-thing-stands-now';
import { theAccountForThisReader } from '../account/the-account-for-this-reader';
import { theFactSaid, type AFactPart } from '../account/the-facts-said';

/**
 * EACH TEAM MEMBER'S OPENING, THE ONE THING THAT MATTERS TO THEM TODAY (the direct morning, part 3; Hafsah, 20 October 2026; for
 * everybody since the direct morning's switch went, batch 1, 4 November 2026).
 *
 * A team member (never the lead) is opened with one personal question about the one thing on record that matters to them today,
 * answerable in one reply: "Joseph, Juja Hardware is waiting on the KES 4,500 price for 5 units. What's happening with it, and what's
 * next?". Somebody who is late (they missed their previous session, or answered it a day late) gets the short version, at most two
 * things: "Joseph, two things are open from last time. ... What's happening with ..., and ...?".
 *
 * WHERE THE ONE THING COMES FROM. The record only, for this person, in this order:
 *   1. something a colleague or the lead is waiting on them for (an open wait on them), most overdue first; where it is a promise of
 *      theirs carried over three check-ins running (a-promise-carried-over), it is said as that;
 *   2. a deal of theirs waiting on a price: a wait of theirs naming a price that one of their deals carries as its price each;
 *   3. a deal of theirs whose customer said they would pay or buy today or tomorrow;
 *   4. a sale of theirs marked won with no payment record;
 *   5. a lead of theirs that has not answered for a week.
 * And, with the waits, an item of theirs on the check-in whose day has come (an office's open items): "Tunde, the reply on the Import Duty
 * Exemption Certificate for the packaging machinery was due today. Is there any news?", asked that day and each check-in day after, until
 * the record shows it done or gives it a new day.
 * On a "collect what's owed" check-in, a bill they follow up that is disputed, due, or marked paid with no proof comes after the waits
 * and in place of the deals. Names, customers, amounts and days are said. Nothing is read from patterns, coaching or verdicts (what
 * person-judgements.ts holds back), and nothing judges the person: it says what is on record and asks what is next.
 *
 * WHO IS NAMED. Somebody waiting on them is named the way this reader may read them: the lead by first name, a colleague by first name
 * where the check-in names people to each other (peers-are-named.ts), else "a colleague". What a colleague said in the check-in is
 * theirs to read (they are in it); the lead's judgement is never read here, only what she is waiting for.
 *
 * NOTHING SPECIFIC ON RECORD: null; then nothing is prepared and the model opens from the whole record. Never for the lead, someone who only
 * manages, someone who left, or an evaluation check-in.
 */

export interface AThingThatMatters {
  /** What it is about, so two things are never one thing twice. */
  key: string;
  /** Lower comes first. */
  rank: number;
  /** Ties within a rank: lower first (the most overdue, the oldest). */
  order: number;
  /** After "{Name}, ": "Juja Hardware is waiting on the KES 4,500 price for 5 units." */
  says: string;
  /** "What's happening with it, and what's next?" */
  asks: string;
  /** For the short version, a question without its mark: "what's happening with the KES 4,500 price for Juja Hardware". */
  short: string;
  /** For an email's subject, after "{Name}, ": "Juja Hardware is waiting on a price". */
  subject: string;
}

export interface ATeamMembersOpening {
  /** The words the person reads first, and the first question of the check-in, word for word: the prepared opener where one is ready. */
  text: string;
  /** The one plain fact by name, from the record. */
  line: string;
  /** The record's own question after it. */
  question: string;
  /** The email subject that carries it. */
  subject: string;
  late: boolean;
  things: AThingThatMatters[];
  firstName: string | null;
}

/* ------------------------------------------------------------------------------------------------------------------------- */

const DAY = 86_400_000;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const keyIn = (d: Date, zone: string) => new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const noon = (key: string) => new Date(`${key}T12:00:00Z`);
const plus = (key: string, n: number) => new Date(noon(key).getTime() + n * DAY).toISOString().slice(0, 10);
const daysFrom = (a: string, b: string) => Math.round((noon(b).getTime() - noon(a).getTime()) / DAY);
const dayAndMonth = (key: string) => { const [, m, d] = key.split('-').map(Number); return `${d} ${MONTHS[m - 1]}`; };
const stop = (s: string) => String(s ?? '').trim().replace(/[.\s]+$/, '');
const capital = (s: string) => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;
const field = (fields: Record<string, unknown> | null | undefined, k: string) => String((fields ?? {})[k] ?? '').trim();
const FIRST_PERSON = /\b(?:I|me|my|mine|we|us|our)\b/;

/** "on Monday 19 October" for a day past, "today", "tomorrow", "on Friday 23 October". */
export function aDayInFull(key: string, today: string): string {
  const n = daysFrom(today, key);
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  if (n === -1) return 'yesterday';
  return `on ${WEEKDAYS[noon(key).getUTCDay()]} ${dayAndMonth(key)}`;
}

/** "since yesterday", "since Monday" within the week, "since 9 October" before it. */
/** The same day for something said on it: "on 12 October", "yesterday". */
const aDayOn = (key: string, today: string) => sinceTheDay(key, today).replace(/^since (this morning|yesterday)$/, '$1').replace(/^since /, 'on ');
export function sinceTheDay(key: string, today: string): string {
  const n = daysFrom(key, today);
  if (n <= 0) return 'since this morning';
  if (n === 1) return 'since yesterday';
  if (n < 7) return `since ${WEEKDAYS[noon(key).getUTCDay()]}`;
  return `since ${dayAndMonth(key)}`;
}

/** "them" for a thing said in the plural ("the samples for Tuskys Westgate"), "it" otherwise. */
function itOrThem(thing: string): string {
  const head = String(thing ?? '').trim().replace(/^(?:the|a|an|some|your|his|her|their)\s+/i, '').split(/\s+/)[0] ?? '';
  return /[^s]s$/i.test(head) ? 'them' : 'it';
}

/** An item's name as it is said inside a sentence: "the Import Duty Exemption Certificate ...", "the ministry's letter ...". */
function theItemAsSaid(name: string): string {
  const n = stop(cleanText(String(name ?? ''))).replace(/\s+/g, ' ');
  const [first, ...rest] = n.split(' ');
  return /^(?:the|a|an|our|your|their|his|her|its)$/i.test(first ?? '') ? [first.toLowerCase(), ...rest].join(' ') : `the ${n}`;
}

/** The wait's own words, said to the person it is on: their name's possessive becomes "your"; null where it cannot be said to them plainly. */
function whatTheyAreWaitedOnFor(what: string | null | undefined, theirFirstName: string | null): string | null {
  let w = stop(cleanText(String(what ?? '')));
  if (!w || FIRST_PERSON.test(w)) return null;
  if (theirFirstName) {
    const n = theirFirstName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    w = w.replace(new RegExp(`\\b${n}(?:\\s+\\S+)?['’]s\\b`, 'g'), 'your');
    if (new RegExp(`\\b${n}\\b`).test(w)) return null;
  }
  return w.replace(/^To\b/, 'to');
}

/* ------------------------------------------------------------------------------------------------------------------------- */
/* The words, from the things                                                                                                 */
/* ------------------------------------------------------------------------------------------------------------------------- */

/** The things in the order they are said: best first, and never one thing twice. */
export function inTheOrderTheyAreSaid(things: AThingThatMatters[]): AThingThatMatters[] {
  const sorted = [...things].sort((a, b) => a.rank - b.rank || a.order - b.order);
  const kept: AThingThatMatters[] = [];
  for (const t of sorted) if (!kept.some((k) => k.key === t.key)) kept.push(t);
  return kept;
}

/**
 * The opening a person reads, from the things that matter to them. Null where there is none. `line` is the one plain fact by name (the
 * prepared opener's fact line, the-opening-prepared-in-advance); `question` is the record's own question after it, which the model is
 * shown when it writes the first question, and which a notice sent before the check-in opens carries when no draft is ready. Somebody late
 * reads at most two things, both in the line ("Joseph, two things are open from last time. ..."), and one question about both.
 */
export function theOpeningFrom(firstName: string | null, things: AThingThatMatters[], late: boolean, label: string): ATeamMembersOpening | null {
  const kept = inTheOrderTheyAreSaid(things);
  if (!kept.length) return null;
  const name = String(firstName ?? '').trim() || null;
  const byName = (fact: string) => (name ? `${name}, ${fact}` : capital(fact));
  if (late) {
    const two = kept.slice(0, 2);
    const line = two.length === 2 ? byName(`two things are open from last time. ${capital(two[0].says)} ${capital(two[1].says)}`) : byName(two[0].says);
    /* One thing is asked the way it is asked on time: its short form, built to stand beside a second, only repeats the line. */
    const question = two.length === 2 ? `${capital(two[0].short)}, and ${two[1].short}?` : two[0].asks;
    return {
      line, question, text: `${line} ${question}`,
      subject: `${name ? `${name}, just` : 'Just'} ${two.length === 2 ? 'two things' : 'one thing'} today on ${label}`,
      late: true, things: two, firstName: name,
    };
  }
  const one = kept[0];
  const line = byName(one.says);
  return {
    line, question: one.asks, text: `${line} ${one.asks}`,
    subject: name ? `${name}, ${one.subject}` : capital(one.subject),
    late: false, things: [one], firstName: name,
  };
}

/* ------------------------------------------------------------------------------------------------------------------------- */
/* The things, from the record                                                                                                */
/* ------------------------------------------------------------------------------------------------------------------------- */

export interface AWaitRead {
  id: string;
  /** Whether it is still waited for, and the day it began, as the check-in's account holds them (account/a-wait-is-open.ts). */
  open: boolean;
  began: Date | string;
  fromParticipantId: string | null;
  onParticipantId: string | null;
  onLabel?: string | null;
  what: string | null;
  status: string;
  createdAt: Date | string;
  /** The day the wait began, where somebody said one earlier than the day it was written down (whenAWaitBegan). */
  waitingSince?: Date | string | null;
  dueOn?: Date | string | null;
  clearedAt?: Date | string | null;
}

export interface TheRecordForOnePerson {
  participantId: string;
  firstName: string | null;
  /** How this reader calls each other person on the check-in, by their row: a first name, or "a colleague". */
  callThem: (participantId: string | null) => string | null;
  waits: AWaitRead[];
  /** The waits on them that are a promise of theirs carried over three check-ins running. */
  carriedWaitIds: ReadonlySet<string>;
  deals: ADealOnRecord[];
  /** Each of their open deals with the day its customer stopped answering, where the record says so. */
  silentSince: Map<string, Date>;
  bills: ABillOnTheBoard[] | null;
  billWord: string;
  /** Their own items on the check-in, as the account holds them: whether each is said to be done, and the day it is due. */
  items?: { id: string; name: string; stage: string | null; isDone: boolean; dueAt: Date | string | null; due: ADueDay | null; fields?: Record<string, unknown> | null }[];
  now: Date;
  zone: string;
}

const A_PRICE = /\b(?:price|pricing|discount|offer|quote)\b/i;
const A_CUSTOMERS_DECISION = /\b(?:decision|decide|decides|approval|approve|sign-?off)\b/i;
const PAY_WORDS =/\b(?:deposit|payment|pay|balance|paid)\b/i;
const amountOfADeal = (d: ADealOnRecord) => {
  const v = field(d.fields, 'Value');
  if (/\d/.test(v) && !/deposit/i.test(v)) return v;
  const q = field(d.fields, 'Quoted');
  return /\d/.test(q) ? q : null;
};

/** Every thing on record that matters to this person today, each with its rank (theOpeningFrom picks). */
export function theThingsThatMatter(r: TheRecordForOnePerson): AThingThatMatters[] {
  const today = keyIn(r.now, r.zone);
  const out: AThingThatMatters[] = [];
  const mine = r.participantId;

  /* 1. Somebody waiting on them, most overdue first: a day it was due that has passed, the earliest first; then the oldest. */
  for (const w of r.waits) {
    if (!w.open || w.onParticipantId !== mine || !w.fromParticipantId || w.fromParticipantId === mine) continue;
    const who = r.callThem(w.fromParticipantId);
    const what = whatTheyAreWaitedOnFor(w.what, r.firstName);
    if (!who || !what) continue;
    /* Said after "{Name}, ", so a colleague stays "a colleague"; a name keeps its own capital. */
    const Who = who;
    const due = w.dueOn ? keyIn(new Date(w.dueOn), 'UTC') : null;
    /* The day the wait began, as the account holds it, never the day it was written down. */
    const began = new Date(w.began);
    const since = keyIn(began, r.zone);
    const overdue = !!due && due < today;
    const order = overdue ? noon(due!).getTime() : 1e15 + began.getTime();
    if (r.carriedWaitIds.has(w.id)) {
      const them = itOrThem(what);
      out.push({
        key: `wait:${w.id}`, rank: 1, order,
        says: `you've promised ${who === 'a colleague' ? 'a colleague' : Who} ${what} three times.`,
        asks: `What day will ${who === 'a colleague' ? 'they' : Who} have ${them}?`,
        short: `what day will ${who === 'a colleague' ? 'your colleague' : Who} have ${what}`,
        subject: `what day will ${who === 'a colleague' ? 'your colleague' : Who} have ${what}?`,
      });
      continue;
    }
    const when = due ? (overdue ? `, which was due ${aDayInFull(due, today)}` : `, due ${aDayInFull(due, today)}`) : w.waitingSince ? `, ${sinceTheDay(since, today)}` : `. ${/^a colleague$/i.test(Who) ? 'They' : Who} said so ${aDayOn(since, today)}`;
    out.push({
      key: `wait:${w.id}`, rank: 1, order,
      says: `${Who} is waiting on you for ${what}${when}.`,
      asks: `When will ${who === 'a colleague' ? 'they' : Who} have it?`,
      short: `when will ${who === 'a colleague' ? 'your colleague' : Who} have ${what}`,
      subject: `${Who} is waiting on you for ${what}`,
    });
  }

  /*
   * AN ITEM OF THEIRS WHOSE DAY HAS COME (the 19 December demo run, F2.5, F4.E3, F5.E4). The packaging machinery reply was due on Tuesday 5
   * January, the lead's morning called it overdue, and its owner was asked "Did any request move today?": items were never on this list.
   * Asked on the day it is due and each check-in day after, the same as a wait on them, until the record shows it done or a new day.
   */
  /*
   * A REPLY ONLY ON WHAT WAS SENT (the 21 December demo run, F2.5). The two containers at Apapa Port were waiting on the exemption, with
   * the last day of free storage as their day, and Tunde read "The reply on the two 40-foot containers ... was due today": nothing had been
   * sent about them, so no reply was owed. A reply is owed on what the office sent, which the record holds as the day it went (Sent);
   * anything else waiting is named as itself, with its day.
   */
  for (const i of r.items ?? []) {
    if (!i.dueAt || !i.due || i.isDone) continue;
    const due = keyIn(new Date(i.dueAt), 'UTC');
    if (due > today) continue;
    const waiting = i.stage === STAGE_WAITING && !!field(i.fields, 'Sent');
    /*
     * WHAT WAS DUE IS WHAT WAS ASKED, NOT THE THING IT WAS ASKED ON (the 21 December demo run, F5.E1). Ngozi read "the National Sugar
     * Development Council (Amendment) Bill 2026 was due on Friday 8 January": the bill was not due, the memo and the attendance asked of the
     * office on it were. An item's day is the day of what was asked on it (its What is asked), so that is what is said to be due.
     */
    /*
     * THE DAY IS THE ITEM'S, WHAT WAS ASKED IS SAID AS IT WAS ASKED (the 21 December demo run, F4.E1). "What was asked ... was due today, which
     * was to confirm who will attend and send any written memo by 8 January 2027, and attend the public hearing on 13 January 2027" put the
     * hearing among what was due that day. What was asked keeps its own days, so it is said as a sentence of its own, never as what was due.
     */
    const asked = stop(field(i.fields, 'What is asked'));
    const theAsk = !waiting && asked && asked.toLowerCase() !== stop(i.name).toLowerCase() ? asked : null;
    const what = waiting ? `the reply on ${theItemAsSaid(i.name)}` : theAsk ? `something asked on ${theItemAsSaid(i.name)}` : theItemAsSaid(i.name);
    /* Said by the one owner of a due day as a sentence, with what is due on it as its own subject (theDueSentence): "The end of free storage
       for the two 40-foot containers is due today" (recording 22, F2.5: "... containers ... has the end of free storage due today"). */
    const said = theDueSentence(i.due.what ? theItemAsSaid(i.name) : what, i.due, r.now);
    /* Said after her name ("Tunde, the end of free storage ..."), so it starts as its first words were written. */
    const first = String(i.due.what ?? what).trim();
    const dueSentence = /^[a-z]/.test(first) ? `${said.charAt(0).toLowerCase()}${said.slice(1)}` : said;
    out.push({
      key: `item:${i.id}`, rank: 1, order: noon(due).getTime(),
      /* What is asked is one whole sentence that says who asks it, as the reading writes it (AN_OFFICES_OPEN_ITEM_PROMPT), so it is said as that sentence,
         never joined into "What was asked is to ..." (recording 13, F5.E1: "What was asked is to the House of Representatives Committee ..."). */
      says: `${dueSentence}.${theAsk ? ` ${theAsk.charAt(0).toUpperCase()}${theAsk.slice(1)}.` : ''}`,
      asks: 'Is there any news?',
      short: waiting ? `has ${what} come` : `where does ${theItemAsSaid(i.name)} stand`,
      subject: dueSentence,
    });
  }

  if (r.bills) {
    /* On a "collect what's owed" check-in, the bills they follow up: disputed, then due, then marked paid with no proof. */
    for (const b of r.bills) {
      const number = field(b.fields, F.number) || b.name;
      const client = field(b.fields, F.client) || field(b.fields, F.matter) || '';
      const amount = anAmount(field(b.fields, F.amount));
      if (!field(b.fields, F.number) && !amount) continue;
      const theBill = `${number}${client ? ` for ${client}` : ''}${amount ? `, ${money(amount.value, amount.currency)},` : ''}`;
      const disputed = stop(field(b.fields, F.disputed));
      const paid = b.stage === 'Paid';
      const due = theDueDay(b);
      const order = new Date(b.createdAt).getTime();
      if (!paid && disputed) {
        out.push({
          key: `bill:${b.id}`, rank: 2, order,
          says: `${client || 'the client'} disputes ${number}, saying ${disputed.replace(/^./, (c) => c.toLowerCase())}.`,
          asks: `What is the next step on it, and by what day?`,
          short: `what is the next step on the ${number} dispute`,
          subject: `${client || 'the client'} disputes ${number}`,
        });
      } else if (!paid && due && due <= today) {
        out.push({
          key: `bill:${b.id}`, rank: 3, order: noon(due).getTime(),
          says: `${theBill} fell due ${aDayInFull(due, today)}.`,
          asks: `Has ${client || 'the client'} paid, and if not, what day will they?`,
          short: `has ${client || 'the client'} paid ${number}`,
          subject: `${number} fell due ${aDayInFull(due, today)}`,
        });
      } else if (paid && !(b.proof ?? []).length) {
        out.push({
          key: `bill:${b.id}`, rank: 4, order,
          says: `${theBill} is marked paid, and no payment record is filed for it yet.`,
          asks: `Can you send the bank slip or the M-Pesa message?`,
          short: `can you send the payment record for ${number}`,
          subject: `${number} is marked paid with no payment record yet`,
        });
      }
    }
    return out;
  }

  const theirs = r.deals.filter((d) => d.ownerParticipantId === mine && !d.dropped);
  const won = (d: ADealOnRecord) => /^won$/i.test(String(d.stage ?? '').trim());

  /* 2. A deal of theirs waiting on a price: a wait of theirs that names the price the deal carries. One line per deal. */
  const priced = new Set<string>();
  for (const w of [...r.waits].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())) {
    if (!w.open || w.fromParticipantId !== mine || w.onParticipantId === mine) continue;
    const what = String(w.what ?? '');
    const amount = (what.match(new RegExp(String.raw`${A_NUMBER}`)) ?? [])[0]?.replace(/,/g, '') ?? null;
    if (!amount || !A_PRICE.test(what)) continue;
    const deal = theirs.find((d) => !won(d) && field(d.fields, 'Price each').replace(/,/g, '').includes(amount));
    if (!deal || priced.has(deal.id)) continue;
    priced.add(deal.id);
    const each = field(deal.fields, 'Price each');
    const units = theUnitsOf(deal.fields);
    out.push({
      key: `deal:${deal.id}`, rank: 2, order: new Date(w.createdAt).getTime(),
      says: `${deal.name} is waiting on the ${each} price${units ? ` for ${units} ${units === 1 ? 'unit' : 'units'}` : ''}.`,
      asks: `What's happening with it, and what's next?`,
      short: `what's happening with the ${each} price for ${deal.name}`,
      subject: `${deal.name} is waiting on a price`,
    });
  }

  /* And a deal of theirs waiting on the customer's decision: a wait of theirs on the deal's contact, or on the customer, for a decision. */
  for (const w of [...r.waits].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())) {
    if (!w.open || w.fromParticipantId !== mine || w.onParticipantId || !A_CUSTOMERS_DECISION.test(String(w.what ?? ''))) continue;
    const on = String(w.onLabel ?? '').trim();
    const norm = (s: string) => s.toLowerCase().replace(/[.]/g, '').replace(/\s+/g, ' ').trim();
    const deal = on ? theirs.find((d) => !won(d) && !priced.has(d.id) && (norm(theContactOf(d.fields) ?? '') === norm(on) || norm(d.name) === norm(on))) : null;
    const what = stop(cleanText(String(w.what ?? '')));
    if (!deal || !what || FIRST_PERSON.test(what)) continue;
    priced.add(deal.id);
    const atTheCustomer = norm(on) === norm(deal.name) ? deal.name : `${on} at ${deal.name}`;
    out.push({
      key: `deal:${deal.id}`, rank: 2, order: 1e14 + new Date(w.createdAt).getTime(),
      says: `you're waiting on ${atTheCustomer} for ${what}.`,
      asks: `Has ${norm(on) === norm(deal.name) ? 'the customer' : on} decided, and what's next?`,
      short: `has ${atTheCustomer} decided`,
      subject: `${deal.name} is waiting on a decision`,
    });
  }

  /* 3. A customer who said they would pay or buy today or tomorrow. */
  for (const d of theirs) {
    const amount = amountOfADeal(d);
    const units = theUnitsOf(d.fields);
    const forWhat = `${amount ? ` ${amount}` : ''}${units ? ` for ${units} ${units === 1 ? 'unit' : 'units'}` : ''}`;
    /* A deposit or payment they wait on from the customer, with its day. */
    const contact = (theContactOf(d.fields) ?? '').toLowerCase();
    const wait = r.waits.find((w) => w.open && w.fromParticipantId === mine && !w.onParticipantId && w.dueOn && PAY_WORDS.test(String(w.what ?? ''))
      && [contact, d.name.toLowerCase()].filter(Boolean).includes(String(w.onLabel ?? '').trim().toLowerCase()));
    const waitDay = wait ? keyIn(new Date(wait.dueOn as any), 'UTC') : null;
    if (wait && waitDay && (waitDay === today || waitDay === plus(today, 1))) {
      const what = stop(String(wait.what ?? '')).replace(/^the\s+/i, '');
      out.push({
        key: `deal:${d.id}`, rank: 3, order: noon(waitDay).getTime(),
        says: `${d.name} said they would pay the ${what} ${aDayInFull(waitDay, today)}.`,
        asks: waitDay === today ? `Has it come in?` : `Is that still on for tomorrow?`,
        short: waitDay === today ? `has the ${what} from ${d.name} come in` : `is the ${what} from ${d.name} still on for tomorrow`,
        subject: `${d.name} said they would pay ${aDayInFull(waitDay, today)}`,
      });
      continue;
    }
    if (won(d)) continue;
    const pays = /^pays( on delivery)? on \w+day (\d{1,2}) (\w+)$/i.exec(String(d.paysWhen ?? '').trim());
    if (pays) {
      const m = MONTHS.findIndex((x) => x.toLowerCase() === pays[3].toLowerCase());
      const key = m >= 0 ? `${today.slice(0, 4)}-${String(m + 1).padStart(2, '0')}-${String(Number(pays[2])).padStart(2, '0')}` : '';
      if (key === today || key === plus(today, 1)) {
        const onDelivery = !!pays[1];
        out.push({
          key: `deal:${d.id}`, rank: 3, order: noon(key).getTime(),
          says: `${d.name} said they would pay${forWhat}${onDelivery ? ' on delivery' : ''} ${aDayInFull(key, today)}.`,
          asks: key === today ? (onDelivery ? `Has it been delivered and paid?` : `Has the money come in?`) : (onDelivery ? `Is the delivery set for tomorrow?` : `Is that still on for tomorrow?`),
          short: key === today ? `has ${d.name} paid` : `is ${d.name} still on for tomorrow`,
          subject: `${d.name} said they would pay ${aDayInFull(key, today)}`,
        });
        continue;
      }
    }
    const buys = field(d.fields, 'Buying date');
    if (/^\d{4}-\d{2}-\d{2}$/.test(buys) && (buys === today || buys === plus(today, 1))) {
      out.push({
        key: `deal:${d.id}`, rank: 3, order: noon(buys).getTime(),
        says: `${d.name} said they would buy${units ? ` ${units} ${units === 1 ? 'unit' : 'units'}` : ''}${amount ? ` for ${amount}` : ''} ${aDayInFull(buys, today)}.`,
        asks: buys === today ? `Have they bought?` : `Is that still on for tomorrow?`,
        short: buys === today ? `has ${d.name} bought` : `is ${d.name} still buying tomorrow`,
        subject: `${d.name} said they would buy ${aDayInFull(buys, today)}`,
      });
    }
  }

  /* 4. A sale marked won with no payment record. The oldest first. */
  for (const d of theirs) {
    if (!won(d) || !itsPaymentIsTheirsToShow(d)) continue;
    const amount = amountOfADeal(d);
    out.push({
      key: `deal:${d.id}`, rank: 4, order: (d.stageSaidOn ?? d.firstOnRecordAt ?? new Date(0)).getTime?.() ?? 0,
      says: `${d.name} is marked won${amount ? ` for ${amount}` : ''}, and no payment record is filed for it yet.`,
      asks: `Can you send the M-Pesa message or the receipt?`,
      short: `can you send the payment record for ${d.name}`,
      subject: `${d.name} is marked won with no payment record yet`,
    });
  }

  /* 5. A lead that has not answered for a week. The longest quiet first. */
  for (const d of theirs) {
    if (won(d)) continue;
    const since = r.silentSince.get(d.id);
    if (!since) continue;
    const key = keyIn(since, r.zone);
    if (key > plus(today, -7)) continue;
    out.push({
      key: `deal:${d.id}`, rank: 5, order: since.getTime(),
      says: `${d.name} hasn't answered ${sinceTheDay(key, today)}.`,
      asks: `Is there a next step with them, or are you dropping it?`,
      short: `is there a next step with ${d.name}, or are you dropping it`,
      subject: `${d.name} hasn't answered ${sinceTheDay(key, today)}`,
    });
  }
  return out;
}

/** Late: their previous session was missed (closed by the clock with nothing said), or answered on a later day than it opened. */
export function wasLateLastTime(previous: { status: string; completedAt: Date | string | null; availableFrom: Date | string | null; createdAt?: Date | string | null; closedReason?: string | null } | null, saidAnything: boolean, zone: string): boolean {
  if (!previous) return false;
  const status = String(previous.status ?? '').toUpperCase();
  if (status === 'MISSED' || /auto|expired|timed|missed/i.test(String(previous.closedReason ?? ''))) return true;
  if (status === 'COMPLETED' && !saidAnything) return true;
  if (status !== 'COMPLETED' || !previous.completedAt) return false;
  const opened = previous.availableFrom ?? previous.createdAt ?? null;
  if (!opened) return false;
  return keyIn(new Date(previous.completedAt), zone) > keyIn(new Date(opened), zone);
}

/* ------------------------------------------------------------------------------------------------------------------------- */
/* Read from the record                                                                                                        */
/* ------------------------------------------------------------------------------------------------------------------------- */

/**
 * THE OPENING FOR ONE TEAM MEMBER'S CHECK-IN, AS THEY WILL READ IT, or null: the reader runs the check-in (or only manages, or left), it is
 * an evaluation check-in, or nothing specific is on record. ONE OPENER (batch 1 merge, 4 November 2026): where the opener and first
 * question of this session are prepared in advance and nothing has changed since, these are its words, so the email, the WhatsApp message
 * and the check-in all say the same thing. Only where no draft is ready yet does a notice carry the fact line and the record's own question.
 */
export async function aTeamMembersOpeningFor(
  prisma: any,
  opts: { groundId: string; participantId: string; sessionNumber?: number | null; now?: Date },
): Promise<ATeamMembersOpening | null> {
  const open = await whatIsOpenFor(prisma, opts);
  if (!open) return null;
  const prepared = await theDraftNothingHasChangedSince(prisma, opts).catch(() => null);
  /*
   * NOTHING ON THE SHORT LIST, AND STILL A REAL QUESTION (the 19 December demo recording, issue 3). With no wait, deal or bill of theirs on record the
   * opening was the notice "your check-in is open, just reply when you are ready", so nobody was asked anything on a working morning. The
   * first question the model prepared from the whole record (their own risks first, what moved since last time) is the opening then.
   */
  const opening = theOpeningFrom(open.firstName, open.things, open.late, open.label)
    ?? (prepared ? { line: prepared.line, question: prepared.question, text: '', subject: `${open.firstName ? `${open.firstName}, your` : 'Your'} check-in for ${open.label} is open`, late: open.late, things: [], firstName: open.firstName } : null);
  if (!opening) return null;
  const text = prepared ? theOpeningAsRead(prepared.line, prepared.question) : opening.text;
  /* In the house's own style, once, so the phone, the mailbox and the check-in read the same words. */
  return { ...opening, line: forHumans(opening.line) || opening.line, text: forHumans(text) || text };
}

/** What is open for one team member, from the record only: their first name, the things that matter to them today, and whether they were late. */
export interface WhatIsOpen {
  organizationId: string; firstName: string | null; things: AThingThatMatters[]; late: boolean; label: string; hadASessionBefore: boolean;
  /** Each thing's facts as the account says them to this person now: what a prepared opening is compared against (nothingChangedSince). */
  facts: string[];
}

/**
 * What the opening and the prepared opener's fact line are both written from (the-opening-prepared-in-advance), the things best first.
 * Null for the lead of a team, somebody who only manages or left, an evaluation check-in or the anchor's weekly one.
 */
export async function whatIsOpenFor(
  prisma: any,
  opts: { groundId: string; participantId: string; sessionNumber?: number | null; now?: Date },
): Promise<WhatIsOpen | null> {
  const now = opts.now ?? new Date();
  try {
    const ground = await Promise.resolve(prisma?.ground?.findUnique?.({
      where: { id: opts.groundId },
      select: { id: true, label: true, organizationId: true, initiatorId: true, scenario: true, startedFrom: true, peersVisibleToEachOther: true,
        participants: { select: { id: true, userId: true, partyType: true, nameGiven: true, managingOnly: true, leftAt: true, createdAt: true, user: { select: { firstName: true, lastName: true } } } } },
    })).catch(() => null) as any;
    if (!ground) return null;
    /* An evaluation check-in weighs one person, and the anchor's weekly check-in opens with its own words: neither is changed here. */
    if (isEvaluationCheckIn(ground.scenario) || aCheckInStartedFromTheAnchor(ground)) return null;
    const people: any[] = ground.participants ?? [];
    const me = people.find((p) => p.id === opts.participantId);
    if (!me || me.managingOnly || me.leftAt) return null;
    const isLead = (p: any) => p.partyType === PartyType.INITIATOR || (!!ground.initiatorId && p.userId === ground.initiatorId);
    if (checksInOnlyWhenTheyChoose({ ...me, partyType: isLead(me) ? PartyType.INITIATOR : me.partyType }, people)) return null;
    const zone = (await theOrganisationsZone(prisma, ground.organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
    const firstOf = (p: any) => String(p?.user?.firstName ?? p?.nameGiven ?? '').trim().split(/\s+/)[0] || null;
    const named = peersAreNamedOn(ground, { participantId: opts.participantId });
    const callThem = (pid: string | null) => {
      const p = people.find((x) => x.id === pid);
      if (!p) return null;
      if (isLead(p)) return firstOf(p);
      return named ? firstOf(p) ?? 'a colleague' : 'a colleague';
    };

    const checkIns: any[] = ((await Promise.resolve(prisma?.checkIn?.findMany?.({ where: { groundId: ground.id }, select: { id: true, participantId: true, sessionNumber: true, status: true, ...THE_FIELDS_A_SESSION_IS_TOLD_BY, completedAt: true, availableFrom: true, createdAt: true, closedReason: true } })).catch(() => [])) ?? []) as any[];
    /* What is open for them, and their own items, from the check-in's account cut for them (one-source plan, step 4): an item said to be done
       is never asked about as due, and a wait that ended is never asked about (the 21 December demo run, F2.5). */
    const account = theAccountForThisReader(await theAccountOf(prisma, ground.id, now), { participantId: me.id, runsIt: false });
    const lines: any[] = (((await Promise.resolve(prisma?.recordEntry?.findMany?.({ where: { participant: { groundId: ground.id }, disputedAt: null }, select: { text: true, participantId: true, checkInId: true, createdAt: true } })).catch(() => [])) ?? []) as any[])
      .map((l) => ({ ...l, text: cleanText(String(l.text ?? '')) }));
    const turns: any[] = ((await Promise.resolve(prisma?.conversationTurn?.findMany?.({ where: { checkIn: { groundId: ground.id } }, select: { checkInId: true, role: true, content: true }, orderBy: { createdAt: 'asc' } })).catch(() => [])) ?? []) as any[];

    /* Late: their session before this one. */
    const mine = checkIns.filter((c) => c.participantId === me.id && !c.isSetup);
    const thisNumber = opts.sessionNumber ?? (mine.filter((c) => String(c.status).toUpperCase() !== 'COMPLETED').sort((a, b) => a.sessionNumber - b.sessionNumber)[0]?.sessionNumber ?? null);
    const previous = thisNumber != null ? mine.find((c) => c.sessionNumber === thisNumber - 1) ?? null : null;
    const saidAnything = !!previous && turns.some((t) => t.checkInId === previous.id && String(t.role ?? '').toUpperCase() === 'PERSON' && String(t.content ?? '').trim());
    const late = wasLateLastTime(previous, saidAnything, zone);

    const open: AWaitRead[] = account.waits.filter((w) => w.open) as any[];
    const done = checkIns.filter((c) => !c.completedAt || new Date(c.completedAt) <= now);

    let bills: ABillOnTheBoard[] | null = null;
    let billWord = 'invoice';
    let deals: ADealOnRecord[] = [];
    const silentSince = new Map<string, Date>();
    if (ground.scenario === 'COLLECTIONS') {
      const all = await theBillsOnRecord(prisma, ground.id).catch(() => [] as ABillOnTheBoard[]);
      bills = theBillsThisReaderMayRead(all, { runsIt: false, participantId: me.id })
        .filter((b) => (String((b.fields ?? {})[FOLLOWS_UP_ID] ?? '').trim() || b.ownerParticipantId) === me.id);
      const org = await Promise.resolve(prisma?.organization?.findUnique?.({ where: { id: ground.organizationId }, select: { billWord: true } })).catch(() => null) as any;
      billWord = String(org?.billWord ?? '').trim() || 'invoice';
    } else {
      deals = await theDealsOnRecord(prisma, ground.id, { paymentRecord: true }).catch(() => [] as ADealOnRecord[]);
      const theirs = deals.filter((d) => d.ownerParticipantId === me.id && !d.dropped && !/^won$/i.test(String(d.stage ?? '').trim()));
      if (theirs.length) {
        const ourSide = await theNamesOnOurSide(prisma, ground.organizationId, people).catch(() => [] as string[]);
        const peopleAt: Map<string, string[]> = await thePeopleAtEachCustomer(prisma, ground.id, theirs.map((d) => ({ id: d.id, name: d.name, ownerParticipantId: d.ownerParticipantId })), ourSide).catch(() => new Map<string, string[]>());
        for (const d of theirs) {
          const since = notAnsweringSince(d.name, lines, { people: ourSide, contact: theContactOf(d.fields), peopleThere: peopleAt.get(d.id) ?? [] });
          if (since && since <= now) silentSince.set(d.id, since);
        }
      }
    }
    const carried = thePromisesCarriedOver(open as any, done, lines, turns, deals.map((d) => d.name)).filter((c) => c.participantId === me.id);
    /* Their own items, read the way the board reads them, behind the same wall. */
    const said = (part: AFactPart) => theFactSaid(part, account) ?? '';
    /* Its due day said as the account says it, never in this file's own words (one-source plan, step 4). */
    const items = account.items.filter((i) => i.ownerParticipantId === me.id)
      .map((i) => ({ id: i.id, name: i.name, stage: i.stage, isDone: i.isDone, dueAt: i.due?.day ? `${i.due.day}T12:00:00Z` : null, due: i.due, fields: (i.record?.fields ?? null) as Record<string, unknown> | null }));
    const things = theThingsThatMatter({
      participantId: me.id, firstName: firstOf(me), callThem, waits: open, carriedWaitIds: new Set(carried.map((c) => c.waitId)),
      deals, silentSince, bills, billWord, items, now, zone,
    });
    const ordered = inTheOrderTheyAreSaid(things);
    const facts = ordered.map((t) => {
      const [kind, id] = [t.key.slice(0, t.key.indexOf(':')), t.key.slice(t.key.indexOf(':') + 1)];
      if (kind === 'wait') return said({ fact: 'wait', ref: id });
      const item = account.items.find((i) => i.id === id);
      return item ? [said({ fact: 'stands', ref: id }), said({ fact: 'due', ref: id }), said({ fact: 'files', ref: id }), ...item.waits.map((w) => said({ fact: 'wait', ref: w.id })), ...item.saidSince.map((l) => l.id)].join('|') : t.key;
    });
    return { organizationId: ground.organizationId, firstName: firstOf(me), things: ordered, late, label: String(ground.label ?? 'your check-in'), hadASessionBefore: !!previous, facts };
  } catch {
    /* Nothing that could not be read changes what anybody reads: today's opening goes. */
    return null;
  }
}

/**
 * WHAT THE MODEL IS TOLD, ON EVERY TURN AFTER THE OPENING (a block the code builds, never the stored prompt, so the version that runs is
 * this file's). The opening question was written by the product from the record and is already asked, word for word, as the first
 * message. The model follows the person's answer to it, then carries on as its runtime context says. Structure as context, never a script.
 */
export function theOneThingTodayBlock(opening: ATeamMembersOpening | null): string {
  if (!opening) return '';
  const facts = opening.things.map((t) => `- ${capital(t.says.replace(/^you've/, 'They have').replace(/\bon you\b/, 'on them'))}`).join('\n');
  return [
    "TODAY'S OPENING QUESTION (written from the record and already asked, word for word, as your first message in this check-in):",
    `"${opening.text}"`,
    ...(facts ? ['What the record holds behind it:', facts] : []),
    opening.late
      ? 'They were late last time, so keep today short: settle these one or two things first, in plain words, and do not add others unless they bring them up.'
      : 'Follow their answer to it first: what happened, what is next, and the day it happens. Do not ask the same question again once they have answered it.',
    'Then carry on as the rest of your instructions say. Never call the person late, slow or anything else about who they are.',
  ].join('\n');
}
