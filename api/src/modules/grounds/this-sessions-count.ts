import { theQuietHoursNow } from '../../common/the-clock';
import { sessionsAPauseOpened } from './a-round-that-could-be-answered';
import { theSessionClock, holdsTheClock, type TheSessionClock } from '../board/one-count-for-the-sessions';
import { inTheTeamsNumbering } from '../board/which-round-is-open';
import { isASessionOfTheirs } from './the-sessions-done';
import { owesThisSession } from './the-lead-checks-in-when-they-choose';
import { isNotLetInYet, whoIsNotLetInYet, markedNotLetIn } from './who-an-admin-did-not-let-in';
import { whoHasNotJoinedYet } from './invited-not-joined-yet';
import { howACheckInIsGoing } from './how-a-check-in-is-going';
import { totalSessionsFor } from './session-count';
import { theCheckIn } from './which-check-in-it-is';
import { whoHasAnswered, eachSessionsServedCount, type TheServedCount, type HowManyHaveAnswered } from '../reports/how-many-have-answered';
import { awayUntilOn, type Stretch } from '../suites/who-is-away';
import { nameToCall, SOMEONE } from '../engagement/a-name-to-call-them';
import { andList } from '../reports/each-wait-under-whoever-holds-it';
import { leaveOfThePeopleOn } from '../suites/who-is-away';
import { whenTheseOrganisationsPaused } from '../billing/the-trial-grace';
import { withWhoIsNotLetInMarked } from './who-an-admin-did-not-let-in';
import { SAFE_PARTICIPANT_SELECT } from './safe-participant-select';
import { THE_FIELDS_A_SESSION_IS_TOLD_BY } from './the-sessions-done';
import { isAnAnswer } from './an-answer-includes-a-refusal';
import { whatEachPersonSent, markedWithWhatEachSent } from '../board/did-they-say-anything';

/**
 * THE SESSION, AND WHO IS IN IT AND WHO HAS ANSWERED IT, ONCE (Hafsah, 30 October 2026, first-experience round 1).
 *
 * A field lead with five people read "all three people have checked in" from Ask, "3 of 5 people have answered this session" on the
 * board, and a third count in the check-in page's header. Three counts of one session, each worked out its own way: the page counted
 * on the screen (`whoIsInRound`), Ask counted the rows of a round it chose itself, and the board left people who had not joined yet in
 * its count while the check-ins list took them out. A clinic lead's page said "Session 2 of 12" while her board said "Session 1 of 12",
 * because the page's clock counted the lead and the board's did not.
 *
 * This is the one owner. The clock is the board's (the team's: the lead checks in when she chooses, decision 133; nobody held at the
 * door or not yet joined holds it). The count is the board's own `howACheckInIsGoing` progress, for the clock's session, with everybody
 * invited and not joined yet marked, so they are out of "N of M" and said beside it ("Two more people are not counted yet, because they
 * were invited and have not joined yet."), as decided on 13 October. The board, the check-in's page and Ask all read it, and `says` is
 * the one sentence for it, so "N of M" never travels without the people it leaves out.
 */
export interface ThisSession {
  session: number;
  answered: number;
  ofPeople: number;
  /** Participant ids still waited on. Names are the reader's wall's business. */
  waitingOn: string[];
  /** Participant ids counted and not answered, a session the clock closed with nothing said included: "who has not checked in". */
  notAnswered: string[];
  /** Of them, who has an answer of their own in it and has not finished (the one count's `started`): never still to answer. */
  started: string[];
  /** Everybody counted has answered, and somebody is counted. "Everyone is in" reads this. */
  everyoneIn: boolean;
  /** Who is not counted and why, or null: "One more person is not counted yet, because an admin has not let them in." */
  notCountedSays: string | null;
  /** Who of them was invited and has not joined yet, or null: they are counted (Hafsah, 1 November), and said so: "One of them was invited and has not joined yet." */
  notJoinedSays: string | null;
  /** "Three of the five people have checked in for session 2.", then who (`whoSays`, for a reader who may read names, or else `notJoinedSays`), then `notCountedSays`. */
  says: string;
  /**
   * WHO, BY NAME (round 6, 1 November 2026: "1 of 2 answered" with nobody named, and a board that said Aisha was "partway through"
   * beside "Aisha has not answered"). Each person counted, once, in one state: "You and Aisha have checked in. David has started and
   * not finished yet. Neema has not started yet." Given only where the reader may read who has answered (`names` asked for).
   */
  whoSays: string | null;
  /**
   * Somebody other than the reader has answered this session, so there is something of theirs to read in it (round 6: three leads
   * looked everywhere for "the actual check-ins from my team"). Null where names were not asked for.
   */
  othersHaveAnswered: boolean | null;
}

