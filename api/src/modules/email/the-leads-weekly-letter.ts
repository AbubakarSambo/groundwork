import { aNumber as theNumberBlock, b, button, circles, headline, rows, say, sayAll, section, type AWrittenEmail } from './the-email-parts';
import type { DeliveryContext } from './delivery.service';
import { theOrganisationsZone, inTheOrganisationsDay } from '../../common/the-organisations-own-day';
import { whatEachPersonSent } from '../board/did-they-say-anything';
import { theSessionAndItsCount } from '../grounds/this-sessions-count';
import { inTheTeamsNumbering } from '../board/which-round-is-open';
import { theSessionClock } from '../board/one-count-for-the-sessions';
import { whenACheckInBegan } from '../grounds/a-round-that-could-be-answered';
import { whenTheseOrganisationsPaused, thePausesThatAreOver } from '../billing/the-trial-grace';
import { rebuildThePersonsRecords } from '../board/the-persons-record-store';
import { theFeeNotesThatFellDueOnAnEvent } from '../board/a-fee-note-that-fell-due-said-to-the-lead';
import { NOT_A_QUIET_CLOSE, theyHaveReplied } from '../grounds/an-answer-includes-a-refusal';
import { CheckInStatus, GroundStatus } from '@prisma/client';
import { owesThisSession } from '../grounds/the-lead-checks-in-when-they-choose';
import { theConfirmedWaits, whatTheyTriedInFull } from '../grounds/a-wait-is-the-speakers-account';
import { theReleaseOneSalesBoardIsOnFor } from '../board/release-one-sales-board';
import { nameToCall, aNameToList } from '../engagement/a-name-to-call-them';
import { withoutRepeats, saysTheSame } from '../engagement/a-sentence-said-twice';
import { isNotLetInYet, withWhoIsNotLetInMarked } from '../grounds/who-an-admin-did-not-let-in';
import { whoHasNotJoinedYet, WHAT_SAYS_SOMEBODY_JOINED } from '../grounds/invited-not-joined-yet';
import { A_GROUND_NO_MESSAGE_IS_ABOUT } from '../grounds/a-ground-that-has-ended';
import { everyRowAPageAtATime } from '../whatsapp/every-row-a-page-at-a-time';
import { whoWasReallyRemindedToCheckIn } from './a-reminder-really-sent';

import { WHERE_A_GROUND_IS_THE_ANCHORS, WHERE_A_GROUND_IS_NOT_THE_ANCHORS } from '../conversation/the-anchor-weekly-check-in';
import { theNextCheckInFor, theSuggestionSaid } from '../engagement/the-next-check-in-from-what-happened';
import { everyLineTheFinalCheckPasses } from '../conversation/the-final-check';
import { whatTheRecordHolds } from '../conversation/what-the-record-holds';
import { theSameThingInOtherWords } from '../board/reads';
import { theirClosedSessions } from '../grounds/missed-check-ins';
import { leaveOfThePeopleOn, type Stretch } from '../suites/who-is-away';
import { theDirectMorningFor, theStoredRecords } from '../engagement/the-direct-morning';
import { whatMovedWithProof, whoNeedsYouThisWeek, type AKindOfCheckIn } from '../board/what-the-lead-reads-about-each-person';
import { isASalesKind, oneOfTheKinds } from '../board/the-kind-of-work';
import { theCollectionsTypeFor } from '../board/the-collections-record';
import { theRisksAsThisReaderReadsThem } from '../board/the-risk-writer';
import { theAccountOf, type AWaitInTheAccount } from '../account/the-account';
import type { Need } from '../grounds/what-needs-you';
import { inThisRunsOrganisation } from '../../common/at-each-organisations-own-hour';

/**
 * THE LEAD'S WEEKLY LETTER (docs/anchor-scenario-plan.md, piece 29; the prototype's "one weekly letter",
 * C1/every-email-and-message; docs/anchor-scenario.md, section 23: "Email can carry the fuller weekly
 * summary").
 *
 * Friday afternoon, short, and only what is the lead's. For each check-in the lead started from the
 * anchor link, it says what her report found, what is at risk, and who did not check in, by the first
 * names her morning WhatsApp already uses (theWeekInSentences). Its subject still says the week's two
 * facts (theSubjectFor, decision 109 item 3). What it says is only what she already reads in her own
 * check-in: her report's findings and its risks (below). It never holds anything from Ask Groundwork, and no one person's load across check-ins:
 * each check-in is counted on its own and never added to another.
 *
 * The weekly WhatsApp insight is not this: it waits on Needs Hafsah, item 2.
 *
 * FIRST, WHAT THE REPORT FOUND AND WHAT IS AT RISK (Halden round 3, group 15; R12). Ebele's weekly email was counts and nothing else: who
 * checked in, how many things were done. Each check-in's part now opens with the first findings of its report, as she reads the report
 * herself (served through the one wrapper that puts names in), and the risks open on it, from the risk writer's one store, said for her.
 * Who did not check in follows them, and no other count. A risk open on a check-in is reason enough to write, even in a week nobody
 * checked in.
 */

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const aNumber = (n: number) => (n <= 10 ? NUMBERS[n] : String(n));
/**
 * ONE FORM FOR THE COUNTS OF ONE SENTENCE (Drop Access run 1, item 20). The subject read "Ten things people said they would do were done; 14
 * handoffs are still waiting": words and digits in one sentence. Every count in it is said in words when all are ten or fewer, else in digits.
 */
export function theCountsOf(...counts: number[]): (n: number) => string {
  return counts.some((n) => n > 10) ? (n: number) => String(n) : aNumber;
}
/** The same, where Release 1's switch is on for the check-in's organisation; off, each count is said as before (release-one-sales-board). */
const countsFor = (releaseOne: boolean | undefined, ...counts: number[]): ((n: number) => string) => (releaseOne ? theCountsOf(...counts) : aNumber);
const capital = (s: string) => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;
const listed = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

export const THE_SUBJECT = "Your team's week";

