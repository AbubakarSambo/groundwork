import { theFirstNameOfAParticipant } from '../reports/a-title-is-not-a-first-name';
import { lettersOf } from '../email/the-email-parts';
import type { AThingToDo, TheMorningsNumber } from './the-morning-by-email';
import { THE_FIELDS_A_SESSION_IS_TOLD_BY } from '../grounds/the-sessions-done';
import { withWhatEachPersonSent } from '../board/did-they-say-anything';
import { theWeekEnds } from '../participants/a-guest-is-a-guest-from-the-moment-they-are-added';
import { isAnAdminOf, howTheyStandIn } from '../participants/nobody-joins-your-company-by-being-invited-to-a-check-in';
import { whoIsNotLetInYet, type NotLetInYet } from '../grounds/who-an-admin-did-not-let-in';
import { A_SESSION_OF_THEIRS } from '../grounds/the-sessions-done';
import { namesToCallAmong } from '../../common/names-that-tell-people-apart';
import { howManyReadsAreStillToCome } from '../conversation/the-read-is-owed';
import { workingDaysOf } from '../grounds/which-days-this-team-works';
import { isASalesKind } from '../board/the-kind-of-work';
import { theTeamsTargetsSaid } from '../board/release-4-teams';
import { theDealsOnRecord, theUnitsOf, type ADealOnRecord } from '../board/a-sales-aim-is-counted-from-the-deals';
import { theOtherQuotesPrice } from '../board/what-needs-you-and-what-to-do';
import { thePromisesCarriedOver, type APromiseCarriedOver } from '../board/a-promise-carried-over';
import { theSalesMorning, theThingWithItsDeal, type TheSalesMorning } from './the-sales-morning-from-the-record';
import { theCollectionsBoardFor } from '../board/the-collections-board.service';
import type { TheCollectionsBoard, ABillOnTheBoard } from '../board/the-collections-board';
import { anAmount, money as billMoney, theDueDay, theSumSaid } from '../board/the-collections-board';
import { theBillsOnRecord, theBillsThisReaderMayRead, withTheEventsSaid } from '../board/the-collections-board.service';
import { F, NOT_YET_RAISED } from '../board/the-collections-record';
import { asHappened } from '../board/a-fee-note-due-on-an-event';
import { theCollectionsTypeFor } from '../board/the-collections-record';
import { cleanText } from '../reports/what-the-record-actually-holds';
import { theOrganisationsZone, THE_PRODUCTS_OWN_ZONE } from '../../common/the-organisations-own-day';
import { whenTheseOrganisationsPaused } from '../billing/the-trial-grace';
import { theirDay, wasAnswered, whenAnswered, twoMissedDaysSaid, notInTodaySaid, mayBeNudged, type ASessionOnRecord, type TheirDay } from './who-answers-and-when';
import { thePersonJudgementsAreOn } from '../organisation/person-judgements';
import { readThePersonsRecord, type AStoredPersonsRecord } from '../board/the-persons-record-store';
import { THE_LEAD } from '../conversation/who-may-read-a-line';
import { whoGroundworkCouldNotMove, type AKindOfCheckIn } from '../board/what-the-lead-reads-about-each-person';
import { theRisksAsThisReaderReadsThem, theShortSentenceOn, theDayToActOn, everythingARiskIsAbout } from '../board/the-risk-writer';
import { theLinesSaidOnce, theRecordABoardRowIsAbout } from '../grounds/what-needs-you-said-once';
import { theDifferencesThisReaderMaySee } from '../alignment/the-reconciliation-runs';
import { theDifferenceSaid } from '../alignment/a-statement-and-a-cash-book-are-reconciled';
import { nowToldOnce } from './a-message-sent-once';
import { theFingerprintsOf } from '../account/the-record-changed';
import { aNumberedThing, type ANumberedThing } from './what-the-morning-said';
import { aNumberInWords } from './a-number-in-words';
import { oneLine } from '../whatsapp/a-message-outside-the-window';
import { aCheckInThatHasRunItsCourse } from './a-check-in-that-has-run-its-course';
import { A_NUMBER } from '../../common/a-number-as-written';
import { theAccountOf, type TheAccount } from '../account/the-account';
import { theFactSaid, theFactsFilledIn, A_VAGUE_HOLDER, type AFactPart, type APart, type WhoIsWho } from '../account/the-facts-said';

/**
 * THE DIRECT MORNING (Hafsah, 20 October 2026; behind `organizations.direct_morning_on`, organisation/the-direct-morning-switch.ts).
 *
 * The lead's morning summary and the top of her board are one picture, built here once, in four parts and in this order:
 *   1. Are we going to hit the target?  What is sold, what is paid, what is likely by the target's day, the gap, and whether the
 *      open deals cover it.
 *   2. What needs you today?            Each a named decision, with its customer, its amount and who is waiting.
 *   3. What's about to close?           Customer, amount, day.
 *   4. Who on the team needs you?       A name, what they did or did not do, and the move.
 * Hafsah's example, with her test numbers, is the shape:
 *   "Good morning Grace. Target: 65 of 120 sold, 40 paid. 6 more likely by 30 October. You're 49 short, and the open deals cover only
 *    28 of them, so the team needs new leads this week. Needs you today: Juja Hardware wants 5 units at KES 4,500 instead of 5,000, and
 *    Joseph is waiting for your yes or no. ... Closing: Savannah Cafe pays the KES 15,000 deposit on Friday. Your team: Kevin has 2
 *    sales with proof. Joseph has promised the Tuskys samples 3 times without delivering, so call him. ..."
 *
 * EVERY NUMBER IS FROM THE RECORD, read the way the lead's board reads it: the counts are the board's own (`objectives[].fromTheDeals`,
 * each deal's group, `toCloseTheGap`), so the summary and the board never disagree. Nothing is asked of the lead about her own
 * definitions: where she confirmed a rule (what counts as a sale, the stall rule), the board already applies it.
 *
 * WHAT IS NEVER SAID. Only what the lead's board already serves her, the record of her own check-in, and each person's stored record
 * (board/the-persons-record-store.ts). No pattern, no verdict and no label. A team line says what happened and the move, about the work.
 *
 * ONLY WHAT NEEDS THE LEAD, IN THE MESSAGE (Groundwork does the managing, part 2; Hafsah, 21 October 2026). The summary and its email
 * carry the target in one line, the decisions only she can make, and the people Groundwork could not move: a promise not kept three
 * check-ins running, two check-ins missed in a row, and a person Groundwork already coached in their check-ins with nothing changed
 * since (what-the-lead-reads-about-each-person.ts; read only where the organisation keeps judgements of a person on). Where none of
 * that holds, one line says so: "Nothing needs you today." What is about to close, credit for a sale with proof or for checking in on
 * time, a sale with no proof yet, leads gone quiet and a check-in not made today are Groundwork's to manage: they are marked
 * `boardOnly`, stay at the top of her board, and are never put in the message.
 *
 * SHORT. Every line has a rank. Where the message has no room, the lines with the lowest rank go, whole, never cut mid-sentence; the
 * target's first line always stays.
 */

export type AMorningPartKey = 'target' | 'needsYou' | 'closing' | 'team';

export interface AMorningLine {
  text: string;
  /** Lower goes first when there is no room for everything; ties keep their order. */
  rank: number;
  /** Shown at the top of the lead's board and never put in her morning message (Groundwork's to manage, not hers). */
  boardOnly?: boolean;
  /** The same thing as a board row (Hafsah, 25 October: one line of title, at most one line of detail). The message keeps `text`. */
  row?: { title: string; detail?: string };
  /**
   * The board's own item this line says, where the board has one: the wait it is ("wait-<id>", as the board's decisions and lead actions
   * carry it), a lead action's id, a decision's question, or a bill ("bill-<id>", as the collections board's rows carry it).
   * The board draws the item itself, with its buttons, and this line only where the board has no such item (one source for each thing).
   */
  ref?: string;
  /** The person a team line is about, so the board draws it on that person's row of The team today. */
  participantId?: string;
  /** A risk's records: its item, the waits it is about and the difference it was written from, so it is said once (theLinesSaidOnce). */
  about?: string[];
  /** What it is and how it stands, where no board item is (`ref`): so it is told again only when that changes (what-the-morning-said.ts). */
  told?: { is: string; stands?: string };
  /** The day a risk must be acted on, where its item has no due day. */
  dueOn?: string;
  /** Said in the message without a number of its own: a count of what is still open from before, not a thing to open. */
  notAnItem?: boolean;
  /** What its email says for it: what to do, starting with a verb, and one line on why (the-morning-by-email.ts). Never served to the board or a phone. */
  byEmail?: AThingToDo;
  /** Somebody to call because they have not checked in, and since when, so an email says two of them as one call. */
  quiet?: { name: string; since: string | null; participantId: string };
  /** The same thing in one short sentence, said where the message has no room for every line in full (a risk's own `inShort`). Its first sentence otherwise. */
  short?: string;
}

export interface TheMorningPart {
  key: AMorningPartKey;
  /** The heading on the board, in the prototype's words. */
  heading: string;
  /** The words the message opens the part with: "Target:", "Needs you today:", "Closing:", "Your team:". These four colon labels stay: they are Hafsah's one allowed exception to the wording rule (21 October), so no wording check should take them out. Empty where the line says it alone ("Nothing needs you today."). */
  lead: string;
  lines: AMorningLine[];
}

export interface TheDirectMorning {
  groundId: string;
  label: string;
  kind: 'sales' | 'collections' | 'matter';
  parts: TheMorningPart[];
  /** The email's subject line, after the lead's first name: "49 short of 120, and Joseph needs your yes on Juja Hardware". */
  subjectAfterTheName: string;
  /* For its email alone (the-morning-by-email.ts): the number it is about, who did well, what closes this week and who to call about money. */
  number?: TheMorningsNumber | null;
  /** What is late the longest, as the first thing to do, unless a risk about the same thing says it. */
  lateFirst?: (AThingToDo & { itemId: string }) | null;
  wentWell?: (AThingToDo & { is: string; stands: string })[];
  closing?: AThingToDo[];
  toChase?: AThingToDo[];
  /** Kept in the app (the check-in is not answered on WhatsApp): nothing of it goes to a phone. */
  keptInTheApp?: boolean;
  /**
   * The team members the lead may nudge today (nudges that get answers): their session is open and not answered, and they are past
   * their usual time or missed a day before today (who-answers-and-when.ts). The board draws "Nudge Peter" for each, to the lead alone.
   */
  mayBeNudged?: { participantId: string; firstName: string }[];
  /**
   * WHAT IS MARKED TOLD WHEN THIS MORNING GOES (Halden round 3, group 11): each risk it carries whose latest useful day is today or
   * past (so the same-day message does not say it again), and each lapsed invitation it names (so it is said once).
   */
  /** `facts`: each told risk's key to the facts it was told in (theFactsUnder), so a risk is told again only when they move. */
  toldWhenItGoes?: { risks: string[]; facts?: Record<string, string>; lapsed: string[] };
}

/* ------------------------------------------------------------------------------------------------------------------------- */
/* Small helpers                                                                                                              */
/* ------------------------------------------------------------------------------------------------------------------------- */