export interface WhatTheCountReads {
  participants: any[];
  checkIns: any[];
  scenario?: string | null;
  timelineDays?: number | null;
  cadence?: string | null;
  /** The days a twice-a-week check-in meets on, so its sessions are counted as the board counts them. */
  cadenceDays?: number[] | null;
  runsUntilEnded?: boolean | null;
  /**
   * What each person sent to the check-in, by participant id (board/did-they-say-anything.ts, `whatEachPersonSent`). A session with no
   * turn of theirs is answered where they sent a file or a forward in its window, and the count marks its rows from this itself, so every
   * caller counts a session answered only by a file the same way. Null only where nothing was read.
   */
  sent: ReadonlyMap<string, readonly (Date | string)[]> | null;
}

/**
 * THE COUNT, AS THE APPROVED JOURNEY SAYS IT (stage 8, Hafsah, 1 November 2026): "2 of 4 have answered the second check-in", counting
 * everyone on the check-in. The same words on Today, the board, Ask and What's new, which all read `says`.
 *
 * IT NAMES THE CHECK-IN IT COUNTS (retest 32, D-12-R31-05). Lilian's Today said "In S2-12 Ndovu pipeline leak, nobody has checked in yet;
 * Esther and Baraka haven't started yet." Baraka had finished the first check-in on 14 January; the count was of the second. The count is of
 * one check-in, so its words say which, as "which check-in it is" says it everywhere (which-check-in-it-is.ts).
 */
export function theCountSaid(answered: number, ofPeople: number, started: number, session: number): string {
  /* Nobody in the session yet (an anchor lead alone, before her team is in): there is no count to say, never "0 of 0". */
  if (ofPeople <= 0) return '';
  const which = theCheckIn(session);
  /* Somebody with answers of their own in it, not finished or still being read, has not said nothing: the one count's `started` (Wanza's
     emailed answers read "Nobody has checked in yet", D-01-R5-01). */
  if (answered <= 0 && started > 0) return ofPeople === 1 ? `The one person in it has started ${which} and not finished yet` : `Nobody has finished ${which} yet`;
  if (answered <= 0) return `Nobody has answered ${which} yet`;
  if (answered >= ofPeople) return ofPeople === 1 ? `The one person in it has answered ${which}` : `All ${ofPeople} have answered ${which}`;
  return `${answered} of ${ofPeople} ${answered === 1 ? 'has' : 'have'} answered ${which}`;
}

/**
 * The people with who has not joined yet, and who is not let in yet, marked on them, by the one joined rule and the one door rule.
 * Every count reads people through this, so no reader leaves somebody in that another leaves out.
 */
export async function withWhoHasNotJoinedMarked<T extends { id: string }>(prisma: any, people: T[]): Promise<(T & { notJoinedYet?: boolean; notLetIn?: boolean })[]> {
  const notJoined = await whoHasNotJoinedYet(prisma, (people ?? []) as any[]).catch(() => new Set<string>());
  const notLetIn = await whoIsNotLetInYet(prisma, (people ?? []) as any[]).catch(() => new Map<string, unknown>());
  return markedNotLetIn((people ?? []).map((p) => (notJoined.has(p.id) ? { ...p, notJoinedYet: true } : p)), notLetIn);
}