/** One check-in's week, counted. */
export interface AWeekInOneCheckIn {
  groundId: string;
  label: string;
  /** People who can answer: not managing only, and let in. */
  ofHowMany: number;
  checkedIn: number;
  /** First names of those who did not check in and said nothing in this session; the lead herself is 'you'. */
  notYet: string[];
  /**
   * First names of those who have started and not finished: they said something in their session and it is still open (the one rule,
   * whoSaid in grounds/this-sessions-count.ts). Never "did not check in" (Msingi round 8, R8-7).
   */
  started?: string[];
  /** People who said what they will do next this week. */
  saidWhatNext: number;
  /** Things people said they would do that were settled as done this week. */
  done: number;
  /** Handoffs still waiting on someone. */
  waiting: number;
  /** Who settled things this week, and how many each. The lead herself is 'you'. Names only for people who can answer. */
  closedBy?: { name: string; count: number }[];
  /** Who can answer, and who checked in, by a stable id for the person (their account, else their place here), so a person in two check-ins is one person. */
  answerableIds?: string[];
  checkedInIds?: string[];
  /** Whom open handoffs wait on inside this check-in, and how many each. The lead herself is 'you'. */
  waitingOn?: { name: string; count: number }[];
  /**
   * WAITS ON A COLLEAGUE THAT COLLEAGUE HAS NOT CONFIRMED (decision 137; change 4), each as the speaker's account with the note beside it:
   * "Kevin Odhiambo says the work is waiting on Fatuma Bello for the final prices.", with what Kevin said he tried, where he said anything. Never
   * counted in `waitingOn`, so the subject never names the colleague as the one the handoffs wait on.
   */
  claims?: string[];
  /**
   * THE REST OF THE SPEC'S WEEKLY LETTER (engagement spec section 24), for a check-in of any kind. Each is absent when it has nothing to say, and a letter built
   * without them is the letter it always was.
   *
   * What moved this week, in the sentences of the lead's own weekly report (served to her by the wrapper that swaps names in), at most three.
   */
  moved?: string[];
  /** What to do this week, from the same report's "for you to do next week" (what only the lead can settle), at most three. */
  toDo?: { do: string; why: string; aboutIds?: string[] }[];
  /**
   * People who did not check in and were really sent a reminder to check in this week by Groundwork: the record of messages holds one to their
   * address in the week (a-reminder-really-sent.ts), and this check-in's own row was stamped. The stamp alone is not enough, because the "your
   * report is ready" mail stamps it too (final evaluation, profile 1).
   */
  reminded?: string[];
  /** One real next check-in, said in a sentence, only where it is a different one and the record gives a reason. */
  next?: string | null;
  /**
   * THE CHECK-INS MADE, NOT ONLY THE PEOPLE (Drop Access run 1, item 17). "This week, all four people checked in." went to Grace in a week
   * Joseph missed two of his five. Of the sessions that closed in the week for the people who owe one (never the lead's own, which are hers
   * to choose), how many were answered, and who missed which. Absent where the caller did not count them.
   */
  checkInsDue?: number;
  checkInsMade?: number;
  missedBy?: { name: string; missed: number; of: number }[];
  /** Release 1's sales board is on for the check-in's organisation: counts in one form, one decision said once, what was tried in full. Never said. */
  releaseOne?: boolean;
  /**
   * WHAT THE LEAD READS ABOUT THE WEEK FROM THE RECORD (Groundwork does the managing, part 2), only where the organisation's direct morning is
   * on (theWeekForTheLead). Each is absent when it has nothing to say, and a letter built without them is the letter it always was.
   *
   * The target in one line, as her morning summary and her board say it: "75 of 120 sold, 47 paid, 45 short, and the open deals cover 40."
   */
  theTarget?: string | null;
  /** What moved this week with proof: what each person said, in their words and with the day, and what on file shows it. */
  movedWithProof?: string[];
  /** Who needs her, with the evidence: the person Groundwork could not move, then their lines with the days. */
  needsYou?: { says: string; evidence: string[] }[];
  /** The first findings of the check-in's report, as she is served it, at most two (R12). */
  findings?: string[];
  /** The risks open on the check-in, each in full sentences for her, the earliest latest useful day first, at most three (R12). */
  risks?: string[];
}

const aName = (n: string) => n;

/** "Four things people said they would do were done, all by Abigail." Named only when ONE person closed ALL of them. */
function theDoneSentence(w: AWeekInOneCheckIn, said: (n: number) => string = aNumber): string | null {
  if (w.done <= 0) return null;
  const base = `${capital(said(w.done))} ${w.done === 1 ? 'thing people said they would do was' : 'things people said they would do were'} done`;
  const one = w.closedBy?.length === 1 && w.closedBy[0].count === w.done ? aName(w.closedBy[0].name) : null;
  return one ? `${base}, ${w.done === 1 ? 'by' : w.done === 2 ? 'both by' : 'all by'} ${one}` : base;
}

/**
 * "People are still waiting on James for two things." Named only when ALL of them wait on one person. In plain words, never "handoffs"
 * (release test, 22 November 2026: "Four handoffs are still waiting" in a subject is work jargon).
 */
function theWaitingSentence(w: AWeekInOneCheckIn, said: (n: number) => string = aNumber): string | null {
  if (w.waiting <= 0) return null;
  const one = w.waitingOn?.length === 1 && w.waitingOn[0].count === w.waiting ? w.waitingOn[0].name : null;
  const what = `${said(w.waiting)} ${w.waiting === 1 ? 'thing' : 'things'}`;
  return one ? `People are still waiting on ${one} for ${what}` : `People are still waiting on ${what}`;
}

const lowerFirst = (s: string) => `${s.charAt(0).toLowerCase()}${s.slice(1)}`;

/**
 * THE SUBJECT SAYS WHAT HAPPENED (decision 109 item 3; spec section 13). Names, to the lead only, as facts and never as comparisons:
 * "Four things people said they would do were done, all by Abigail; two handoffs are still waiting, both on James". A person is named only when the
 * fact is wholly about them (they closed all of them; all of them wait on them), so a name never reads as the best or worst of several. Nobody is
 * called ahead or behind. The body says the same two facts in the same words.
 */
/** The two facts of a week as one phrase, or null where neither holds. Used by the weekly letter and by the report-ready notice to the lead. */
export function theFactsOfTheWeek(w: AWeekInOneCheckIn): string | null {
  /* One sentence: its two counts in one form (item 20). */
  const said = countsFor(w.releaseOne, w.done, w.waiting);
  const facts = [theDoneSentence(w, said), theWaitingSentence(w, said)].filter((x): x is string => !!x);
  return facts.length ? facts.map((f, i) => (i ? lowerFirst(f) : f)).join('; ') : null;
}

