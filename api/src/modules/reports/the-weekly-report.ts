/**
 * THE REST OF THE WEEKLY REPORT (week 12b, screens request 9 part d, decision 43).
 *
 * The prototype's weekly report (docs/prototype/screens/B4-reports-and-sharing/weekly-report.txt and
 * weekly-report-operations.txt) has, under its heading "This week, 21 to 23 Sep, so far":
 *
 *   The week in numbers                          a few figures, each with what it is of
 *   What this week shows                         a sentence about each person, and what came up across the team
 *   Things that happened in three check-ins in a row
 *   What people said, and what the proof shows
 *   What changed                                 Moved, Dropped, Adapted, Result
 *   For you to do next week                      each with why, and "This comes from ..."
 *
 * TWO STEPS, AS EVERY OTHER REPORT HERE. When a check-in comes in, the service reads the week's record
 * and keeps the FACTS (counts, who said what by report label, which commitments settled, which targets
 * moved). Nothing about a reader is decided then, and no name is kept: every person is a report label.
 * When the page is opened, nothing is rebuilt: the kept facts are worded for that one reader, and only
 * the facts that reader may read are used. Every sentence then goes through `withNames`, the wrapper
 * that swaps names in, so a copy without names and a copy with names come from the same words.
 *
 * NO MODEL. Every sentence is written by the product from the record, so nothing can be invented and no
 * prompt or PromptVersion is involved. The prototype's opening line ("People are busy, but some sales
 * move forward much more than others.") compares people, which a sentence written from counts cannot do
 * honestly, so it is not written. See docs/answers-from-engine.md.
 *
 * NOTHING HERE IS A RATING OR A LABEL ON A PERSON. Counts are counts of things said or done, never a
 * proportion of a person shown to somebody else. How anybody's answers were rated is never read.
 */

import { aNumberPeopleCanRead, theNumbersPeopleCanRead, theAimItself, anAimIsAThing, theirOwnSentence, theirWordsWhenTheySetIt, inTheirWords, yourOwnAimIsYours, THE_NAME_TO_DO } from '../board/an-aim-is-a-sentence-about-somebody';
import { asADirection, whatTheWordsSuggest } from '../board/an-aim-or-a-limit';
import { aDeadlineIsDone } from '../board/a-measure-that-goes-down-is-still-going-well';
import { aCountThatMovedSaid, theMoneyItCountsIn } from './a-count-that-moved-is-one-sentence';
import { inOurVoice } from './what-the-record-shows-over-time';
import { theWeekOf } from './the-weekly-sentence-about-each-person';
import type { TheSalesWeek, ATargetFromTheDeals } from './the-sales-week-in-numbers';
import { inASentence } from '../board/a-phrase-inside-a-sentence';

/* ------------------------------------------------------------------------------------------------
 * WHAT IS KEPT WHEN A CHECK-IN COMES IN. Report labels, never names.
 * ---------------------------------------------------------------------------------------------- */

export interface AWeeksTarget {
  id: string;
  name: string;
  target: number | null;
  direction: 'AIM' | 'LIMIT' | 'RATE' | 'DEADLINE' | 'ZERO' | null;
  ownerParticipantId: string | null;
  isADecisionAboutAPerson: boolean;
  count: number;
  /** The count before the week's first check-in, where there is one to compare with. */
  from: number | null;
  /** What each person last reported of it, said beside the count and not part of it. Absent on a week kept before. */
  reported?: { participantId: string; lineId: string; text: string; on: Date | string }[];
  /** The person who holds it set it themselves (decision 75, item 37). Absent on a week kept before. */
  setByTheHolder?: boolean;
  /** On a sales check-in: set by whoever runs it, set on the board, and what the deals on record hold for it (the-sales-week-in-numbers). */
  setByTheLead?: boolean;
  setOnTheBoard?: boolean;
  fromTheDeals?: ATargetFromTheDeals | null;
  /** On a sales check-in, the count as read from what was said, before the deals counted it; served where Release 1's board is off. */
  countSaid?: number;
}

export interface AWeeksCommitment {
  participantId: string | null;
  /** What was committed to, as the end of a sentence in our voice ("call Green Mart by Friday"), or null. */
  clause: string | null;
  status: 'DONE' | 'NOT_DONE' | 'DROPPED' | 'UNKNOWN';
  whenSaid: string | null;
  /** Whether anything backs a DONE, as the account reads it (its promise's `shown`). Absent on weeks kept before: their word. */
  shown?: boolean;
}