/**
 * WHO ONE SESSION COUNTS, AND WHO OF THEM HAS ANSWERED IT: the one rule (whoHasAnswered, reports/how-many-have-answered.ts), over people already marked
 * (`withWhoHasNotJoinedMarked`) and that session's rows. The open session's count and the week's "check-ins made" both read this
 * (Hafsah, 31 October 2026: the weekly tile reads the one count like every other count).
 */
export function theCountOfASession(
  people: any[], rows: any[], session: number, scenario: string | null | undefined, leave: Map<string, Stretch[]> | undefined, now: Date,
): { counted: string[]; answered: number; ofPeople: number; notAnswered: string[] } {
  const withTheirRows = (people ?? []).map((p) => ({
    ...p, awayUntil: awayUntilOn(leave?.get(p.id), now),
    /* All their sessions, so somebody whose first session comes later is not counted in this one; the count reads this session's own. */
    checkIns: inTheTeamsNumbering((rows ?? []).filter((c) => isASessionOfTheirs(c as any))).filter((c) => c.participantId === p.id),
  }));
  const c = whoHasAnswered(withTheirRows, session, scenario ?? null);
  const counted = c.onTheCheckIn;
  const notAnswered = counted.filter((id) => !c.answered.includes(id));
  return { counted, answered: counted.length - notAnswered.length, ofPeople: counted.length, notAnswered };
}

/**
 * WHO IS MISSING, BY NAME, each once, in one state: "Omar has started and not finished yet", "Neema hasn't started yet", "Kofi didn't
 * check in before it closed", "Peter and Mary haven't joined yet". The reader is "you". Read from the same rows and people the count
 * reads, so the names and the number are one fact. Who has checked in is the rest of the count, and is not named again (stage 8:
 * "2 of 4 have checked in; Peter and Mary haven't joined yet").
 */
export function whoSaid(people: any[], startedIds: readonly string[], notAnswered: string[], closed: ReadonlySet<string>, readerUserId?: string | null): string[] {
  const byId = new Map((people ?? []).map((p) => [p.id, p]));
  const nameOf = (id: string) => {
    const p = byId.get(id);
    return p?.userId && readerUserId && p.userId === readerUserId ? 'you' : nameToCall(p);
  };
  /* Who has started is the one count's `started` (reports/how-many-have-answered.ts), never a second rule here. */
  const startedIt = (id: string) => startedIds.includes(id);
  const notJoinedYet = (id: string) => byId.get(id)?.notJoinedYet === true;
  const started = notAnswered.filter((id) => !notJoinedYet(id) && startedIt(id)).map(nameOf);
  const missed = notAnswered.filter((id) => !notJoinedYet(id) && !startedIt(id) && closed.has(id)).map(nameOf);
  const notStarted = notAnswered.filter((id) => !notJoinedYet(id) && !startedIt(id) && !closed.has(id)).map(nameOf);
  /* Somebody with no name is counted ("1 other person"), never called "Someone". */
  const notJoined = notAnswered.filter(notJoinedYet).map(nameOf);
  const named = notJoined.filter((n) => n !== SOMEONE);
  const unnamed = notJoined.length - named.length;
  const one = (xs: string[]) => xs.length === 1 && xs[0] !== 'you';
  const out: string[] = [];
  /* Somebody with no name is counted in every state, never called "Someone" ("Someone hasn't started yet", Mira's Today): "Neema and one other person haven't started yet". */
  const said = (xs: string[], one1: string, many: string): string => {
    const names = xs.filter((n) => n !== SOMEONE);
    const nameless = xs.length - names.length;
    const others = nameless === 0 ? [] : [nameless === 1 ? `one other person` : `${nameless} other people`];
    /* Lower case: the clause follows the count ("4 of 5 have checked in; one person hasn't started yet."), and `whoSays` capitalises it where it starts a sentence. */
    const subject = names.length ? andList([...names, ...others]) : nameless === 1 ? 'one person' : `${nameless} people`;
    const singular = (names.length + (nameless ? 1 : 0)) === 1 && xs.length === 1 && names[0] !== 'you';
    return `${subject} ${singular ? one1 : many}`;
  };
  if (started.length) out.push(said(started, 'has started and not finished yet', 'have started and not finished yet'));
  if (notStarted.length) out.push(said(notStarted, 'hasn’t started yet', 'haven’t started yet'));
  if (missed.length) out.push(said(missed, 'didn’t check in before it closed', 'didn’t check in before it closed'));
  if (named.length) out.push(`${andList(named)} ${one(named) ? 'hasn’t' : 'haven’t'} joined yet`);
  if (unnamed) out.push(`${unnamed} ${named.length ? 'other ' : ''}${unnamed === 1 ? 'person hasn’t' : 'people haven’t'} joined yet`);
  return out;
}