export function theSubjectFor(weeks: AWeekInOneCheckIn[]): string {
  const counted = weeks.filter((w) => w.ofHowMany > 0);
  if (counted.length !== 1) {
    /* A person who is in two of her check-ins is one person, counted once. */
    const answerable = new Set(counted.flatMap((w) => w.answerableIds ?? []));
    const checkedIn = new Set(counted.flatMap((w) => w.checkedInIds ?? []));
    const of = answerable.size || counted.reduce((n, w) => n + w.ofHowMany, 0);
    const done = checkedIn.size || counted.reduce((n, w) => n + w.checkedIn, 0);
    const n = countsFor(counted.some((w) => w.releaseOne), done, of, counted.length);
    return done > 0 ? `This week, ${n(done)} of ${n(of)} people checked in across your ${n(counted.length)} check-ins` : THE_SUBJECT;
  }
  const w = counted[0];
  const said = countsFor(w.releaseOne, w.done, w.waiting);
  const facts = [theDoneSentence(w, said), theWaitingSentence(w, said)].filter((x): x is string => !!x);
  if (facts.length) return facts.map((f, i) => (i ? lowerFirst(f) : f)).join('; ');
  const n = countsFor(w.releaseOne, w.checkedIn, w.ofHowMany);
  return w.checkedIn > 0 ? `This week, ${n(w.checkedIn)} of ${n(w.ofHowMany)} people checked in` : THE_SUBJECT;
}

/**
 * WHO DID NOT CHECK IN, AND NO OTHER COUNT (Halden round 3, group 15 review; R12). The letter carries the report's first findings and the
 * open risks, and after them only who did not check in: a fact about named people, in one plain sentence. "Two of three people checked in",
 * "Two people said what they will do next" and "One thing people said they would do was done" are gone from the body; the report's findings
 * say what was done, in full sentences. Who missed which of their check-ins (item 17) and who did not check in at all are said together.
 */
export function theWeekInSentences(w: AWeekInOneCheckIn): string[] {
  if (w.checkedIn <= 0 && !(w.started ?? []).length) return ['Nobody has checked in this week.'];
  const parts: string[] = [];
  if (w.notYet.length) {
    /* Somebody with no name is counted with the others, never listed as "Someone". */
    const named = w.notYet.filter(aNameToList).slice(0, w.notYet.length > 3 ? 2 : 3);
    const others = w.notYet.length - named.length;
    const who = !named.length
      ? (others === 1 ? 'someone' : `${aNumber(others)} people`)
      : listed(others > 0 ? [...named, others === 1 ? 'one other person' : `${aNumber(others)} others`] : named);
    parts.push(`${who} did not check in`);
  }
  const started = (w.started ?? []).filter(aNameToList);
  if (started.length) parts.push(`${listed(started)} ${started.length === 1 && started[0] !== 'you' ? 'has' : 'have'} started and not finished yet`);
  const someMissed = (w.checkInsDue ?? 0) > 0 && (w.checkInsMade ?? 0) < (w.checkInsDue ?? 0);
  if (someMissed) {
    /* Somebody who did not check in at all is said once, above, not again with a count. */
    for (const m of (w.missedBy ?? []).filter((x) => aNameToList(x.name) && x.missed > 0 && !w.notYet.includes(x.name)).slice(0, 3)) {
      const each = theCountsOf(m.missed, m.of);
      parts.push(`${m.name} missed ${each(m.missed)} of ${each(m.of)} check-ins`);
    }
  }
  return parts.length ? [`${capital(listed(parts))} this week.`] : [];
}

export interface TheLetter {
  linkPath: 'board' | 'grounds';
  /** The one check-in the link opens, when there is one. */
  groundId: string | null;
  mail(link: string): AWrittenEmail;
}

/** Something happened this week that a lead would want to read: somebody checked in, or something was settled. */
/* A lead alone in her own check-in has no team to write to about. */
export const somethingUsefulHappened = (w: AWeekInOneCheckIn): boolean => w.ofHowMany >= 2 && (w.checkedIn > 0 || w.done > 0 || (w.moved?.length ?? 0) > 0 || (w.risks?.length ?? 0) > 0);

/** At most two findings and three risks, each a sentence. */
export function theFindingsAndTheRisksOf(w: Pick<AWeekInOneCheckIn, 'findings' | 'risks'>): { findings: string[]; risks: string[] } {
  const clean = (xs: string[] | undefined, most: number) => (xs ?? []).map((x) => String(x ?? '').trim()).filter(Boolean).slice(0, most);
  return { findings: clean(w.findings, 2), risks: clean(w.risks, 3) };
}

/** What the report found and what is at risk, first in each check-in's part (R12). Nothing where the report and the risks hold nothing. */
export function whatTheReportFoundAndWhatIsAtRisk(w: Pick<AWeekInOneCheckIn, 'findings' | 'risks'>): string[] {
  const out: string[] = [];
  const { findings, risks } = theFindingsAndTheRisksOf(w);
  if (findings.length) out.push(`Here is what the report found. ${findings.join(' ')}`);
  for (const [i, r] of risks.entries()) out.push(`${i === 0 ? (risks.length === 1 ? 'Here is what is at risk. ' : 'Here is what is at risk, the most urgent first. ') : ''}${r}`);
  return out;
}