export interface AWeeksHandoff {
  fromParticipantId: string;
  onParticipantId: string | null;
  onLabel: string | null;
  what: string;
  /**
   * Change 4 (decision 137): whether the colleague's own promise in the check-in confirms the wait. A wait on a colleague
   * that is not confirmed is the speaker's account. Weeks kept before this field read as not confirmed.
   */
  confirmed?: boolean;
  /** The note beside the claim: what the speaker said they tried, in full with its day (whatTheyTriedInFull), or nothing. */
  note?: string | null;
  /** The colleague's own words about the speaker, where the record holds them, by label. Set beside the claim. */
  theirSide?: string | null;
}

export interface AWeeksCount {
  participantId: string;
  /** Things the person said this week (not what good looks like, not disputed). */
  said: number;
  /** Of those, with a photo or document behind them. */
  documented: number;
  /** Numbers given as an estimate, in their own words. */
  estimated: number;
  /** Numbers given from memory, with nothing attached. */
  fromMemory: number;
}

export type WhereItComesFrom = 'a blocker' | 'a blocker that keeps coming back' | 'a disagreement' | 'something still open' | 'something that kept happening' | 'the plan' | 'your own notes';

export interface AThingForTheLead {
  do: string;
  why: string;
  changes?: string;
  from: WhereItComesFrom;
  /** The records it is about, as Today read them (ForTheLead.aboutIds), so Today says it once beside the same record's risk or wait. */
  aboutIds?: string[];
  /** A difference on a sales check-in that is only a target said again (point 9): left out at the read where Release 1's switch is on. */
  onlyATargetSaidAgain?: true;
  /** A goal the lead set and has not told its person about (a-goal-not-told-stays-with-the-lead). */
  untoldGoal?: true;
}

export interface TheWeeksFacts {
  version: 2;
  cadence: string | null;
  /** When the last check-in of the week came in, so the heading can say "21 to 23 Sep". */
  lastAt: string | null;
  /** The periods the week's check-ins belong to, as pattern rows count them (period-of.ts). */
  periods: number[];
  eachPerson: { participantId: string; says: string }[];
  checkIns: { due: number; made: number };
  counts: AWeeksCount[];
  targets: AWeeksTarget[];
  /** Things two or more people named this week, with who named each. */
  namedByMoreThanOne: { name: string; who: string[] }[];
  settled: AWeeksCommitment[];
  /** What people said this week they would do, still open. */
  open: AWeeksCommitment[];
  cleared: AWeeksHandoff[];
  /** For the person who runs the check-in only, written by report label. What is still open is read from the report when served (D-080). */
  forTheLead: AThingForTheLead[];
  /** On a sales check-in only: what the deals on record did this week, counts only (the-sales-week-in-numbers). */
  sales?: TheSalesWeek;
}

/** The row as stored: the first version kept only the array of sentences. */
export function theFactsIn(stored: unknown): TheWeeksFacts | null {
  if (stored && typeof stored === 'object' && !Array.isArray(stored) && (stored as any).version === 2) return stored as TheWeeksFacts;
  return null;
}

export function theSentencesIn(stored: unknown): { participantId: string; says: string }[] {
  if (Array.isArray(stored)) return stored as any[];
  return theFactsIn(stored)?.eachPerson ?? [];
}

/* ------------------------------------------------------------------------------------------------
 * THE HEADING
 * ---------------------------------------------------------------------------------------------- */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** A day in Lagos, as the heading says it: its day of the month and its month. */
/** A day as the organisation counts it: the week starts and ends in their zone (D-079), never in Lagos for everybody. */
function aDayIn(d: Date, zone: string): { day: number; month: string; key: string } {
  const key = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  return { day: Number(key.slice(8, 10)), month: MONTHS[Number(key.slice(5, 7)) - 1], key };
}

/**
 * "This week, 21 to 23 Sep, so far", as the prototype heads it, while the week is still going. A week
 * that has ended reads "The week of 21 to 25 Sep", to the day the last check-in came in; a week still going runs to today.
 */