/** Clauses that may hold an "and" of their own, joined so they still read apart: "a, b, and c". */
const theClauses = (xs: string[]): string => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')}, and ${xs[xs.length - 1]}`);

/** The count and who is missing, as one sentence: "2 of 4 have answered the second check-in; Peter and Mary haven't joined yet." */
export function theCountWithWhoIsMissing(answered: number, ofPeople: number, missing: string[], started: number, session: number): string {
  const count = theCountSaid(answered, ofPeople, started, session);
  if (!count) return '';
  return missing.length ? `${count}; ${theClauses(missing)}.` : `${count}.`;
}

/** The clock and the count, from rows already marked (`withWhoHasNotJoinedMarked`). Pure: the board, the page and Ask all call this. */
/**
 * WHO HOLDS THE SESSION CLOCK, the one rule every count of the session reads (the check-in's page, the board, the reports and Ask): somebody
 * who owes the session (the lead checks in when they choose, decision 133), has been let in (decision 77), and has joined.
 */
export function whoHoldsTheClock(participants: readonly any[]): Set<string> {
  return new Set((participants ?? []).filter((p) => owesThisSession(p, participants) && holdsTheClock(p, isNotLetInYet) && p.notJoinedYet !== true).map((p) => p.id));
}

/** How many sessions the check-in plans: none while it runs until somebody ends it. The one rule every count of the session reads. */
export function thePlannedSessionsOf(g: { runsUntilEnded?: boolean | null; timelineDays?: unknown; cadence?: unknown; cadenceDays?: unknown }): number | null {
  return g.runsUntilEnded ? null : totalSessionsFor(g.timelineDays as any, g.cadence as any, g.cadenceDays as any) ?? null;
}

