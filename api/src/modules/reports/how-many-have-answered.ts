import { CheckInStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { isAnAnswer, wasAQuietClose, isAnAccountGiven } from '../grounds/an-answer-includes-a-refusal';
import { checksInOnlyWhenTheyChoose, whoASessionCounts } from '../grounds/the-lead-checks-in-when-they-choose';
import { THE_LEAD_ONLY_ASKS } from '../grounds/the-lead-who-only-asks';
import { awayUntilOn } from '../suites/who-is-away';
import { theRoundOn } from '../grounds/this-sessions-count';
import { isHeldAtTheDoor } from '../grounds/who-an-admin-did-not-let-in';
import { sessionsAPauseOpened } from '../grounds/a-round-that-could-be-answered';
import { theyAnsweredIn } from '../board/a-day-they-checked-in';

/**
 * WHO HAS ANSWERED, COUNTED IN ONE PLACE (Hafsah, 1 November 2026: "'who has answered' is counted in one place, and every page reads
 * it"; she approved counting everyone on the check-in, as the prototype does: "5 of 6 have checked in today; Omar hasn't yet").
 *
 * WHY. On the assessment test one session read "2 of 4" on the board, "1 of 1" on the report index, "Two of the four people have
 * answered so far" in Ask, and "100% of check-ins made this week" in the weekly report, on the same day. This file exported three
 * populations (who a round waits on, who the header counts, and a query of its own), and the check-in page kept a fourth copy in the
 * browser. There is one now: `whoHasAnswered`. Everything else here is that function, with a query in front of it or a shape behind it.
 *
 * THE RULE. Everybody on the check-in is counted, including somebody invited who has not joined yet (named as not joined, so the page
 * can say so) and somebody whose invitation ran out. Left out, by decisions already made: the lead, who checks in when they choose and
 * counts only in a session they answered (decision 133); a lead who only asks, in the anchor's situations; somebody an admin has not
 * let in, who cannot answer (decision 77); and somebody on approved leave who has not answered (week 23), named as away. Whatever any of
 * them did answer counts. A decline is an answer; a session the clock closed with nothing said is not.
 */

/** What either half needs of a person to decide whether this session waits on them. */
export interface SomebodyWhoMightAnswer {
  id: string;
  managingOnly?: boolean | null;
  /** INITIATOR is the lead, who checks in only when they choose (decision 133). */
  partyType?: string | null;
  userId?: string | null;
  invitedAt?: Date | string | null;
  inviteTokenExpiresAt?: Date | string | null;
  /**
   * The last day of approved leave that covers today, when they are away (week 23). Somebody who is
   * away is not waited on, and is not counted as still to answer; if they answer anyway, they count.
   */
  awayUntil?: string | null;
  /**
   * Not let in by an admin yet (decision 77): `notLetIn`, or the user's own hold. They cannot answer,
   * so no count waits on them and they are not in "N of M". See who-an-admin-did-not-let-in.ts.
   */
  notLetIn?: boolean;
  /**
   * Invited and has not joined yet (accepted the invitation, or come in): see invited-not-joined-yet.ts. Not
   * waited on and not in "N of M", in every session alike, until they join (Hafsah, 13 October 2026).
   */
  notJoinedYet?: boolean;
  /** This session's rows for them, whatever the state. With `closedReason` and their person turns, a session the clock closed with nothing said is told apart. */
  checkIns?: { status: string; sessionNumber?: number; closedReason?: string | null; isSetup?: boolean | null; turns?: unknown[] | null; completedAt?: Date | string | null }[];
}

/*
 * A SET-UP IS NOT AN ANSWER (Msingi rounds 5 to 7, R5-17 and R6-2). The lead's set-up conversation is stored as a session 1 row, and the
 * one count read it as the lead answering session 1, so a one-person spend check-in told Baraka and Fatuma "All 2 of them have
 * answered". The rule is said here, once, for every row any caller hands the count.
 */
const theirSessions = (p: SomebodyWhoMightAnswer) => (p.checkIns ?? []).filter((c) => !c.isSetup);

/* A session the clock closed where the person said nothing is not an answer (57e7f40e5): the same rule as the query below, over rows in hand. */
const theyAnswered = (p: SomebodyWhoMightAnswer, sessionNumber: number): boolean =>
  theirSessions(p).some((c) => (c.sessionNumber ?? sessionNumber) === sessionNumber && isAnAnswer(c) && !wasAQuietClose(c));
/*
 * AN ANSWER OF THEIRS IS IN IT, FINISHED OR NOT: the board's one rule (theyAnsweredIn), over the row's own person turns. Mercy Jeptoo answered
 * by email and her session stayed open while it was read, so Differences said "1 person has still to answer" and her lead's questions said
 * "Mercy Jeptoo has not answered this check-in" (D-12-R3-02). Somebody with an answer in a session they have not finished has started it:
 * not still to answer, and not checked in either, so the count keeps "has started and not finished yet".
 */
const theyStarted = (p: SomebodyWhoMightAnswer, sessionNumber: number): boolean =>
  theirSessions(p).some((c) => (c.sessionNumber ?? sessionNumber) === sessionNumber && theyAnsweredIn(c as any));
/* ...and it is closed, so nobody waits on them for it either. */
const theClockClosedIt = (p: SomebodyWhoMightAnswer, sessionNumber: number): boolean =>
  theirSessions(p).some((c) => (c.sessionNumber ?? sessionNumber) === sessionNumber && isAnAnswer(c) && wasAQuietClose(c));

export interface WhoHasAnswered {
  sessionNumber: number;
  /** Everybody this session counts, in row order: the "6" of "5 of 6". */
  onTheCheckIn: string[];
  /** Of them, who has answered (a decline included): the "5". */
  answered: string[];
  /** Of them, who has not answered yet and whose session is still open: "Omar hasn't yet". */
  notYet: string[];
  /** Of those not answered yet, who has an answer of their own in it and has not finished: "Omar has started and not finished yet". Never still to answer. */
  started: string[];
  /** Of them, who was invited and has not joined yet, so a page can say that rather than "has not answered". */
  notJoined: string[];
  /** Of them, who answered by declining: an answer, and never counted as an account given. */
  declined: string[];
  /** Not counted: on approved leave and not answered, with the last day of it. */
  away: Record<string, string>;
  /** Not counted: an admin has not let them in, and they have not answered. */
  notLetIn: string[];
}

/** THE ONE COUNT. Pure, over rows the caller holds; `howManyHaveAnswered` puts the query in front of it. */
export function whoHasAnswered<T extends SomebodyWhoMightAnswer>(people: T[], sessionNumber: number, scenario?: string | null): WhoHasAnswered {
  const theLeadOnlyAsks = THE_LEAD_ONLY_ASKS.includes(scenario ?? '');
  const out: WhoHasAnswered = { sessionNumber, onTheCheckIn: [], answered: [], notYet: [], started: [], notJoined: [], declined: [], away: {}, notLetIn: [] };
  for (const p of people ?? []) {
    const did = theyAnswered(p, sessionNumber);
    /* Not on the check-in yet in this session: somebody added later, whose first session (in the team's numbering, inTheTeamsNumbering)
       comes after it. Olu, added in session 3, read "Juma, Neema and Olu haven't started yet" about session 2 (release test, 22 November). */
    if (!did && theirSessions(p).length > 0 && theirSessions(p).every((c) => (c.sessionNumber ?? sessionNumber) > sessionNumber)) continue;
    if (p.managingOnly && theLeadOnlyAsks) continue;
    if (checksInOnlyWhenTheyChoose(p, people) && !did) continue;
    if (isHeldAtTheDoor(p) && !did) { out.notLetIn.push(p.id); continue; }
    if (p.awayUntil && !did) { out.away[p.id] = p.awayUntil; continue; }
    out.onTheCheckIn.push(p.id);
    if (p.notJoinedYet === true && !did) out.notJoined.push(p.id);
    if (did) {
      out.answered.push(p.id);
      /* Said no: an answer, and no account given (isAnAccountGiven). A session finished and then opened again to take more words is an
         account given: Peter Langat's read as both answered and declined, so the round said he had checked in and the report that he had
         answered none (D-12-R14-03). */
      if (!theirSessions(p).some((c) => (c.sessionNumber ?? sessionNumber) === sessionNumber && isAnAccountGiven(c))) out.declined.push(p.id);
    } else if (!theClockClosedIt(p, sessionNumber)) {
      out.notYet.push(p.id);
      if (theyStarted(p, sessionNumber)) out.started.push(p.id);
    }
  }
  return out;
}

/** The people the one count counts, as rows: for a caller that goes on to read something of each. */
export function whoIsInTheRound<T extends SomebodyWhoMightAnswer>(people: T[], sessionNumber: number, scenario?: string | null): T[] {
  const on = new Set(whoHasAnswered(people, sessionNumber, scenario).onTheCheckIn);
  return (people ?? []).filter((p) => on.has(p.id));
}

/** "N of M", from the one count. */
export function howManyInTheRoundAnswered<T extends SomebodyWhoMightAnswer>(people: T[], sessionNumber: number, scenario?: string | null): { answered: number; ofPeople: number } {
  const c = whoHasAnswered(people, sessionNumber, scenario);
  return { answered: c.answered.length, ofPeople: c.onTheCheckIn.length };
}

export interface HowManyHaveAnswered {
  answered: number;
  expected: number;
  /** Everybody this session waits on, in row order. */
  expectedIds: string[];
  /** Participant ids of people who are away today, with the last day of it, and who are not waited on. */
  awayUntil: Record<string, string>;
  /** Participant ids still expected. Names are the caller's business; this file knows none. */
  waitingOn: string[];
  /** Of those who answered, how many gave an account (COMPLETED) rather than declining. */
  completed: number;
  /** Who answered, a decline included, in row order. */
  answeredIds: string[];
  /** Who said no. A decline is an answer and is never counted as an account given. */
  declinedIds: string[];
  /** Who has an answer of their own in it and has not finished: started, never still to answer. */
  startedIds: string[];
  /** Participant ids of people an admin has not let in yet, who are not counted (decision 77). */
  notLetInIds: string[];
  /** Participant ids of people invited who have not joined yet, who are not counted (Hafsah, 13 October). */
  notJoinedIds: string[];
}

/**
 * WHO WAS ASKED FOR THIS SESSION AND WHO ANSWERED, read from the round's one owner (theRoundOn, one-source audit R4): its people, marked
 * as the door reads them, its rows in the team's numbering with what each person sent, and the leave the count reads. sessionNumber is the
 * team's session, the one every clock serves; a late joiner's own first session is counted in the team's session it fell in.
 */
export async function howManyHaveAnswered(prisma: PrismaService, groundId: string, sessionNumber: number): Promise<HowManyHaveAnswered> {
  const now = new Date();
  const round = await theRoundOn(prisma, groundId, { now }).catch(() => null);
  const people: SomebodyWhoMightAnswer[] = ((round?.participants ?? []) as any[]).map((p) => ({
    ...p, awayUntil: awayUntilOn(round?.leave?.get(p.id), now), checkIns: (round?.rows ?? []).filter((c) => c.participantId === p.id),
  }));
  const c = whoHasAnswered(people, sessionNumber, round?.scenario);
  return {
    answered: c.answered.length,
    expected: c.onTheCheckIn.length,
    expectedIds: c.onTheCheckIn,
    awayUntil: c.away,
    waitingOn: c.notYet,
    completed: c.answered.length - c.declined.length,
    answeredIds: c.answered,
    declinedIds: c.declined,
    startedIds: c.started,
    notLetInIds: c.notLetIn,
    notJoinedIds: c.notJoined,
  };
}

/**
 * WHO ANSWERS THIS CHECK-IN, AS A CHECK-IN DESCRIBES ITSELF (fix plan, pattern 1; quarter test). People and setup said "7 people
 * answer every weekday" while Today said "1 of 5 have checked in": it counted the lead, who checks in when she chooses, and Samuel, who
 * was invited and had not joined. This is the round's own rule (whoIsInTheRound) for a round nobody has answered yet, without the
 * leave of the day: everybody a session waits on.
 */
export function whoAnswersThisCheckIn<T extends { managingOnly?: boolean | null; partyType?: string | null; userId?: string | null; notJoinedYet?: boolean | null }>(people: T[], scenario?: string | null): T[] {
  const asARound = (people ?? []).map((p, i) => ({ ...p, id: String(i), awayUntil: null, notJoinedYet: p.notJoinedYet === true, checkIns: [] }));
  const on = new Set(whoHasAnswered(asARound, Number.MAX_SAFE_INTEGER, scenario).onTheCheckIn);
  return (people ?? []).filter((_, i) => on.has(String(i)));
}

/**
 * THE ONE COUNT AS IT IS SERVED: who is counted and who has answered, and nothing of anybody's leave. Somebody on leave is simply not
 * counted, with no reason given. Who is away, and until when, is served once, shaped for each reader (awayUntilAsServed,
 * suites/who-is-away.ts): a guest from another organisation is never told anybody's leave but their own (1 October 2026), and the
 * count carried every date to every reader until 2 November 2026.
 */
export type TheServedCount = Omit<WhoHasAnswered, 'away'>;
const asServed = ({ away: _leaveIsNotServedHere, ...c }: WhoHasAnswered): TheServedCount => c;

/**
 * THE ONE COUNT OF EVERY SESSION, FROM PEOPLE ALREADY MARKED (who has not joined, who is not let in, who is away) AND CARRYING THEIR
 * OWN ROWS: the count theRoundOn serves (grounds/this-sessions-count.ts), which the check-in page, the list and the board call on the rows they have
 * already read (grounds/this-sessions-count.ts, theSessionAndItsCount), so the clock's session and every other session are one count.
 * Every session so far, and the next, so a page asking about a round nobody has a row for yet reads it too; `upTo` adds the sessions up
 * to the clock's own.
 */
export function eachSessionsServedCount(
  people: (SomebodyWhoMightAnswer & { checkIns?: { sessionNumber?: number | null; availableFrom?: Date | string | null; createdAt?: Date | string | null }[] | null })[],
  scenario?: string | null,
  upTo = 0,
  /** When Groundwork paused for the organisation. A round opened after it was never sent to anybody, so it has no count at all (run 9: "0 of 3 checked in" for rounds in the pause). */
  pausedFrom?: Date | string | null,
): Record<number, TheServedCount> {
  const last = Math.max(0, upTo - 1, ...(people ?? []).flatMap((p) => (p.checkIns ?? []).map((c: any) => Number(c.sessionNumber) || 0)));
  const sessions = Array.from({ length: last + 1 }, (_, i) => i + 1);
  const thePauseOpened = sessionsAPauseOpened((people ?? []).flatMap((p) => p.checkIns ?? []), pausedFrom);
  return Object.fromEntries(sessions.filter((n) => !thePauseOpened.has(n)).map((n) => [n, asServed(whoHasAnswered(people as any, n, scenario))]));
}

/** The one count of each session kept to the people a reader may see: the same as counting only them, since each person counts alone. */
export function forThesePeople(counts: Record<number, TheServedCount> | undefined, ids: ReadonlySet<string>): Record<number, TheServedCount> {
  const keep = (xs: string[]) => xs.filter((x) => ids.has(x));
  return Object.fromEntries(Object.entries(counts ?? {}).map(([n, c]) => [n, {
    ...c, onTheCheckIn: keep(c.onTheCheckIn), answered: keep(c.answered), notYet: keep(c.notYet), started: keep(c.started ?? []), notJoined: keep(c.notJoined), declined: keep(c.declined),
    notLetIn: keep(c.notLetIn),
  }]));
}