export function theWeeksHeading(
  weekStart: string, lastAt: Date | string | null, now: Date = new Date(),
  /*
   * A DAILY CHECK-IN'S WEEK RUNS TO ITS LAST CHECK-IN, AND SAYS WHEN IT WAS WRITTEN (quality pass, 18 October, W-1): Grace read "This week,
   * 12 to 18 Oct, so far" on a report written on Thursday 15 October from check-ins up to Wednesday 14 October. Each day of a daily
   * check-in has its own check-in, so the days after the last one are days nothing came in yet.
   */
  opts: { cadence?: string | null; writtenAt?: Date | string | null; zone?: string } = {},
): string {
  const zone = opts.zone ?? 'Africa/Lagos';
  const start = { day: Number(weekStart.slice(8, 10)), month: MONTHS[Number(weekStart.slice(5, 7)) - 1], key: weekStart };
  /* While the week is going, "so far" runs to today (screen match, 16 October: a weekly check-in that met on Monday read
     "This week, 21 Sep, so far" on Wednesday; the picture says "21 to 23 Sep"). A week that has ended runs to its last check-in. */
  const going = theWeekOf(now, zone).key === weekStart;
  const daily = opts.cadence === 'DAILY' && !!lastAt;
  const end = going && !daily ? aDayIn(now, zone) : lastAt ? aDayIn(new Date(lastAt), zone) : start;
  const range = end.key <= start.key
    ? `${start.day} ${start.month}`
    : start.month === end.month ? `${start.day} to ${end.day} ${end.month}` : `${start.day} ${start.month} to ${end.day} ${end.month}`;
  if (!going) return `The week of ${range}`;
  const written = daily && opts.writtenAt ? new Date(opts.writtenAt) : null;
  const writtenDay = written ? new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: zone }).format(written) : null;
  return writtenDay && aDayIn(written as Date, zone).key > end.key ? `This week, ${range}, so far. Written ${writtenDay}.` : `This week, ${range}, so far`;
}

/** The sentence under the heading, from the prototype. A check-in that is not daily has no daily reports. */
export function whatThisReportIs(cadence: string | null): string {
  const first = cadence === 'DAILY' ? 'The daily reports show each day.' : 'The report for each check-in shows that check-in.';
  return `${first} This weekly report shows what kept happening for three check-ins in a row or more.`;
}

/* ------------------------------------------------------------------------------------------------
 * THE WEEK IN NUMBERS
 * ---------------------------------------------------------------------------------------------- */

export interface AFigure {
  /** "96%", "14", "254,000". */
  figure: string;
  /** What the figure is of, as the prototype's tile says it: "of check-ins made this week". */
  of: string;
  /** The same, as a full sentence. */
  says: string;
}

const were = (n: number) => (n === 1 ? 'was' : 'were');

export function theCheckInsMade(due: number, made: number): AFigure | null {
  if (due <= 0) return null;
  const m = Math.min(made, due);
  const says = due === 1
    ? m === 1 ? 'The one check-in due this week was made.' : 'The one check-in due this week has not been made yet.'
    /* Two is "both" and "neither", never "all 2"; none is "none", never "0 of the 3" (the reviewer's read, as on the You board). */
    : due === 2 && m === 2 ? 'Both check-ins due this week were made.'
    : due === 2 && m === 0 ? 'Neither of the two check-ins due this week has been made yet.'
    : m === due ? `All ${due} check-ins due this week were made.`
    : m === 0 ? `None of the ${due} check-ins due this week has been made yet.`
    : `${m} of the ${due} check-ins due this week ${were(m)} made.`;
  return { figure: `${Math.round((m / due) * 100)}%`, of: 'of check-ins made this week', says };
}

/**
 * WHAT IS PROVED, SAID ONE WAY (fix plan 16, V2: D-12-R16-04). The things proved (theThingsProved) out of the lines said (the-lines-said.ts),
 * in one sentence, for the week here and for a whole check-in on the board's quick read and the counts behind the judgement. S3-12's quick
 * read said "38 of every 100 things people said have a document behind them" beside "16 of the 48 lines on the record are backed by a
 * document": two counts of two sets in two sentences. `when` is " this week" for the week and empty for the check-in.
 */