export function theSessionAndItsCount(
  g: WhatTheCountReads,
  opts: { now?: Date; leave?: Map<string, Stretch[]>; names?: { readerUserId?: string | null }; pausedFrom?: Date | string | null } = {},
): { clock: TheSessionClock; count: ThisSession; bySession: Record<number, TheServedCount> } {
  const now = opts.now ?? theQuietHoursNow();
  const participants = (g.participants ?? []) as any[];
  /* A round the pause opened was never sent to anybody, so no reader counts it: not the header's round, not the glance, not any session's count (run 10). */
  /* Each session with no turn of theirs is marked from what they sent in its window, a file or a forward (did-they-say-anything.ts). */
  const theirSessions = markedWithWhatEachSent((g.checkIns ?? []) as any[], g.sent, now);
  const thePauseOpened = sessionsAPauseOpened(theirSessions, opts.pausedFrom);
  /* In the team's numbering, so somebody added late is counted in the session the team is on (inTheTeamsNumbering). */
  const checkInsAsked = inTheTeamsNumbering(theirSessions.filter((c) => !thePauseOpened.has(Number(c.sessionNumber))));
  const rows = checkInsAsked.filter((c) => isASessionOfTheirs(c as any));
  const planned = thePlannedSessionsOf(g);
  const clock = theSessionClock(rows, whoHoldsTheClock(participants), planned, now);
  const progress = howACheckInIsGoing({
    checkIns: checkInsAsked,
    participants,
    scenario: g.scenario ?? null,
    dependencies: [],
    timelineDays: g.runsUntilEnded ? null : g.timelineDays ?? null,
    cadence: g.cadence ?? null,
    cadenceDays: g.cadenceDays ?? null,
    sharedPicture: null,
    leave: opts.leave,
    round: clock.currentSession,
  }, now).glance.progress;
  /*
   * WHO WAS INVITED, BY NAME, WHERE NAMES ARE ASKED FOR (round 7, the law firm lead: after the save she did not know her four had been
   * invited). They are counted now (Hafsah, 1 November), so whoSaid names them among everybody counted: "Kwame, Fatuma, David and
   * Grace were invited and have not joined yet." This sentence is only who is truly not counted: not let in yet.
   */
  const notCountedSays = progress.notCountedSays ?? null;
  /*
   * EVERY SESSION'S COUNT, AND THIS SESSION'S FROM IT (F1 part 2, 3 November 2026): the list, the check-in page and the board served
   * `answeredBySession` from a second read of the people beside this count; now both come from these rows, in one call.
   */
  const bySession = eachSessionsServedCount(
    participants.map((p) => ({ ...p, awayUntil: awayUntilOn(opts.leave?.get(p.id), now), checkIns: rows.filter((c) => c.participantId === p.id) })),
    g.scenario ?? null,
    clock.currentSession,
    opts.pausedFrom,
  );
  /* The clock's session is never one the pause opened now, but where no count was served for it, it falls back to one asked of everybody on the check-in. */
  const theClocks = bySession[clock.currentSession] ?? eachSessionsServedCount(participants.map((p) => ({ ...p, awayUntil: awayUntilOn(opts.leave?.get(p.id), now), checkIns: rows.filter((c) => c.participantId === p.id) })), g.scenario ?? null, clock.currentSession)[clock.currentSession];
  const one = { counted: theClocks.onTheCheckIn, answered: theClocks.answered.length, ofPeople: theClocks.onTheCheckIn.length, notAnswered: theClocks.onTheCheckIn.filter((id) => !theClocks.answered.includes(id)) };
  /* With only one person counted, the count already says it of them; their name is not said twice. */
  const closedOnThem = new Set(one.notAnswered.filter((id) => !theClocks.notYet.includes(id)));
  const missing = opts.names && one.ofPeople > 1 ? whoSaid(participants, theClocks.started ?? [], one.notAnswered, closedOnThem, opts.names.readerUserId) : [];
  const whoSays = missing.length ? `${theClauses(missing).charAt(0).toUpperCase()}${theClauses(missing).slice(1)}.` : null;
  const readerIs = (id: string) => !!opts.names?.readerUserId && participants.find((p) => p.id === id)?.userId === opts.names.readerUserId;
  const othersHaveAnswered = opts.names ? one.counted.some((id) => !one.notAnswered.includes(id) && !readerIs(id)) : null;
  /* A round that opened in a pause was never sent to anybody (grounds/a-round-that-could-be-answered.ts), so nobody has "not checked in" or "didn't check in before it closed" for it. */
  /* While Groundwork is paused nothing is open and nobody can answer, so no count of an earlier round is said as if it were today's. */
  const inAPause = !!opts.pausedFrom;
  const count: ThisSession = {
    session: clock.currentSession,
    answered: one.answered,
    ofPeople: one.ofPeople,
    waitingOn: progress.waitingOn ?? [],
    notAnswered: one.notAnswered,
    started: theClocks.started ?? [],
    everyoneIn: one.ofPeople > 0 && one.answered >= one.ofPeople,
    notCountedSays,
    notJoinedSays: progress.notJoinedSays ?? null,
    /* Each person once: where they are named, who has not joined is named among them, so the count's own not-joined sentence is not said too. */
    says: inAPause ? 'Check-ins are paused, so nobody is being asked to check in.' : [theCountWithWhoIsMissing(one.answered, one.ofPeople, opts.names ? missing : [], (theClocks.started ?? []).length, clock.currentSession), opts.names ? null : progress.notJoinedSays, notCountedSays].filter(Boolean).join(' '),
    whoSays: inAPause ? null : whoSays,
    othersHaveAnswered,
  };
  return { clock, count, bySession };
}