/** The sentences after the week's counts, for one check-in: what moved, what Groundwork is already doing, what to do, and what to start next. */
export function theRestOfTheWeekIn(w: AWeekInOneCheckIn, roomForToDo: number): string[] {
  const out: string[] = [];
  /* The record's own parts first, where the direct morning is on: the target, what moved with proof, and who needs her. */
  if (w.theTarget) out.push(`Here is where the target stands. ${w.theTarget}`);
  /* The newest four: it is oldest first, and the first four dropped Friday's balance from Savannah Cafe (release test fixes, 22 November). */
  const proved = (w.movedWithProof ?? []).slice(-4);
  if (proved.length) out.push(`Here is what moved this week, with what shows it. ${proved.join(' ')}`);
  for (const [i, n] of (w.needsYou ?? []).slice(0, 3).entries()) out.push(`${i === 0 ? 'Here is who needs you. ' : ''}${n.says}${n.evidence.length ? ` ${n.evidence.join(' ')}` : ''}`);
  const moved = withoutRepeats(w.moved ?? []).slice(0, 3);
  if (moved.length) out.push(`Here is what moved this week. ${moved.join(' ')}`);
  const reminded = (w.reminded ?? []).filter(aNameToList).filter((n) => w.notYet.includes(n));
  if (reminded.length) out.push(`I have already sent reminders to ${listed(reminded)} this week.`);
  /* A thing to do that only says again what moved is not said a second time (a-sentence-said-twice.ts). */
  const todo = (w.toDo ?? []).filter((t) => !moved.some((m) => saysTheSame(m, `${t.do} ${t.why ?? ''}`))).slice(0, Math.max(0, roomForToDo));
  if (todo.length) {
    out.push('Here is what needs you this week.');
    /* Each thing to do is a sentence of its own, before its reason (messages test, 19 October, finding 5: "... or a signed order Kevin Omondi counted ..."). */
    const asASentence = (x: string) => (/[.!?]["\u201d]?$/.test(x.trim()) ? x.trim() : `${x.trim()}.`);
    for (const t of todo) out.push(`${asASentence(t.do)}${t.why?.trim() ? ` ${asASentence(t.why)}` : ''}`);
  }
  if (w.next) out.push(`Here is something worth doing next. ${w.next}`);
  return out;
}

/**
 * The whole letter. Null when no check-in has anybody who can answer, so there is nothing to say.
 * `onlyWhenSomethingHappened`: a quiet week is not written about (spec section 26, "if nothing useful happened, send nothing"). It is on for every check-in
 * that is not the anchor's; the anchor's letter keeps saying "Nobody has checked in this week."
 */
export function theLeadsLetter(weeks: AWeekInOneCheckIn[], opts: { onlyWhenSomethingHappened?: boolean } = {}): TheLetter | null {
  const counted = weeks.filter((w) => w.ofHowMany > 0).filter((w) => !opts.onlyWhenSomethingHappened || somethingUsefulHappened(w));
  if (!counted.length) return null;
  /* Three things to do at most, over the whole letter (spec section 24). */
  let room = 3;
  /* One next check-in in the whole letter: the same suggestion under two check-ins is the same advice twice. */
  let nextAlreadyShown = false;
  const parts = counted.map((w) => {
    const { findings, risks } = theFindingsAndTheRisksOf(w);
    /* What moved: with proof where the record holds it, otherwise in the report's words. The newest four. */
    const moved = [...(w.movedWithProof ?? []).slice(-4), ...withoutRepeats(w.moved ?? []).slice(0, 3)];
    /* ONE DECISION ONCE (Drop Access run 1, item 19): two that are the same thing in other words are said once, and one that only says
       again what moved is not said. */
    const toDo = (w.toDo ?? []).filter((x, i, all) => (!w.releaseOne || !all.slice(0, i).some((u) => theSameThingInOtherWords(u.do, x.do))) && !moved.some((m) => saysTheSame(m, `${x.do} ${x.why ?? ''}`)));
    const claims = (w.claims ?? []).filter((c) => !w.releaseOne || !toDo.some((x) => theSameThingInOtherWords(c.replace(/^.*? the work is waiting on \S+ for /, '').replace(/\..*$/, ''), x.do)));
    const needs = [
      ...(w.needsYou ?? []).map((n) => ({ title: n.says.trim().replace(/\.+$/, ''), line: n.evidence.join(' ') || null })),
      ...toDo.map((x) => ({ title: x.do.trim().replace(/\.+$/, ''), line: x.why?.trim() || null })),
    ].slice(0, room);
    room -= needs.length;
    const next = nextAlreadyShown ? null : w.next ?? null;
    if (next) nextAlreadyShown = true;
    const reminded = (w.reminded ?? []).filter(aNameToList).filter((n) => w.notYet.includes(n));
    const theLast = [...(w.theTarget ? [w.theTarget] : []), ...theWeekInSentences(w), ...(reminded.length ? [`I’ve already reminded ${listed(reminded)} this week.`] : [])];
    return (counted.length > 1 ? say(b(w.label), 22) : '')
      + (w.checkedIn || counted.length > 1 ? theNumberBlock({ colour: w.checkedIn >= w.ofHowMany ? 'green' : 'amber', n: w.checkedIn, after: `of ${w.ofHowMany} checked in`, picture: circles(w.checkedIn, w.ofHowMany) }) : '')
      + sayAll(...theLast)
      + (findings.length ? section('The report found') + sayAll(...findings) : '')
      + (moved.length ? section('What moved') + sayAll(...moved) : '')
      + (risks.length ? section('What could go wrong') + sayAll(...risks) : '')
      + (claims.length || needs.length ? section('Needs you') + rows(needs) + sayAll(...claims) : '')
      + (next ? section('A good next step') + say(next) : '');
  });
  const answerable = new Set(counted.flatMap((w) => w.answerableIds ?? [])).size || counted.reduce((n, w) => n + w.ofHowMany, 0);
  const checkedIn = new Set(counted.flatMap((w) => w.checkedInIds ?? [])).size || counted.reduce((n, w) => n + w.checkedIn, 0);
  const settled = counted.reduce((n, w) => n + w.done, 0), waiting = counted.reduce((n, w) => n + w.waiting, 0);
  const also = waiting ? `, ${waiting} ${waiting === 1 ? 'thing' : 'things'} still waiting` : settled ? `, ${settled} ${settled === 1 ? 'thing' : 'things'} done` : '';
  return {
    linkPath: counted.length === 1 ? 'board' : 'grounds',
    groundId: counted.length === 1 ? counted[0].groundId : null,
    mail: (link) => ({ subject: `Your team’s week: ${checkedIn} of ${answerable} checked in${also}`, html: headline('Your team’s week') + parts.join('') + button(link, 'See the week') }),
  };
}

/**
 * THE LETTER'S GENERATED PARTS GO THROUGH THE FINAL CHECK (Hafsah, 12 October). What moved and what to do are the report's sentences, which
 * the model wrote: "Collins Odhiambo committed to do ten kits, and it is now done." went out with nothing shown (quality run 1). A sentence
 * holding a number, status, date, name or credit the record does not hold is taken out; a thing to do left with nothing goes. The counts
 * above them are the code's own and are not read. A lookup that fails sends the words as they were.
 */
export async function theReportsWordsHeldToTheRecord<R extends { moved: string[]; toDo: { do: string; why: string }[] }>(prisma: any, groundId: string, report: R | null): Promise<R | null> {
  if (!report) return report;
  try {
    const value = { moved: report.moved, toDo: report.toDo };
    const held = await whatTheRecordHolds(prisma, { groundId, value });
    const checked = everyLineTheFinalCheckPasses(value, held, { where: `the weekly letter for ground ${groundId}` });
    return { ...report, moved: checked.value.moved, toDo: (checked.value.toDo ?? []).filter((t: any) => String(t?.do ?? '').trim()) };
  } catch {
    return report;
  }
}

/**
 * THE WEEK FOR THE LEAD, FROM THE RECORD (Groundwork does the managing, part 2; Hafsah, 21 October 2026), for the lead who runs the check-in
 * and only where her organisation's direct morning is on (theDirectMorningFor returns nothing otherwise). Results against the target, as her
 * morning summary and board say them; what moved this week with proof, from each person's stored record; and who needs her, with the evidence
 * (what they said against what was proved, promises, changed figures, with the days and their lines). The people's records are read only
 * where the organisation keeps judgements of a person on. Nothing is sent that was not sent before: these are sentences in the same letter.
 */
export async function theWeekForTheLead(
  prisma: any, g: { id: string; label: string; initiatorId: string }, now: Date, board?: { get(groundId: string, userId: string): Promise<any> },
): Promise<Pick<AWeekInOneCheckIn, 'theTarget' | 'movedWithProof' | 'needsYou'>> {
  const ground = await Promise.resolve(prisma.ground?.findUnique?.({ where: { id: g.id }, select: { organizationId: true, kindOfWork: true, participants: { select: { id: true, userId: true, managingOnly: true, leftAt: true, nameGiven: true, user: { select: { firstName: true, lastName: true } } } } } })).catch(() => null) as any;
  if (!ground) return {};
  /* The week passing is something new in each person's record, as each morning (the-leads-daily-nudge): read current, never stale. */
  await rebuildThePersonsRecords(prisma, g.id, now).catch(() => 0);
  const served = board ? await board.get(g.id, g.initiatorId).catch(() => null) : null;
  const morning = served ? await theDirectMorningFor(prisma, { groundId: g.id, leadUserId: g.initiatorId, board: served, now }).catch(() => null) : null;
  /* Every target line the morning says (one on a sales check-in, one per team target under Release 4). */
  const targetLines = morning?.parts.find((p) => p.key === 'target')?.lines ?? [];
  const theTarget = (served?.releaseFourTeams && !isASalesKind(oneOfTheKinds(ground.kindOfWork)) ? targetLines.map((l) => l.text).join(' ') : targetLines[0]?.text) || null;
  const team = ((ground.participants ?? []) as any[]).filter((p) => p.userId !== g.initiatorId && !p.managingOnly && !p.leftAt);
  const records = await theStoredRecords(prisma, ground.organizationId, team.map((p) => p.id), g.id);
  const people = team.map((p) => ({ name: nameToCall(p), stored: records.get(p.id) ?? null })).filter((p) => !!p.name);
  const kind: AKindOfCheckIn = isASalesKind(oneOfTheKinds(ground.kindOfWork)) ? 'sales' : (await theCollectionsTypeFor(prisma, g.id).catch(() => null)) ? 'collections' : 'matter';
  const movedWithProof = whatMovedWithProof(people, new Date(now.getTime() - WEEK), now);
  const needsYou = whoNeedsYouThisWeek(people, kind, g.label);
  return { ...(theTarget ? { theTarget } : {}), ...(movedWithProof.length ? { movedWithProof } : {}), ...(needsYou.length ? { needsYou } : {}) };
}

/**
 * The first findings of the check-in's report and its open risks, as one reader reads them: the lead by default. The report is read as they
 * open it, through the one wrapper (reports.service get, which builds nothing and asks no model, and gives somebody who does not run the
 * check-in only their own finding and never the lead's judgement); the risks from the one store, walled for that reader. The close message
 * to every person in the check-in reads the same (channels month, run 12, R12-7).
 */
export async function theFindingsAndTheRisksFor(
  prisma: any, g: { id: string; initiatorId: string }, now: Date, report?: { get(groundId: string, userId: string): Promise<any> },
  reader?: { userId: string | null; participantId: string | null; runsIt: boolean },
): Promise<Pick<AWeekInOneCheckIn, 'findings' | 'risks'>> {
  const userId = reader ? reader.userId : g.initiatorId;
  const served = report && userId ? await report.get(g.id, userId).catch(() => null) : null;
  const stored = Array.isArray(served?.findings) ? served.findings : Array.isArray(served?.report?.findings) ? served.report.findings : [];
  const findings = (stored as any[]).map((f) => String(typeof f === 'string' ? f : f?.text ?? '').trim()).filter(Boolean).slice(0, 2);
  const leadsRow: any = reader ? null : await Promise.resolve(prisma.groundParticipant?.findFirst?.({ where: { groundId: g.id, userId: g.initiatorId }, select: { id: true } })).catch(() => null);
  const who = reader ? { runsIt: reader.runsIt, participantId: reader.participantId } : { runsIt: true, participantId: leadsRow?.id ?? null };
  const risks = (await theRisksAsThisReaderReadsThem(prisma, g.id, who, now).catch(() => [])).map((r) => r.text).slice(0, 3);
  return { ...(findings.length ? { findings } : {}), ...(risks.length ? { risks } : {}) };
}

/**
 * WHAT NEEDS THE LEAD, IN THE LETTER, IS TODAY'S SHARE OF IT (Msingi round 7, R7-8). The letter of 6 November told Baraka that Kito
 * "should have the slow morning receiving screen checked", a small thing the report says the person handling it can settle, which
 * Today and the board no longer list. The letter built what is at risk and what to do from its own reads. It now reads the one list
 * Today and the board read (grounds/what-needs-you-said-once.ts), for this check-in: the risks on it under what is at risk, and
 * everything else on it under what I would do this week, in the same order and words. A thing that is not on that list is never an
 * action in the letter.
 */
export function whatNeedsYouInTheLetter(share: readonly Need[]): Partial<Pick<AWeekInOneCheckIn, 'risks'>> & Pick<AWeekInOneCheckIn, 'toDo'> {
  const said = (n: Need) => [n.title, n.detail].map((x) => String(x ?? '').trim()).filter(Boolean).join(' ');
  /* A share with no risk on it leaves the report's risks as they are (reviewer finding 11): an empty share never wipes what is at risk. */
  const risks = share.filter((n) => n.aRisk).map(said).filter(Boolean);
  return {
    ...(risks.length ? { risks } : {}),
    toDo: share.filter((n) => !n.aRisk && n.title.trim()).map((n) => ({ do: n.title.trim(), why: String(n.detail ?? '').trim() })),
  };
}

const TERMINAL: GroundStatus[] = A_GROUND_NO_MESSAGE_IS_ABOUT;
const WEEK = 7 * 86_400_000;

/**
 * Counts one check-in's last seven days. Reads nothing anybody said: only who finished, counts of
 * commitments and handoffs, and first names.
 */
export async function theWeekOf(prisma: any, g: { id: string; label: string; initiatorId: string; cadence?: string | null; organizationId?: string | null }, now: Date): Promise<AWeekInOneCheckIn> {
  const since = new Date(now.getTime() - WEEK);
  const [people, finished, account] = await Promise.all([
    prisma.groundParticipant.findMany({ where: { groundId: g.id, leftAt: null }, select: { id: true, userId: true, email: true, managingOnly: true, nameGiven: true, lastNudgedAt: true, joinedAt: true, ...WHAT_SAYS_SOMEBODY_JOINED, user: { select: { firstName: true, lastName: true } } } }).then((rows: any[]) => withWhoIsNotLetInMarked(prisma, rows ?? [], g.organizationId)),
    /* A session the clock closed with nothing said is not a check-in made (night quality run 1: "all four people checked in" with Jared missing). */
    prisma.checkIn.findMany({ where: { groundId: g.id, status: CheckInStatus.COMPLETED, completedAt: { gte: since, lte: now }, AND: [NOT_A_QUIET_CLOSE] }, select: { participantId: true } }),
    /* The promises and the waits as the check-in's account holds them (one-source plan, step 4, part 6): never a read of the letter's own. */
    theAccountOf(prisma, g.id, now),
  ]);
  const inTheWeek = (d: Date | null) => !!d && d >= since && d <= now;
  const saidNext = account.promises.filter((p) => p.participantId && inTheWeek(p.createdAt));
  /* Who settled what, and whom handoffs wait on: ids only, for the subject. Never what anybody said. */
  const doneRows = account.promises.filter((p) => p.status === 'DONE' && inTheWeek(p.settledAt));
  const done = doneRows.length;
  const waiting = account.checkIn.counts.waitsOpen;
  /* Each session that closed in the week, for everybody who owes one (item 17). Read like the missed check-ins are (missed-check-ins.ts). */
  const sessions: any[] = await Promise.resolve(prisma.checkIn?.findMany?.({
    where: { groundId: g.id, isSetup: false },
    select: { participantId: true, sessionNumber: true, status: true, isSetup: true, optional: true, closedReason: true, availableFrom: true, createdAt: true, completedAt: true, missedReason: true, turns: { where: { role: 'PERSON' }, orderBy: { createdAt: 'asc' }, take: 1, select: { id: true, createdAt: true } } },
  }) ?? []).catch(() => []);
  /* Decision 133: the lead is counted only in a week they checked in, and never listed as not yet. */
  const checkedInThisWeek = new Set((finished as any[]).map((r) => r.participantId));
  /* Invited, not joined yet: not counted and never "not yet" (decision 8 redone, night run 3). */
  const notJoined = await whoHasNotJoinedYet(prisma, people as any[]).catch(() => new Set<string>());
  /*
   * ON A WEEKLY CHECK-IN THE WEEK IS THE SESSION (Hafsah, 22 November 2026: a session is over once the next one has begun). The letter
   * counted who finished anything in the last seven days, so a late answer to last week's session and a newcomer's first one made "Five
   * of the seven people checked in this week" beside the board's "4 of 7". Here it reads the session's one count (theSessionAndItsCount),
   * the board's own. Other rhythms keep the week's count.
   */
  const weekly = String(g.cadence ?? '').toUpperCase() === 'WEEKLY';
  const sent = weekly ? await whatEachPersonSent(prisma, [g.id]).catch(() => null) : null;
  const theSession = weekly
    ? (() => {
      const c = theSessionAndItsCount({ participants: (people as any[]).map((p) => (notJoined.has(p.id) ? { ...p, notJoinedYet: true } : p)), checkIns: sessions, sent, cadence: g.cadence ?? null }, { now });
      return c.bySession[c.clock.currentSession] ?? null;
    })()
    : null;
  const counted = theSession
    ? (people as any[]).filter((p) => theSession.onTheCheckIn.includes(p.id) && (!notJoined.has(p.id) || theSession.answered.includes(p.id)))
    : (people as any[]).filter((p) => !notJoined.has(p.id) || checkedInThisWeek.has(p.id)).filter((p) => !p.managingOnly && (owesThisSession(p, people as any[]) || checkedInThisWeek.has(p.id)) && !isNotLetInYet(p));
  const countedIds = new Set(counted.map((p) => p.id));
  const finishedIds = theSession
    ? new Set(theSession.answered.filter((id) => countedIds.has(id)))
    : new Set((finished as any[]).map((r) => r.participantId).filter((id: string) => countedIds.has(id)));
  /*
   * SOMEBODY WHO SPOKE IS NEVER "DID NOT CHECK IN" (Msingi round 8, R8-7 and U-I). Baraka's letter of 20 November said "Tobi did not check in
   * this week" though Tobi had written to Groundwork on 16 November that the cold room compressor had failed. The letter read only who had
   * finished. Somebody whose session holds their words and is still open has started and not finished, by the one rule the check-in's page,
   * the board and Ask read (whoSaid, this-sessions-count.ts: an open session they have replied in).
   */
  const startedIt = (id: string) => (sessions as any[]).some((c) => !c.isSetup && c.participantId === id && c.status === 'IN_PROGRESS' && theyHaveReplied(c));
  const callThem = (p: any) => (p.userId && p.userId === g.initiatorId ? 'you' : nameToCall(p));
  const started = counted.filter((p) => !finishedIds.has(p.id) && startedIt(p.id)).map(callThem).filter((n: string) => !!n);
  const notYet = counted
    .filter((p) => !finishedIds.has(p.id) && !startedIt(p.id))
    .map((p) => (p.userId && p.userId === g.initiatorId ? 'you' : nameToCall(p)))
    .filter((n: string) => !!n)
    .sort((a: string, b: string) => (a === 'you' ? -1 : b === 'you' ? 1 : 0));
  const nameOf = (id: string) => {
    const p = counted.find((c) => c.id === id);
    if (!p) return null;
    return p.userId && p.userId === g.initiatorId ? 'you' : nameToCall(p);
  };
  const tally = (ids: string[]) => {
    const by = new Map<string, number>();
    for (const id of ids) { const n = nameOf(id); if (n) by.set(n, (by.get(n) ?? 0) + 1); }
    return [...by].map(([name, count]) => ({ name, count }));
  };
  /* Only rows that really are what was asked for: the filter is in the query, and checked again here. */
  const closedBy = tally(doneRows.flatMap((r) => (r.participantId ? [r.participantId] : [])));
  const openOnSomebody = account.waits.filter((w) => w.open && w.onParticipantId) as (AWaitInTheAccount & { onParticipantId: string })[];
  const confirmedWaits = await theConfirmedWaits(prisma, openOnSomebody.map((r) => ({ ...r, groundId: r.groundId ?? g.id })));
  const isConfirmed = (r: AWaitInTheAccount) => confirmedWaits.has(r.id);
  const waitingOn = tally(openOnSomebody.filter(isConfirmed).map((r) => r.onParticipantId));
  const releaseOne = await theReleaseOneSalesBoardIsOnFor(prisma, g.id).catch(() => false);
  /* The same wait said again in other words is one claim, with the fullest words of what was tried (items 18 and 19), where Release 1's
     switch is on; off, each claim as before. */
  const unconfirmed = openOnSomebody.filter((r) => !isConfirmed(r) && String(r.what ?? '').trim());
  const claims = (releaseOne ? (unconfirmed) : unconfirmed)
    .map((r) => {
      const from = r.fromParticipantId ? nameOf(r.fromParticipantId) : null;
      const on = nameOf(r.onParticipantId);
      if (!from || !on) return null;
      /* What they said they tried, in full and with the day, or nothing (item 18). */
      const tried = whatTheyTriedInFull(r, from === 'you' ? 'You' : from);
      return `${from === 'you' ? 'You say' : `${from} says`} the work is waiting on ${on} for ${String(r.what).trim().replace(/[.\s]+$/, '')}.${tried ? ` ${tried}` : ''}`;
    })
    .filter((x): x is string => !!x);
  /*
   * Reminders to check in that Groundwork really sent this week, to people who still have not checked in: this check-in's row was stamped in the
   * week AND the record of messages holds a reminder to check in sent to their address in the week. Never from the stamp alone: the "your report
   * is ready" mail stamps it too, and "I have already sent reminders to Brian this week" went to a lead when none was sent (final evaluation,
   * profile 1, problem 2). See a-reminder-really-sent.
   */
  const stamped = counted
    .filter((p) => !finishedIds.has(p.id) && p.userId !== g.initiatorId && p.lastNudgedAt && new Date(p.lastNudgedAt) >= since && new Date(p.lastNudgedAt) <= now);
  const reallySent = stamped.length ? await whoWasReallyRemindedToCheckIn(prisma, stamped.map((p) => p.email ?? ''), since, now) : new Set<string>();
  const reminded = stamped
    .filter((p) => reallySent.has(String(p.email ?? '').trim().toLowerCase()))
    .map((p) => nameToCall(p))
    .filter((n: string) => !!n);
  const saidNextBy = new Set((saidNext as any[]).map((r) => r.participantId).filter((id: string) => countedIds.has(id)));
  const checkInBeganAt = whenACheckInBegan(sessions as any[]);
  const pausedFrom = (await whenTheseOrganisationsPaused(prisma, [g.organizationId ?? null], now).catch(() => new Map<string, Date>())).get(g.organizationId ?? '') ?? null;
  /* Approved leave is no miss, as in every other count of misses (missed-check-ins.ts): the letter counted it as one (N48). */
  const leave = await leaveOfThePeopleOn(prisma, [g.id]).catch(() => new Map<string, Stretch[]>());
  const pausesOver = (await thePausesThatAreOver(prisma, [g.organizationId ?? null])).get(g.organizationId ?? '') ?? null;
  /* Every session in the team's numbering and against the check-in's own clock (theSessionClock over everybody counted), never one person's
     own: "Zawadi missed one of one" was read off her own rows (release test, 21 November 2026). */
  const numbered = inTheTeamsNumbering((Array.isArray(sessions) ? sessions : []) as any[]);
  const theClocksSession = theSessionClock(numbered.filter((c) => c.participantId) as any, countedIds, null, now).currentSession;
  let checkInsDue = 0;
  let checkInsMade = 0;
  const missedBy: { name: string; missed: number; of: number }[] = [];
  for (const p of counted) {
    if (p.userId && p.userId === g.initiatorId) continue;
    const theirs = numbered.filter((c) => c.participantId === p.id);
    const inTheWeek = new Set(theirs.filter((c) => { const at = new Date(c.availableFrom ?? c.createdAt); return at >= since && at <= now; }).map((c) => c.sessionNumber));
    /* On a check-in that opens each working day, a quiet session on a day they answered another is no miss: "Kevin missed one of six" (polish round 15). */
    /* The same conditions as every other reader of a miss (grounds/a-round-that-could-be-answered): not before they joined or before anybody had said anything, and not in a pause. */
    const closed = theirClosedSessions(theirs, leave.get(p.id) ?? [], now, { opensDaily: String(g.cadence ?? '').toUpperCase() === 'DAILY', theClocksSession, pausedFrom: pausedFrom ?? null, pausesOver, joinedAt: (p as any).joinedAt ?? null, checkInBeganAt }).filter((c) => inTheWeek.has(c.sessionNumber));
    const missed = closed.filter((c) => c.missed).length;
    checkInsDue += closed.length;
    checkInsMade += closed.length - missed;
    if (missed) missedBy.push({ name: nameToCall(p), missed, of: closed.length });
  }
  /* SOMEBODY INVITED WHO HAS NOT JOINED IS ONE OF THE PEOPLE ON THE CHECK-IN, and "five of five people checked in" was said with Ruth never having joined (run 7, mail 90). The one count
     (reports/how-many-have-answered.ts) counts them, and the "what is new" mail already reads it; this count is the same people. They are never listed as "not yet": they have not started. */
  const notJoinedButOnIt = theSession
    ? (people as any[]).filter((p) => notJoined.has(p.id) && theSession.onTheCheckIn.includes(p.id) && !theSession.answered.includes(p.id))
    : (people as any[]).filter((p) => notJoined.has(p.id) && !checkedInThisWeek.has(p.id) && !p.managingOnly && owesThisSession(p, people as any[]) && !isNotLetInYet(p));
  return { groundId: g.id, label: g.label, ofHowMany: counted.length + notJoinedButOnIt.length, checkedIn: finishedIds.size, answerableIds: [...counted, ...notJoinedButOnIt].map((p) => p.userId ?? p.id), checkedInIds: counted.filter((p) => finishedIds.has(p.id)).map((p) => p.userId ?? p.id), notYet, ...(started.length ? { started } : {}), saidWhatNext: saidNextBy.size, done: done as number, waiting: waiting as number, closedBy, waitingOn, checkInsDue, checkInsMade, ...(missedBy.length ? { missedBy } : {}), ...(releaseOne ? { releaseOne: true } : {}), ...(claims.length ? { claims } : {}), ...(reminded.length ? { reminded } : {}) };
}

/**
 * Every lead with a check-in started from the anchor link that is still going gets one letter. The
 * sender decides whether it may go (stop link, quiet hours, a bounced address). Returns how many were tried.
 */
export async function sendTheLeadsWeeklyLetters(
  deps: {
    prisma: any; email: { sendTheLeadsWeeklyLetter: (to: string, mail: AWrittenEmail, context?: DeliveryContext) => Promise<unknown> }; frontendUrl: string;
    /**
     * EVERY LEAD'S CHECK-INS, NOT ONLY THE ANCHOR'S (engagement spec section 24; decision 117, the anchor follows through the normal flow). Given, the letter is
     * made for each check-in that is still going and whose lead has something useful to read, whatever it was started from, with the anchor's own kept only while
     * its switch is on. `weeklyReport` reads the lead's own weekly report as she is served it (what moved, what to do), and may be absent.
     */
    everyCheckIn?: { anchorIsOn: boolean; weeklyReport?: (g: { id: string; initiatorId: string }, now: Date) => Promise<{ moved: string[]; toDo: { do: string; why: string }[] } | null> };
    /** The lead's own board, as she opens it, so the letter's target is the one her board and her morning summary say. Optional. */
    board?: { get(groundId: string, userId: string): Promise<any> };
    /** The check-in's report as she opens it (names put in by the one wrapper; opening it builds nothing), for its first findings. Optional. */
    report?: { get(groundId: string, userId: string): Promise<any> };
    /** What needs the lead in this check-in: her Today's share of it, the one list Today and the board read (R7-8). Given, it is what is at risk and what to do. */
    needsYou?: (g: { id: string; initiatorId: string; organizationId?: string }, now: Date) => Promise<Need[]>;
  },
  now: Date = new Date(),
): Promise<{ tried: number }> {
  const { prisma } = deps;
  const every = deps.everyCheckIn;
  const kind = every ? (every.anchorIsOn ? {} : WHERE_A_GROUND_IS_NOT_THE_ANCHORS) : WHERE_A_GROUND_IS_THE_ANCHORS;
  const grounds: any[] = await everyRowAPageAtATime((page: any) => prisma.ground.findMany({
    where: { ...kind, status: { notIn: TERMINAL }, ...inThisRunsOrganisation() },
    select: { id: true, label: true, initiatorId: true, organizationId: true, cadence: true, cadenceDays: true, ...(every ? { scenario: true } : {}) },
    ...page,
  }), 1000);
  const byLead = new Map<string, { id: string; label: string; initiatorId: string; organizationId?: string; scenario?: string | null }[]>();
  for (const g of grounds) byLead.set(g.initiatorId, [...(byLead.get(g.initiatorId) ?? []), g]);

  const base = (deps.frontendUrl || '').replace(/\/$/, '');
  let tried = 0;
  for (const [leadId, theirs] of byLead) {
    try {
      /*
       * IN THE ORGANISATION'S OWN DAY (round 7 re-review, R7-a). The letter is built by a timer, outside any request, so every day it said
       * was counted in Lagos: a Nairobi team's letter could put a line said at half past midnight on the day before. It is built and sent
       * inside her organisation's day, the one zone the board, Today and her morning use.
       */
      const zone = theirs[0]?.organizationId ? await theOrganisationsZone(prisma, theirs[0].organizationId).catch(() => null) : null;
      if (await inTheOrganisationsDay(zone, () => theLetterOfOneLead(leadId, theirs))) tried++;
    } catch {
      /* One lead's letter that could not be put together never stops the others. */
    }
  }
  return { tried };

  /** One lead's letter, built and sent. True when it was sent. */
  async function theLetterOfOneLead(leadId: string, theirs: { id: string; label: string; initiatorId: string; organizationId?: string; scenario?: string | null }[]): Promise<boolean> {
    {
      const user = await prisma.user.findUnique({ where: { id: leadId }, select: { email: true, deletedAt: true } });
      if (!user?.email || user.deletedAt) return false;
      const weeks: AWeekInOneCheckIn[] = [];
      for (const g of theirs) {
        const w = await theWeekOf(prisma, g, now);
        if (every) {
          const report = await theReportsWordsHeldToTheRecord(prisma, g.id, await every.weeklyReport?.(g, now).catch(() => null) ?? null);
          if (report?.moved.length) w.moved = report.moved;
          if (report?.toDo.length) w.toDo = report.toDo;
          /* One real next check-in, only where it is a different one and the record gives a reason. */
          const open = (await theAccountOf(prisma, g.id, now)).checkIn.counts.promisesOpen;
          const next = theNextCheckInFor({ scenario: g.scenario ?? null, done: w.done, cleared: 0, waiting: w.waiting, open });
          /* The reasons say "since the report", so only where a report has gone out. */
          const reported = await prisma.report?.findFirst?.({ where: { groundId: g.id, releasedAt: { not: null } }, select: { id: true } }).catch(() => null);
          if (next.kind === 'another' && w.checkedIn > 0 && reported) w.next = theSuggestionSaid(next);
        }
        /* A fee note that fell due on an event this week, or can now be raised, first in what moved (messages test, 19 October, finding 4). Release 2 only. */
        const fellDue = g.organizationId
          ? await theFeeNotesThatFellDueOnAnEvent(prisma, { userId: leadId, organizationId: g.organizationId }, [g.id], new Date(now.getTime() - 7 * 86_400_000)).catch(() => [])
          : [];
        /* What the record shows this week, where the direct morning is on: what moved with proof takes the place of what the report
           said moved (the record's fee notes that fell due stay first); off, nothing here and the letter as before. */
        const fromTheRecord = await theWeekForTheLead(prisma, g, now, deps.board).catch(() => ({} as Awaited<ReturnType<typeof theWeekForTheLead>>));
        if (fromTheRecord.movedWithProof?.length) w.moved = [];
        Object.assign(w, fromTheRecord);
        if (fellDue.length) w.moved = [...fellDue.map((f) => f.text), ...(w.moved ?? [])];
        Object.assign(w, await theFindingsAndTheRisksFor(prisma, g, now, deps.report));
        /* What is at risk and what to do, from the one list (R7-8): never a thing Today and the board do not say needs her. */
        const share = deps.needsYou ? await deps.needsYou(g, now).catch(() => null) : null;
        if (share) Object.assign(w, whatNeedsYouInTheLetter(share));
        weeks.push(w);
      }
      const letter = theLeadsLetter(weeks, every ? { onlyWhenSomethingHappened: true } : {});
      if (!letter) return false;
      const linkUrl = letter.linkPath === 'board' ? `${base}/grounds/${letter.groundId}/board` : `${base}/grounds`;
      await deps.email.sendTheLeadsWeeklyLetter(user.email, letter.mail(linkUrl), { kind: 'OTHER', organizationId: theirs[0]?.organizationId, ...(letter.groundId ? { groundId: letter.groundId } : {}) });
      return true;
    }
  }
}