const DAY = 86_400_000;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const keyIn = (d: Date, zone: string) => new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const noon = (key: string) => new Date(`${key}T12:00:00Z`);
const plus = (key: string, n: number) => new Date(noon(key).getTime() + n * DAY).toISOString().slice(0, 10);
const weekdayOf = (key: string) => WEEKDAYS[noon(key).getUTCDay()];
export const dayAndMonth = (key: string) => { const [, m, d] = key.split('-').map(Number); return `${d} ${MONTHS[m - 1]}`; };
/** The year is said only where it is not this one: "16 October 2024", and "16 October". */
const theDayWithItsYear = (key: string, today: string) => `${dayAndMonth(key)}${key.slice(0, 4) === today.slice(0, 4) ? '' : ` ${key.slice(0, 4)}`}`;
const stop = (s: string) => String(s ?? '').trim().replace(/[.\s]+$/, '');
const sentence = (s: string) => (/[.!?][”"’)]?$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);
const firstSentenceOf = (s: string) => s.trim().split(/(?<=[.!?])\s+/)[0] ?? '';
const capital = (s: string) => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;
const field = (fields: Record<string, unknown> | null | undefined, k: string) => String((fields ?? {})[k] ?? '').trim();
const commas = (n: number) => Math.round(n).toLocaleString('en-US');

/** "today", "tomorrow", "on Friday" within the week, "on 30 October" after it. */
export function aDayFromToday(key: string, today: string): string {
  const days = Math.round((noon(key).getTime() - noon(today).getTime()) / DAY);
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days > 1 && days < 7) return `on ${weekdayOf(key)}`;
  return `on ${dayAndMonth(key)}`;
}

/** "since today", "since yesterday", "since Monday" within the week, "since 9 October" before it. Never the day itself said as a date on that day:
    Faith's request of 17 January read "since 17 January" on 17 January (20-day run, retest 13, D-08-R13-02). */
export function sinceADay(key: string, today: string): string {
  const days = Math.round((noon(today).getTime() - noon(key).getTime()) / DAY);
  if (days <= 0) return 'since today';
  if (days === 1) return 'since yesterday';
  if (days > 1 && days < 7) return `since ${weekdayOf(key)}`;
  return `since ${dayAndMonth(key)}`;
}

/** The working day before today: yesterday, or Friday on a Monday (and Saturday and Sunday are skipped unless the team works them). */
export function theWorkingDayBefore(today: string, workingDays: number[] | null | undefined): string {
  const works = new Set<number>(workingDaysOf(workingDays));
  let k = plus(today, -1);
  for (let i = 0; i < 7 && !works.has(noon(k).getUTCDay()); i++) k = plus(k, -1);
  return k;
}

/** First names, with the surname added only where two people share a first name: the one rule (common/names-that-tell-people-apart). */
export function theNamesToCall(people: { id: string; name: string }[]): Map<string, string> {
  const callThem = namesToCallAmong(people.map((p) => p.name));
  return new Map(people.map((p) => [p.id, callThem(p.name) || String(p.name ?? '').trim()]));
}

/* ------------------------------------------------------------------------------------------------------------------------- */
/* The four parts of a sales check-in                                                                                         */
/* ------------------------------------------------------------------------------------------------------------------------- */

/*
 * EVERY FACT IN THE MORNING IS SAID BY THE ONE RENDERER (one-source plan, step 4, part 3, 24 December 2026). The morning read the waits and
 * the items itself, with its own rule for an open wait, its own day a wait began and its own check of a stage, so it could say "has not
 * arrived" of a wait the account had ended. It now reads the check-in's account (the lead reads it whole) and says each wait, each due day
 * and each person's check-ins on time with theFactSaid; its own words carry only what it means and what to do.
 */
/** Who each person is called in the morning: the lead is "you", everybody else by the name the morning calls them. */
export function whoIsWhoInTheMorning(people: { id: string; name: string }[], hers: ReadonlySet<string>): WhoIsWho {
  const names = theNamesToCall(people);
  return new Map(people.map((p) => [p.id, hers.has(p.id) ? 'you' : names.get(p.id) ?? p.name]));
}
/** A fact as the one renderer says it to the lead, opening a sentence. */
const saidToHer = (a: TheAccount, who: WhoIsWho, p: AFactPart) => capital(theFactSaid(p, a, who) ?? '');
/** A sentence in parts, filled from the account for the lead, opening with a capital. */
const filledForHer = (a: TheAccount, who: WhoIsWho, parts: APart[]) => capital(theFactsFilledIn(parts, a, who));
/** "Kevin answered 5 of 5 check-ins, 5 of them on time, the last 5 in a row.", where the latest were on time; else null. */
function theirCheckInsOnTimeSaid(a: TheAccount, who: WhoIsWho, pid: string): string | null {
  if (!a.people.find((x) => x.participantId === pid)?.checkIns.onTimeInARow) return null;
  return sentence(filledForHer(a, who, [{ fact: 'person', ref: pid }, { text: ' ' }, { fact: 'onTime', ref: pid }]));
}

export interface TheSalesMorningInput {
  /** The lead's board, as she is served it. */
  board: any;
  /** Whether a conversation on this check-in has not been read yet (conversation/the-read-is-owed.ts). */
  readIsStillToCome?: boolean;
  groundId: string;
  label: string;
  /** The lead's own rows on the check-in. */
  hers: ReadonlySet<string>;
  /** Everybody on the check-in: id, full name, whether they only manage, and whether they have left. */
  people: { id: string; name: string; managingOnly?: boolean; left?: boolean }[];
  /** The check-in's account, as its lead reads it (account/the-account.ts): its waits, items and each person's check-ins. */
  account: TheAccount;
  /** The deals as the record holds them, with their payment record read (for when a customer said they will pay). */
  deals: ADealOnRecord[];
  carried: APromiseCarriedOver[];
  sales: TheSalesMorning | null;
  /** Each person's latest completed check-in. */
  lastCheckIn: Record<string, Date | null>;
  /** Each person's first check-in opened, so somebody who never checked in is told only once one was due. */
  firstOpened: Record<string, Date | null>;
  /** Every session on record (who-answers-and-when.ts): who is past their usual time today, who missed two days, who keeps answering on time. */
  sessions?: ASessionOnRecord[];
  workingDays: number[] | null;
  now: Date;
  zone: string;
  /** For theThingWithItsDeal: what was said, by whom. */
  lines: { text: string; participantId: string | null }[];
  /** Each person's stored record, by their place in the check-in. Absent where the organisation keeps judgements of a person off. */
  records?: ReadonlyMap<string, AStoredPersonsRecord>;
}

const THE_TEAMS_AIM = (objectives: any[]) =>
  objectives.find((o) => !o?.ownerParticipantId && !o?.owner && o?.fromTheDeals && typeof o?.target === 'number')
  ?? objectives.find((o) => !o?.ownerParticipantId && !o?.owner && typeof o?.target === 'number')
  ?? null;

/** "by 30 October" from the aim's own words, else null. */
export function theAimsDay(name: string | null | undefined): string | null {
  const m = /\bby\s+((?:\d{1,2}(?:st|nd|rd|th)?\s+[A-Z][a-z]+)|(?:[A-Z][a-z]+\s+\d{1,2}(?:st|nd|rd|th)?))\b/.exec(String(name ?? ''));
  if (!m) return null;
  const t = m[1].replace(/(\d)(?:st|nd|rd|th)/, '$1');
  const a = /^(\d{1,2})\s+([A-Z][a-z]+)$/.exec(t);
  if (a) return `${Number(a[1])} ${a[2]}`;
  const b = /^([A-Z][a-z]+)\s+(\d{1,2})$/.exec(t);
  return b ? `${Number(b[2])} ${b[1]}` : null;
}

const OPEN_GROUPS = new Set(['possible', 'cooling', 'likely']);
const isWon = (r: any) => /^won$/i.test(String(r?.stage ?? '').trim()) || r?.group === 'won' || r?.group === 'said-won';
const theDealRows = (board: any): any[] => ((board?.workRecords ?? []) as any[]).filter((s) => s?.section === 'Deal grid').flatMap((s) => (s.rows ?? []) as any[]).filter((r) => (r.kind ?? 'deal') === 'deal' && String(r.name ?? '').trim());

/**
 * WHAT EACH PERSON LAST REPORTED OF THIS TARGET, the sentences the board serves beside it for the reader (saidBy, from the account's line:
 * fix round 27, AA). Said, never counted: a person's word proves nothing until it is shown. A number said against one target is that
 * target's (release test, 22 November 2026, bug 22).
 */
export function whatPeopleReported(aim: any): string | null {
  const said = ((Array.isArray(aim?.saidBy) ? aim.saidBy : []) as any[]).filter((x) => String(x?.says ?? '').trim());
  if (!said.length) return null;
  /* Between them, where each of those lines carries its figure (the numbers read's, kept with the line): run 7, the lead added it up herself. */
  const total = said.length > 1 && said.every((x) => typeof x.figure === 'number') ? said.reduce((n, x) => n + x.figure, 0) : null;
  return `${said.map((x) => String(x.says).trim()).join(' ')}${total !== null ? ` That is ${commas(total)} between them.` : ''}`;
}

/** 1. ARE WE GOING TO HIT THE TARGET? */
export function theTargetLines(board: any, now: Date, zone: string, readIsStillToCome = false): { lines: AMorningLine[]; gap: number | null; target: number | null; heading: string; number?: TheMorningsNumber | null } {
  const heading = String(board?.headline?.question ?? '').trim() || 'Will we reach the target?';
  /* Release 5: a project's lead hears the next milestone and the tightest month, from the project board as served (release-5-projects). */
  if (board?.releaseFiveProjects && board?.project) {
    const next = ((board.project.plan ?? []) as any[]).find((r) => !/It is (accepted|paid for)\b/.test(String(r.says)));
    const lines = [next ? `${next.title}${/,/.test(next.title) ? "," : ""} is next. ${next.says}` : 'Every milestone is accepted.', ...(board.project.money?.tightestSays ? [board.project.money.tightestSays] : [])];
    return { lines: lines.map((text, i) => ({ text, rank: i })), gap: null, target: null, heading: String(board?.headline?.question ?? '').trim() || 'Will the project land on time and on budget?' };
  }
  /* Release 4: a team that is not a sales team hears each of its targets with its unit, never "sold" (the-board release-4-teams). */
  if (board?.releaseFourTeams && board?.kindOfWork && !isASalesKind(board.kindOfWork)) {
    const said = theTeamsTargetsSaid(board);
    if (said.length) return { lines: said.map((text, i) => ({ text, rank: i })), gap: null, target: null, heading };
  }
  const aim = THE_TEAMS_AIM((board?.objectives ?? []) as any[]);
  /* A read that is still to come is not "no target": the target may be in what was said and not read yet (conversation/the-read-is-owed.ts). */
  if (!aim && readIsStillToCome) return { lines: [{ text: 'Groundwork is still working out the team target from what was said, so it is not shown yet.', rank: 0 }], gap: null, target: null, heading };
  if (!aim) return { lines: [{ text: 'There is no team target yet, so set one in your check-in.', rank: 0 }], gap: null, target: null, heading };
  const target = Number(aim.target);
  const counted = aim.fromTheDeals ?? null;
  const sold = Number(counted?.sold ?? aim.count ?? 0);
  const paid = counted && typeof counted.proven === 'number' ? Number(counted.proven) : null;
  /* Sold on a deposit only is said as such, never as paid (final real-model check, item 10). */
  const onADeposit = counted && typeof counted.deposit === 'number' && counted.deposit > 0 ? Number(counted.deposit) : 0;
  const by = theAimsDay(aim.name) ?? null;
  /*
   * A DEAL COUNTS ONLY TOWARD THE TARGET WHOSE THING IT SELLS (Drop Access, 22 November 2026). Wairimu changed the team's goal from freezers
   * to a waitlist of shops; the freezer deals still on the board were read against the waitlist, "0 of 50 sold, 50 short, and the open deals
   * cover 40". A target the deals do not count (no fromTheDeals) reads no deal, and is said with its own count.
   */
  const rows = counted ? theDealRows(board) : [];
  /*
   * NOTHING ON A DEAL IS NOT "0 SOLD" (fix plan 17 November, group 5; run 4, 18 November). Taa Solar's people gave their numbers every
   * week and no deal was ever written, so every morning opened "0 of 30 sold, 30 short, and no open deal covers any of it", which says
   * they sold nothing and that nobody said otherwise. The cycle-3 fix read only a board with no count at all; the board always carries
   * a count from the deals, so it never applied. Run 5 (19 November): it still did not, because Taa Solar's board holds one deal (a shop named in a check-in, no number of units on it), so "no deal at all" was false while the count was still nothing. The test is therefore whether any deal holds a number of units, which is what the old line's "short" and "cover" were counting. With no counted deal the line says the target, what each person said, and that none
   * of it is on a deal yet so none of it is proven. It names no gap.
   */
  const whatTheySaid = whatPeopleReported(aim);
  const nothingCounted = sold === 0 && !(paid && paid > 0);
  /*
   * THE GOAL BY ITS OWN NAME, AND WHEN AND WHY IT CHANGED (Drop Access, 22 November 2026, bug N4). The letter read "The team target is 15"
   * of "Each person builds a waitlist of 15 shops by 31 December": a number with nothing to say what it counts, or that it is each person's.
   * The goal row's name says both, so the line names it, and the sentence the board serves of its change (objective `changed`, from
   * a-goal-changed-by-its-lead) follows the line, so the letter says the same as the board.
   */
  const name = String(aim.name ?? '').trim().replace(/[.!?\s]+$/, '');
  const theGoal = name
    ? `The team’s goal is “${name}”${name.replace(/,/g, '').includes(String(target)) ? '' : `, with a target of ${commas(target)}`}`
    : `The team target is ${commas(target)}`;
  const changed = typeof aim.changed === 'string' && aim.changed.trim() ? ` ${aim.changed.trim()}` : '';
  if (!counted && sold > 0) {
    const text = `${theGoal}. ${commas(sold)} of ${commas(target)} so far${sold >= target ? ', and you have reached the target.' : `, with ${commas(target - sold)} to go.`}${whatTheySaid ? ` ${whatTheySaid}` : ''}${changed}`;
    return { lines: [{ text, rank: 0 }], gap: Math.max(0, target - sold), target, heading };
  }
  /* Run 8: 21 of 43 letters said "0 of 30 sold, 30 short, and no open deal covers any of it" while people said 9 to 17 a week, because a deal that held units sent the line down the count's path. Where people said a number and nothing is counted, the line says what they said, and that none of it is counted. */
  if (nothingCounted && (whatTheySaid || !rows.some((r) => (theUnitsOf(r.fields) ?? 0) > 0))) {
    const text = whatTheySaid
      ? `${theGoal}. ${whatTheySaid}`
      : `${theGoal}, and nothing is counted against it yet.`;
    return { lines: [{ text: `${text}${changed}`, rank: 0 }], gap: null, target, heading };
  }
  const likely = rows.filter((r) => r.group === 'likely' && !isWon(r));
  const likelyUnits = likely.reduce((n, r) => n + (theUnitsOf(r.fields) ?? 0), 0);
  /* THE TARGET IN ONE LINE (Hafsah, 21 October): sold, paid, what is likely by the target's day, the gap, and whether the open deals cover
     it. "75 of 120 sold, 47 paid, 45 short, and the open deals cover 40." */
  const said = [`${commas(sold)} of ${commas(target)} sold`, ...(paid !== null ? [`${commas(paid)} paid`] : []), ...(onADeposit ? [`${commas(onADeposit)} on a deposit`] : []), ...(likelyUnits > 0 ? [`${commas(likelyUnits)} more likely${by ? ` by ${by}` : ''}`] : [])].join(', ');
  const gap = target - sold - likelyUnits;
  /* What the open deals hold: the deals the board lists to close the gap, else every open deal not already counted as likely. */
  const listed = new Set(((board?.toCloseTheGap?.deals ?? []) as any[]).map((d) => String(d?.name ?? '').trim().toLowerCase()).filter(Boolean));
  const open = rows.filter((r) => !isWon(r) && r.group !== 'likely' && (listed.size ? listed.has(String(r.name).trim().toLowerCase()) : OPEN_GROUPS.has(String(r.group))));
  const cover = open.reduce((n, r) => n + (theUnitsOf(r.fields) ?? 0), 0);
  /*
   * THE NUMBER FOR ITS EMAIL. Where the lead's rule says a sale counts only with a payment or a signed order, one said to be won with neither is
   * not in `sold`, while the people's own words name it: Stella read "0 of 60 sold" and "2 units against the target of 60" in one email (29
   * December 2026). What is said and not counted is a number of its own here, so the email says which is which.
   */
  const inUnits = counted?.counts === 'units';
  const held = (group: string) => rows.filter((r) => r.group === group).reduce((n, r) => n + (theUnitsOf(r.fields) ?? 0), 0);
  const number: TheMorningsNumber = {
    is: 'target', sold, of: target, by, paid, deposit: onADeposit, unit: inUnits && /^[a-z][a-z ]{2,18}$/i.test(String(aim.unit ?? '').trim()) && !/^units?$/i.test(String(aim.unit).trim()) ? String(aim.unit).trim().toLowerCase() : null,
    could: inUnits ? Math.min(Math.max(0, target - sold), likelyUnits + cover) : 0,
    saidOnly: inUnits ? Math.min(held('said-won'), Math.max(0, held('said-won') + held('won') - sold)) : 0,
    reported: [whatTheySaid, changed.trim()].filter(Boolean).join(' ') || null,
  };
  const andWhatTheySaid = whatTheySaid ? ` ${whatTheySaid}` : '';
  if (gap <= 0) {
    return { lines: [{ text: `${sold >= target ? `${said}, and you have reached the target.` : `${said}, and with the likely deals you reach the target.`}${andWhatTheySaid}${changed}`, rank: 0 }], gap: Math.max(0, gap), target, heading, number };
  }
  /* How much the open deals hold against the gap, never only "they cover it" (final real-model check, item 11). */
  const text = cover >= gap
    ? `${said}, ${commas(gap)} short, and the open deals hold ${commas(cover)}, which covers it if they close.`
    : cover > 0
      ? `${said}, ${commas(gap)} short, and the open deals cover ${commas(cover)}.`
      : `${said}, ${commas(gap)} short, and no open deal covers any of it.`;
  return { lines: [{ text: `${text}${andWhatTheySaid}${changed}`, rank: 0 }], gap, target, heading, number };
}

const A_DECISION = /\b(?:decision|decide|approv\w*|yes or no|go-ahead|sign[- ]off on the price|price)\b/i;
const wordsOf = (t: string) => String(t ?? '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !['the', 'and', 'for', 'with', 'from'].includes(w));

/** The holder is somebody: not empty, not "an unknown source", and not the thing waited for said again ("the pricing decision"). */
export function aNamedHolder(onLabel: string | null | undefined, what: string | null | undefined): string | null {
  const h = String(onLabel ?? '').trim();
  if (!h || A_VAGUE_HOLDER.test(h)) return null;
  const hw = wordsOf(h);
  const tw = new Set(wordsOf(String(what ?? '')));
  if (hw.length && hw.every((w) => tw.has(w) || /^decision|^pricing|^approval/.test(w))) return null;
  return h;
}

/** The deal of this rep a price names, with its units and the price on every other quote. */
function theDealAPriceIsFor(what: string, rep: string | null, deals: ADealOnRecord[]): { deal: ADealOnRecord; units: number | null; each: string; list: number | null } | null {
  const amount = (String(what ?? '').match(new RegExp(String.raw`${A_NUMBER}`)) ?? [])[0]?.replace(/,/g, '') ?? null;
  if (!amount) return null;
  const deal = deals.find((d) => !d.dropped && d.ownerParticipantId === rep && field(d.fields, 'Price each').replace(/,/g, '').includes(amount));
  if (!deal) return null;
  return { deal, units: theUnitsOf(deal.fields), each: field(deal.fields, 'Price each'), list: theOtherQuotesPrice(deals.filter((d) => d.id !== deal.id)) };
}

/** 2. WHAT NEEDS YOU TODAY? */
export function theNeedsYouLines(input: TheSalesMorningInput, name: (pid: string | null) => string | null): { lines: AMorningLine[]; first: string | null } {
  const a = input.account;
  const who = whoIsWhoInTheMorning(input.people, input.hers);
  const lines: AMorningLine[] = [];
  let first: string | null = null;
  const priced = new Set<string>();
  const theirs = a.waits
    .filter((w) => w.open && w.fromParticipantId && !input.hers.has(w.fromParticipantId) && name(w.fromParticipantId))
    .sort((x, y) => (x.began?.getTime() ?? 0) - (y.began?.getTime() ?? 0));
  /* Price decisions first: a customer, an amount, and the rep who waits for the answer. One line for one deal, however many times it was said. */
  for (const w of theirs) {
    const rep = name(w.fromParticipantId)!;
    const onHer = !!w.onParticipantId && input.hers.has(w.onParticipantId);
    const onSomebodyOutside = !w.onParticipantId;
    if (!onHer && !onSomebodyOutside) continue;
    if (!A_DECISION.test(String(w.what ?? '')) && !onHer) continue;
    const p = theDealAPriceIsFor(String(w.what ?? ''), w.fromParticipantId, input.deals);
    if (!p || priced.has(p.deal.id)) continue;
    priced.add(p.deal.id);
    const ask = `${p.deal.name} wants ${p.units ? `${p.units} units at ` : ''}${p.each}${p.list ? ` instead of ${commas(p.list)}` : ''}`;
    const holder = onHer ? null : aNamedHolder(w.onLabel, w.what);
    const say = onHer || !holder
      ? `${ask}, and ${rep} is waiting for your yes or no.`
      : `${ask}, and ${rep} is waiting for a yes or no from ${holder}, so get it for ${rep}.`;
    lines.push({ text: say, rank: 2, ref: `wait-${w.id}`, byEmail: onHer || !holder
      ? { title: `Tell ${rep} yes or no on ${p.deal.name}`, line: `They want ${p.units ? `${p.units} units at ` : ''}${p.each}${p.list ? `, not ${commas(p.list)}` : ''}.` }
      : { title: `Get ${rep} an answer from ${holder}`, line: sentence(ask) }, row: {
      title: `${p.deal.name} wants ${p.units ? `${p.units} units at ` : ''}${p.each}${p.list ? `, not ${commas(p.list)}` : ''}`,
      detail: onHer || !holder
        ? `${rep} is waiting for your yes or no.`
        : `${rep} is waiting for a yes or no from ${holder}. Get it for ${rep}.`,
    } });
    first = first ?? `${rep} needs your yes on ${p.deal.name}`;
  }
  /* Then a decision she said she would make, that a customer still waits on. */
  for (const d of input.sales?.decisionsSheOwes ?? []) {
    const m = /^You said(?: on (\d+ \w+))? that you would decide (?:on )?(.+?) for (.+?)(?:, and (.+?) is still waiting)?\.$/.exec(d.text);
    lines.push({ text: m ? `${m[3]} wants ${m[2]}, and you said${m[1] ? ` on ${m[1]}` : ''} that you would decide.` : sentence(d.text), rank: 3, ref: `the-leads-own-decision-${d.dealId}`,
      ...(m ? { row: { title: `Decide ${m[2]} for ${m[3]}`, detail: `You said${m[1] ? ` on ${m[1]}` : ''} that you would.` } } : {}) });
    first = first ?? (m ? `${m[3]} is waiting for your decision` : null);
  }
  /* Then what a rep waits on her for, and what a rep waits for that nobody has been named to give. */
  const said = new Set<string>();
  for (const w of theirs) {
    const rep = name(w.fromParticipantId)!;
    const what = stop(String(w.what ?? ''));
    if (!what || /\b(?:I|me|my|we|our)\b/.test(what)) continue;
    if (theDealAPriceIsFor(what, w.fromParticipantId, input.deals)) continue;
    const key = `${w.fromParticipantId}|${wordsOf(what).sort().join(' ')}`;
    if (said.has(key)) continue;
    const theWait = saidToHer(a, who, { fact: 'wait', ref: w.id });
    if (w.onParticipantId && input.hers.has(w.onParticipantId)) {
      said.add(key);
      lines.push({ text: sentence(theWait), rank: 4, ref: `wait-${w.id}`, row: { title: `${rep} is waiting on you`, detail: sentence(theWait) }, byEmail: { title: `Answer ${rep}`, line: sentence(theWait) } });
      first = first ?? `${rep} is waiting on you`;
      continue;
    }
    if (!w.onParticipantId && !aNamedHolder(w.onLabel, w.what) && String(w.status).toUpperCase() === 'BLOCKING') {
      said.add(key);
      lines.push({ text: A_DECISION.test(what)
        ? `${theWait}, and nobody has been named to make it, so make it or say who will.`
        : `${theWait}, and nobody has been named to give it, so send it or say who will.`, rank: 5, ref: `wait-${w.id}`,
        byEmail: { title: `Say who gives ${rep} ${what}`, line: 'Nobody has been named yet.' },
        row: { title: `${rep} is waiting for ${what}`, detail: A_DECISION.test(what) ? 'Nobody is named to make it. Make it or say who will.' : 'Nobody is named to give it. Send it or say who will.' } });
      first = first ?? `${rep} is waiting on ${what}`;
    }
  }
  /*
   * THE REPORT'S OPEN GAP IS NOT A MORNING LINE (Halden round 3, group 11, rule 2). "People said different things about ..., so settle
   * it with them." was the report's difference said again each morning. It stays on the board, under what needs deciding; what is at
   * risk is read from the record by the risk writer and said above, from the one store.
   */
  return { lines, first };
}

const NOTHING_CLOSES = 'Nothing is booked to close in the next seven days.';
/** 3. WHAT'S ABOUT TO CLOSE? Customer, amount, day: within the next seven days. */
export function theClosingLines(input: TheSalesMorningInput): AMorningLine[] {
  const today = keyIn(input.now, input.zone);
  const lastDay = plus(today, 7);
  const out: { key: string; text: string }[] = [];
  const named = new Set<string>();
  const amountOf = (d: ADealOnRecord) => {
    const v = field(d.fields, 'Value') || field(d.fields, 'Quoted');
    return /\d/.test(v) && !/deposit/i.test(v) ? v : null;
  };
  for (const d of input.deals) {
    if (d.dropped) continue;
    const won = /^won$/i.test(String(d.stage ?? '').trim());
    /* A customer's deposit or payment due, as an open wait on them with its day. */
    const contact = String(d.fields?.Contact ?? '').trim().toLowerCase();
    const due = input.account.waits.find((w) => !w.onParticipantId && w.fromParticipantId === d.ownerParticipantId && w.dueOn
      && w.open && (String(w.onLabel ?? '').trim().toLowerCase() === contact || String(w.onLabel ?? '').trim().toLowerCase() === d.name.toLowerCase())
      && /\b(?:deposit|payment|pay|balance|signed|order|agreement)\b/i.test(String(w.what ?? '')));
    if (due) {
      const key = keyIn(new Date(due.dueOn as any), 'UTC');
      if (key >= today && key <= lastDay) {
        const what = stop(String(due.what ?? '')).replace(new RegExp(`\\s+from\\s+${d.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'), '');
        const verb = /\b(?:signed|agreement|order)\b/i.test(what) ? 'sends' : 'pays';
        out.push({ key, text: `${d.name} ${verb} ${what} ${aDayFromToday(key, today)}.` });
        named.add(d.id);
        continue;
      }
    }
    if (won) continue;
    /* A day the customer said they will pay, from the deal's own next step. */
    const pays = /^pays(?: on delivery)? on \w+day (\d{1,2}) (\w+)$/i.exec(String(d.paysWhen ?? '').trim());
    if (pays) {
      const m = MONTHS.findIndex((x) => x.toLowerCase() === pays[2].toLowerCase());
      const key = m >= 0 ? `${today.slice(0, 4)}-${String(m + 1).padStart(2, '0')}-${String(Number(pays[1])).padStart(2, '0')}` : '';
      if (key && key >= today && key <= lastDay) {
        const amount = amountOf(d);
        const units = theUnitsOf(d.fields);
        const how = /on delivery/i.test(String(d.paysWhen)) ? ' on delivery' : '';
        out.push({ key, text: `${d.name} pays${amount ? ` ${amount}` : ''}${units ? ` for ${units} units` : ''}${how} ${aDayFromToday(key, today)}.` });
        named.add(d.id);
        continue;
      }
    }
    /* A buying date the customer gave, inside the week. */
    const buys = field(d.fields, 'Buying date');
    if (/^\d{4}-\d{2}-\d{2}$/.test(buys) && buys >= today && buys <= lastDay) {
      const amount = amountOf(d);
      const units = theUnitsOf(d.fields);
      out.push({ key: buys, text: `${d.name} buys${units ? ` ${units} units` : ''}${amount ? ` for ${amount}` : ''} ${aDayFromToday(buys, today)}.` });
      named.add(d.id);
    }
  }
  out.sort((a, b) => a.key.localeCompare(b.key));
  /* What is about to close is the team's to close: on the board, never in the message (Hafsah, 21 October). */
  if (!out.length) return [{ text: NOTHING_CLOSES, rank: 7, boardOnly: true }];
  return out.map((o, i) => ({ text: o.text, rank: i === 0 ? 3 : 8, boardOnly: true }));
}

/** 4. WHO ON THE TEAM NEEDS YOU, AND WHAT TO DO. One line each, the one that matters most for that person. */
export function theTeamLines(input: TheSalesMorningInput, name: (pid: string | null) => string | null): AMorningLine[] {
  const today = keyIn(input.now, input.zone);
  const before = theWorkingDayBefore(today, input.workingDays);
  const rows = theDealRows(input.board);
  const out: AMorningLine[] = [];
  for (const p of input.people) {
    if (input.hers.has(p.id) || p.managingOnly || p.left) continue;
    const who = name(p.id);
    if (!who) continue;
    const said: AMorningLine[] = [];
    /* Somebody Groundwork already coached in their check-ins, with nothing changed since (what-the-lead-reads-about-each-person.ts). */
    const notMoved = whoGroundworkCouldNotMove(input.records?.get(p.id) ?? null, who, 'sales');
    /* Rank 2: when the message has no room, kept with the decisions only she can make, before a wait, a difference to settle or a promise carried over (Wanjiru's two check-ins in one message). */
    if (notMoved) said.push({ text: notMoved, rank: 2, byEmail: { title: `Call ${who}`, line: firstSentenceOf(notMoved) } });
    /* A promise to a colleague not kept, three check-ins running. */
    const carried = input.carried.find((c) => c.participantId === p.id);
    if (carried) {
      const w = input.account.waits.find((x) => x.id === carried.waitId);
      const thing = w ? theThingWithItsDeal(stop(String(w.what ?? '')), w.fromParticipantId, input.deals as any, input.lines) : stop(carried.says.replace(/, promised three check-ins running, still not done\.?$/, ''));
      said.push({ text: `${who} has promised ${thing.replace(/^(?![Tt]he\b)/, 'the ')} 3 times without delivering, so call ${who}.`.replace(/\bthe the\b/i, 'the'), rank: 9, byEmail: { title: `Call ${who}`, line: `They’ve promised ${thing.replace(/^(?![Tt]he\b)/, 'the ')} 3 times, and it hasn’t come.` } });
    }
    /* A check-in not made: two missed days (call them), not in today by their usual time, or not since the last working day. */
    const day = input.sessions ? theirDay(p.id, input.sessions, input.now, input.zone) : null;
    said.push(...theCheckInLines(p.id, who, day, input.lastCheckIn, input.firstOpened, today, before, input.workingDays, input.zone));
    /* A sale on record with no proof. */
    const noProof = rows.filter((r) => r.ownerParticipantId === p.id && r.group === 'said-won');
    if (noProof.length) said.push({ text: `${noProof.length === 1 ? `${who}'s sale to ${noProof[0].name} has` : `${who} has ${noProof.length} sales that have`} no proof yet, so ask ${who} for the payment record.`, rank: 12, boardOnly: true });
    /* Leads that have not answered for a week. */
    const silent = rows.filter((r) => r.ownerParticipantId === p.id && !isWon(r) && r.notAnsweringSince && keyIn(new Date(`${r.notAnsweringSince}T12:00:00Z`), 'UTC') <= plus(today, -7));
    if (silent.length) said.push({ text: silent.length === 1 ? `${who}'s lead ${silent[0].name} hasn't answered in a week; tell ${who} to drop it.` : `${who} has ${silent.length} leads that haven't answered in a week; tell ${who} to drop them.`, rank: 11, boardOnly: true });
    /* Sales with proof: said, so the lead can say well done. */
    const proven = rows.filter((r) => r.ownerParticipantId === p.id && r.group === 'won');
    if (proven.length) said.push({ text: `${who} has ${proven.length} ${proven.length === 1 ? 'sale' : 'sales'} with proof, so tell ${who} well done.`, rank: 13, boardOnly: true });
    said.sort((a, b) => a.rank - b.rank);
    if (said[0]) out.push({ ...said[0], participantId: p.id });
    /* Credit for answering on time, beside whatever else is said about them (facts only, no label), as the account counts it. */
    const credit = day && !day.lateToday && !day.missedDays.length ? theirCheckInsOnTimeSaid(input.account, whoIsWhoInTheMorning(input.people, input.hers), p.id) : null;
    if (credit) out.push({ text: credit, rank: ON_TIME, boardOnly: true, participantId: p.id });
  }
  return out.sort((a, b) => a.rank - b.rank);
}

/**
 * NOTHING NEEDS YOU TODAY (Hafsah, 21 October). Where no line of what needs her and no line about her team goes in the message, the
 * part of what needs her is one line that says so, with no label in front of it: "Target: 75 of 120 sold, ... Nothing needs you today."
 */
export const NOTHING_NEEDS_YOU = 'Nothing needs you today.';

/**
 * A MORNING THAT ONLY SAYS NOTHING NEEDS YOU IS NOT SENT (fix plan 17 November, group 5). Kofi was mailed "nothing needs you today" 42
 * times in 90 days. The board still says it; the mail goes only where something needs her, something is about to close, or a person on
 * her team is in the message. The same single reading the paragraph is built from, so no second list of what counts.
 */
export function theMorningSaysOnlyThatNothingNeedsYou(m: TheDirectMorning): boolean {
  const needs = m.parts.filter((p) => p.key === 'needsYou').flatMap((p) => p.lines);
  if (!needs.length || !needs.every((l) => l.text === NOTHING_NEEDS_YOU)) return false;
  return !m.parts.filter((p) => p.key !== 'needsYou' && p.key !== 'target').some((p) => p.lines.some((l) => !l.boardOnly));
}

export function withNothingNeedsYou(parts: TheMorningPart[]): { parts: TheMorningPart[]; nothing: boolean } {
  const inTheMessage = (k: AMorningPartKey) => parts.filter((p) => p.key === k).flatMap((p) => p.lines).some((l) => !l.boardOnly);
  if (inTheMessage('needsYou') || inTheMessage('team')) return { parts, nothing: false };
  const nothing: TheMorningPart = { key: 'needsYou', heading: 'What needs you today', lead: '', lines: [{ text: NOTHING_NEEDS_YOU, rank: 1 }] };
  const at = parts.findIndex((p) => p.key === 'needsYou');
  const out = at >= 0 ? parts.map((p, i) => (i === at ? { ...nothing, lines: [...nothing.lines, ...p.lines] } : p)) : [...parts.slice(0, 1), nothing, ...parts.slice(1)];
  return { parts: out, nothing: true };
}

/** Who did well, as the board already says it: a sale with its proof, else every check-in on time. For the email alone. */
function whoDidWell(team: AMorningLine[], names: Map<string, string>, deals: any[] = []): NonNullable<TheDirectMorning['wentWell']> {
  const out: NonNullable<TheDirectMorning['wentWell']> = [];
  for (const [id, who] of names) {
    const proven = deals.filter((r) => r.ownerParticipantId === id && r.group === 'won');
    if (proven.length) out.push({ is: `well:${id}`, stands: proven.map((r) => r.id ?? r.name).join(','), title: who, line: proven.length === 1 ? `Sold to ${proven[0].name}. The proof is on file.` : `${proven.length} sales, with proof on file for each.` });
    else {
      const onTime = team.find((l) => l.participantId === id && l.rank === ON_TIME);
      if (onTime) out.push({ is: `well:${id}`, stands: 'on time', title: who, line: onTime.text });
    }
  }
  return out;
}
const ON_TIME = 14;

const theLateThingToDo = (i: { name: string }, ofLate: number, owner: string | null): AThingToDo => {
  const what = stop(i.name).replace(/^The /, 'the ');
  return { title: owner ? `Ask ${owner} to finish ${what}, or agree a new date` : `Finish ${what}, or agree a new date`, line: ofLate > 1 ? 'It has been open the longest.' : null, icon: lettersOf(stop(i.name)) };
};

/** The lines about the team Groundwork could not move, from each person's stored record, for the people who are not the lead. */
function theRecordLines(people: { id: string; managingOnly?: boolean; left?: boolean }[], hers: ReadonlySet<string>, names: Map<string, string>, records: ReadonlyMap<string, AStoredPersonsRecord> | undefined, kind: AKindOfCheckIn): Map<string, AMorningLine> {
  const out = new Map<string, AMorningLine>();
  if (!records) return out;
  for (const p of people) {
    if (hers.has(p.id) || p.managingOnly || p.left) continue;
    const who = names.get(p.id);
    const line = who ? whoGroundworkCouldNotMove(records.get(p.id) ?? null, who, kind) : null;
    if (line) out.set(p.id, { text: line, rank: 2, participantId: p.id, byEmail: { title: `Call ${who}`, line: firstSentenceOf(line) } });
  }
  return out;
}

/**
 * THE CHECK-IN LINES FOR ONE PERSON (nudges that get answers). With the sessions read: two missed days in a row is "Peter hasn't checked
 * in for 2 days, on Monday 19 October and Tuesday 20 October, so call Peter." (rank 8, before a promise not kept); past their usual time
 * today is "Peter hasn't checked in today, and last checked in yesterday." (rank 10). Otherwise, as before: not since the last working day.
 */
export function theCheckInLines(
  pid: string, who: string, day: TheirDay | null, lastCheckIn: Record<string, Date | null>, firstOpened: Record<string, Date | null>,
  today: string, before: string, workingDays: number[] | null, zone: string,
): AMorningLine[] {
  /* In a pause nobody can check in, so nobody has not: no line about a check-in not made. */
  if (day?.paused) return [];
  if (day) {
    const two = twoMissedDaysSaid(who, day, workingDays);
    if (two) return [{ text: two, rank: 8, quiet: { name: who, since: day.lastCheckedIn, participantId: pid }, byEmail: { title: `Call ${who}`, line: day.lastCheckedIn ? `No check-in since ${dayAndMonth(day.lastCheckedIn)}.` : 'They haven’t checked in yet.' } }];
    /* One day not in yet is Groundwork's to chase (its reminders, and the lead's own Nudge button on the board): never in the message. */
    const notIn = notInTodaySaid(who, day, today);
    if (notIn) return [{ text: notIn, rank: 10, boardOnly: true }];
  }
  const last = lastCheckIn[pid] ?? null;
  const opened = firstOpened[pid] ?? null;
  if (last) {
    const k = keyIn(last, zone);
    if (k < before) return [{ text: `${who} hasn't checked in ${sinceADay(k, today)}.`, rank: 10, boardOnly: true }];
  } else if (opened && keyIn(opened, zone) <= before) {
    return [{ text: `${who} hasn't checked in yet.`, rank: 10, boardOnly: true }];
  }
  return [];
}

/** The team members the lead may nudge today, by their first names as the morning calls them. */
export function whoMayBeNudged(
  people: { id: string; name: string; managingOnly?: boolean; left?: boolean }[], hers: ReadonlySet<string>, sessions: ASessionOnRecord[] | undefined, now: Date, zone: string,
): { participantId: string; firstName: string }[] {
  if (!sessions) return [];
  const names = theNamesToCall(people.map((p) => ({ id: p.id, name: p.name })));
  return people
    .filter((p) => !hers.has(p.id) && !p.managingOnly && !p.left && names.get(p.id))
    .filter((p) => mayBeNudged(theirDay(p.id, sessions, now, zone)))
    .map((p) => ({ participantId: p.id, firstName: names.get(p.id)! }));
}

/** The four parts of one sales check-in, from the lead's board as she is served it and the record beside it. */
export function theSalesDirectMorning(input: TheSalesMorningInput): TheDirectMorning {
  const names = theNamesToCall(input.people.map((p) => ({ id: p.id, name: p.name })));
  const name = (pid: string | null) => (pid ? names.get(pid) ?? null : null);
  const target = theTargetLines(input.board, input.now, input.zone, input.readIsStillToCome === true);
  const needs = theNeedsYouLines(input, name);
  const { parts, nothing } = withNothingNeedsYou([
    { key: 'target', heading: target.heading, lead: 'Target:', lines: target.lines },
    { key: 'needsYou', heading: 'What needs you today', lead: 'Needs you today:', lines: needs.lines },
    { key: 'closing', heading: 'About to close', lead: 'Closing:', lines: theClosingLines(input) },
    { key: 'team', heading: 'Your team today', lead: 'Your team:', lines: theTeamLines(input, name) },
  ]);
  const subject = [
    target.gap !== null && target.target !== null ? (target.gap > 0 ? `${commas(target.gap)} short of ${commas(target.target)}` : `${commas(target.target)} reached`) : null,
    needs.first ?? (nothing ? 'nothing needs you today' : null),
  ].filter(Boolean) as string[];
  return {
    groundId: input.groundId,
    label: input.label,
    kind: 'sales',
    parts,
    number: target.number ?? null,
    closing: theClosingLines(input).filter((l) => l.text !== NOTHING_CLOSES).map((l) => ({ title: stop(l.text) })),
    wentWell: whoDidWell(theTeamLines(input, name), names, theDealRows(input.board)),
    subjectAfterTheName: subject.length ? subject.join(', and ') : `today on ${input.label}`,
  };
}

/* ------------------------------------------------------------------------------------------------------------------------- */
/* The four parts of a "collect what's owed" check-in                                                                         */
/* ------------------------------------------------------------------------------------------------------------------------- */

/**
 * FOR A "COLLECT WHAT'S OWED" CHECK-IN (Muchemi & Co's fee notes): what is owed in total and what is paid with proof; what fell due
 * today and why (the event it waited for); what needs the partner; and who to chase (the client, the amount, who follows it up). Read
 * from the bills on record as the collections board reads them (the-collections-board.service), with each bill's event where the
 * partner may read it, so the summary and the board agree.
 */
export interface TheCollectionsMorningInput {
  groundId: string;
  label: string;
  billWord: string;
  /** A lender's loans, not invoices or fee notes: each is a borrower's, and said as theirs (browser test, 21 October 2026). */
  loans?: boolean;
  bills: ABillOnTheBoard[];
  /** The collections board's own rows for this reader, for who said a bill is paid. */
  served: TheCollectionsBoard | null;
  people: { id: string; name: string; isTheLead?: boolean; managingOnly?: boolean; left?: boolean }[];
  hers: ReadonlySet<string>;
  /** The check-in's account, as its lead reads it. */
  account: TheAccount;
  lastCheckIn: Record<string, Date | null>;
  firstOpened: Record<string, Date | null>;
  sessions?: ASessionOnRecord[];
  workingDays: number[] | null;
  now: Date;
  zone: string;
  /** Each person's stored record, by their place in the check-in. Absent where the organisation keeps judgements of a person off. */
  records?: ReadonlyMap<string, AStoredPersonsRecord>;
}

const listed = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0] ?? '');

export function theCollectionsDirectMorning(input: TheCollectionsMorningInput): TheDirectMorning {
  const { now, zone } = input;
  const today = keyIn(now, zone);
  const word = input.loans ? 'loan' : input.billWord || 'invoice';
  const names = theNamesToCall(input.people.map((p) => ({ id: p.id, name: p.name })));
  const name = (pid: string | null) => (pid ? (input.hers.has(pid) ? 'you' : names.get(pid) ?? null) : null);
  const Name = (pid: string | null) => { const n = name(pid); return n ? capital(n) : null; };
  const f = (b: ABillOnTheBoard, k: string) => field(b.fields as any, k);
  /* Who follows a bill up: the person named for it, else the person who keeps it, as the board says it. */
  /* A loan is the borrower's to repay, not to follow up: only somebody named for it follows it up (browser test: "Peter follows it up" of Peter's own loan). */
  const followerOf = (b: ABillOnTheBoard): string | null => String((b.fields as any)?._followsUp ?? '').trim() || (input.loans ? null : b.ownerParticipantId) || null;
  /* A row with no number and no amount is not a bill anybody can chase ("the Nyota dispute"). */
  /*
   * RELEASE 3: A BILL NOT RAISED YET IS NOT OWED. Nobody can chase or count money that has not been billed: "Kasarani Foods owes
   * KES 250,000 on Kasarani Foods" chased a fee note Njeri had not raised. Where Release 3 is on, one at "Not yet raised" is said only
   * under Needs you, as late to raise (raising-invoices-on-time); with it off, the morning reads exactly as before.
   */
  const bills = input.bills.filter((b) => f(b, F.number) || anAmount(f(b, F.amount))).filter((b) => !((input.served as any)?.raisingInvoices && b.stage === NOT_YET_RAISED));
  const whoOwes = (b: ABillOnTheBoard) => (input.loans ? Name(b.ownerParticipantId) ?? 'A borrower' : f(b, F.client) || f(b, F.matter) || b.name);
  /* A loan is said as the borrower's ("Peter’s loan"), never "loan for loan" (browser test, 21 October 2026). */
  const numbered = (b: ABillOnTheBoard) => (input.loans ? `${whoOwes(b)}’s loan` : `${f(b, F.number) || b.name} for ${whoOwes(b)}`);
  /* The amount, or for a paid bill the amount paid, where the record kept no amount (the board reads the same, theBillsOnRecord). */
  const amountOf = (b: ABillOnTheBoard) => anAmount(f(b, F.amount)) ?? (b.stage === 'Paid' ? anAmount(f(b, F.paid)) : null);
  const servedRow = (b: ABillOnTheBoard) => (input.served?.every?.rows ?? []).find((r) => r.id === b.id) ?? null;
  const paid = bills.filter((b) => b.stage === 'Paid');
  const proven = paid.filter((b) => (b.proof ?? []).length > 0);
  const onAWord = paid.filter((b) => !(b.proof ?? []).length);
  const unpaid = bills.filter((b) => b.stage !== 'Paid');
  const sum = (xs: ABillOnTheBoard[]) => theSumSaid(xs.map(amountOf));
  /*
   * OWED IS EVERYTHING NOT PAID WITH PROOF (final real-model check, item 9). A payment counts only when it is in the bank, so a bill
   * marked paid on somebody's word is still owed, and is said so beside it. "KES 70,000 is owed on 3 fee notes" left out FN-006 and FN-007,
   * which were paid only on Aisha's word.
   */
  const owedBills = [...unpaid, ...onAWord];
  const owed = sum(owedBills);
  const noAmount = owedBills.filter((b) => !amountOf(b)).length;
  const plural = (n: number) => (n === 1 ? word : `${word}s`);

  /* 1. What is owed, what is paid with proof, and what fell due today and why. */
  /* With nothing billed yet there is nothing owed and nothing paid, so neither is said ("KES 0 is owed on 0 invoices"; the Busara run, B4.2). */
  const target: AMorningLine[] = !bills.length ? [] : [{
    text: `${owedBills.length ? `${owed ? `${owed} is owed on` : 'Nothing is paid yet on'} ${owedBills.length} ${plural(owedBills.length)}${noAmount ? `, and ${noAmount < owedBills.length ? `${noAmount} of them ${noAmount === 1 ? 'has' : 'have'} no` : noAmount === 1 ? 'it has no' : 'none of them has an'} amount on record` : ''}.${onAWord.length ? ` ${onAWord.length === 1 ? 'One of them is' : `${onAWord.length} of them are`} marked paid on somebody’s word, with no slip or message on file.` : ''} ` : ''}${proven.length ? `${sum(proven) || `${proven.length} ${plural(proven.length)}`} ${sum(proven) || proven.length === 1 ? 'is' : 'are'} paid with proof.` : 'Nothing is paid with proof yet.'}`,
    rank: 0,
  }];
  /* Marked paid with no proof is the people's to back (each one's record says it to the partner where Groundwork could not move them). */
  if (onAWord.length) target.push({ text: `${listed(onAWord.map(numbered))} ${onAWord.length === 1 ? 'is' : 'are'} marked paid,${sum(onAWord) ? ` ${sum(onAWord)}${onAWord.length > 1 ? ' in all' : ''},` : ''} with no proof filed.`, rank: 1, boardOnly: true });
  const fell = unpaid.filter((b) => theDueDay(b) === today);
  for (const b of fell) {
    const why = b.event?.event ? asHappened(b.event.event) : f(b, F.dueWhen) ? asHappened(f(b, F.dueWhen)) : '';
    target.push({ text: `${numbered(b)}${amountOf(b) ? `, ${billMoney(amountOf(b)!.value, amountOf(b)!.currency)},` : ''} fell due today${why ? `, because ${why}` : ''}.`, rank: 1 });
  }
  if (!fell.length) target.push({ text: `No ${word} fell due today.`, rank: 6, boardOnly: true });

  /* 2. What needs the partner: a dispute, an event to confirm, what somebody waits on her for, a payment she marked with no proof. */
  const needs: AMorningLine[] = [];
  let first: string | null = null;
  for (const b of unpaid.filter((x) => f(x, F.disputed))) {
    const by = Name(followerOf(b));
    needs.push({ ref: `bill-${b.id}`, text: `${whoOwes(b)} disputes ${f(b, F.number) || b.name}, saying ${stop(f(b, F.disputed)).replace(/^./, (c) => c.toLowerCase())}${by && by !== 'You' ? `, and ${by} follows it up` : ''}, so decide whether to correct it.`, rank: 2, byEmail: { title: `Decide what to do about ${f(b, F.number) || b.name}`, line: `${whoOwes(b)} disputes it. They say ${stop(f(b, F.disputed)).replace(/^./, (c) => c.toLowerCase())}.` } });
    first = first ?? `${whoOwes(b)} disputes ${f(b, F.number) || b.name}`;
  }
  /* Release 3: an invoice late to raise, with the day it was due to go out and who raises it (board/raising-invoices-on-time). */
  for (const l of ((input.served?.needsYou as any)?.lateToRaise ?? []) as { ref: string; says: string }[]) needs.push({ text: l.says, rank: 1, ref: l.ref });
  for (const c of input.served?.needsYou?.toConfirm ?? []) needs.push({ text: sentence(stop(c.title)), rank: 3, ref: c.id });
  const said = new Set<string>();
  const who = whoIsWhoInTheMorning(input.people, input.hers);
  for (const w of input.account.waits) {
    if (!w.open || !w.fromParticipantId || input.hers.has(w.fromParticipantId)) continue;
    if (!w.onParticipantId || !input.hers.has(w.onParticipantId)) continue;
    const what = stop(String(w.what ?? ''));
    if (!what || /\b(?:it|this|that|them)\b/i.test(what) || /\b(?:I|me|my)\b/.test(what)) continue;
    const key = `${w.fromParticipantId}|${wordsOf(what).sort().join(' ')}`;
    if (said.has(key)) continue;
    said.add(key);
    const rep = Name(w.fromParticipantId);
    if (!rep) continue;
    const theWait = sentence(saidToHer(input.account, who, { fact: 'wait', ref: w.id }));
    needs.push({ text: theWait, rank: 3, ref: `wait-${w.id}`, byEmail: { title: `Answer ${rep}`, line: theWait } });
    first = first ?? `${rep} is waiting on you`;
  }
  for (const b of onAWord) {
    const row = servedRow(b);
    /* Only where she said it herself, in her own line: never of a bill somebody else said was paid (item 9). */
    if (row && /as you said/i.test(row.payment?.says ?? '') && (!b.paidSaidBy || input.hers.has(b.paidSaidBy))) needs.push({ text: `You said ${numbered(b)} is paid, so file the bank slip or the M-Pesa message.`, rank: 5, ref: `bill-${b.id}`, byEmail: { title: `Send me the proof that ${numbered(b)} is paid`, line: 'A bank slip or an M-Pesa message is enough.' } });
  }

  /* 3. Who to chase: the client, the amount, who follows it up. What fell due first, then what is behind, then a payment said with no proof. */
  const chase: { text: string; rank: number; key: string }[] = [];
  for (const b of unpaid.filter((x) => !f(x, F.disputed))) {
    const due = theDueDay(b);
    const by = Name(followerOf(b));
    const amount = amountOf(b);
    const followed = by ? (by === 'You' ? 'and you follow it up' : `and ${by} follows it up`) : 'and nobody follows it up yet, so name who will';
    if (due && due <= today) {
      const why = b.event?.event ? `, when ${asHappened(b.event.event)}` : '';
      chase.push({ text: `${numbered(b)}${amount ? `, ${billMoney(amount.value, amount.currency)},` : ''} fell due ${due === today ? 'today' : `on ${dayAndMonth(due)}`}${why}, and nothing is paid yet.${by ? ` ${by === 'You' ? 'You follow' : `${by} follows`} it up.` : input.loans ? '' : ' Nobody follows it up yet, so name who will.'}`, rank: 4, key: due });
    } else if (amount) {
      chase.push({ text: input.loans ? `${whoOwes(b)} owes ${billMoney(amount.value, amount.currency)} on their loan${by ? `, ${followed}` : ''}.` : `${whoOwes(b)} owes ${billMoney(amount.value, amount.currency)} on ${f(b, F.number) || b.name}, ${followed}.`, rank: 8, key: due ?? '9999' });
    }
  }
  for (const b of onAWord) {
    const row = servedRow(b);
    const sayer = /as (\w+) said/i.exec(row?.payment?.says ?? '')?.[1];
    if (sayer && !/^you$/i.test(sayer)) chase.push({ text: `Ask ${sayer} for the proof that ${numbered(b)} is paid.`, rank: 9, key: '9999' });
  }
  chase.sort((a, b) => a.rank - b.rank || a.key.localeCompare(b.key));
  if (!chase.length) chase.push({ text: `No ${word} needs chasing today.`, rank: 9, key: '' });

  /* 4. The team: who Groundwork could not move, then who has not checked in since the last working day. */
  const team = theCheckInsNotMade(input.people, input.hers, input.lastCheckIn, input.firstOpened, today, input.workingDays, zone, names, input.account, input.sessions, now, theRecordLines(input.people, input.hers, names, input.records, 'collections'));
  const { parts, nothing } = withNothingNeedsYou([
    /* What is owed and what is collected is the partner's target ("Target:", one of the four labels kept, 21 October). */
    { key: 'target', heading: `What is owed, and what is paid`, lead: 'Target:', lines: target },
    { key: 'needsYou', heading: 'What needs you today', lead: 'Needs you today:', lines: needs },
    /* Who to chase is the team's to chase: on the board, never in the message. */
    { key: 'closing', heading: 'Who to chase', lead: 'To chase:', lines: chase.map(({ text, rank }) => ({ text, rank, boardOnly: true })) },
    { key: 'team', heading: 'Your team today', lead: 'Your team:', lines: team },
  ]);
  return {
    groundId: input.groundId, label: input.label, kind: 'collections',
    parts,
    number: bills.length ? { is: 'bills', paid: proven.length, of: bills.length, word } : null,
    toChase: unpaid.filter((x) => !f(x, F.disputed)).map((b) => ({ b, due: theDueDay(b) })).filter(({ b, due }) => (due ? due <= today : !!amountOf(b)))
      .sort((x, y) => (x.due ?? '9999').localeCompare(y.due ?? '9999'))
      .map(({ b, due }) => ({
        title: whoOwes(b), icon: lettersOf(whoOwes(b)),
        line: `${amountOf(b) ? `${billMoney(amountOf(b)!.value, amountOf(b)!.currency)}. ` : ''}${due ? `Due ${due === today ? 'today' : `on ${dayAndMonth(due)}`}.` : 'No date agreed yet.'}`,
      })),
    wentWell: whoDidWell(team, names),
    subjectAfterTheName: [
      owed ? `${owed} owed` : null,
      first ?? (fell.length === 1 ? `${numbered(fell[0])} fell due today` : fell.length ? `${fell.length} fell due today` : nothing ? 'nothing needs you today' : null),
    ].filter(Boolean).join(', and ') || `today on ${input.label}`,
  };
}

/** Who has not checked in since the last working day, one line each. */
export function theCheckInsNotMade(
  people: { id: string; managingOnly?: boolean; left?: boolean }[], hers: ReadonlySet<string>,
  lastCheckIn: Record<string, Date | null>, firstOpened: Record<string, Date | null>, today: string, workingDays: number[] | null, zone: string, names: Map<string, string>,
  account: TheAccount, sessions?: ASessionOnRecord[], now?: Date, fromTheRecord?: ReadonlyMap<string, AMorningLine>,
): AMorningLine[] {
  const before = theWorkingDayBefore(today, workingDays);
  const whoIsWho: WhoIsWho = new Map([...names, ...[...hers].map((id) => [id, 'you'] as const)]);
  const out: AMorningLine[] = [];
  for (const p of people) {
    if (hers.has(p.id) || p.managingOnly || p.left) continue;
    const who = names.get(p.id);
    if (!who) continue;
    const notMoved = fromTheRecord?.get(p.id);
    if (notMoved) out.push(notMoved);
    const day = sessions && now ? theirDay(p.id, sessions, now, zone) : null;
    out.push(...theCheckInLines(p.id, who, day, lastCheckIn, firstOpened, today, before, workingDays, zone).map((l) => ({ ...l, participantId: p.id })));
    const credit = day && !day.lateToday && !day.missedDays.length ? theirCheckInsOnTimeSaid(account, whoIsWho, p.id) : null;
    if (credit) out.push({ text: credit, rank: ON_TIME, boardOnly: true, participantId: p.id });
  }
  return out.sort((a, b) => a.rank - b.rank);
}

/**
 * FOR ANY OTHER CHECK-IN THE LEAD RUNS WITH THE SWITCH ON (Muchemi & Co's litigation team): what needs her (a wait on her, a difference
 * people said that she has to settle), what is due in the next seven days, and who has not checked in. No target part: there is no
 * number to count.
 */
export function theMatterDirectMorning(input: { groundId: string; label: string; board: any; people: TheCollectionsMorningInput['people']; hers: ReadonlySet<string>; account: TheAccount; lastCheckIn: Record<string, Date | null>; firstOpened: Record<string, Date | null>; sessions?: ASessionOnRecord[]; workingDays: number[] | null; now: Date; zone: string; records?: ReadonlyMap<string, AStoredPersonsRecord> }): TheDirectMorning {
  const a = input.account;
  const today = keyIn(input.now, input.zone);
  const names = theNamesToCall(input.people.map((p) => ({ id: p.id, name: p.name })));
  const name = (pid: string | null) => (pid ? names.get(pid) ?? null : null);
  const who = whoIsWhoInTheMorning(input.people, input.hers);
  const needs: AMorningLine[] = [];
  let first: string | null = null;
  const said = new Set<string>();
  for (const w of a.waits) {
    if (!w.open || !w.fromParticipantId || input.hers.has(w.fromParticipantId)) continue;
    const rep = name(w.fromParticipantId);
    const what = stop(String(w.what ?? ''));
    if (!rep || !what || /\b(?:it|this|that|them)\b/i.test(what) || /\b(?:I|me|my)\b/.test(what)) continue;
    const key = `${w.fromParticipantId}|${wordsOf(what).sort().join(' ')}`;
    if (said.has(key)) continue;
    const theWait = saidToHer(a, who, { fact: 'wait', ref: w.id });
    if (w.onParticipantId && input.hers.has(w.onParticipantId)) {
      said.add(key);
      needs.push({ text: sentence(theWait), rank: 2, ref: `wait-${w.id}`, byEmail: { title: `Answer ${rep}`, line: sentence(theWait) } });
      first = first ?? `${rep} is waiting on you`;
    } else if (!w.onParticipantId && String(w.status).toUpperCase() === 'BLOCKING') {
      said.add(key);
      needs.push({ text: aNamedHolder(w.onLabel, w.what) ? sentence(theWait) : `${theWait}, and nobody has been named to give it, so say who will.`, rank: 4, ref: `wait-${w.id}`, byEmail: { title: aNamedHolder(w.onLabel, w.what) ? `Help ${rep} get ${what}` : `Say who gives ${rep} ${what}`, line: aNamedHolder(w.onLabel, w.what) ? sentence(theWait) : 'Nobody has been named yet.' } });
    }
  }
  /* The report's open gap ("People said different things about ...") is not said here any more: see theNeedsYouLines (group 11, rule 2). */
  /* What is due in the next seven days, as the account holds it: an item said to be done is not due (the 21 December demo run, F2.3). */
  const lastDay = plus(today, 7);
  const due = a.items.filter((i) => !i.isDone && i.due && i.due.day >= today && i.due.day <= lastDay)
    .sort((x, y) => x.due!.day.localeCompare(y.due!.day))
    /* What is due this week is the team's to deliver: on the board, never in the message. */
    .map((i) => ({
      text: filledForHer(a, who, [{ fact: 'due', ref: i.id },
        ...(!i.ownerParticipantId ? [{ text: '.' }] : input.hers.has(i.ownerParticipantId) ? [{ text: ', and you have it.' }] : [{ text: ', and ' }, { fact: 'person' as const, ref: i.ownerParticipantId }, { text: ' has it.' }])]),
      rank: 7, boardOnly: true,
    }));
  /* What is past its day and not done, the longest first: the number its email opens with, and the first thing it says to do. */
  const late = a.items.filter((i) => !i.isDone && i.due && i.due.day < today).sort((x, y) => x.due!.day.localeCompare(y.due!.day));
  const team = theCheckInsNotMade(input.people, input.hers, input.lastCheckIn, input.firstOpened, today, input.workingDays, input.zone, names, a, input.sessions, input.now, theRecordLines(input.people, input.hers, names, input.records, 'matter'));
  const { parts, nothing } = withNothingNeedsYou([
    { key: 'needsYou', heading: 'What needs you today', lead: 'Needs you today:', lines: needs },
    { key: 'closing', heading: 'Due in the next seven days', lead: 'Due this week:', lines: due },
    { key: 'team', heading: 'Your team today', lead: 'Your team:', lines: team },
  ]);
  return {
    groundId: input.groundId, label: input.label, kind: 'matter',
    parts,
    number: late[0] ? { is: 'late', name: late[0].name, days: Math.round((noon(today).getTime() - noon(late[0].due!.day).getTime()) / DAY), due: theDayWithItsYear(late[0].due!.day, today) } : null,
    lateFirst: late[0] ? { itemId: late[0].id, ...theLateThingToDo(late[0], late.length, late[0].ownerParticipantId && !input.hers.has(late[0].ownerParticipantId) ? name(late[0].ownerParticipantId) : null) } : null,
    wentWell: whoDidWell(team, names),
    subjectAfterTheName: first ?? (nothing ? 'nothing needs you today' : `today on ${input.label}`),
  };
}

/* ------------------------------------------------------------------------------------------------------------------------- */
/* Saying it: as the board draws it, inside the template, by email                                                            */
/* ------------------------------------------------------------------------------------------------------------------------- */

/**
 * What the board serves: each part with its heading and its sentences, nothing left out. Each line's board item and person go
 * beside it (`about`), so the board draws a line once: on the item it says, or on the person's row it is about.
 * "Nothing needs you today." is the message's line for an empty part; on the board it is `none`, said only where the board itself
 * has nothing that needs her, never beside a real item.
 */
export interface TheMorningServed {
  groundId: string;
  kind: TheDirectMorning['kind'];
  parts: { key: AMorningPartKey; heading: string; lines: string[]; rows?: ({ title: string; detail?: string } | null)[]; about?: ({ ref?: string; participantId?: string } | null)[]; none?: string }[];
}

export const asServedOnTheBoard = (m: TheDirectMorning): TheMorningServed => ({
  groundId: m.groundId,
  kind: m.kind,
  parts: m.parts.filter((p) => p.lines.length).map((p) => {
    const lines = p.lines.filter((l) => l.text !== NOTHING_NEEDS_YOU);
    return {
      key: p.key, heading: p.heading, lines: lines.map((l) => sentence(l.text)),
      /* Each line as a board row where it has one; the message itself never reads these. */
      ...(lines.some((l) => l.row) ? { rows: lines.map((l) => (l.row ? { title: l.row.title, ...(l.row.detail ? { detail: l.row.detail } : {}) } : null)) } : {}),
      ...(lines.some((l) => l.ref || l.participantId) ? { about: lines.map((l) => (l.ref || l.participantId ? { ...(l.ref ? { ref: l.ref } : {}), ...(l.participantId ? { participantId: l.participantId } : {}) } : null)) } : {}),
      ...(lines.length < p.lines.length ? { none: NOTHING_NEEDS_YOU } : {}),
    };
  }),
});

/**
 * THE FOUR PARTS IN ONE PARAGRAPH, at most `room` characters: "Target: ... Needs you today: 1. ... 2. ... Closing: 3. ... Your team: 4. ...".
 * Where it does not fit, the lines with the lowest rank go, whole; a part with no line left is left out with its opening word. The check-in
 * is named first where the lead is told about more than one.
 *
 * WHAT IS LEFT OUT IS SAID TO BE, AND IS NOT COUNTED AS TOLD (Msingi round 9, R9-17 and R9-18). On 16 November Baraka's morning had room for one
 * risk from each of two check-ins. The cold room was left out, and was marked told with the rest, so the same-day message skipped it on the
 * day the compressor failed. `said` is the refs of the lines whose words are in the message: only those are told (onlyWhatWasSaid).
 *
 * EACH THING THAT NEEDS HER HAS A NUMBER (the 19 December demo recording, issue 8). The morning was one long message, so "Tell me more about number 2"
 * had nothing to point at, and was read as the second thing on her Today page. Every line but the target and a count of what is still open
 * is numbered, across all her check-ins, in the order it is said; `items` keeps each number with its words, so a reply with a number opens
 * that item (Ask reads them, assistant.service whereYouStand). `listed` is the same words with each numbered item on its own line, for a
 * message inside the 24 hours; a template's blank is one line, so it carries `text`.
 */
export function theParagraph(mornings: TheDirectMorning[], room: number): { text: string; listed: string; leftOut: number; said: string[]; items: string[]; numbered: ANumberedThing[] } {
  const several = mornings.length > 1;
  type Piece = { m: number; p: number; l: number; text: string; full: string; short: string; rank: number; ref: string | null; anItem: boolean; target: boolean };
  const pieces: Piece[] = [];
  /* A line marked for the board alone never goes in the message. */
  mornings.forEach((m, mi) => m.parts.forEach((part, pi) => part.lines.forEach((line, li) => {
    if (!line.boardOnly) {
      const text = sentence(line.text);
      const short = line.short ? sentence(line.short) : text.split(/(?<=[.!?])\s+/)[0] || text;
      pieces.push({ m: mi, p: pi, l: li, text, full: text, short, rank: line.rank, ref: line.ref ?? null, anItem: part.key !== 'target' && !line.notAnItem && line.text !== NOTHING_NEEDS_YOU, target: part.key === 'target' });
    }
  })));
  const kept = new Set(pieces.map((_, i) => i));
  const shown: string[] = [];
  const say = () => {
    const out: string[] = [];
    const items: string[] = [];
    const about: ANumberedThing[] = [];
    shown.length = 0;
    mornings.forEach((m, mi) => {
      const bits: string[] = [];
      m.parts.forEach((part, pi) => {
        const ls = pieces.map((x, i) => ({ x, i })).filter(({ x, i }) => kept.has(i) && x.m === mi && x.p === pi)
          .map(({ x }) => (x.anItem ? (items.push(x.full), about.push(aNumberedThing(items.length, m.groundId, x.ref, x.text)), shown.push(x.text), `${items.length}. ${x.text}`) : x.text));
        if (ls.length) bits.push(part.lead ? `${part.lead} ${ls.join(' ')}` : ls.join(' '));
      });
      /* Each check-in named in a full sentence (Msingi round 8, R8-13): "In “Depots' spend”." on its own was a fragment. The four labels after
         it are Hafsah's exception and stay. */
      if (bits.length) out.push(`${several ? `Here is where “${m.label}” stands. ` : ''}${bits.join(' ')}`);
    });
    return { text: out.join(' '), items, about };
  };
  let { text, items, about } = say();
  /*
   * A SHORT LIST, EVERY THING ON IT (the 19 December demo recording, issue 9; the 20 December re-record, F2.6 and F4.E4). Each risk was said in
   * full, four or five sentences, so Fatima's morning had room for one, and "Four more things need you" stood for the shipment at risk of
   * demurrage. Where it does not fit, each numbered thing is said in short (a risk by the one short sentence its writer gave, which names
   * what will be lost and when; anything else by its first sentence), and its number keeps the whole of it, so "Tell me more about number 2"
   * opens it in full.
   */
  if (text.length > room) {
    for (const x of pieces) if (x.anItem) x.text = x.short;
    ({ text, items, about } = say());
  }
  /*
   * Leave out the lowest-ranked line, then the next, until it fits; the first line of each check-in's target always stays. Only a target's:
   * the first line of a check-in with no target was kept whatever it was, so a wait stayed in Fatima's list while the shipment at risk of
   * demurrage, ranked above it, went (the 20 December re-record, F4.E4).
   */
  const firstOfEach = new Set(mornings.map((_, mi) => pieces.findIndex((x) => x.m === mi && x.target)).filter((i) => i >= 0));
  const order = pieces.map((x, i) => ({ x, i })).filter(({ i }) => !firstOfEach.has(i)).sort((a, b) => b.x.rank - a.x.rank || b.i - a.i);
  let leftOut = 0;
  for (const { i } of order) {
    if (text.length <= room) break;
    kept.delete(i);
    leftOut++;
    ({ text, items, about } = say());
  }
  /* A line is in the message where its opening is: the last one may be cut after a whole sentence. */
  const isIn = (x: Piece, t: string) => t.includes(x.text.slice(0, 60));
  const needing = pieces.filter((x) => x.rank <= 1 && x.ref);
  const more = (n: number) => (n ? ` ${n === 1 ? 'One more thing needs' : `${aNumberInWords(n).replace(/^./, (c) => c.toUpperCase())} more things need`} you, and your board shows ${n === 1 ? 'it' : 'them'}.` : '');
  /* Cut here, at a whole sentence, so the count of what is left out is never what the cut takes. */
  if (needing.some((x) => !isIn(x, text)) || text.length > room) {
    const all = text;
    let n = needing.filter((x) => !isIn(x, all)).length;
    for (let i = 0; i <= needing.length; i += 1) {
      text = oneLine(all, room - more(n).length);
      const now = needing.filter((x) => !isIn(x, text)).length;
      if (now === n) break;
      n = now;
    }
    text += more(n);
  }
  /* Only the numbered items whose words are in the message keep their number; each starts its own line in the listed form. */
  const inIt = items.map((_, i) => text.includes(`${i + 1}. ${shown[i].slice(0, 40)}`));
  /* Inside the 24 hours it reads as a list: each check-in's sentence after a blank line, each of the four labels on a line of its own (they keep
     their colons, Hafsah's one exception) and each line under it on its own: Fatima's morning ran "stands. Needs you today:" into the
     sentences around it (recording 21, F2.1A). The words are the paragraph's, so what is said and counted as told is the same. */
  const numberedOwnLine = shown.reduce((t, item, i) => (inIt[i] ? t.replace(` ${i + 1}. ${item.slice(0, 40)}`, `\n${i + 1}. ${item.slice(0, 40)}`) : t), text);
  const leads = [...new Set(mornings.flatMap((m) => m.parts.map((p) => p.lead).filter((l): l is string => !!l)))];
  const headed = mornings.reduce((t, m) => (several ? t.split(`Here is where “${m.label}” stands. `).join(`\n\nHere is where “${m.label}” stands.\n`) : t), numberedOwnLine);
  const listed = leads
    .reduce((t, l) => t.split(new RegExp(`[ \\n]*${l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[ \\n]*`)).join(`\n${l}\n`), headed)
    .replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  items = items.filter((_, i) => inIt[i]);
  about = about.filter((_, i) => inIt[i]);
  return { text, listed, leftOut, said: pieces.filter((x) => x.ref && isIn(x, text)).map((x) => x.ref!), items, numbered: about };
}

/* ------------------------------------------------------------------------------------------------------------------------- */
/* Read from the record                                                                                                        */
/* ------------------------------------------------------------------------------------------------------------------------- */

/**
 * THE DIRECT MORNING FOR ONE CHECK-IN, for the lead who runs it, from her board as served and the record beside it. Null where the
 * switch is off for the organisation or where the reader does not run it. A sales check-in reads its deals, a "collect what's owed"
 * one its bills, and any other check-in what waits on the lead, what is due and who has not checked in.
 */
/**
 * PEOPLE ON THIS CHECK-IN WAITING FOR AN ADMIN'S YES, IN THE MORNING (Hafsah, 26 November 2026: the admin is reminded in the morning
 * summary and on Today). To a lead who is an admin, it needs her: let them in, before the week runs out. To a lead who is not, it is
 * said on the board only, since only an admin can answer it and a mail she cannot act on would change how often she is written to.
 */
export async function theyWaitForAYesLines(prisma: any, ground: { id: string; organizationId: string }, leadUserId: string, now: Date): Promise<AMorningLine[]> {
  /* Who waits at the door is the one reader's to say (who-an-admin-did-not-let-in.ts), so somebody who has checked in is never said to
     wait: Grace Chelimo answered S3-12 by email and the card still read "waiting for an admin to let them in" from the request alone
     (D-12-R16-01). */
  const people: any[] = ((await Promise.resolve(prisma?.groundParticipant?.findMany?.({
    where: { groundId: ground.id, leftAt: null },
    select: { id: true, userId: true, email: true, nameGiven: true, user: { select: { firstName: true, lastName: true, email: true } } },
  })).catch(() => [])) ?? []) as any[];
  if (!people.length) return [];
  const atTheDoor = await whoIsNotLetInYet(prisma, people, ground.organizationId).catch(() => new Map<string, NotLetInYet>());
  const waiting = people.filter((p) => { const d = atTheDoor.get(p.id); return !!d && !d.declined && !!d.askedAt; });
  if (!waiting.length) return [];
  const anAdmin = isAnAdminOf(ground.organizationId, await howTheyStandIn(prisma, leadUserId, ground.organizationId).catch(() => null));
  return waiting.map((p) => {
    const who = [p.user?.firstName, p.user?.lastName].filter(Boolean).join(' ').trim() || String(p.nameGiven ?? '').trim() || p.user?.email || p.email;
    const ends = theWeekEnds(atTheDoor.get(p.id)!.askedAt as Date);
    const day = ends.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Lagos' });
    if (ends.getTime() <= now.getTime()) {
      return anAdmin
        ? { text: `${who}'s check-ins are paused, because nobody let them in within a week. Tell me to let them in, and their check-ins start again.`, rank: 3, told: { is: `let-in:${p.id}`, stands: 'paused' }, byEmail: { title: `Let ${who} in`, line: 'Their check-ins stopped because nobody let them in within a week. They start again when you do.' } }
        : { text: `${who}'s check-ins are paused, because no admin let them in within a week.`, rank: 9, boardOnly: true };
    }
    return anAdmin
      ? { text: `${who} is waiting for you to let them in. They can check in until ${day}, and after that their check-ins pause.`, rank: 3, told: { is: `let-in:${p.id}`, stands: 'waiting' }, byEmail: { title: `Let ${who} in`, line: `They can check in until ${day}. After that their check-ins stop until you do.` } }
      : { text: `${who} is waiting for an admin to let them in, and can check in until ${day}.`, rank: 9, boardOnly: true };
  });
}

/** The same lines put into a morning's "Needs you today", in place of "Nothing needs you today." when that is all it said. */
export function withTheWaitingSaid(m: TheDirectMorning, lines: AMorningLine[]): TheDirectMorning {
  if (!lines.length) return m;
  const at = m.parts.findIndex((p) => p.key === 'needsYou');
  const inTheMessage = lines.some((l) => !l.boardOnly);
  const parts = at < 0
    ? [...m.parts.slice(0, 1), { key: 'needsYou' as AMorningPartKey, heading: 'What needs you today', lead: 'Needs you today:', lines }, ...m.parts.slice(1)]
    : m.parts.map((p, i) => {
      if (i !== at) return p;
      const kept = inTheMessage ? p.lines.filter((l) => l.text !== NOTHING_NEEDS_YOU) : p.lines;
      /* A risk (rank 1) is said first; the rest after what the morning already said. */
      return { ...p, lead: inTheMessage ? 'Needs you today:' : p.lead, lines: [...lines.filter((l) => l.rank <= 1), ...kept, ...lines.filter((l) => l.rank > 1)] };
    });
  return { ...m, parts };
}

/** Who is to act on each of these risks, by first name, by their place in the check-in. The lead's own are left out: she is "you". */
export async function whoIsToActOn(prisma: any, risks: readonly { risk: { actsParticipantId?: string | null } }[], leadUserId: string): Promise<Map<string, string>> {
  const ids = [...new Set(risks.map((r) => r.risk.actsParticipantId).filter((x): x is string => !!x))];
  const rows: any[] = ids.length ? ((await Promise.resolve(prisma?.groundParticipant?.findMany?.({ where: { id: { in: ids } }, select: { id: true, userId: true, nameGiven: true, user: { select: { firstName: true } } } })).catch(() => [])) ?? []) : [];
  return new Map((Array.isArray(rows) ? rows : []).filter((p) => p.userId !== leadUserId)
    .map((p) => [String(p.id), theFirstNameOfAParticipant(p) ?? ''] as const).filter(([, n]) => !!n));
}

/** What an email says of a risk: its writer's short sentence, or, where the writer gave none, all it says is wrong with the day it must be acted on. */
export function aRiskInAnEmail(r: ARiskInItsWords, today: string): string {
  return theShortSentenceOn(r.risk, today) ?? `${sentence(r.says)} ${theDayToActOn(r.risk.actBy, today)}`;
}
type ARiskInItsWords = { itemName: string; says: string; risk: Parameters<typeof theShortSentenceOn>[0] & { actBy: string } };

/** A risk as something to do: whose it is, and what will be lost and when, never the day it was worked out against. */
export function aRiskAsAThingToDo(r: ARiskInItsWords, who: string | null, today: string): AThingToDo {
  const what = stop(r.itemName).replace(/^The /, 'the ');
  return { title: who ? `Ask ${who} about ${what}` : `Deal with ${what}`, line: aRiskInAnEmail(r, today), icon: lettersOf(stop(r.itemName)) };
}

export async function theDirectMorningFor(
  prisma: any,
  opts: { groundId: string; leadUserId: string; board: any; now?: Date },
): Promise<TheDirectMorning | null> {
  const m = await theDirectMorningWithoutTheWaiting(prisma, opts);
  if (!m) return m;
  const ground = await Promise.resolve(prisma?.ground?.findUnique?.({ where: { id: opts.groundId }, select: { id: true, organizationId: true } })).catch(() => null);
  if (!ground) return m;
  /* And what she has to confirm before it goes on record (Rhea call, 25 November 2026), said the way Today says it. */
  const toConfirm = await Promise.resolve(prisma?.planProposal?.count?.({ where: { groundId: ground.id, status: 'PENDING' } })).catch(() => 0) ?? 0;
  const confirm: AMorningLine[] = toConfirm ? [{ text: toConfirm === 1 ? 'One thing is waiting for you to confirm on the check-in. Nothing goes on record until you do.' : `${toConfirm} things are waiting for you to confirm on the check-in. Nothing goes on record until you do.`, rank: 3, told: { is: `to-confirm:${ground.id}`, stands: String(toConfirm) }, byEmail: { title: toConfirm === 1 ? 'Confirm one change on the check-in' : `Confirm ${toConfirm} changes on the check-in`, line: 'Nothing changes until you do.' } }] : [];
  /*
   * THE RISKS, FROM THE ONE STORE (board/the-risk-writer.ts; Halden round 3, group 11), first in what needs her: each with its latest
   * useful day, its cost, the rule or lesson it rests on and who should act. And the invitations that lapsed, said once, in one line.
   */
  const now = opts.now ?? new Date();
  const risks = await theRisksAsThisReaderReadsThem(prisma, ground.id, { runsIt: true, participantId: null }, now).catch(() => [] as Awaited<ReturnType<typeof theRisksAsThisReaderReadsThem>>);
  const zone = (await theOrganisationsZone(prisma, ground.organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
  const today = keyIn(now, zone);
  /* Then what the documents do not agree on, in the board's words: said once, not beside a risk written from it (R5-6, the Eldoret line), by
     the one list's rule below, as every other line is. */
  const differences = await theDifferencesThisReaderMaySee(prisma, ground.id, { runsIt: true, participantId: null }).catch(() => []);
  const whoActs = await whoIsToActOn(prisma, risks, opts.leadUserId);
  const riskLines: AMorningLine[] = [
    ...risks.map((r) => ({ text: r.text, rank: 1, byEmail: aRiskAsAThingToDo(r, whoActs.get(r.risk.actsParticipantId ?? '') ?? null, today), ref: `risk-${r.itemId}`, about: everythingARiskIsAbout(r.itemId, r.risk), dueOn: r.risk.actBy, ...(r.risk.inShort ? { short: r.risk.inShort } : {}) })),
    ...differences.map((d) => { const x = theDifferenceSaid(d); return { text: [x.title, x.says].filter(Boolean).join(' '), rank: 1, ref: `difference-${d.id}`, byEmail: { title: `Settle one difference: ${stop(x.title ?? '').replace(/^./, (c) => c.toLowerCase())}`, line: x.says ? firstSentenceOf(x.says) : null } }; }),
  ];
  const lapsed = await theInvitationsThatLapsed(prisma, ground.id, now);
  /* A check-in whose work is all done, or that nobody has answered in three rounds: the step is offered, never taken (gap B). */
  const runItsCourse = await aCheckInThatHasRunItsCourse(prisma, ground.id, now).catch(() => null);
  const withAll = withTheWaitingSaid(m, [...riskLines, ...confirm, ...(lapsed ? [{ text: lapsed.text, rank: 3, byEmail: { title: `Invite ${lapsed.who} again?`, line: `${lapsed.ids.length === 1 ? 'The invitation' : 'The invitations'} ended before they joined. Reply “send ${lapsed.ids.length === 1 ? 'it' : 'them'} again” and I will.` }, ref: 'lapsed-invitations', told: { is: `lapsed:${ground.id}`, stands: lapsed.ids.join(',') } }] : []), ...(await theyWaitForAYesLines(prisma, ground, opts.leadUserId, now)), ...(runItsCourse ? [{ text: runItsCourse, rank: 4, told: { is: `ran-its-course:${ground.id}` } }] : [])]);
  /* WHAT NEEDS HER, SAID ONCE BY WHAT IT IS ABOUT (one-source audit, R5): the board's rows, the store's risks and the rest are one list by the
     rule Today's list is said by (grounds/what-needs-you-said-once.ts), never put together here a second way. */
  const said = { ...withAll, parts: withAll.parts.map((p) => (p.key !== 'needsYou' ? p : { ...p, lines: theLinesSaidOnce(p.lines, (l) => ({ text: l.text, records: l.about ?? theRecordABoardRowIsAbout(l.ref), aRisk: !!l.ref?.startsWith('risk-') })) })) };
  /* The subject names the most important thing: a risk, with the day it must be acted on. */
  const first = risks[0];
  const subject = first ? `${first.itemName} needs acting on ${first.risk.actBy <= today ? 'today' : `by ${dayAndMonth(first.risk.actBy)}`}` : null;
  return {
    ...said,
    ...(subject ? { subjectAfterTheName: subject } : {}),
    ...(risks.length || lapsed ? { toldWhenItGoes: { risks: risks.map((r) => aRiskToldKey(r.itemId)), facts: risks.length ? await theFactsUnder(prisma, ground.id, risks) : {}, lapsed: lapsed?.ids ?? [] } } : {}),
  };
}

/** The once-key of a risk told to the lead, by her morning, the same-day message or the close message: by its item, as the model may write another day for it with nothing changed. */
export const aRiskToldKey = (itemId: string) => `risk.told.${itemId}`;
/** The facts under each risk, how its item stands (account/the-record-changed), by its told key: kept with the telling (recording 11). */
export async function theFactsUnder(prisma: any, groundId: string, risks: { itemId: string }[]): Promise<Record<string, string>> {
  const prints = await theFingerprintsOf(prisma, groundId).catch(() => null);
  return Object.fromEntries(risks.filter((r) => prints?.stands[r.itemId]).map((r) => [aRiskToldKey(r.itemId), prints!.stands[r.itemId]]));
}

/**
 * LAPSED INVITATIONS ARE ONE LINE IN THE MORNING (Halden round 3, group 11; R32). Each lapsed invitation used to be an email of its own to
 * the lead ("invitation has lapsed", five on one day). Now the invitations on a check-in that lapsed before the person joined, and that the
 * lead has not been told of, are one sentence in her morning, and are marked told when it goes. The lead is told to reply, not sent to the
 * People page: Ask sends an invitation again on her yes (42f0a49e9; channels month, run 7, R7-3).
 */
export async function theInvitationsThatLapsed(prisma: any, groundId: string, now: Date, alsoThoseTold = false): Promise<{ text: string; who: string; ids: string[] } | null> {
  /* Ask reads them all, told or not (channels week 1, run 5: Hassan's "my people got a message and then nothing happened" was answered without
     the one reason his morning had named); the morning says each one once. */
  const rows: any[] = ((await Promise.resolve(prisma?.groundParticipant?.findMany?.({
    where: { groundId, userId: null, inviteToken: { not: null }, ...(alsoThoseTold ? {} : { inviteLapsedToldAt: null }), invitedAt: { not: null }, inviteTokenExpiresAt: { lte: now }, leftAt: null },
    select: { id: true, email: true, nameGiven: true, userId: true, inviteToken: true, inviteLapsedToldAt: true, inviteTokenExpiresAt: true, leftAt: true },
    orderBy: { invitedAt: 'asc' },
  })).catch(() => [])) ?? []).filter((r: any) => !r.userId && r.inviteToken && (alsoThoseTold || !r.inviteLapsedToldAt) && !r.leftAt && r.inviteTokenExpiresAt && new Date(r.inviteTokenExpiresAt) <= now) as any[];
  if (!Array.isArray(rows) || !rows.length) return null;
  /* An invitation goes to an address, and the organisation's list says whose it is (channels month, run 12, R12-2: Hassan read "the invitations to
     omar-1@dormant.test and omar-2@dormant.test", while Ask told him Ochieng and Wanjiku were on his list and asked nothing). The name from the
     list, then the address only where nobody on the list has it. */
  const addresses = rows.map((r) => String(r.email ?? '').trim()).filter(Boolean);
  const ground: any = addresses.length ? await Promise.resolve(prisma?.ground?.findUnique?.({ where: { id: groundId }, select: { organizationId: true } })).catch(() => null) : null;
  const listed: any[] = ground?.organizationId
    ? ((await Promise.resolve(prisma?.person?.findMany?.({ where: { organizationId: ground.organizationId, email: { in: addresses, mode: 'insensitive' } }, select: { email: true, displayName: true } })).catch(() => [])) ?? [])
    : [];
  const nameOn = (email: unknown) => String(listed.find((p) => String(p?.email ?? '').toLowerCase() === String(email ?? '').trim().toLowerCase())?.displayName ?? '').trim();
  const who = rows.map((r) => String(r.nameGiven ?? '').trim() || nameOn(r.email) || String(r.email ?? '').trim()).filter(Boolean);
  if (!who.length) return null;
  const named = who.length === 1 ? who[0] : `${who.slice(0, -1).join(', ')} and ${who[who.length - 1]}`;
  const text = who.length === 1
    ? `The invitation to ${named} lapsed before they joined. If you still want them in, reply "send it again" and I will.`
    : `The invitations to ${named} lapsed before they joined. If you still want them in, reply "send them again" and I will.`;
  return { text, who: named, ids: rows.map((r) => String(r.id)) };
}

/** Marks what a morning that went has told: every risk it said, and the lapsed invitations it named. */
/** What a morning tells, kept to the risks whose lines were in the message (theParagraph's `said`). The rest go the same day (a-risk-told-the-same-day.ts). */
export function onlyWhatWasSaid(told: TheDirectMorning['toldWhenItGoes'] | undefined, said: readonly string[]): TheDirectMorning['toldWhenItGoes'] | undefined {
  if (!told) return told;
  const ids = said.filter((r) => r.startsWith('risk-')).map((r) => r.slice('risk-'.length));
  return { ...told, risks: told.risks.filter((k) => ids.some((id) => k === aRiskToldKey(id))), lapsed: said.includes('lapsed-invitations') ? told.lapsed : [] };
}

export async function markWhatTheMorningTold(prisma: any, told: TheDirectMorning['toldWhenItGoes'] | undefined, now: Date): Promise<void> {
  if (!told) return;
  for (const k of told.risks) await nowToldOnce(prisma, k, 'sent', null, told.facts?.[k]);
  if (told.lapsed.length) await Promise.resolve(prisma?.groundParticipant?.updateMany?.({ where: { id: { in: told.lapsed } }, data: { inviteLapsedToldAt: now } })).catch(() => undefined);
}

async function theDirectMorningWithoutTheWaiting(
  prisma: any,
  opts: { groundId: string; leadUserId: string; board: any; now?: Date },
): Promise<TheDirectMorning | null> {
  const now = opts.now ?? new Date();
  const ground = await Promise.resolve(prisma?.ground?.findUnique?.({
    where: { id: opts.groundId },
    select: { id: true, label: true, organizationId: true, initiatorId: true, kindOfWork: true, scenario: true, workingDays: true, overWhatsApp: true, cadence: true, cadenceDays: true,
      participants: { select: { id: true, userId: true, partyType: true, nameGiven: true, managingOnly: true, leftAt: true, joinedAt: true, user: { select: { firstName: true, lastName: true } } } } },
  })).catch(() => null) as any;
  if (!ground || ground.initiatorId !== opts.leadUserId) return null;
  const zone = (await theOrganisationsZone(prisma, ground.organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
  const people = ((ground.participants ?? []) as any[]).map((p) => ({
    id: p.id,
    name: `${String(p.user?.firstName ?? p.nameGiven ?? '').trim()} ${String(p.user?.lastName ?? '').trim()}`.trim() || String(p.nameGiven ?? '').trim(),
    managingOnly: !!p.managingOnly, left: !!p.leftAt, isTheLead: p.userId === opts.leadUserId || p.partyType === 'INITIATOR', userId: p.userId,
  }));
  const hers = new Set(people.filter((p) => p.isTheLead).map((p) => p.id));
  /* Each session marked with what its person sent to the check-in in its window: sent anything there, and it is no miss (board/did-they-say-anything.ts). */
  const checkIns: any[] = await withWhatEachPersonSent(prisma, [ground.id], ((await Promise.resolve(prisma?.checkIn?.findMany?.({ where: { groundId: ground.id, ...A_SESSION_OF_THEIRS }, select: { id: true, participantId: true, sessionNumber: true, status: true, ...THE_FIELDS_A_SESSION_IS_TOLD_BY, completedAt: true, availableFrom: true, createdAt: true, closedReason: true, turns: { where: { role: 'PERSON' as any }, orderBy: { createdAt: 'asc' }, take: 1, select: { id: true, createdAt: true } } } })).catch(() => [])) ?? []) as any[], now);
  const lastCheckIn: Record<string, Date | null> = {};
  const firstOpened: Record<string, Date | null> = {};
  for (const c of checkIns) {
    if (c.isSetup) continue;
    const opened = c.availableFrom ? new Date(c.availableFrom) : c.createdAt ? new Date(c.createdAt) : null;
    if (opened && opened <= now && (!firstOpened[c.participantId] || opened < (firstOpened[c.participantId] as Date))) firstOpened[c.participantId] = opened;
    /* A check-in made is one they answered in, whatever closed it (the one owner, who-answers-and-when's wasAnswered). */
    const at = wasAnswered(c) ? whenAnswered(c) : null;
    if (!at) continue;
    if (at > now) continue;
    if (!lastCheckIn[c.participantId] || at > (lastCheckIn[c.participantId] as Date)) lastCheckIn[c.participantId] = at;
  }
  const kept = ground.overWhatsApp === false;
  /* A daily check-in's open session is missed on each working day it stays open (item 5 of the final check). */
  const pausedFrom = (await whenTheseOrganisationsPaused(prisma, [ground.organizationId], now).catch(() => new Map<string, Date>())).get(ground.organizationId) ?? null;
  const joinedAt = new Map(((ground.participants ?? []) as any[]).map((p) => [p.id, p.joinedAt ?? null] as const));
  const sessions = checkIns.map((c) => ({ ...c, opensDaily: String(ground.cadence ?? '').toUpperCase() === 'DAILY', workingDays: ground.workingDays ?? null, pausedFrom, joinedAt: joinedAt.get(c.participantId) ?? null })) as ASessionOnRecord[];
  /* Each person's stored record, read only (never rebuilt here), where the organisation keeps judgements of a person on. */
  const records = await theStoredRecords(prisma, ground.organizationId, people.filter((p) => !p.isTheLead && !p.managingOnly && !p.left).map((p) => p.id), ground.id);
  const nudgeable = { mayBeNudged: whoMayBeNudged(people, hers, sessions, now, zone) };

  /* The check-in's account, as its lead reads it (whole): every wait, item and person's check-ins the morning says. */
  const account = await theAccountOf(prisma, ground.id, now);

  /* A "collect what's owed" check-in reads the bills as the collections board reads them for the person who runs it. */
  const collections = await theCollectionsTypeFor(prisma, ground.id).catch(() => null);
  if (collections) {
    const leadRow = people.find((p) => p.isTheLead)?.id ?? null;
    const served = opts.board?.collections ?? await theCollectionsBoardFor(prisma, ground.id, { runsIt: true, participantId: leadRow }, now).catch(() => null);
    const bills = await withTheEventsSaid(prisma, theBillsThisReaderMayRead(await theBillsOnRecord(prisma, ground.id, now), { runsIt: true, participantId: leadRow }), { userId: opts.leadUserId, isTheLead: true }, zone).catch(() => []);
    return {
      ...theCollectionsDirectMorning({ groundId: ground.id, label: ground.label, billWord: collections.billWord, loans: collections.type === 'loans', bills, served, people, hers, account, lastCheckIn, firstOpened, sessions, workingDays: ground.workingDays ?? null, now, zone, records }),
      ...nudgeable,
      ...(kept ? { keptInTheApp: true } : {}),
    };
  }
  if (!isASalesKind(ground.kindOfWork)) {
    return {
      ...theMatterDirectMorning({ groundId: ground.id, label: ground.label, board: opts.board, people, hers, account, lastCheckIn, firstOpened, sessions, workingDays: ground.workingDays ?? null, now, zone, records }),
      ...nudgeable,
      ...(kept ? { keptInTheApp: true } : {}),
    };
  }
  if (!opts.board) return null;
  const open = account.waits.filter((w) => w.open);
  const deals: ADealOnRecord[] = await theDealsOnRecord(prisma, ground.id, { paymentRecord: true }).catch(() => [] as ADealOnRecord[]);
  const lines: any[] = (((await Promise.resolve(prisma?.recordEntry?.findMany?.({ where: { participant: { groundId: ground.id }, disputedAt: null }, select: { text: true, type: true, participantId: true, checkInId: true, createdAt: true } })).catch(() => [])) ?? []) as any[])
    .map((l) => ({ ...l, text: cleanText(String(l.text ?? '')) }));
  const turns: any[] = ((await Promise.resolve(prisma?.conversationTurn?.findMany?.({ where: { checkIn: { groundId: ground.id } }, select: { checkInId: true, role: true, content: true }, orderBy: { createdAt: 'asc' } })).catch(() => [])) ?? []) as any[];
  const carried = thePromisesCarriedOver(open as any, checkIns.filter((c) => !c.completedAt || new Date(c.completedAt) <= now), lines, turns, deals.map((d) => d.name));
  const sales = await theSalesMorning(prisma, ground.id, opts.leadUserId, now, zone).catch(() => null);
  return {
    ...theSalesDirectMorning({
      board: opts.board, groundId: ground.id, label: ground.label, hers, people, account, deals, carried, sales, lastCheckIn, firstOpened, sessions,
      workingDays: ground.workingDays ?? null, now, zone, lines, records,
      readIsStillToCome: (await howManyReadsAreStillToCome(prisma, ground.id)) > 0,
    }),
    ...nudgeable,
    ...(kept ? { keptInTheApp: true } : {}),
  };
}

/**
 * Each person's stored record in this check-in, by their place in it, read only. Empty where the organisation keeps judgements of a
 * person off (nothing is built for its people then, and nothing that reads one is said), or where none is kept yet.
 */
export async function theStoredRecords(prisma: any, organizationId: string | null | undefined, participantIds: string[], groundId: string): Promise<Map<string, AStoredPersonsRecord>> {
  const out = new Map<string, AStoredPersonsRecord>();
  if (!participantIds.length || !prisma?.personRecord?.findUnique) return out;
  if (!(await thePersonJudgementsAreOn(prisma, organizationId))) return out;
  for (const id of participantIds) {
    const r = await readThePersonsRecord(prisma, id, THE_LEAD);
    if (r && r.groundId === groundId) out.set(id, r);
  }
  return out;
}