/**
 * THE ROUND, READ FROM THE RECORD (one-source audit, 20 December, R4). Every reader that has a check-in's id and no rows of its own asks
 * here, so the report's email, the morning, Ask, My work, the follow-ups, the quiet-people sweep and the readings all count the same
 * round, in the team's numbering, with the same people and the same "answered", where each had counted completed rows its own way (set-up
 * and quiet closes included, in each person's own numbering). Null where the check-in is not found.
 *
 * `participants` are the people as counted (not joined and not let in marked), for a reader that names them; who of them a reader may
 * be told about is the reader's wall's, as for every count (theRoundAsServed).
 */
export interface TheRound {
  clock: TheSessionClock;
  count: ThisSession;
  bySession: Record<number, TheServedCount>;
  participants: any[];
  organizationId: string | null;
  scenario: string | null;
  peersVisibleToEachOther: boolean | null;
  /** Who is on approved leave, as the count read it. */
  leave: Map<string, Stretch[]> | undefined;
  /** Each person's sessions, in the team's numbering, for a round the count has not reached yet. */
  rows: any[];
  /** Each person's own session number in the team's numbering, row by row (theShiftOf), for a number stored in their own (a promise's session). */
  shiftOf: Record<string, number>;
  /**
   * The lead's own check-ins that she answered (decision 133: a lead counts only when she checks in, so one she skipped is never owed). They
   * are optional rows, so `rows` leaves them out and no count moves the team on by them; her own record reads them from here.
   */
  theLeadsOwn: any[];
}

export async function theRoundOn(
  prisma: any, groundId: string, opts: { now?: Date; names?: { readerUserId?: string | null } } = {},
): Promise<TheRound | null> {
  const ground = await Promise.resolve(prisma?.ground?.findUnique?.({
    where: { id: groundId },
    select: {
      organizationId: true, scenario: true, timelineDays: true, cadence: true, cadenceDays: true, runsUntilEnded: true, peersVisibleToEachOther: true,
      participants: { where: { leftAt: null }, select: SAFE_PARTICIPANT_SELECT },
      checkIns: {
        select: {
          id: true, participantId: true, sessionNumber: true, status: true, completedAt: true, availableFrom: true, startedAt: true, createdAt: true, closedReason: true,
          ...THE_FIELDS_A_SESSION_IS_TOLD_BY, turns: { where: { role: 'PERSON' as any }, orderBy: { createdAt: 'asc' }, take: 1, select: { id: true, createdAt: true } },
        },
      },
    },
  })).catch(() => null) as any;
  if (!ground) return null;
  const now = opts.now ?? new Date();
  const leave = await leaveOfThePeopleOn(prisma, [groundId]).catch(() => undefined);
  const pausedFrom = (await whenTheseOrganisationsPaused(prisma, [ground.organizationId], now).catch(() => new Map<string, Date>())).get(ground.organizationId) ?? null;
  /* Who has not joined yet, and who is not let in yet, by the one reader at the door for this organisation (decision 77). */
  const participants = await withWhoIsNotLetInMarked(prisma, await withWhoHasNotJoinedMarked(prisma, (ground.participants ?? []) as any[]), ground.organizationId);
  const sent = await whatEachPersonSent(prisma, [groundId]).catch(() => null);
  const { clock, count, bySession } = theSessionAndItsCount(
    { participants, checkIns: ground.checkIns ?? [], sent, scenario: ground.scenario ?? null, timelineDays: ground.timelineDays ?? null, cadence: ground.cadence ?? null, cadenceDays: ground.cadenceDays ?? null, runsUntilEnded: !!ground.runsUntilEnded },
    { now, leave, pausedFrom, ...(opts.names ? { names: opts.names } : {}) },
  );
  /* Marked as the count marked them, for the readers that take the rows. */
  const marked = markedWithWhatEachSent((ground.checkIns ?? []) as any[], sent, now);
  const own = marked.filter((c) => isASessionOfTheirs(c as any));
  const theLeadsOwn = marked.filter((c: any) => c.optional && isASessionOfTheirs({ ...c, optional: false }) && isAnAnswer(c));
  /* Each row carries when they first answered in it (their first turn), so a round's day is read by the board's one rule (whenTheyAnswered). */
  const rows = inTheTeamsNumbering(own).map((r: any) => ({ ...r, firstAnsweredAt: r.firstAnsweredAt ?? r.turns?.[0]?.createdAt ?? null }));
  const shiftOf = theShiftOf(own, rows);
  return { clock, count, bySession, participants, organizationId: ground.organizationId ?? null, scenario: ground.scenario ?? null, peersVisibleToEachOther: ground.peersVisibleToEachOther ?? null, leave, rows, shiftOf, theLeadsOwn };
}


