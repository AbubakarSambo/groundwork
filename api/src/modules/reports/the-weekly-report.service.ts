import { THE_FIELDS_A_SESSION_IS_TOLD_BY } from '../grounds/the-sessions-done';
import { aNameInTheirWordsIsTheLabel } from './a-name-in-their-words-is-the-label';
import { theDocumentBehind, WHAT_PROOF_READS } from '../board/the-proof-on-each-item';
import { mayReadTheLine, thePerson, EVERYBODY } from '../conversation/who-may-read-a-line';
import { theLinesSaid, whatIsProvedOfTheLinesSaid } from '../conversation/the-lines-said';
import { theDaysAnOpenDailySessionWasMissed } from '../board/the-persons-record';
import { thePersonJudgementsAreOn, thePersonJudgementsAreOnFor } from '../organisation/person-judgements';
import { NOT_A_QUIET_CLOSE, isAnAnswer, isAnAccountGiven } from '../grounds/an-answer-includes-a-refusal';
import { isASessionOfTheirs } from '../grounds/the-sessions-done';
import { inTheTeamsNumbering } from '../board/which-round-is-open';
import { theConfirmedWaits, whatTheyTriedInFull } from '../grounds/a-wait-is-the-speakers-account';
import { aGroundIsTheAnchors } from '../conversation/the-anchor-weekly-check-in';
import { anAimTheHolderSet } from '../board/an-aim-is-a-sentence-about-somebody';
import { refuseSomeoneHeldForASeat } from '../participants/held-for-a-seat';
import { theRoundOn } from '../grounds/this-sessions-count';
import { hasOpened } from '../board/one-count-for-the-sessions';
import { whoIsNotLetInYet } from '../grounds/who-an-admin-did-not-let-in';
import { whoHasNotJoinedYet, WHAT_SAYS_SOMEBODY_JOINED } from '../grounds/invited-not-joined-yet';
import { asADirection } from '../board/an-aim-or-a-limit';
import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { CheckInStatus, PartyType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { recordThatTheLeadReadTheWeek } from './a-lead-read-this-report';
import { GroundworkEvents, CheckInCompletedEvent } from '../../common';
import { readsByTheirDuty, whatTheyMayRead, type Viewer } from '../grounds/who-may-read-this-check-in';
import { readsTheOrganisationByDuty } from '../suites/who-holds-each-duty';
import { everybodyTheLettersBelongTo, labelsForParties, namesVisibleTo, viewerLabelOf, withNames } from './party-labels';
import { peersAreNamedOn } from './peers-are-named';
import { whatEachLabelIsCalled, withoutInternalLabelsIn } from './no-internal-label-reaches-anyone';
import { theSentenceAbout, theSentenceIsSafe, theWeekOf, type AWeeksLine } from './the-weekly-sentence-about-each-person';
import { theAnswersStillBeingRead } from '../conversation/the-read-is-owed';
import { leaveOfThePeopleOn, type Stretch } from '../suites/who-is-away';
import { howSolid } from './a-figure-nobody-can-check-says-so';
import { theFactsOnRecord } from '../conversation/the-facts-on-record';
import { whatMoreThanOnePersonNamed } from './what-more-than-one-person-named';
import { isASalesKind } from '../board/the-kind-of-work';
import { theTargetsNow, theCountsEachRoundRead } from '../board/where-each-thing-stands-now';
import { theReleaseOneSalesBoardIsOn } from '../board/release-one-sales-board';
import { theStallRuleOnRecord } from '../board/the-stall-rule';
import { theDealsOnRecord, theAimsTheDealsCount, theSalesStages, type ADealOnRecord } from '../board/a-sales-aim-is-counted-from-the-deals';
import { theOrganisationsZone, THE_PRODUCTS_OWN_ZONE } from '../../common/the-organisations-own-day';
import { theSalesWeek, theSalesWeekFigures, theSalesTargetsToList, aSalesTargetThisWeek, aTargetFromTheDeals, type TheSalesWeek } from './the-sales-week-in-numbers';
import { cleanText } from './what-the-record-actually-holds';
import { whatTheSalesWeekShows, whatChangedInTheSalesWeek, theStalledDealsToAskAbout, theTeamsWeekInASentence, theOneThingTheRecordShowsNext } from './what-a-sales-week-shows';
import { theSalesWeekInWords, thePricesOnlySaid } from './the-sales-week-in-words';
import { theCollectionsWeekFor, theCollectionsBoardIsPicked } from './the-collections-readings-for-a-report';
import { theCollectionsWeekServed, type TheCollectionsWeek } from './the-collections-reports';
import { theBuyingDateOf, theBuyingDateTheySaid } from '../board/a-deals-value-and-buying-date';
import { whatTodayReads } from './what-today-reads-from-the-record';
import { theAccountOf, type AFigureReported } from '../account/the-account';
import { whatTheyReportedBesideTheTarget } from '../board/what-people-said-against-a-target';
import { inOurVoice } from './what-the-record-shows-over-time';
import { targetsFor } from '../board/whose-number-is-whose-business';
import { withoutWhatTheLeadHasNotToldThemAbout, theWordsOfWhatTheLeadHasNotToldThemAbout, theyRunThisCheckIn } from '../board/an-untold-goal-is-not-a-board-objective';
import { withoutGoalsNotToldIn } from '../grounds/a-goal-not-told-stays-with-the-lead';
import { periodOf } from '../patterns/period-of';
import { theNamesOnOurSide } from '../board/a-deal-that-has-stalled';
import { PATTERN_ROW_SELECT, servedPatterns, runsItForAPattern } from '../patterns/who-reads-a-pattern';
import { theNewestRecordOfEachPerson, theRecordAsServedPatterns } from '../patterns/what-the-record-shows-the-lead';
import {
  theFactsIn, asTheWeekReadBeforeReleaseOne, theSentencesIn, theWeeksHeading, whatThisReportIs, theCheckInsMade, theThingsWithProof, aTargetThisWeek,
  movedThisWeek, whatCameUpAcrossTheTeam, whatWasSaidAndWhatTheProofShows, aCommitmentThatSettled, aHandoffThatCleared, theirSideOfIt,
  forTheLeadToDo, yourOwnToDo, whereItComesFrom, aBlockerFromBeforeTheWeek, NOTHING_MOVED, NOTHING_DROPPED, NO_RESULT,
  type TheWeeksFacts, type AWeeksCount, type AWeeksCommitment, type AFigure, type AThingToDo, type WhatChanged, type AThingForTheLead,
} from './the-weekly-report';
import { A_NUMBER } from '../../common/a-number-as-written';

export const NOTHING_YET_THIS_WEEK = 'No check-in has come in this week yet, so there is nothing to say yet about what people named.';

export interface TheWeeklySentences {
  weekStart: string | null;
  builtAt: Date | null;
  /** Said when there is nothing to show, so the page never has to guess why. */
  saying?: string;
  /** "This week, 21 to 23 Sep, so far", as the prototype heads the page. */
  heading?: string;
  /** The sentence under the heading. */
  whatThisIs?: string;
  /** The week in numbers: a figure, what it is of, and the same as a full sentence. */
  inNumbers?: AFigure[];
  /** Each person's sentence, as this reader may read it. A participant reads only their own. */
  eachPerson: { who: string; isYou: boolean; says: string }[];
  /** What came up in more than one person's check-in this week. Only for readers of the whole check-in. */
  acrossTheTeam?: string[];
  /**
   * On a sales check-in (Release 1's switch on): "What this week shows" as the kit has it, in paragraphs read from the deals:
   * the team in one sentence (readers of the whole check-in only), then each person's deals. Drawn in place of each person's
   * sentence and what came up across the team.
   */
  whatThisWeekShows?: string[];
  /** Things that happened in three check-ins in a row, under the rules every pattern is served by. */
  threeInARow?: { who: string; isYou: boolean; says: string }[];
  /** What people said, and what the proof shows. */
  saidAndProof?: string | null;
  /** What changed. Each list holds full sentences, or one sentence saying nothing did. */
  whatChanged?: WhatChanged;
  /** For you to do next week: for the person who runs the check-in, and for a person, their own. */
  forNextWeek?: AThingToDo[];
  /** The list above is in the order to do it (a sales week read from the record, W-7): drawn in that order, up to five. */
  forNextWeekIsRanked?: boolean;
}

const fullNameOf = (p: any) => [p?.user?.firstName, p?.user?.lastName].filter(Boolean).join(' ').trim();
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * THE NAMES COME OFF BEFORE ANYTHING IS KEPT. Some of what is kept was worded with names (what only
 * the lead can settle, from Today; what somebody is waiting for). Every name of a person in the
 * check-in is put back to that person's report label, so the row holds no name, and `withNames`
 * puts the names this reader may read back in when it is served.
 */
export function namesOffFor(parties: any[], labels: Map<string, string>): (text: string) => string {
  /* Full and first names by the one swap every writer's words go through, so a first name with somebody else's surname after it stays as
     written: the weekly read "minutes naming ... Esther Kiprop Kiptoo" from its own copy of the swap (retest 28, D-12-R27-02). */
  const people = parties.map((p) => ({ label: labels.get(p.id) ?? '', name: fullNameOf(p) || String(p.nameGiven ?? '').trim() })).filter((p) => p.label);
  const surnames: [string, string][] = parties.map((p) => [String(p.user?.lastName ?? '').trim(), labels.get(p.id) ?? ''] as [string, string]).filter(([n, l]) => n.length > 1 && !n.includes(' ') && l);
  /*
   * A SURNAME IN A CASE NAME IS THE CASE, NOT THE PERSON (pilots, 13 October 2026, problem 13). Njeri Kamau read "The
   * submission date of you v." on Today: "Kamau v. Apex" lost "Kamau" to her label here, and her label became "you"
   * when it was served. A surname on its own is not taken where it names a case or a matter: beside "v." or "vs", or
   * followed by a word like "defence", "matter" or "estate".
   */
  const A_CASE_AFTER = /^\s*(?:v\.?|vs\.?|versus)\s/i;
  const A_CASE_BEFORE = /(?:\bv\.?|\bvs\.?|\bversus|\bestate of|\bin re)\s*$/i;
  const A_MATTER_AFTER = /^\s*(?:defence|defense|matter|case|estate|probate|file|claim|suit|appeal|petition|brief|hearing)\b/i;
  return (text: string) => {
    let t = aNameInTheirWordsIsTheLabel(String(text ?? ''), people);
    for (const [n, label] of surnames) {
      t = t.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escape(n)}(?![\\p{L}\\p{N}])`, 'gu'), (m: string, offset: number, whole: string) => {
        const after = whole.slice(offset + m.length);
        const before = whole.slice(Math.max(0, offset - 12), offset);
        return A_CASE_AFTER.test(after) || A_CASE_BEFORE.test(before) || A_MATTER_AFTER.test(after) ? m : label;
      });
    }
    return t;
  };
}

/**
 * THE WEEKLY REPORT, BUILT WHEN A CHECK-IN COMES IN AND SERVED AS STORED.
 * See the-weekly-report.ts for what each part says, and the-weekly-sentence-about-each-person.ts for
 * the sentence about each person.
 *
 * Built on the check-in event, after the session's report is written (ReportsListener), never on
 * opening (decision 7). Stored by label, without names. Who reads what goes through the one rule for
 * who may read a check-in: whoever runs it, and an admin of the organisation on an ordinary check-in,
 * read the whole check-in; a person in it reads only what is about them and the team's own counts; an
 * admin who was not given access to an evaluation check-in reads nothing at all (the check-in is
 * reported as not found, as everywhere else). What only the lead can settle is the lead's alone, and
 * patterns follow the pattern rule (three periods, the person first).
 */
@Injectable()
export class TheWeeklyReportService {
  /**
   * THE DAYS A DAILY SESSION STAYED OPEN THIS WEEK. Peter answered on Monday, and his Tuesday session stayed open through Wednesday, because a
   * daily check-in opens no new session until the open one is answered; the week counted 14 check-ins due where 15 were (Wednesday evening).
   */
  private async theDaysLeftOpenThisWeek(ground: any, due: any[], start: Date, at: Date): Promise<number> {
    if (String(ground?.cadence ?? '').toUpperCase() !== 'DAILY') return 0;
    const zone = (await theOrganisationsZone(this.prisma as any, ground.organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
    const first = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(start);
    const workingDays = Array.isArray(ground?.workingDays) ? ground.workingDays : null;
    return due.filter((c) => !isAnAnswer(c))
      /* Today's check-in is due today: the week is counted through today, as the sessions answered today are. */
      .reduce((n, c) => n + theDaysAnOpenDailySessionWasMissed(c, at, zone, { workingDays }, true).filter((k) => k >= first).length, 0);
  }

  private readonly logger = new Logger(TheWeeklyReportService.name);

  constructor(private prisma: PrismaService) {}

  @OnEvent(GroundworkEvents.CHECK_IN_COMPLETED)
  async onCheckInCompleted(event: CheckInCompletedEvent) {
    /* Built at once, so a week is never empty while the session's report is still being written; the
       reports listener builds it again once that report is in, so what is kept reads the newest one. */
    await this.buildTheWeekOf(event.groundId, event.checkInId).catch((err: any) =>
      this.logger.warn(`The weekly report for ${event.groundId} could not be built: ${err?.message}`),
    );
  }

  /** The week of the check-in that finished, never the week the code happens to run in (20-day run, day 01, D-070). */
  async buildTheWeekOf(groundId: string, checkInId: string) {
    const c: any = await Promise.resolve(this.prisma.checkIn.findUnique({ where: { id: checkInId }, select: { completedAt: true } })).catch(() => null);
    /* The check-in's own completedAt is the one owner of when it came in; one with none has not come in, so no week is built for it. */
    return c?.completedAt ? this.build(groundId, new Date(c.completedAt)) : null;
  }

  /**
   * THE WEEK NOW AND EVERY WEEK ALREADY KEPT, BUILT AGAIN FROM THE ACCOUNT (fix round 26, K: D-12-R25-06). Only the week now was built when the
   * record changed, so the week of 11 January kept the call to Mzee Kibor that Ruth called off on the 21st. A past week is built as it stood,
   * with every correction since applied (theAccountOf, asOf). Code only, so it runs on every change.
   */
  async buildEveryWeek(groundId: string) {
    const kept: any[] = (await Promise.resolve((this.prisma as any).weeklyReport?.findMany?.({ where: { groundId }, select: { weekStart: true } })).catch(() => [])) ?? [];
    const now = await this.build(groundId);
    for (const w of kept) if (w.weekStart && w.weekStart !== (now as any)?.weekStart) await this.build(groundId, new Date(`${w.weekStart}T12:00:00Z`));
    return now;
  }

  /**
   * Works out the facts of the week `aMoment` falls in, from the record, and stores them. Safe to run again: it replaces that week's row.
   * ONE WINDOW (D-070): the week, Monday to Sunday in the organisation's own time, up to now. The check-ins made and what was said in them were
   * read over two windows, one open-ended and one stopping when the build ran, so a week built before Wairimu's answer was read said she had
   * checked in and nothing she said was on the record.
   */
  async build(groundId: string, aMoment: Date = new Date()) {
    const ground: any = await this.prisma.ground.findUnique({
      where: { id: groundId },
      select: {
        initiatorId: true, cadence: true, cadenceDays: true, workingDays: true, kindOfWork: true, workStages: true, organizationId: true, scenario: true, whoSeesTargets: true,
        participants: everybodyTheLettersBelongTo({ roleAsDescribed: true, ...WHAT_SAYS_SOMEBODY_JOINED, user: { select: { firstName: true, lastName: true, email: true } } }),
      } as any,
    });
    if (!ground) return null;
    const theirZone = (await theOrganisationsZone(this.prisma as any, ground.organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
    const week = theWeekOf(aMoment, theirZone);
    const { start, key } = week;
    const at = new Date(Math.min(week.end.getTime(), Date.now()));
    const parties: any[] = ground.participants ?? [];
    /* The promises and the waits from the check-in's account as they stood at the end of the week (one-source plan, step 4): a week built
       again later says what that week held, and the current week is built again whenever the record changes (reports.listener.ts). */
    const account = await theAccountOf(this.prisma, groundId, at, { asOf: at });
    /* Each target as every page counts it at the end of the week (where-each-thing-stands-now.ts, one-source audit R3). */
    const objectives: any[] = await theTargetsNow(this.prisma, { groundId }, { select: { id: true, name: true, target: true, count: true, direction: true, ownerParticipantId: true, setByParticipantId: true, isADecisionAboutAPerson: true, assumes: true } }, at);
    const labels = labelsForParties(parties as any);
    const namesOff = namesOffFor(parties, labels);
    /* A session the clock closed with nothing said is not a check-in made (night quality run 1, problem 4); one finished and opened again
       for more is (isAnAccountGiven, the one rule: D-12-R14-03). */
    const done: any[] = ((await this.prisma.checkIn.findMany({
      where: { groundId, completedAt: { gte: start, lte: at }, AND: [NOT_A_QUIET_CLOSE] },
      select: { participantId: true, sessionNumber: true, status: true, completedAt: true, ...THE_FIELDS_A_SESSION_IS_TOLD_BY },
    } as any)) as any[]).filter((c) => isAnAccountGiven(c) && !!c.completedAt && new Date(c.completedAt) >= start && new Date(c.completedAt) <= at);
    const checkedIn = new Set(done.map((c) => c.participantId));
    /* Who has answered and is still being read, from the one owner of it (fix round 2, C1). */
    const beingRead = new Set((await theAnswersStillBeingRead(this.prisma, groundId).catch(() => [])).map((r) => r.participantId));
    /* WHAT EACH PERSON SAID THIS WEEK, from their conversations' assessments through the one reader, as everybody in the check-in may
       read it (never a lead-only item): the record they build, not a summary of counts and names (1 November 2026). */
    const saidThisWeek = await theFactsOnRecord(this.prisma, { groundId, reader: { kind: 'everybody in the check-in' }, since: start, until: at });
    /* HOW MUCH EACH PERSON SAID THIS WEEK, AND HOW MUCH OF IT IS PROVED, from the one count of the lines said (the-lines-said.ts; fix plan
       16, V2): the headline, the week in numbers and the sentence about each person all count these, never the readings of the check-ins. */
    const theWeeksLines = { groundId, reader: EVERYBODY, whoSeesTargets: ground.whoSeesTargets ?? null, since: start, until: at };
    const linesSaid = await theLinesSaid(this.prisma, theWeeksLines);
    if (!checkedIn.size && !saidThisWeek.length && !linesSaid.length && !beingRead.size) return null;
    const proof = await whatIsProvedOfTheLinesSaid(this.prisma, theWeeksLines, linesSaid);
    const theirs = (pid: string) => proof.byPerson.get(pid) ?? { said: 0, proved: 0 };

    /*
     * WHO WAS ON LEAVE THIS WEEK (week 23): approved leave, by its dates only. Somebody away is not
     * written up as not having checked in, and a check-in that opened while they were away, or that
     * waits for them while they are away now, is not one of the check-ins due (found live, 1 October
     * 2026, item 6: the lead read "1 of the 5 check-ins due this week was made" with one of the five
     * belonging to somebody on leave all week).
     */
    const leave = await leaveOfThePeopleOn(this.prisma as any, [groundId]).catch(() => new Map<string, Stretch[]>());
    const awayThisWeek = (pid: string) => (leave.get(pid) ?? []).some((l) => l.from.getTime() <= at.getTime() && l.to.getTime() >= start.getTime());

    /* Somebody an admin has not let in yet cannot check in, so is neither due nor written up as absent (decision 77). */
    const notLetIn = await whoIsNotLetInYet(this.prisma, parties, ground.organizationId);
    /* Nor somebody invited who has not joined yet: not due, not absent, never missed (decision 8 redone, night run 3). */
    const notJoinedIds = await whoHasNotJoinedYet(this.prisma, parties).catch(() => new Set<string>());
    for (const id of notJoinedIds) if (!notLetIn.has(id)) notLetIn.set(id, { declined: false, decidedByUserId: null, decidedAt: null, askedAt: null });

    /* THE SENTENCE ABOUT EACH PERSON. */
    const eachPerson: { participantId: string; says: string }[] = [];
    /* A session of theirs answered this week: the lead's own extra check-ins and set-up are not check-ins anybody owed. */
    const answeredASession = new Set(done.filter((c) => isASessionOfTheirs(c)).map((c) => c.participantId));
    /*
     * WHO OWED A CHECK-IN THIS WEEK, FROM THE ROUND'S OWN ROWS (fix plan 23, CC4: D-08-R23-03). The Shela Dunes week of 18 January read
     * "31% of check-ins made this week" and "Zawadi Ochieng has not checked in this week" of eight people, though check-in 1 was over
     * before the week began and check-in 2 opens on 28 January: everybody let in was counted as due every calendar week. Somebody owes
     * one this week where a session of theirs, in the team's numbering (theRoundOn), had opened by the end of the week (hasOpened, the
     * round's own rule) and was not already answered or closed before the week began (isAnAnswer). Whether they gave an account in it is
     * isAnAccountGiven, read above as `done`, so a session the clock closed this week with nothing said is due and not made.
     */
    const round = await theRoundOn(this.prisma, groundId, { now: at }).catch(() => null);
    const owedThisWeek = (pid: string) => !round || round.rows.some((r: any) => r.participantId === pid && hasOpened(r, at)
      && !(isAnAnswer(r) && r.completedAt && new Date(r.completedAt).getTime() < start.getTime()));
    for (const p of parties) {
      const label = labels.get(p.id);
      if (!label) continue;
      /* Somebody added to the check-in after the week ended was not in it that week: neither due nor written up (Y5, D-02-R19-07: D2U2's week
         of 11 January read "67% of check-ins made" and "Zawadi Njeri has not checked in this week" of three people who joined on 18 January). */
      if (p.createdAt && new Date(p.createdAt).getTime() > at.getTime()) continue;
      const made = answeredASession.has(p.id) || beingRead.has(p.id);
      const lines: AWeeksLine[] = saidThisWeek
        .filter((f) => f.participantId === p.id)
        .map((f) => ({ text: f.words, type: f.section, saidWordForWord: f.saidWordForWord }));
      const here = checkedIn.has(p.id);
      const read = beingRead.has(p.id);
      /*
       * HOW MUCH THEY SAID IS EVERYTHING THEY SAID, FROM THE ONE COUNT OF THE LINES SAID AS THEY MAY READ THEIR OWN (retest 21, D-03-R21-02).
       * Patrick's two lines in R4-03 were about Ruth, so a count as everybody may read it held none of them, and the week said "You checked
       * in this week, and nothing you said is on the record yet". Only the number comes from here: the words quoted are still only those
       * everybody in the check-in may read.
       */
      const said = (await theLinesSaid(this.prisma, { ...theWeeksLines, reader: thePerson(p.id) })).filter((l) => l.participantId === p.id).length;
      /* The lead who ran it and did not check in this week is not someone the week is about. */
      if (p.partyType === PartyType.INITIATOR && !here && !said && !read) continue;
      if (notLetIn.has(p.id) && !here && !said) continue;
      /* Nobody owed them a check-in this week and they said nothing in it: the week is not about them, and never says they did not check in. */
      if (!owedThisWeek(p.id) && !made && !here && !said && !read) continue;
      /* Kept without names: a name inside their words is put back as that person's label, and swapped in again when served. */
      const says = theSentenceAbout({ label, checkedIn: here, lines, linesSaid: said, onLeave: awayThisWeek(p.id), beingRead: read, thingsProved: theirs(p.id).proved });
      if (says && theSentenceIsSafe(says, { label, lines })) eachPerson.push({ participantId: p.id, says: namesOff(says) });
    }

    /* THE CHECK-INS DUE AND MADE: every check-in opened this week, and every one made this week. */
    const all: any[] = ((await (this.prisma.checkIn.findMany({
      where: { groundId },
      select: { participantId: true, sessionNumber: true, status: true, completedAt: true, availableFrom: true, createdAt: true, ...THE_FIELDS_A_SESSION_IS_TOLD_BY, closedReason: true, turns: { where: { role: 'PERSON' }, take: 1, select: { id: true } } },
    } as any) as Promise<any[]>).catch(() => [])) ?? []) as any[];
    const inTheWeek = (d: any) => !!d && new Date(d).getTime() >= start.getTime() && new Date(d).getTime() <= at.getTime();
    /* A session opened on the night before the week began is this week's (night quality run 2): a day of slack covers any time zone. */
    const openedForThisWeek = (d: any) => !!d && new Date(d).getTime() >= start.getTime() - 86_400_000 && new Date(d).getTime() <= at.getTime();
    /*
     * THE WEEK'S CHECK-INS DUE AND MADE, FROM THE ACCOUNT'S ROUNDS, AS THE BOARD COUNTS THEM (retest 28, BD: D-02-R28-09, D-03-R28-01). The
     * week counted people on its own: D2U2's week read "5 of the 10 check-ins due this week were made", counting those who answered last
     * week's check-in late, beside the board's "3 of 10 have checked in"; R8-03's read "The one check-in due this week has not been made
     * yet" beside the board's two answered. Each person a round counts (checkIn.sessions: nobody on leave or not let in) owes it in the week
     * their check-in in it opened, or, answered before it opened, in the week they answered it (D-08-R23-03); made is the round's answered.
     */
    const inThisWeek = (c: { opensOn: Date | null; answeredOn: Date | null }) => (c.opensOn && c.opensOn.getTime() <= at.getTime() ? openedForThisWeek(c.opensOn) : inTheWeek(c.answeredOn));
    const thisWeeks = account.checkIn.sessions.map((c) => ({ number: c.number, people: c.people.map((p) => p.checkIns.filter(inThisWeek)).filter((mine) => mine.length) })).filter((c) => c.people.length);
    const due = inTheTeamsNumbering(all.filter((c) => c && isASessionOfTheirs(c))).filter((c) => thisWeeks.some((w) => w.number === c.sessionNumber));

    /* WHAT WAS SAID, AND HOW MUCH OF IT HAS SOMETHING BEHIND IT, counted from the lines said (above). Never the rating of an answer. The
       readings' words are kept only for the things two or more people named. */
    const said = saidThisWeek.map((f) => ({ participantId: f.participantId, text: f.words, proved: f.proved }));
    const counts: AWeeksCount[] = parties.filter((p) => labels.get(p.id)).map((p) => {
      const how = linesSaid.filter((l) => l.participantId === p.id).map((l) => howSolid({ text: l.text, recallBased: l.recallBased !== false }));
      return {
        participantId: p.id,
        said: theirs(p.id).said,
        documented: theirs(p.id).proved,
        estimated: how.filter((h) => h === 'estimated').length,
        fromMemory: how.filter((h) => h === 'from-memory').length,
      };
    }).filter((c) => c.said > 0);

    /* THE TARGETS, AND WHERE EACH STOOD BEFORE THE WEEK. */
    const snaps: any[] = await theCountsEachRoundRead(this.prisma, { groundId });
    /*
     * A WEEK STARTS FROM THE LAST FIGURE KNOWN BEFORE IT (fix plan 17, W4: D-02-R17-04). The week of 18 January read "went from 0 to 730 this
     * week" with no figure given that week: last week's 730 was compared with a round's snapshot of 0. The last figure known before the week
     * is the one the week before it ended at, as it was kept; where no earlier week was kept, the last round closed before the week. With
     * neither, the week says nothing moved.
     */
    const weekBefore: any = await Promise.resolve((this.prisma as any).weeklyReport?.findFirst?.({ where: { groundId, weekStart: { lt: key } }, orderBy: { weekStart: 'desc' }, select: { eachPerson: true } })).catch(() => null);
    const endedAt = new Map<string, number>(((weekBefore?.eachPerson?.targets ?? []) as any[]).filter((t) => t?.id && typeof t.count === 'number').map((t) => [String(t.id), Number(t.count)]));
    const targets = objectives.filter((o) => typeof o.count === 'number').map((o) => {
      const snapped = snaps.filter((s) => s.objectiveId === o.id && new Date(s.takenAt).getTime() < start.getTime())
        .sort((a, b) => b.sessionNumber - a.sessionNumber)[0];
      const before = endedAt.has(o.id) ? { count: endedAt.get(o.id)! } : snapped;
      return {
        id: o.id, name: String(o.name ?? ''), target: typeof o.target === 'number' ? o.target : null,
        direction: asADirection(o.direction),
        ownerParticipantId: o.ownerParticipantId ?? null, isADecisionAboutAPerson: !!o.isADecisionAboutAPerson,
        /* A person's own aim, kept as theirs (decision 75, item 37). An earlier week without it reads as before. */
        setByTheHolder: anAimTheHolderSet(o, parties.find((p) => p.partyType === PartyType.INITIATOR)?.id ?? null),
        count: o.count, from: before ? before.count : null,
        /* What each person last reported of it, the account's line, kept to be said beside the count (fix round 27, AA: D-03-R27-01). */
        reported: account.targets.find((t) => t.id === o.id)?.reported ?? [],
      };
    });

    /*
     * ON A SALES CHECK-IN, THE WEEK'S DEALS (Hafsah's answer of 17 October): deals that moved stage, sales closed, value won,
     * new leads and deals that stalled, counted from the deals on record for this week, and what the deals hold for each
     * target they count. Counts only, kept without names. See the-sales-week-in-numbers.
     */
    let sales: TheSalesWeek | undefined;
    if (isASalesKind(ground.kindOfWork)) {
      /* Behind Release 1's switch, "with proof of payment" counts the payment records only (Hafsah's point 12). */
      const paymentRecord = await theReleaseOneSalesBoardIsOn(this.prisma, ground.organizationId).catch(() => false);
      const ourSide = await theNamesOnOurSide(this.prisma, ground.organizationId, parties as any[]).catch(() => [] as string[]);
      const deals: ADealOnRecord[] = await theDealsOnRecord(this.prisma, groundId, { paymentRecord, ourSide }).catch(() => [] as ADealOnRecord[]);
      const stages = theSalesStages(ground.workStages);
      const everyLine: any[] = ((await ((this.prisma as any).recordEntry?.findMany?.({
        where: { participant: { groundId }, disputedAt: null, createdAt: { lte: at } }, select: { text: true, createdAt: true, participantId: true, type: true, checkInId: true, ...WHAT_PROOF_READS },
      }) ?? Promise.resolve([])).catch(() => [])) ?? []) as any[];
      const cleanLines = everyLine.map((l) => ({ text: cleanText(String(l.text ?? '')), createdAt: l.createdAt, participantId: l.participantId ?? null }));
      /* The people the week is about: each person in it, and whoever runs it only where deals of theirs are on record. */
      const about = parties
        .filter((p) => labels.get(p.id))
        .filter((p) => p.partyType !== PartyType.INITIATOR || deals.some((d) => d.ownerParticipantId === p.id))
        .filter((p) => !notLetIn.has(p.id) || checkedIn.has(p.id))
        .map((p) => ({ participantId: p.id as string, checkedIn: checkedIn.has(p.id) }));
      /* The lead's own stall rule, as the board reads it, behind Release 1's switch (standing decision 4). */
      const stallDays = paymentRecord ? (await theStallRuleOnRecord(this.prisma, groundId)).days : undefined;
      sales = theSalesWeek(deals, stages, cleanLines, start, at, ourSide, about, (d) => theBuyingDateOf(d.fields) ?? theBuyingDateTheySaid(d, cleanLines), stallDays);
      /* A customer's name is the deal's; a name of a person in the check-in never stays in what is kept. */
      for (const m of sales.moves ?? []) m.name = namesOff(m.name);
      for (const d of sales.stalledDeals ?? []) d.name = namesOff(d.name);
      /*
       * THE WEEK IN WORDS, BY LABEL (quality pass, 18 October, W-3 to W-8; the-sales-week-in-words): what each person sold and one line
       * about the work, a promise carried over three check-ins running, prices only said, how somebody changed the way they work, what
       * only the lead can settle, and the deals that wait on one person each. A person is their label here; a customer's name is the deal's.
       */
      if (paymentRecord) {
        const turnRows: any[] = ((await ((this.prisma as any).conversationTurn?.findMany?.({
          where: { checkIn: { groundId } }, select: { checkInId: true, role: true, content: true }, orderBy: { createdAt: 'asc' },
        }) ?? Promise.resolve([])).catch(() => [])) ?? []) as any[];
        const everyCheckIn: any[] = ((await ((this.prisma as any).checkIn?.findMany?.({
          where: { groundId, status: CheckInStatus.COMPLETED, isSetup: false }, select: { id: true, participantId: true, status: true, ...THE_FIELDS_A_SESSION_IS_TOLD_BY, completedAt: true },
        }) ?? Promise.resolve([])).catch(() => [])) ?? []) as any[];
        const docRows: any[] = ((await ((this.prisma as any).groundDocument?.findMany?.({ where: { groundId }, select: { id: true, createdAt: true } }) ?? Promise.resolve([])).catch(() => [])) ?? []) as any[];
        const leadsRow = parties.find((p) => p.partyType === PartyType.INITIATOR || (!!ground.initiatorId && p.userId === ground.initiatorId));
        const proofRule = /\bpayment or (?:a )?signed order\b|\bsigned order or (?:a )?payment\b/i;
        sales.words = theSalesWeekInWords({
          people: parties.filter((p) => labels.get(p.id)).map((p) => ({ id: p.id, label: labels.get(p.id)!, isTheLead: p.id === leadsRow?.id })),
          deals,
          lastStage: stages.length ? stages[stages.length - 1] : 'Won',
          waits: account.waits.map((w) => ({ ...w, createdAt: new Date(w.createdAt), clearedAt: w.clearedAt ? new Date(w.clearedAt) : null, dueOn: w.dueOn ? new Date(w.dueOn) : null })),
          lines: everyLine.map((l) => ({ text: cleanText(String(l.text ?? '')), type: l.type ?? null, participantId: l.participantId ?? null, checkInId: l.checkInId ?? null, createdAt: new Date(l.createdAt), documentBehind: theDocumentBehind(l) })),
          turns: turnRows.map((t) => ({ checkInId: t.checkInId, role: String(t.role), content: String(t.content ?? '') })),
          checkIns: everyCheckIn.map((c) => ({ ...c, completedAt: c.completedAt ? new Date(c.completedAt) : null })),
          documents: docRows.map((x) => ({ id: x.id, createdAt: new Date(x.createdAt) })),
          targets: objectives.filter((o) => o.ownerParticipantId && !o.setByParticipantId && Number(o.target) > 0 && /\bunits?\b/i.test(String(o.name ?? ''))).map((o) => ({ participantId: o.ownerParticipantId, target: Number(o.target) })),
          aSaleNeedsProof: objectives.some((o) => (Array.isArray(o.assumes) ? o.assumes : []).some((a: unknown) => proofRule.test(String(a))))
            || everyLine.some((l) => l.participantId === leadsRow?.id && proofRule.test(String(l.text ?? ''))),
          stallDays: stallDays === undefined ? null : stallDays,
          buyingDateOf: (d) => theBuyingDateOf(d.fields) ?? theBuyingDateTheySaid(d, cleanLines),
          start, at, zone: theirZone,
        });
        /* A deal or a customer is the customer's own name; a person in the check-in never stays in what is kept. */
        for (const x of sales.words.pricesOnlySaid) x.deal = namesOff(x.deal);
      }
      const counted = theAimsTheDealsCount(objectives.map((o) => ({ id: o.id, name: o.name, ownerParticipantId: o.ownerParticipantId ?? null })), deals, stages, at, theirZone);
      /* Whoever runs it, by her sign-in: a target she set on the board has nobody's name on it, and one she said is hers. */
      const theLeadsRows = new Set(parties.filter((p) => !!ground.initiatorId && p.userId === ground.initiatorId).map((p) => p.id));
      for (const t of targets as any[]) {
        const c = counted.get(t.id);
        const o = objectives.find((x) => x.id === t.id);
        if (!c || !o) continue;
        /* The count as it was read from what was said, kept beside it, so the week reads as before where Release 1's board is off. */
        t.countSaid = o.countSaid ?? t.count;
        t.count = c.count;
        t.fromTheDeals = aTargetFromTheDeals(c, t.ownerParticipantId ? deals.filter((d) => d.ownerParticipantId === t.ownerParticipantId).length : deals.length);
        t.setOnTheBoard = !o.setByParticipantId;
        t.setByTheLead = !o.setByParticipantId || theLeadsRows.has(o.setByParticipantId);
      }
    }

    /* ANYWHERE ELSE, A TARGET THAT COUNTS THINGS ON RECORD IS THE ONE COUNT EVERY PAGE READS (Msingi U5 and U6): the owner counts it
       (theTargetsNow), never the number stored on the target. */

    /*
     * ON A "COLLECT WHAT'S OWED" CHECK-IN WHERE THE SWITCHBOARD PICKS THE COLLECTIONS BOARD (Release 2, pull request 2): the week's
     * bills, kept by participant id and the client's name, never a person's name (the-collections-reports). Served only while it is
     * still picked; anywhere else nothing is kept and the week is built exactly as before.
     */
    const collections: TheCollectionsWeek | null = await theCollectionsWeekFor(this.prisma, groundId, start, at).catch(() => null);

    /* WHAT MORE THAN ONE PERSON NAMED, by label. Names of people in the check-in are never a "thing". */
    const people = parties.filter((p) => labels.get(p.id)).map((p) => ({ who: labels.get(p.id)!, texts: said.filter((r) => r.participantId === p.id).map((r) => r.text) }));
    const theirNames = parties.flatMap((p) => [fullNameOf(p), p.user?.firstName, p.user?.lastName, p.nameGiven].filter(Boolean) as string[]);
    const namedByMoreThanOne = whatMoreThanOnePersonNamed(people, theirNames).map((s) => ({ name: namesOff(s.name), who: s.who }));

    /* COMMITMENTS SETTLED THIS WEEK, AND THE ONES SAID THIS WEEK THAT ARE STILL OPEN. A dropped one is said as dropped, so it is asked for. */
    const commitments = account.promises;
    const asKept = (c: any): AWeeksCommitment => {
      const clause = inOurVoice(c.text);
      return { participantId: c.participantId ?? null, clause: clause ? namesOff(clause) : null, status: String(c.status ?? 'UNKNOWN').toUpperCase() as any, whenSaid: c.whenSaid ? namesOff(c.whenSaid) : null, shown: !!c.shown };
    };
    const settled = commitments.filter((c) => String(c.status).toUpperCase() !== 'UNKNOWN' && inTheWeek(c.settledAt)).map(asKept);
    const open = commitments.filter((c) => String(c.status ?? 'UNKNOWN').toUpperCase() === 'UNKNOWN' && c.participantId && inTheWeek(c.createdAt)).map(asKept);

    /* WHAT STOPPED BEING IN SOMEBODY'S WAY THIS WEEK. */
    const deps = account.waits.filter((w) => w.ended?.on && w.ended.on >= start && w.ended.on <= at).sort((a, b) => b.ended!.on!.getTime() - a.ended!.on!.getTime());
    /* One wait is one line: the waits read as the board reads them (board/reads.ts, the one owner of what is one wait),
       so the week never prints the same cleared wait twice (20-day run, D-219: "Pieter Lindqvist is no longer waiting on the third drilling
       supplier for the third drilling quote." twice, word for word). */
    const clearedThisWeek = deps.filter((d) => (d.what ?? '').trim()).map((d) => ({ ...d, groundId }));
    /* Change 4 (decision 137): a wait on a colleague is the speaker's account until the colleague's own promise confirms it. */
    const confirmedWaits = await theConfirmedWaits(this.prisma, clearedThisWeek).catch(() => new Set<string>());
    const onSomebody = [...new Set(clearedThisWeek.filter((d) => d.onParticipantId && !confirmedWaits.has(d.id)).map((d) => d.onParticipantId as string))];
    const theirLines: any[] = onSomebody.length ? ((await ((this.prisma as any).recordEntry?.findMany?.({
      where: { participantId: { in: onSomebody }, type: 'PROGRESS', disputedAt: null, createdAt: { lte: at } },
      select: { participantId: true, type: true, text: true, createdAt: true, aboutParticipantId: true, standing: true, replacedAt: true },
    }) ?? Promise.resolve([])).catch(() => [])) ?? []) as any[] : [];
    const namesOfParty = (pid: string) => {
      const p = parties.find((x) => x.id === pid);
      return [p?.user?.firstName, String(p?.nameGiven ?? '').split(/\s+/)[0], fullNameOf(p ?? {})].filter(Boolean) as string[];
    };
    /* Who the note names, by name: stored without names (namesOff), the names swapped in when served, as every other line. */
    const nameOfParty = (pid: string | null | undefined) => {
      const p = pid ? parties.find((x) => x.id === pid) : null;
      return p ? fullNameOf(p) || String(p.nameGiven ?? '').trim() || null : null;
    };
    const cleared = clearedThisWeek.map((d) => {
      const confirmed = !d.onParticipantId || confirmedWaits.has(d.id);
      const theirSide = confirmed ? null : theirSideOfIt(namesOfParty(d.fromParticipantId), (Array.isArray(theirLines) ? theirLines : []).filter((l) => l.participantId === d.onParticipantId && mayReadTheLine(l, thePerson(d.fromParticipantId))));
      return {
        fromParticipantId: d.fromParticipantId, onParticipantId: d.onParticipantId ?? null, onLabel: d.onLabel ? namesOff(d.onLabel) : null, what: namesOff(d.what),
        confirmed,
        ...(confirmed ? {} : { note: namesOff(whatTheyTriedInFull(d, nameOfParty(d.fromParticipantId))), ...(theirSide ? { theirSide: namesOff(theirSide) } : {}) }),
      };
    });

    /* WHAT ONLY THE LEAD CAN SETTLE, as Today reads it for the lead, read once, when the week is built (D-080, round 4 review). What is
       still open is the account's as it is now (the 21 December demo run, E; fix round 27, D-02-R27-01). A week gone reads only what was
       raised by its end (asOf): the week of 11 to 17 January, built again on the 21st, told the lead what Mercy said on the 18th (fix round
       25, D-12-R25-06), and then, built again with nothing, lost what the lead had to settle (fix round 26, K). */
    const leadsItems = ground.initiatorId
      ? (((await whatTodayReads(this.prisma, groundId, { userId: ground.initiatorId, isAdmin: false }, { everyThingForTheLead: true, markTargetsSaidAgain: true, asOf: week.end.getTime() > Date.now() ? null : at }).catch(() => ({} as any)))?.forTheLead ?? []) as any[])
      : [];
    const forTheLead = this.asThingsForTheLead(leadsItems, start, namesOff, account.waits);

    const lastAt = done.map((c) => c.completedAt).filter(Boolean).map((d) => new Date(d)).sort((a, b) => b.getTime() - a.getTime())[0] ?? null;
    const periods = [...new Set(done.filter((c) => !c.isSetup && typeof c.sessionNumber === 'number').map((c) => periodOf({ sessionNumber: c.sessionNumber, when: c.completedAt }, ground)))];

    const facts: TheWeeksFacts = {
      version: 2,
      cadence: ground.cadence ?? null,
      lastAt: lastAt ? lastAt.toISOString() : null,
      periods,
      eachPerson,
      /* A daily session left open is due once for each working day of the week it stayed open (final real-model check, item 14). */
      /*
       * THE WEEK'S HEADLINE COUNTS THE SAME PEOPLE, IN THE SAME CALENDAR WEEK, AS THE LINE ABOUT EACH OF THEM (fix plan 17, W3: D-02-R17-03,
       * D-12-R17-07, D-08-R17-07). It counted the round's sessions answered at any time, so D2U2's week read "100% of check-ins made this
       * week" beside six lines saying "has not checked in this week". A daily check-in is due each working day, so it still counts the
       * week's sessions, and only the answers made in the week.
       */
      checkIns: {
        due: thisWeeks.reduce((n, c) => n + c.people.length, 0) + (String(ground.cadence ?? '').toUpperCase() === 'DAILY' ? await this.theDaysLeftOpenThisWeek(ground, due, start, at) : 0),
        made: thisWeeks.reduce((n, c) => n + c.people.filter((mine) => mine.some((m) => !!m.answeredOn && m.answeredOn.getTime() <= at.getTime())).length, 0),
      },
      counts,
      targets,
      namedByMoreThanOne,
      settled,
      open,
      cleared,
      forTheLead,
      ...(sales ? { sales } : {}),
      ...(collections ? { collections } : {}),
    };
    return this.prisma.weeklyReport.upsert({
      where: { groundId_weekStart: { groundId, weekStart: key } },
      create: { groundId, weekStart: key, eachPerson: facts as any },
      update: { eachPerson: facts as any, builtAt: new Date() },
    });
  }

  /** Reads what was stored, for this reader. Builds nothing. */
  /**
   * `week` (decision 73): the Monday of an earlier week ("2026-09-21"), to read that week's report as it
   * was kept. Each week is its own row; a later week never overwrites an earlier one. Omitted, the
   * latest week is read.
   */
  /** Change 6: when the lead opens a stored weekly report, the time is recorded (a-lead-read-this-report.ts). It never fails the read. */
  async noteTheLeadRead(groundId: string, weekStart: string | null, userId: string): Promise<void> {
    await recordThatTheLeadReadTheWeek(this.prisma, groundId, weekStart, userId).catch((err: any) => console.warn(`A weekly report read was not recorded: ${err?.message}`));
  }

  async read(groundId: string, who: { userId: string; role?: string | null; organizationId?: string | null }, now: Date = new Date(), week?: string | null): Promise<TheWeeklySentences> {
    if (week != null && !/^\d{4}-\d{2}-\d{2}$/.test(week)) throw new BadRequestException('Pick a week by the date of its Monday, for example 2026-09-21.');
    /* Nobody held for a seat, or waiting for an admin's yes in this check-in's organisation, reads the weekly report either (privacy sweep finding 3, row 5). */
    await refuseSomeoneHeldForASeat(this.prisma as any, groundId, who.userId);
    const ground: any = await this.prisma.ground.findUnique({
      where: { id: groundId },
      select: {
        organizationId: true, initiatorId: true, createdByUserId: true, scenario: true, startedFrom: true, peersVisibleToEachOther: true, whoSeesTargets: true, cadence: true, cadenceDays: true,
        /* Decision 75, item 2: the admin asked to approve an evaluation check-in reads it. */
        status: true, approvedById: true, mode: true,
        participants: everybodyTheLettersBelongTo({ roleAsDescribed: true, cameThroughTheLink: true, user: { select: { firstName: true, lastName: true, email: true } } }),
      } as any,
    });
    if (!ground) throw new NotFoundException('That check-in could not be found, so go back to your check-ins and open it from the list.');
    const viewer: Viewer = { userId: who.userId, role: who.role, organizationId: who.organizationId, readsByDuty: await readsTheOrganisationByDuty(this.prisma, who.userId, who.organizationId) };
    const level = whatTheyMayRead(who.userId, viewer, ground);
    /* Somebody with no reach, and an admin who was not given access to an evaluation check-in, read nothing. */
    if (!level) throw new NotFoundException('That check-in could not be found, so go back to your check-ins and open it from the list.');

    const latest: any = week
      ? await this.prisma.weeklyReport.findUnique({ where: { groundId_weekStart: { groundId, weekStart: week } } })
      : await this.prisma.weeklyReport.findFirst({ where: { groundId }, orderBy: { weekStart: 'desc' } });
    if (!latest) return { weekStart: week ?? null, builtAt: null, saying: week ? 'There is no weekly report for that week.' : NOTHING_YET_THIS_WEEK, eachPerson: [] };

    const parties: any[] = ground.participants ?? [];
    const me = parties.find((p) => p.userId === who.userId) ?? null;
    const viewerIsLead = level === 'lead';
    const runsIt = ground.initiatorId === who.userId;
    /*
     * RELEASE 1'S SALES BOARD, SWITCHED ON PER ORGANISATION (release-one-sales-board). The week's deals are kept either way;
     * off, they are not served, and each target reads the count it was read at from what was said, as the week read before.
     */
    const releaseOne = await theReleaseOneSalesBoardIsOn(this.prisma, ground.organizationId);
    const facts = releaseOne ? theFactsIn(latest.eachPerson) : asTheWeekReadBeforeReleaseOne(theFactsIn(latest.eachPerson));

    const peersAreNamed = peersAreNamedOn(ground as any, { participantId: me?.id ?? null });
    const asWhom = viewerIsLead ? (parties.find((p) => p.partyType === PartyType.INITIATOR)?.id ?? me?.id ?? null) : me?.id ?? null;
    const visible = namesVisibleTo(asWhom, parties as any, viewerIsLead ? true : peersAreNamed);
    const called = whatEachLabelIsCalled(parties as any, { viewerIsLead, viewerParticipantId: me?.id ?? null, peersAreNamed });
    const labels = labelsForParties(parties as any);
    const allLabels = [...labels.values()];
    const myLabel = viewerLabelOf(me?.id ?? null, parties as any);
    /* THE ONE WRAPPER every sentence on this page goes through: names this reader may read, "you" for them. */
    const served = (text: string, asYou: boolean = true): string =>
      withoutInternalLabelsIn(withNames(text, visible, allLabels, { viewerLabel: asYou ? myLabel : null }), called) as string;
    const whoIs = (pid: string) => {
      const label = labels.get(pid) ?? '';
      return visible.get(label) ?? called.get(label.toLowerCase()) ?? 'A colleague';
    };

    /* THE SENTENCE ABOUT EACH PERSON. The lead reads every one; anybody else, only the one about themselves. */
    const stored = theSentencesIn(latest.eachPerson);
    const mine = viewerIsLead ? stored : stored.filter((s) => !!me && s.participantId === me.id);
    const eachPerson = mine.map((s) => {
      const isYou = !!me && s.participantId === me.id;
      return { who: isYou ? 'You' : whoIs(s.participantId), isYou, says: served(s.says, isYou) };
    });

    /* A goal the lead has not told its person about is in no number and no sentence anybody but whoever runs the check-in reads
       (decisions 48, 56 and 86). Facts are kept whole; this is what is served. */
    const runsTheCheckIn = theyRunThisCheckIn({ userId: who.userId, role: who.role, organizationId: who.organizationId }, ground);
    const notTold: any[] = runsTheCheckIn ? [] : (((await ((this.prisma as any).personObjective?.findMany?.({
      where: { groundId, awareness: 'NOT_TOLD' },
      select: { id: true, participantId: true, text: true, awareness: true, authoredBy: true, createdAt: true },
    }) ?? Promise.resolve([])).catch(() => [])) ?? []) as any[]);
    const asObjectives = (facts?.targets ?? []).map((t: any) => ({ ...t, setByParticipantId: t.setByTheHolder ? t.ownerParticipantId ?? null : null }));
    const finish = <T,>(served: T): T => (notTold.length
      ? withoutGoalsNotToldIn(served, theWordsOfWhatTheLeadHasNotToldThemAbout(asObjectives, notTold, parties, false))
      : served);

    const out: TheWeeklySentences = { weekStart: latest.weekStart, builtAt: latest.builtAt, eachPerson };
    if (!eachPerson.length) out.saying = viewerIsLead ? NOTHING_YET_THIS_WEEK : 'Nothing has been written about you this week yet.';
    if (!facts) return finish(out);
    /* Somebody who leads the same department, and is not in this check-in, reads the sentence rule above and nothing more. */
    const byDuty = !viewerIsLead && !me && readsByTheirDuty(viewer, ground);
    if (!viewerIsLead && !me && !byDuty) return finish(out);

    /* A daily check-in's week to its last check-in, and when it was written (W-1), where Release 1's switch is on; off, as before. */
    const zone = (await theOrganisationsZone(this.prisma as any, ground.organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
    out.heading = theWeeksHeading(latest.weekStart, facts.lastAt, now, releaseOne ? { cadence: facts.cadence ?? ground.cadence ?? null, writtenAt: latest.builtAt, zone } : { zone });
    /* The week in words, by label, where the week kept it and Release 1's switch is on (the-sales-week-in-words). */
    const words = releaseOne && facts.sales?.words ? facts.sales.words : null;
    /* The stall rule as the board reads it now (5df571256): with none set, no deal hit a stall rule, whatever the week kept. */
    if (releaseOne && facts.sales && (await theStallRuleOnRecord(this.prisma, groundId).catch(() => ({ days: null } as any))).days === null) {
      facts.sales = { ...facts.sales, stallDays: null, stalled: 0, stalledDeals: [] };
    }
    out.whatThisIs = whatThisReportIs(facts.cadence ?? ground.cadence ?? null);

    /* THE WEEK IN NUMBERS. The team's check-ins, the things said with proof, and every target this reader may read. */
    const sum = (xs: AWeeksCount[]) => xs.reduce((a, c) => ({ said: a.said + c.said, documented: a.documented + c.documented, estimated: a.estimated + c.estimated, fromMemory: a.fromMemory + c.fromMemory }), { said: 0, documented: 0, estimated: 0, fromMemory: 0 });
    const theirCounts = viewerIsLead || byDuty ? sum(facts.counts) : sum(facts.counts.filter((c) => c.participantId === me?.id));
    const shownTargets = targetsFor(
      facts.targets.map((t) => ({ ...t })) as any[],
      me?.id ?? null,
      ground.whoSeesTargets === 'EVERYBODY' ? 'everybody' : 'their own',
      /* Every share, to whoever reads the whole check-in, admins included (decision 86). */
      { isLead: runsIt, seesEveryShare: viewerIsLead },
    ).shown as any[];
    /* IN AN ANCHOR CHECK-IN THE LEAD'S AIMS ARE THE LEAD'S ALONE (decision 96, item 8): what she said she is carrying and wants the team to understand
       reaches a person in it only once she says so. The check-in page and the board are walled that way; the week in numbers read her aims aloud to
       every person in the team ("wairimu is aiming for the team to understand that..."), found in the anchor walk. Whoever runs the check-in reads them. */
    const theLeadsAimsAreHers = !runsTheCheckIn && aGroundIsTheAnchors(ground as any);
    const shownUntold = withoutWhatTheLeadHasNotToldThemAbout(
      (theLeadsAimsAreHers ? [] : shownTargets).map((t: any) => ({ ...t, setByParticipantId: t.setByTheHolder ? t.ownerParticipantId ?? null : null })), notTold, parties, runsTheCheckIn,
    ).kept as any[];
    const whoseIs = (t: any) => (!t.ownerParticipantId ? 'team' as const : t.ownerParticipantId === me?.id ? 'you' as const : { label: labels.get(t.ownerParticipantId) ?? 'A colleague' });
    /* Aims and limits (Hafsah, 1 October, decision 73): whoever runs the check-in reads them; a person
       in it reads them only where the check-in's "who sees targets" is EVERYBODY, as on the board.
       With THEIR_OWN they read the counts alone. An admin who only reads, the chief executive included,
       reads them too (decision 86, which reverses that part of decision 73). */
    const readsTheAims = viewerIsLead || byDuty || (!!me && ground.whoSeesTargets === 'EVERYBODY');
    /*
     * ON A SALES CHECK-IN (Hafsah's answer of 17 October): check-ins made, then the week's deals, then only the targets the
     * lead set that the deals count, each read like the board's counts. Every other check-in reads as it always has.
     */
    const targetFigures = (facts.sales
      ? theSalesTargetsToList(shownUntold).map((t) => ({ t, f: aSalesTargetThisWeek(t, whoseIs(t), readsTheAims) }))
      : shownUntold.map((t) => ({ t, f: aTargetThisWeek(t, whoseIs(t), readsTheAims) }))).filter((x) => !!x.f) as { t: any; f: AFigure }[];
    /* What each person last reported, beside the count it is not yet part of, as the board says it: to whoever runs it, and to the person. */
    for (const x of targetFigures) {
      const beside = ((x.t.reported ?? []) as AFigureReported[]).filter((r) => runsTheCheckIn || r.participantId === me?.id)
        .map((r) => whatTheyReportedBesideTheTarget({ ...r, on: new Date(r.on) }, { name: whoIs(r.participantId), isYou: r.participantId === me?.id }, x.t.count, now))
        .filter(Boolean);
      if (beside.length) x.f = { ...x.f, says: [x.f.says, ...beside].join(' ') };
    }
    /*
     * On a sales check-in, the kit's five (Hafsah's point 23, 18 October): check-ins made, deals moved stage, moves backed by a
     * photo or document, sales closed, and deals at the stall rule, counted from the deals. No list of targets and aims: the
     * board reads each of them.
     */
    out.inNumbers = (facts.sales
      ? [theCheckInsMade(facts.checkIns.due, facts.checkIns.made), ...theSalesWeekFigures(facts.sales)]
      : [
        theCheckInsMade(facts.checkIns.due, facts.checkIns.made),
        theThingsWithProof(theirCounts.said, theirCounts.documented, !viewerIsLead && !byDuty),
        ...targetFigures.map((x) => x.f),
      ]).filter((f): f is AFigure => !!f).map((f) => ({ figure: f.figure, of: served(f.of), says: served(f.says) }));
    /* The chief executive or finance, by their duty, read the team's week in numbers. What is about one person stays with that person and the lead. */
    if (byDuty) { delete out.saying; return finish(out); }

    /*
     * WHAT THIS WEEK SHOWS, ON A SALES CHECK-IN, FROM THE DEALS (Hafsah's point 24): the team in a sentence, then what each person's
     * own deals did, never a count of the words somebody named. A person reads only what is about their own deals.
     */
    const sayAs = (pid: string | null): string => (pid && me && pid === me.id ? 'you' : pid ? whoIs(pid) : 'somebody');
    const reader = { whole: viewerIsLead, me: me?.id ?? null };
    const shows = facts.sales ? whatTheSalesWeekShows(facts.sales, reader, sayAs, zone) : null;
    let theirsInWords: { participantId: string; says: string }[] = [];
    if (shows && words) {
      /* W-3: what each person sold and one line about the work, a person reading only their own; W-8: the deals that wait on one person each. */
      /* With no line about the work, the one thing the record shows next (a customer gone quiet, the criteria); a customer gone quiet always. */
      const theirs = words.shows.filter((x) => viewerIsLead || (!!me && x.participantId === me.id)).map((x) => {
        const p = (facts.sales?.people ?? []).find((y) => y.participantId === x.participantId);
        const next = p && facts.sales ? theOneThingTheRecordShowsNext(p, facts.sales, sayAs, zone, { notThePayment: true, onlyAQuietCustomer: !!x.aboutTheWork }) : '';
        return { ...x, says: next ? `${x.says} ${next}` : x.says };
      });
      const opening = viewerIsLead && facts.sales?.people ? theTeamsWeekInASentence(facts.sales.people) : null;
      shows.paragraphs = [opening, theirs.map((x) => x.says).join(' ')].filter((x): x is string => !!x && !!x.trim());
      theirsInWords = theirs.map((x) => ({ participantId: x.participantId, says: x.says }));
    }
    if (shows) {
      out.whatThisWeekShows = shows.paragraphs.map((x) => served(x));
      /* Each person's own sentences, the same words as above where the week kept them (W-3). */
      if (words) shows.eachPerson = theirsInWords;
      out.eachPerson = shows.eachPerson.map((x) => {
        const isYou = !!me && x.participantId === me.id;
        return { who: isYou ? 'You' : whoIs(x.participantId), isYou, says: served(x.says) };
      });
      if (out.eachPerson.length) delete out.saying;
    }

    /* WHAT CAME UP ACROSS THE TEAM: who named what is about other people, so only for readers of the whole check-in. */
    out.acrossTheTeam = viewerIsLead && !shows ? whatCameUpAcrossTheTeam(facts.namedByMoreThanOne).map((s) => served(s, false)) : [];
    if (viewerIsLead && words?.oneEach) out.acrossTheTeam = [served(words.oneEach, false)];

    /* THINGS THAT HAPPENED IN THREE CHECK-INS IN A ROW: only patterns seen this week, under the pattern rule. */
    out.threeInARow = await this.threeInARow(groundId, ground, facts, me, who.userId, labels, whoIs, now);
    /* W-4: a promise carried over three check-ins running, under the same rule as the board (standing decision 5 as changed). */
    for (const x of words?.threeInARow ?? []) {
      if (!viewerIsLead && !(me && x.participantId === me.id)) continue;
      const isYou = !!me && x.participantId === me.id;
      out.threeInARow.push({ who: isYou ? 'You' : whoIs(x.participantId), isYou, says: served(x.says, isYou) });
    }

    /* WHAT PEOPLE SAID, AND WHAT THE PROOF SHOWS: totals for the whole check-in, or the reader's own. */
    out.saidAndProof = whatWasSaidAndWhatTheProofShows(theirCounts, !viewerIsLead);
    /* W-5: on a sales week, the prices nothing written backs, named, a person reading only their own. */
    if (words) {
      const prices = thePricesOnlySaid(words.pricesOnlySaid.filter((x) => viewerIsLead || (!!me && x.ownerParticipantId === me.id)), (pid) => whoIs(pid ?? ''), !viewerIsLead);
      if (prices) out.saidAndProof = served(prices);
    }

    /* WHAT CHANGED. A person reads their own; readers of the whole check-in read everybody's. */
    const mayRead = (pid: string | null) => viewerIsLead || (!!me && pid === me.id);
    const whoDid = (pid: string | null) => (pid && me && pid === me.id ? 'You' : pid ? labels.get(pid) ?? 'Somebody' : 'Somebody');
    const settled = facts.settled.filter((c) => mayRead(c.participantId));
    const moved = [
      ...settled.filter((c) => c.status === 'DONE').map((c) => aCommitmentThatSettled(c, whoDid(c.participantId))),
      ...facts.cleared.filter((d) => mayRead(d.fromParticipantId)).map((d) => aHandoffThatCleared(
        d,
        whoDid(d.fromParticipantId),
        d.onParticipantId ? (d.onParticipantId === me?.id ? 'you' : labels.get(d.onParticipantId) ?? 'a colleague') : d.onLabel,
      )),
    ].filter((s): s is string => !!s).map((s) => served(s));
    const dropped = settled.filter((c) => c.status !== 'DONE').map((c) => aCommitmentThatSettled(c, whoDid(c.participantId))).filter((s): s is string => !!s).map((s) => served(s));
    const result = targetFigures.filter((x) => movedThisWeek(x.t)).map((x) => served(x.f.says));
    out.whatChanged = {
      moved: moved.length ? moved : [NOTHING_MOVED],
      dropped: dropped.length ? dropped : [NOTHING_DROPPED],
      result: result.length ? result : [NO_RESULT],
    };
    /* On a sales check-in, what changed is read from the deals, as the kit has it: "Nyama Choma Palace bought. There is a payment record." */
    const changedInTheDeals = facts.sales ? whatChangedInTheSalesWeek(facts.sales, reader, sayAs) : null;
    if (changedInTheDeals) out.whatChanged = { moved: changedInTheDeals.moved.map((x) => served(x)), dropped: changedInTheDeals.dropped, result: changedInTheDeals.result };
    /* W-6: the kit's Adapted row, how somebody changed the way they work, a person reading only their own. */
    const adapted = (words?.adapted ?? []).filter((x) => viewerIsLead || (!!me && x.participantId === me.id)).map((x) => served(x.says, !!me && x.participantId === me.id));
    if (out.whatChanged && adapted.length) out.whatChanged = { ...out.whatChanged, adapted };

    /* FOR YOU TO DO NEXT WEEK. What only the lead can settle is the lead's alone; a person reads what
       they said they would do; an admin who only reads the check-in has nothing here to do. */
    if (runsIt) {
      /* A difference that is only a target said again is not one where Release 1's switch is on (point 9), as on the board and Today. */
      /*
       * W-7: on a sales week read from the record, in the order to do them: the answers people wait on, the decision she promised, a
       * promise carried over, her rule for a sale, a customer gone quiet. What Today kept beside them stays where the record says
       * nothing more about it; a goal she has not told its person about stays on Today, where its own words are.
       */
      const ranked = (words?.forTheLead ?? []).map((t) => forTheLeadToDo(t));
      const tokens = (t: string) => (t.match(new RegExp(String.raw`\b(?:[A-Z][a-z]{2,}|${A_NUMBER})\b`, 'g')) ?? ([] as string[])).filter((w: string) => w.length >= 3 && !/^(?:Participant|Decide|Answer|Tell|You|The|Sort|What)$/.test(w));
      const saidAlready = new Set(ranked.flatMap((t) => tokens(`${t.do} ${t.why}`)));
      /* A wait that has ended is not hers to do. The week is built again whenever the record changes, from the account, so what is kept
         already leaves it out, and opening the page reads no wait (one-source plan, step 4; retest 22, D-02-R22-03; the 21 December demo run,
         F2.3). */
      const kept = (facts.forTheLead ?? [])
        .filter((t) => !(releaseOne && t.onlyATargetSaidAgain))
        .filter((t) => !(words && t.untoldGoal))
        .filter((t) => !(words && (t.from === 'a blocker' || t.from === 'a blocker that keeps coming back') && tokens(`${t.do} ${t.why}`).some((w) => saidAlready.has(w))))
        .map(({ onlyATargetSaidAgain: _o, untoldGoal: _u, ...t }) => forTheLeadToDo(t));
      /* On a sales check-in, each deal at the stall rule is hers to ask about, from the plan's own rule (Hafsah's point 25). */
      const stalled = facts.sales ? theStalledDealsToAskAbout(facts.sales, sayAs, zone) : [];
      out.forNextWeek = [...ranked, ...kept, ...stalled].map((t) => ({ do: served(t.do), why: served(t.why), comesFrom: t.comesFrom, ...(t.aboutIds?.length ? { aboutIds: t.aboutIds } : {}) }));
      if (words) out.forNextWeekIsRanked = true;
    }
    else if (me) out.forNextWeek = facts.open.filter((c) => c.participantId === me.id).map(yourOwnToDo).filter((t): t is AThingToDo => !!t).slice(0, 5).map((t) => ({ do: served(t.do), why: t.why, comesFrom: t.comesFrom }));

    /*
     * THE WEEK ON THE BILLS (Release 2, pull request 2; the-collections-reports), where the week kept them and the switchboard still
     * picks the collections board: check-ins made, then collected this week, due, overdue and paid with proof, counted from the bills
     * this reader may read; what this week shows, what changed, what was said and what the proof shows, and what to do next week.
     */
    const theBills = (facts as any).collections as TheCollectionsWeek | undefined;
    if (theBills && Array.isArray(theBills.bills) && (await theCollectionsBoardIsPicked(this.prisma, groundId).catch(() => false))) {
      const wz = (await theOrganisationsZone(this.prisma as any, ground.organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
      const nameOf = (pid: string | null): string => (pid && me && pid === me.id ? 'you' : pid ? whoIs(pid) : 'somebody');
      const week = theCollectionsWeekServed(theBills, { runsIt: viewerIsLead, participantId: me?.id ?? null }, nameOf, wz);
      out.inNumbers = [theCheckInsMade(facts.checkIns.due, facts.checkIns.made), ...week.inNumbers]
        .filter((f): f is AFigure => !!f).map((f) => ({ figure: f.figure, of: served(f.of), says: served(f.says) }));
      out.whatThisWeekShows = week.whatThisWeekShows.map((x) => served(x));
      if (out.whatThisWeekShows.length) delete out.saying;
      out.whatChanged = { moved: week.whatChanged.moved.map((x) => served(x)), dropped: week.whatChanged.dropped.map((x) => served(x)), result: week.whatChanged.result.map((x) => served(x)) };
      out.saidAndProof = served(week.saidAndProof);
      if (runsIt || me) out.forNextWeek = [...(runsIt ? (out.forNextWeek ?? []) : []), ...week.forNextWeek.map((t) => ({ do: served(t.do), why: served(t.why), comesFrom: t.comesFrom }))].slice(0, 8);
    }
    return finish(out);
  }

  /** Today's items for the lead as the week says them, with a blocker raised before the week read as one that keeps coming back. */
  private asThingsForTheLead(items: any[], start: Date, namesOff: (t: string) => string, waits: readonly { id: string; createdAt: Date }[]): AThingForTheLead[] {
    const raisedAt = new Map(waits.map((d) => [d.id, d.createdAt]));
    return items.map((x) => {
      const id = String(x.id ?? '');
      const from = aBlockerFromBeforeTheWeek(whereItComesFrom(id), id.startsWith('handoff-') ? raisedAt.get(id.slice('handoff-'.length)) : null, start);
      return { do: namesOff(x.decide), why: namesOff(x.why), ...(x.changes ? { changes: namesOff(x.changes) } : {}), from, ...(x.onlyATargetSaidAgain ? { onlyATargetSaidAgain: true as const } : {}), ...(id.startsWith('not-told-') ? { untoldGoal: true as const } : {}), ...(Array.isArray(x.aboutIds) && x.aboutIds.length ? { aboutIds: x.aboutIds as string[] } : {}) };
    });
  }

  /** The patterns this reader may read, as they read them everywhere else, that came up in a period of this week. */
  private async threeInARow(groundId: string, ground: any, facts: TheWeeksFacts, me: any, readerUserId: string, labels: Map<string, string>, whoIs: (pid: string) => string, now: Date) {
    if (!facts.periods.length) return [];
    if (!(await thePersonJudgementsAreOnFor(this.prisma, groundId))) return [];
    /* A failed read fails the page; it never reads as "Nothing happened three check-ins in a row this week." (D-241). */
    const rows: any[] = ((await (this.prisma as any).patternDetection?.findMany?.({ where: { groundId }, select: PATTERN_ROW_SELECT })) ?? []) as any[];
    const lead = (ground.participants ?? []).find((p: any) => p.partyType === PartyType.INITIATOR) ?? null;
    const served = servedPatterns(rows, { participantId: me?.id ?? null, runsIt: runsItForAPattern(ground, readerUserId) }, {
      leadParticipantId: lead?.id ?? null,
      isDaily: ground.cadence === 'DAILY',
      now,
    });
    /*
     * OVER THE WHOLE RECORD UP TO THIS WEEK (20-day run, day 01, D-080). Only patterns with an instance in this week's own check-ins were kept,
     * so Musa's late paper checks, seen in check-ins 1 to 3 and said again in 4, read "Nothing happened three check-ins in a row this week."
     * A pattern that holds by the end of this week is this week's, whichever check-ins it was seen in.
     */
    const upTo = Math.max(...facts.periods);
    /* What the record shows about each person (layer 2), for whoever runs it only (F2, 2 November 2026). */
    const people = runsItForAPattern(ground, readerUserId) ? await theNewestRecordOfEachPerson(this.prisma, groundId) : [];
    const acrossTime = theRecordAsServedPatterns(people.map((one) => ({
      ...one,
      record: { ...one.record, patterns: one.record.patterns.filter((p) => p.instances.some((i) => periodOf({ sessionNumber: i.sessionNumber, when: i.on }, ground) <= upTo)) },
    })));
    return [
      ...served.filter((p) => (rows.find((r) => r.id === p.id)?.seenInSessions ?? []).some((n: number) => n <= upTo)),
      ...acrossTime,
    ]
      .filter((p) => p.yours || labels.has(p.participantId))
      .map((p) => {
        const heading = /[.!?]$/.test(p.heading) ? p.heading : `${p.heading}.`;
        return { who: p.yours ? 'You' : whoIs(p.participantId), isYou: p.yours, says: `${heading} ${p.howOften}` };
      });
  }
}