export function theThingsWithProof(said: number, documented: number, yours: boolean, when = ' this week'): AFigure | null {
  if (said <= 0) return null;
  const things = yours ? 'things you said' : 'things people said';
  const has = documented === 1 ? 'has' : 'have';
  const says = documented === 0
    ? `None of the ${said} ${things}${when} ${said === 1 ? 'has' : 'have'} a photo or document behind ${said === 1 ? 'it' : 'them'} yet.`
    : documented === said
      ? said === 1 ? `The one thing ${yours ? 'you' : 'people'} said${when} has a photo or document behind it.` : `All ${said} ${things}${when} have a photo or document behind them.`
      : `${documented} of the ${said} ${things}${when} ${has} a photo or document behind ${documented === 1 ? 'it' : 'them'}.`;
  /*
   * The tile reads as a person says it (D-218): "None" over "of the 8 things people said this week have a photo or document
   * behind them", "1" over "of the 8 things people said this week has a photo or document behind it", never "0 things" or "1 things".
   */
  const one = documented === 1 || (documented === 0 && said === 1);
  const of = `of the ${said} ${said === 1 ? things.replace('things', 'thing') : things}${when} ${one ? 'has' : 'have'} a photo or document behind ${one ? 'it' : 'them'}`;
  return { figure: documented === 0 ? 'None' : String(documented), of, says };
}

/** Whose a target is, for this reader: the team's, the reader's own, or somebody's by report label. */
export type Whose = 'team' | 'you' | { label: string };

/* A name at the start stays a name: "Esther is aiming for ..." read "esther is aiming for ..." (night quality run 1, problem 8).
   A capital word followed by "is", "has", "will" and the like is somebody, unless it is an ordinary word such as "The". */