/** Who gave an account in a round: answered it, and not by saying no or by the clock closing it with nothing said. */
export function whoGaveAnAccount(s: TheServedCount | null | undefined): string[] {
  return (s?.answered ?? []).filter((id) => !(s?.declined ?? []).includes(id));
}

/** Everybody who has given an account in any round, in the team's numbering: never a set-up conversation, a decline or a quiet close. */
export function whoHasGivenAnAccount(round: Pick<TheRound, 'bySession'> | null | undefined): Set<string> {
  return new Set(Object.values(round?.bySession ?? {}).flatMap((s) => whoGaveAnAccount(s)));
}

/** The latest round somebody gave an account in, in the team's numbering, or 0 where nobody has: the round a report of the check-in holds. */
export function theLatestRoundWithAnAccount(round: Pick<TheRound, 'bySession'> | null | undefined): number {
  return Math.max(0, ...Object.values(round?.bySession ?? {}).filter((s) => whoGaveAnAccount(s).length).map((s) => s.sessionNumber));
}


/** The rounds one person gave an account in, in the team's numbering, oldest first. */
export function theRoundsTheyGaveAnAccountIn(round: Pick<TheRound, 'bySession'> | null | undefined, participantId: string): number[] {
  return Object.values(round?.bySession ?? {}).filter((s) => whoGaveAnAccount(s).includes(participantId)).map((s) => s.sessionNumber).sort((a, b) => a - b);
}

/** Each check-in that was an account given, in the team's numbering: the rows behind whoHasGivenAnAccount. */
export function theAccountsGiven(round: Pick<TheRound, 'bySession' | 'rows'> | null | undefined): any[] {
  return (round?.rows ?? []).filter((r) => whoGaveAnAccount(round?.bySession?.[r.sessionNumber]).includes(r.participantId));
}

/**
 * EACH STORED SESSION, IN THE TEAM'S NUMBERING (retest 20, D-08-R18-02). A number stored in a person's own numbering, such as the session
 * a promise was made in, is told in the team's. Read row by row from the same rows in the team's numbering (inTheTeamsNumbering), keyed by
 * the person and their own number: Neema's own sessions 1 and 2 on R9-08 were both answered in the team's check-in 1, so one shift for the
 * person could not hold both, and whichever row came last decided ("In check-in 2, Neema Mwakio said ..." under "Check-in 1 of 13").
 * A number no row of theirs holds is moved as their latest row was.
 */
export function theShiftOf(own: any[], inTheTeams: any[] = inTheTeamsNumbering(own.filter((c) => isASessionOfTheirs(c as any)))): Record<string, number> {
  const ownNumber = new Map(own.map((c) => [c.id, Number(c.sessionNumber)]));
  const teamsNumberOf: Record<string, number> = {};
  const latest: Record<string, number> = {};
  for (const r of inTheTeams) {
    if (!r.participantId || !ownNumber.has(r.id)) continue;
    const mine = ownNumber.get(r.id)!;
    teamsNumberOf[`${r.participantId}#${mine}`] = Number(r.sessionNumber);
    if (latest[r.participantId] == null || mine >= latest[r.participantId]) {
      latest[r.participantId] = mine;
      teamsNumberOf[r.participantId] = Number(r.sessionNumber) - mine;
    }
  }
  return teamsNumberOf;
}

export function inTheTeamsSession(round: Pick<TheRound, 'shiftOf'> | null | undefined, participantId: string | null | undefined, n: number): number {
  if (!participantId) return n;
  return round?.shiftOf?.[`${participantId}#${n}`] ?? n + (round?.shiftOf?.[participantId] || 0);
}