const AN_ORDINARY_FIRST_WORD = /^(?:The|A|An|This|That|These|Those|My|Our|Your|Their|His|Her|Its|Next|Every|Each|All|Some|No|Any|It|There)\b/;
const SOMEBODY_FIRST = /^\p{Lu}\p{Ll}+(?:['’]s)?\s+(?:is|are|was|has|had|will|would|wants|aims|plans|hopes|needs|said|says|set)\b/u;
/* A name said as whose it is, "Aisha’s share", stays a name too (screen match, 16 October: the tile read "aisha's share"). */
const A_NAME_AS_WHOSE = /^\p{Lu}\p{Ll}+['’]s\s/u;
const lowerFirst = (s: string) => (/^\p{Lu}\p{Ll}/u.test(s) && !(A_NAME_AS_WHOSE.test(s) && !AN_ORDINARY_FIRST_WORD.test(s) && !/^Today['’]s\s/.test(s)) && !/^\p{Lu}\p{Ll}+\s+\p{Lu}/u.test(s) && (AN_ORDINARY_FIRST_WORD.test(s) || !SOMEBODY_FIRST.test(s)) ? s.charAt(0).toLowerCase() + s.slice(1) : s);

/**
 * ONE TARGET, AS THE WEEK MOVED IT. The aim or limit itself, and whether it has been reached or gone
 * over, only where `againstTheAim` (the person who runs the check-in, as everywhere else). The
 * direction is the one the lead set; where none is set, the words of the name are read, as on the
 * board (decision 69).
 */
export function aTargetThisWeek(t: AWeeksTarget, whose: Whose, againstTheAim: boolean): AFigure | null {
  const name = (t.name ?? '').trim();
  if (!name) return null;
  const readable = theNumbersPeopleCanRead(name).replace(/[.]+$/, '');
  const money = theMoneyItCountsIn(readable);
  const direction = asADirection(t.direction) ?? whatTheWordsSuggest(name, t.target);
  /* A share is said with its "%" (decision 75, item 17). */
  const n = (x: number) => (direction === 'RATE' ? `${aNumberPeopleCanRead(x)}%` : `${aNumberPeopleCanRead(x)}${money && x !== 0 ? ` ${money}` : ''}`);
  /* A person's own aim is said as theirs, never as a number somebody set for them (decision 75, item 37). */
  /* "Aisha’s share" already says whose it is: ", Aisha Otieno's number" after it said it twice. */
  const firstOfWhose = typeof whose === 'object' ? (whose.label.trim().split(/\s+/)[0] ?? '') : '';
  const alreadySaysWhose = !!firstOfWhose && new RegExp(`^${firstOfWhose.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['’]s\\s`, 'u').test(readable);
  const whoseWords = whose === 'team' || alreadySaysWhose ? ''
    /* "3 shops in Kilimani, your own aim" and ", Amani Wekesa's own aim" (request 117, part 11). */
    : t.setByTheHolder ? (whose === 'you' ? ', your own aim' : `, ${whose.label}'s own aim`)
      : whose === 'you' ? ', your own number' : `, ${whose.label}'s number`;
  /* "Tobi to close 8 renewals per quarter" is what is counted, "close 8 renewals per quarter", with whose it is after it. */
  const whatIsDone = THE_NAME_TO_DO.exec(readable)?.[2];
  /* Their own sentence is shown as their words, with the label beside it, never the label alone (Hafsah, 12 October):
     "8 kits, Hassan Mwenda's own aim. Hassan Mwenda said, "my plan is five kits to the shops and three to households."" */
  const theirs = whose === 'team' ? null : t.setByTheHolder ? theirWordsWhenTheySetIt(name) : theirOwnSentence(name);
  const label = (t.setByTheHolder && whose !== 'team') || theirs ? theAimItself(name, anAimIsAThing(name) !== name.trim() ? t.target ?? null : null) : null;
  const saidBy = whose === 'you' ? 'You' : typeof whose === 'object' ? whose.label : '';
  const of = theirs
    ? `${label ? `${label}${whoseWords}. ` : ''}${inTheirWords(saidBy, theirs)}`
    : `${label ?? lowerFirst(whatIsDone ?? readable)}${whoseWords}`;

  /* An aim with no number that nothing has counted is not a "0": the run's five team aims read "0 ... It stayed at 0 this week." */
  if (t.target == null && !t.count && !t.from && direction !== 'ZERO' && direction !== 'DEADLINE') {
    return { figure: 'Not counted yet', of, says: 'Nobody has counted this yet.' };
  }
  let says: string;
  if (t.from != null && t.from !== t.count) {
    says = aCountThatMovedSaid(
      { name, target: t.target, count: t.count, prevCount: t.from, direction },
      {
        whose: whose === 'team' ? 'team' : whose === 'you' ? 'you' : { name: whose.label },
        againstTheAim,
        about: {
          speaker: null,
          /* The reader's own aim is written about "You", then made theirs: "You set yourself an aim of ...". */
          holder: typeof whose === 'object' ? whose.label : whose === 'you' && t.setByTheHolder ? 'You' : null,
          setByTheHolder: !!t.setByTheHolder,
        },
      },
    ) ?? `It went from ${n(t.from)} to ${n(t.count)} this week.`;
    says = yourOwnAimIsYours(says);
    const moved = `went from ${n(t.from)} to ${n(t.count)}`;
    says = says.includes(moved) ? says.replace(moved, `${moved} this week`) : says.replace(/\.$/, ' this week.');
  } else if (t.from != null) {
    says = direction === 'ZERO' && t.count === 0 ? 'There were none again this week, which is where it should stay.' : `It stayed at ${n(t.count)} this week.`;
  } else {
    says = `It is at ${n(t.count)}, and there is no earlier count this week to compare it with.`;
  }
  /* Their words are said once, in the line above the count, not again in it. */
  if (theirs && saidBy) says = says.replace(` ${inTheirWords(saidBy, theirs)}`, '');
  /* Each of the other kinds says what it is, to whoever reads the figure (decision 75, item 17). */
  if (direction === 'ZERO' && t.count > 0) says += /should stay at zero/.test(says) ? ' Any at all is a breach.' : ' This should stay at zero, so any at all is a breach.';
  if (direction === 'DEADLINE') {
    /* A date is met or not: the figure says which, never a count of 0 or 1. */
    const done = aDeadlineIsDone(t.count, t.target);
    const doneThisWeek = done && t.from != null && !aDeadlineIsDone(t.from, t.target);
    return { figure: done ? 'Done' : 'Not done yet', of, says: doneThisWeek ? 'It was done this week.' : done ? 'It is done.' : 'It is a date to meet, and it is not done yet.' };
  }
  if (againstTheAim && typeof t.target === 'number') {
    /* The limit or the aim is said once: where the sentence already gave it, it is not repeated. */
    const ofIt = says.includes(n(t.target)) ? '' : ` of ${n(t.target)}`;
    if (direction === 'LIMIT' && t.count > t.target) says += ` That is ${n(t.count - t.target)} over the limit${ofIt}.`;
    else if (direction === 'AIM' && t.count >= t.target && t.target > 0) says += ` The aim${ofIt} has been reached.`;
    else if (direction === 'RATE') {
      says += ofIt
        ? (t.count >= t.target ? ` That meets the aim${ofIt} or more.` : ` That is below the aim${ofIt} or more.`)
        : (t.count >= t.target ? ' That meets it.' : ' That is below it.');
    }
  }
  return { figure: n(t.count), of, says };
}

/** Whether the target moved this week, for "What changed". */
export const movedThisWeek = (t: AWeeksTarget) => t.from != null && t.from !== t.count;

/* ------------------------------------------------------------------------------------------------
 * WHAT THIS WEEK SHOWS, ACROSS THE TEAM
 * ---------------------------------------------------------------------------------------------- */

const andList = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/** "Green Mart came up in what Participant A and Participant B said this week." Labels, named when served. */
export function whatCameUpAcrossTheTeam(shared: { name: string; who: string[] }[]): string[] {
  return shared.slice(0, 3).map((s) =>
    s.who.length > 2
      ? `${s.name} came up in what ${s.who.length} people said this week, ${andList(s.who)}.`
      : `${s.name} came up in what ${andList(s.who)} said this week.`,
  );
}

/* ------------------------------------------------------------------------------------------------
 * WHAT PEOPLE SAID, AND WHAT THE PROOF SHOWS
 * ---------------------------------------------------------------------------------------------- */

/** Totals only: a count of things said, never a proportion of one person shown to somebody else. */
export function whatWasSaidAndWhatTheProofShows(c: Omit<AWeeksCount, 'participantId'>, yours: boolean): string | null {
  if (c.said <= 0) return null;
  const parts: string[] = [];
  parts.push(yours
    ? `This week, you said ${c.said} ${c.said === 1 ? 'thing' : 'things'} in your check-ins.`
    : `This week, people said ${c.said} ${c.said === 1 ? 'thing' : 'things'} in their check-ins.`);
  if (c.documented === 0) parts.push(c.said === 1 ? 'It has no photo or document behind it yet.' : 'None of them has a photo or document behind it yet.');
  else if (c.documented === c.said) parts.push(c.said === 1 ? 'It has a photo or document behind it.' : 'All of them have a photo or document behind them.');
  else parts.push(`${c.documented} of them ${c.documented === 1 ? 'has' : 'have'} a photo or document behind ${c.documented === 1 ? 'it' : 'them'}.`);
  const est = c.estimated;
  const mem = c.fromMemory;
  if (est || mem) {
    const e = est ? `${est} ${est === 1 ? 'number was' : 'numbers were'} given as an estimate` : '';
    const m = mem ? `${mem} ${mem === 1 ? 'number was' : 'numbers were'} given from memory with nothing attached` : '';
    const both = e && m ? `${e}, and ${m}` : e || m;
    parts.push(`${both.charAt(0).toUpperCase()}${both.slice(1)}, so ${est + mem === 1 ? 'it cannot' : 'they cannot'} be checked yet.`);
  }
  return parts.join(' ');
}

/* ------------------------------------------------------------------------------------------------
 * WHAT CHANGED
 * ---------------------------------------------------------------------------------------------- */

export interface WhatChanged {
  moved: string[];
  dropped: string[];
  /** How somebody changed the way they work this week, as the kit's "Adapted" (quality pass, 18 October, W-6). Only where there is one. */
  adapted?: string[];
  result: string[];
}

export const NOTHING_MOVED = 'Nothing was marked as done this week yet.';
export const NOTHING_DROPPED = 'Nothing was dropped this week.';
export const NO_RESULT = 'No number was recorded as moving this week.';

/** Who did it, by label, or "You" for the reader. */
export function aCommitmentThatSettled(c: AWeeksCommitment, who: string): string | null {
  const isYou = who === 'You';
  if (c.status === 'DONE') {
    /*
     * DONE ON THEIR WORD IS THEIR CLAIM (decision 12; decision 138 point 1; night quality run 1, problem 3). The letter said
     * "Collins Odhiambo committed to do ten kits, and it is now done." on his "I did eleven", with no code, before he said
     * "maybe four or five". Only proof or the colleague who received it makes it done in our voice.
     */
    if (!c.shown) {
      const theySay = isYou ? 'you say' : 'says';
      return c.clause
        ? `${who} committed to ${c.clause}, and ${theySay} it is done. Nothing has been shown to back it yet.`
        : `${isYou ? 'You say one of your commitments' : `${who} says one of their commitments`} is done. Nothing has been shown to back it yet.`;
    }
    return c.clause ? `${who} committed to ${c.clause}, and it is now done.` : `${isYou ? 'One of your commitments' : `One of ${who}'s commitments`} is now done.`;
  }
  if (c.status === 'DROPPED') {
    /* Said as every reader of a promise called off says it, the board and Ask (retest 24, D-12-R23-04): nobody failed it. */
    return c.clause ? `${who} committed to ${c.clause}, and it was called off.` : `${isYou ? 'One of your commitments' : `One of ${who}'s commitments`} was called off.`;
  }
  if (c.status === 'NOT_DONE') {
    return c.clause ? `${who} committed to ${c.clause}, and it was not done.` : `${isYou ? 'One of your commitments' : `One of ${who}'s commitments`} was not done.`;
  }
  return null;
}


/**
 * "Participant A is no longer waiting on Participant B for the price list." where the wait was on a thing outside the
 * check-in or is confirmed by the colleague's own promise.
 *
 * A WAIT ON A COLLEAGUE ONLY THE SPEAKER CLAIMS (decision 137, change 4; night quality run 1, problem 2). The letter said
 * "Hassan Mwenda is no longer waiting on Amina Otieno for the stock from Kisumu.", his word as a fact about Amina, while her
 * own record said she sent what he ordered. It now reads as his account, with the note beside it, and her own words set
 * beside his where the record holds them.
 */
export function aHandoffThatCleared(d: AWeeksHandoff, who: string, onWhom: string | null): string {
  const what = inASentence(d.what);
  const forWhat = /^(whether|how|what|which|who|when|where|if)\b/i.test(what) ? `for a decision on ${what}` : `for ${what}`;
  if (d.onParticipantId && d.confirmed !== true) {
    const on = onWhom ?? 'a colleague';
    const note = (d.note ?? '').trim();
    const theirs = (d.theirSide ?? '').trim().replace(/[.\s]+$/, '');
    const theySaid = theirs ? ` ${on.charAt(0).toUpperCase()}${on.slice(1)} said, "${theirs}."` : '';
    return `${who} said the work was waiting on ${on} ${forWhat}, and it is no longer waiting.${note ? ` ${note}` : ''}${theySaid}`;
  }
  /* Where the wait's "on" is the thing itself, nobody else is named: "Juma Test is no longer waiting on the price list for the price
     list." was read on Today (page audit, 24 November, row 12). It is "no longer waiting for the price list". */
  const onSomebodyElse = onWhom && inASentence(onWhom).toLowerCase() !== what.toLowerCase() ? onWhom : null;
  return `${who} ${who === 'You' ? 'are' : 'is'} no longer waiting${onSomebodyElse ? ` on ${onSomebodyElse}` : ''} ${forWhat}.`;
}

/**
 * THE COLLEAGUE'S SIDE OF A WAIT, from their own record: the latest thing they said they did that names the speaker
 * ("I sent Hassan exactly what he ordered on Monday ..."). Their words as kept, without the extraction's own notes. Null
 * when none names the speaker: a line about something else is never set beside the claim.
 */
export function theirSideOfIt(speakerNames: string[], lines: { text: string; type: string; createdAt?: Date | string | null }[]): string | null {
  const names = speakerNames.map((n) => (n ?? '').trim()).filter((n) => n.length >= 2);
  if (!names.length) return null;
  const naming = new RegExp(`\\b(${names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`, 'i');
  const theirs = (lines ?? [])
    .filter((l) => String(l.type) === 'PROGRESS')
    .map((l) => ({ ...l, text: String(l.text ?? '').replace(/\s*\[[^\]]*\]\s*/g, ' ').replace(/\s+/g, ' ').trim() }))
    .filter((l) => l.text && naming.test(l.text))
    .sort((a, b) => new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime());
  return theirs[0]?.text ?? null;
}

/* ------------------------------------------------------------------------------------------------
 * FOR YOU TO DO NEXT WEEK
 * ---------------------------------------------------------------------------------------------- */

export interface AThingToDo {
  do: string;
  why: string;
  /** "This comes from a blocker.", as the prototype says it. */
  comesFrom: string;
  /** The records it is about, where it is about one on record (AThingForTheLead.aboutIds). */
  aboutIds?: string[];
}

/*
 * As every weekly report's picture says it (screen match, 16 October): "This comes from a blocker." for a wait raised this
 * week, "This comes from a blocker that keeps coming back." for one still open from before the week began, "From a
 * pattern" for something that kept happening, "Decision needed" for something the lead wrote down to decide, and "From
 * your commitments" for what the reader said they would do (programme-, founder-, support-, eng- and ops-weekly-report).
 */
export const COMES_FROM: Record<WhereItComesFrom | 'what you said you would do', string> = {
  'a blocker': 'This comes from a blocker.',
  'a blocker that keeps coming back': 'This comes from a blocker that keeps coming back.',
  'a disagreement': 'This comes from a disagreement in the team.',
  /* Open without a disagreement (L8): a target nobody has taken on is not a disagreement in the team. */
  'something still open': 'This is still open, and nobody has disagreed about it.',
  'something that kept happening': 'From a pattern',
  'the plan': 'This comes from the plan.',
  'your own notes': 'Decision needed',
  'what you said you would do': 'From your commitments',
};

/** A wait still open from before the week began has come back week after week, and is told as one. */
export function aBlockerFromBeforeTheWeek(from: WhereItComesFrom, raisedAt: Date | string | null | undefined, weekStart: Date): WhereItComesFrom {
  if (from !== 'a blocker' || !raisedAt) return from;
  return new Date(raisedAt).getTime() < weekStart.getTime() ? 'a blocker that keeps coming back' : from;
}

/** Where one of Today's "what only the lead can settle" items comes from, read off its id. */
export function whereItComesFrom(id: string): WhereItComesFrom {
  if (id.startsWith('handoff-')) return 'a blocker';
  if (id.startsWith('difference-')) return 'a disagreement';
  if (id.startsWith('still-open-')) return 'something still open';
  if (id.startsWith('pattern-talk-')) return 'something that kept happening';
  if (id.startsWith('note-')) return 'your own notes';
  return 'the plan';
}

export function forTheLeadToDo(t: AThingForTheLead): AThingToDo {
  /* A note written as a question ("Whether to hire a second driver") is something to decide. */
  const d = (t.do ?? '').trim();
  const doIt = /^(whether|how|what|which|who|when|where|if)\b/i.test(d) ? `Decide ${d.charAt(0).toLowerCase()}${d.slice(1)}` : d;
  return { do: doIt, why: [t.why, t.changes].filter(Boolean).join(' '), comesFrom: COMES_FROM[t.from], ...(t.aboutIds?.length ? { aboutIds: t.aboutIds } : {}) };
}

/** A person's own open commitment from this week, as something for them to do next week. */
export function yourOwnToDo(c: AWeeksCommitment): AThingToDo | null {
  if (!c.clause) return null;
  return {
    do: `${c.clause.charAt(0).toUpperCase()}${c.clause.slice(1)}.`,
    why: 'You said this week that you would do this, and it is still open.',
    comesFrom: COMES_FROM['what you said you would do'],
  };
}

export const ourVoice = inOurVoice;

/**
 * THE WEEK AS IT READ BEFORE RELEASE 1'S SALES BOARD (release-one-sales-board), for an organisation that has it switched off:
 * no week's deals, and each target at the count read from what was said. Pure; the stored week is never changed.
 */
export function asTheWeekReadBeforeReleaseOne<F extends { sales?: unknown; targets?: AWeeksTarget[] } | null | undefined>(facts: F): F {
  if (!facts) return facts;
  const { sales: _sales, ...rest } = facts as any;
  void _sales;
  return {
    ...rest,
    targets: ((facts as any).targets ?? []).map((t: AWeeksTarget) => {
      const { fromTheDeals: _f, setByTheLead: _l, setOnTheBoard: _b, countSaid, ...kept } = t;
      void _f; void _l; void _b;
      return { ...kept, count: typeof countSaid === 'number' ? countSaid : t.count };
    }),
  } as F;
}
