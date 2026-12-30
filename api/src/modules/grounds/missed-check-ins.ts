import { theWorkAskedFor } from '../assistant/the-work-asked-for';
import { A_CHECK_IN_TAKES, IT_TAKES } from '../../common/how-long-a-check-in-takes';
import { CheckInStatus } from '@prisma/client';
import { CLOSED_BY_THE_CLOCK } from '../../common/closed-by-the-clock';
import { checksInOnlyWhenTheyChoose } from './the-lead-checks-in-when-they-choose';
import { leaveOfThePeopleOn, theirApprovedLeave, fallsInLeave, type Stretch } from '../suites/who-is-away';
import { nameToCall, SOMEONE } from '../engagement/a-name-to-call-them';
import { aNumberInWords } from '../engagement/a-number-in-words';
import { A_GROUND_NO_MESSAGE_IS_ABOUT } from './a-ground-that-has-ended';
import { theConfirmedWaits } from './a-wait-is-the-speakers-account';
import { whoHasNotJoinedYet } from './invited-not-joined-yet';
import { isNotLetInYet, withWhoIsNotLetInMarked } from './who-an-admin-did-not-let-in';
import { aQuietSessionOnADayTheyCheckedIn, theyAnsweredIn } from '../board/a-day-they-checked-in';
import { withWhatTheySent, whatEachPersonSent } from '../board/did-they-say-anything';
import { theOrganisationsZone, THE_PRODUCTS_OWN_ZONE } from '../../common/the-organisations-own-day';
import { theSessionClock } from '../board/one-count-for-the-sessions';
import { whenTheseOrganisationsPaused, thePausesThatAreOver } from '../billing/the-trial-grace';
import { whoHoldsTheClock, thePlannedSessionsOf } from './this-sessions-count';
import { aRoundCouldHaveBeenAnswered, whenACheckInBegan } from './a-round-that-could-be-answered';
import { theOpenWaits } from '../account/a-wait-is-open';

/**
 * REPEATEDLY MISSING CHECK-INS (decision 136, change 8).
 *
 * A MISSED check-in is a session that opened for somebody and closed without their answer: the clock
 * closed it with nothing said, or the next session opened while it was still waiting. Never missed:
 *   - a session that is still open,
 *   - a set-up conversation, or a row marked optional (CheckIn.optional),
 *   - any session of the lead's, or of a managing-only row (the shared rule, decision 133): they check in
 *     when they choose, so nothing here ever reads their rows,
 *   - a session that fell, even in part, in their approved leave. Such a session is left out of the count
 *     altogether: it is neither missed nor answered.
 *
 * What follows from the count, Hafsah's thresholds:
 *   1. two missed in a row: the PERSON is told first, with what it does to the team;
 *   2. three of the last four missed: the lead is told, in the daily nudge and on the board, as facts;
 *   3. it goes on (four of the last five): Groundwork suggests a support plan, the lead decides;
 *   4. it still goes on (five of the last six): Groundwork says what happened and leaves the next step to the lead (no named process: it
 *      is never a label on a person, fix plan 17 November, group C).
 * Each stage counts only while the latest closed session was missed: somebody who came back is not chased.
 * Only people who have JOINED and been let in are ever read (decision 8, night run 3): somebody invited who has
 * not come in yet, or is still waiting for an admin, has missed nothing and is told nothing, nor is their lead.
 * Never a score or a label on a person: each line says what happened and what it does.
 */

export interface ASessionOfTheirs {
  sessionNumber: number;
  status: CheckInStatus | string;
  isSetup?: boolean | null;
  optional?: boolean | null;
  closedReason?: string | null;
  /** Their first turn, if any (a clock close with a turn of theirs was not silent). */
  turns?: unknown[] | null;
  /** The first thing they sent to the check-in in this session's window, where it holds no turn of theirs (board/did-they-say-anything.ts). */
  sentInItsWindowAt?: Date | null;
  availableFrom?: Date | string | null;
  createdAt?: Date | string | null;
  completedAt?: Date | string | null;
  missedReason?: string | null;
}

export type Stage = 0 | 1 | 2 | 3 | 4;
export const TOLD_THE_PERSON: Stage = 1;
export const TOLD_THE_LEAD: Stage = 2;
export const A_SUPPORT_PLAN: Stage = 3;
export const A_FORMAL_PROCESS: Stage = 4;

export interface WhereTheyStand {
  /** Missed in a row, counting back from the latest closed session. */
  inARow: number;
  /** Of the last four closed sessions (or fewer, when there are fewer), how many were missed. */
  ofTheLastFour: number;
  lastFour: number;
  stage: Stage;
  /** The session the present run of misses began with: what "once per streak" is keyed on. */
  streakFrom: number | null;
  /** The reason they gave for the misses in this run, if they gave one. */
  reason: string | null;
}

const at = (d: Date | string | null | undefined): Date | null => (d ? new Date(d) : null);
const overlaps = (from: Date, to: Date, leave: Stretch[]) => leave.some((s) => s.from <= to && s.to >= from);
/** The check-in opens a session each working day. */
const opensDaily = (p: { ground?: { cadence?: string | null } | null }) => String(p?.ground?.cadence ?? '').toUpperCase() === 'DAILY';

/**
 * Answered, missed, or not closed yet, read from THE ONE SESSION CLOCK (fix plan, group 4: Aisha read "missed 3 of the last 4" from
 * a count with its own idea of when a session had closed). A session the clock has moved past closed; the clock's own session is
 * closed only when it is finished. A decline is an answer (an-answer-includes-a-refusal.ts).
 */
function whatBecameOf(s: ASessionOfTheirs, theClocksSession: number): 'answered' | 'missed' | 'open' {
  /* Answered by the one owner (board/a-day-they-checked-in.ts), which also reads what they sent in its window (board/did-they-say-anything.ts). */
  if (theyAnsweredIn(asItHappened(s))) return 'answered';
  if (s.closedReason === CLOSED_BY_THE_CLOCK) return 'missed';
  return s.sessionNumber < theClocksSession ? 'missed' : 'open';
}

/** A session as the one owner of "answered" reads it: how many turns of theirs it holds, and the first. */
const asItHappened = (s: ASessionOfTheirs) => {
  const said = Array.isArray(s.turns) ? s.turns : null;
  const first = said && said.length ? (said[0] as any)?.createdAt ?? null : null;
  return { ...s, status: String(s.status), answers: said ? said.length : null, firstAnsweredAt: first, closedReason: s.closedReason ?? null } as any;
};

/** The session the one clock is at, for these rows alone, when the check-in's own clock is not given (theSessionClock). */
const theClockOf = (rows: ASessionOfTheirs[], now: Date) =>
  theSessionClock(rows.map((r) => ({ ...r, participantId: 'them', status: String(r.status) })) as any, new Set(['them']), null, now).currentSession;

/**
 * Each closed session of theirs, oldest first, as missed (true) or answered (false). Optional rows, set-up conversations, open
 * sessions and sessions in approved leave are left out. ONLY ROUNDS DUE TO THEM COUNT: a session past the check-in's clock
 * (`o.theClocksSession`, from theSessionClock over everybody who holds it) was not yet theirs to answer, so it is never missed.
 */
export function theirClosedSessions(rows: ASessionOfTheirs[], leave: Stretch[] = [], now: Date = new Date(), o: { opensDaily?: boolean; zone?: string; theClocksSession?: number; pausedFrom?: Date | null; pausesOver?: { from: Date; until: Date }[] | null; joinedAt?: Date | string | null; checkInBeganAt?: Date | string | null } = {}): { sessionNumber: number; missed: boolean; reason: string | null }[] {
  const sessions = rows.filter((r) => !r.isSetup).sort((a, b) => a.sessionNumber - b.sessionNumber);
  const clockAt = o.theClocksSession ?? (sessions.length ? theClockOf(sessions, now) : 1);
  const out: { sessionNumber: number; missed: boolean; reason: string | null }[] = [];
  /*
   * NO MISS ON A DAY THEY CHECKED IN (polish round 15; board/a-day-they-checked-in.ts). Kevin's Tuesday session was opened on Monday evening
   * from his email and closed by the clock on Tuesday morning; he answered that afternoon in the next session. The letter read "Kevin missed
   * one of six". On a check-in that opens each working day, a session closed with nothing from them, on a day they answered another, is
   * left out: that day they checked in.
   */
  const theirs = sessions.map(asItHappened);
  sessions.forEach((s, i) => {
    const next = sessions.slice(i + 1).find((n) => n.sessionNumber > s.sessionNumber);
    const became = whatBecameOf(s, clockAt);
    if (became === 'open') return;
    if (became === 'missed' && s.sessionNumber > clockAt) return;
    if (s.optional && became === 'missed') return;
    const from = at(s.availableFrom) ?? at(s.createdAt) ?? now;
    const to = at(s.completedAt) ?? (next ? at(next.availableFrom) ?? at(next.createdAt) : null) ?? now;
    if (overlaps(from, to, leave)) return;
    /* A round that opened before the person joined or before anybody had said anything in the check-in is neither missed nor answered by them. */
    if (became === 'missed' && !aRoundCouldHaveBeenAnswered(from, { joinedAt: o.joinedAt, checkInBeganAt: o.checkInBeganAt, pausesOver: o.pausesOver })) return;
    /* Nor one that ended inside a pause that is over now (N51). */
    if (became === 'missed' && (o.pausesOver ?? []).some((p) => to.getTime() > p.from.getTime() && to.getTime() <= p.until.getTime())) return;
    /* A round that ended while the organisation was paused was never open to anybody ("No check-ins open and no messages go out"): it is no miss. */
    if (became === 'missed' && o.pausedFrom && to.getTime() > o.pausedFrom.getTime()) return;
    if (became === 'missed' && o.opensDaily && aQuietSessionOnADayTheyCheckedIn(asItHappened(s), theirs, o.zone ?? THE_PRODUCTS_OWN_ZONE)) return;
    out.push({ sessionNumber: s.sessionNumber, missed: became === 'missed', reason: s.missedReason?.trim() || null });
  });
  return out;
}

/** THE CHECK-IN'S ONE CLOCK, for each of these check-ins, from everybody's rows and who holds it (the board's own, theSessionClock). */
async function theClocksOf(prisma: any, people: any[], now: Date): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  const notJoined = await whoHasNotJoinedYet(prisma, people).catch(() => new Set<string>());
  for (const groundId of new Set(people.map((p) => p.groundId as string))) {
    const onIt = people.filter((p) => p.groundId === groundId).map((p) => (notJoined.has(p.id) ? { ...p, notJoinedYet: true } : p));
    const rows = onIt.flatMap((p) => (p.checkIns ?? []).filter((c: any) => !c.isSetup).map((c: any) => ({ ...c, participantId: p.id })));
    if (!rows.length) continue;
    out.set(groundId, theSessionClock(rows, whoHoldsTheClock(onIt), thePlannedSessionsOf(onIt[0]?.ground ?? {}), now).currentSession);
  }
  return out;
}

/** When each of these check-ins began: the first time anybody said something in it (whenACheckInBegan), from everybody's rows. */
function whenEachBegan(people: any[]): Map<string, Date | null> {
  const out = new Map<string, Date | null>();
  for (const groundId of new Set(people.map((p) => p.groundId as string))) {
    out.set(groundId, whenACheckInBegan(people.filter((p) => p.groundId === groundId).flatMap((p) => p.checkIns ?? [])));
  }
  return out;
}

/** Where somebody stands, from their closed sessions. */
export function whereTheyStand(closed: { sessionNumber: number; missed: boolean; reason?: string | null }[]): WhereTheyStand {
  let inARow = 0;
  for (let i = closed.length - 1; i >= 0 && closed[i].missed; i--) inARow++;
  const missedOf = (n: number) => closed.slice(-n).filter((c) => c.missed).length;
  const latestMissed = inARow > 0;
  const stage: Stage = !latestMissed ? 0
    : missedOf(6) >= 5 ? A_FORMAL_PROCESS
    : missedOf(5) >= 4 ? A_SUPPORT_PLAN
    : missedOf(4) >= 3 ? TOLD_THE_LEAD
    : inARow >= 2 ? TOLD_THE_PERSON
    : 0;
  /* The run this is part of: from the first miss after the last answer that came before at least two misses in a row was broken. Keyed simply on the
     first session of the misses since the person last answered twice running, so one answer between misses does not restart the notices. */
  let from: number | null = null;
  if (stage > 0) {
    let i = closed.length - 1;
    while (i >= 0 && !(i >= 1 && !closed[i].missed && !closed[i - 1].missed)) i--;
    const start = closed.slice(i + 1).find((c) => c.missed);
    from = start ? start.sessionNumber : null;
  }
  const reasons = from == null ? [] : closed.filter((c) => c.sessionNumber >= (from as number) && c.missed && c.reason);
  return {
    inARow,
    ofTheLastFour: missedOf(4),
    lastFour: Math.min(4, closed.length),
    stage,
    streakFrom: from,
    reason: reasons.length ? (reasons[reasons.length - 1].reason as string) : null,
  };
}

export interface SomebodyWhoMissed {
  participantId: string;
  groundId: string;
  userId: string | null;
  name: string;
  stand: WhereTheyStand;
  /** The id of their latest missed check-in, where a reason is kept. */
  latestMissedCheckInId: string | null;
}

/**
 * Everybody on these check-ins who has missed enough to be told about, by stage. The lead and any
 * managing-only row are never read; people who have left are not either.
 */
export async function whoHasMissedCheckIns(prisma: any, groundIds: string[], now: Date = new Date()): Promise<SomebodyWhoMissed[]> {
  if (!groundIds.length || !prisma?.groundParticipant?.findMany) return [];
  let people: any[] = await prisma.groundParticipant.findMany({
    where: { groundId: { in: groundIds }, leftAt: null },
    select: {
      id: true, groundId: true, userId: true, partyType: true, managingOnly: true, nameGiven: true, cameThroughTheLink: true, joinedAt: true,
      user: { select: { firstName: true, lastName: true } },
      /* Whether it opens each working day: a quiet session on a day they answered another is then no miss (board/a-day-they-checked-in.ts). */
      ground: { select: { organizationId: true, cadence: true, cadenceDays: true, timelineDays: true, runsUntilEnded: true } },
      checkIns: {
        select: {
          id: true, sessionNumber: true, status: true, isSetup: true, optional: true, closedReason: true, availableFrom: true,
          createdAt: true, completedAt: true, missedReason: true, turns: { where: { role: 'PERSON' as any }, orderBy: { createdAt: 'asc' }, take: 1, select: { id: true, createdAt: true } },
        },
      },
    },
  }).catch(() => []);
  const notJoined = await whoHasNotJoinedYet(prisma, people);
  /* Who is not let in yet, by the one reader at the door, each against their own check-in's organisation (group C third review). */
  people = await withWhoIsNotLetInMarked(prisma, people);
  /* The lead is never told about, a lead who answers alone included: "Faraja has missed 4 of the last 4 check-ins. Speak to Faraja this week." was
     said to Faraja (the Busara run, B4.2). */
  const theirs = people.filter((p) => p.partyType !== 'INITIATOR' && !checksInOnlyWhenTheyChoose(p, people) && !notJoined.has(p.id) && !isNotLetInYet(p));
  if (!theirs.length) return [];
  const leave = await leaveOfThePeopleOn(prisma, [...new Set(theirs.map((p) => p.groundId as string))]).catch(() => new Map<string, Stretch[]>());
  const clocks = await theClocksOf(prisma, people, now);
  const began = whenEachBegan(people);
  const pausedSince = await whenTheseOrganisationsPaused(prisma, theirs.map((p) => p.ground?.organizationId), now);
  const pausesOver = await thePausesThatAreOver(prisma, theirs.map((p) => p.ground?.organizationId));
  const out: SomebodyWhoMissed[] = [];
  /* What each of them sent to the check-in, so a session they sent something in the window of is no miss (board/did-they-say-anything.ts). */
  const sent = await whatEachPersonSent(prisma, [...new Set(theirs.map((p) => p.groundId as string))]).catch(() => new Map<string, Date[]>());
  for (const p of theirs) {
    const closed = theirClosedSessions(withWhatTheySent(p.checkIns ?? [], sent.get(p.id) ?? [], now), leave.get(p.id) ?? [], now, { opensDaily: opensDaily(p), theClocksSession: clocks.get(p.groundId), pausedFrom: pausedSince.get(p.ground?.organizationId) ?? null, pausesOver: pausesOver.get(p.ground?.organizationId) ?? null, joinedAt: p.joinedAt ?? null, checkInBeganAt: began.get(p.groundId) ?? null });
    const stand = whereTheyStand(closed);
    if (stand.stage === 0) continue;
    const latest = [...(p.checkIns ?? [])].filter((c: any) => !c.isSetup).sort((a: any, b: any) => b.sessionNumber - a.sessionNumber);
    const lastMissed = [...closed].reverse().find((c) => c.missed);
    out.push({
      participantId: p.id,
      groundId: p.groundId,
      userId: p.userId ?? null,
      name: nameToCall(p),
      stand,
      latestMissedCheckInId: lastMissed ? (latest.find((c: any) => c.sessionNumber === lastMissed.sessionNumber)?.id ?? null) : null,
    });
  }
  return out;
}

/**
 * THE CHECK-INS MISSED IN A ROW JUST BEFORE EACH PERSON'S LATEST ONE (night quality run 1, problem 5).
 *
 * Jared missed sessions 1 and 2 and answered session 3. Counted the usual way, from the latest closed
 * session, he had missed none by the time he answered, so his own session was never told and the lead's
 * board said "nothing here needs you this week". This counts back from the session before his latest:
 * the session numbers missed in a row there, oldest first. The lead and managing-only rows are never read.
 */
export function theMissesJustBefore(rows: ASessionOfTheirs[], leave: Stretch[] = [], now: Date = new Date(), o: { opensDaily?: boolean; theClocksSession?: number; pausedFrom?: Date | null; pausesOver?: { from: Date; until: Date }[] | null; joinedAt?: Date | string | null; checkInBeganAt?: Date | string | null } = {}): number[] {
  const sessions = rows.filter((r) => !r.isSetup);
  if (!sessions.length) return [];
  const latest = Math.max(...sessions.map((s) => s.sessionNumber));
  const closed = theirClosedSessions(rows, leave, now, o).filter((c) => c.sessionNumber < latest);
  const run: number[] = [];
  for (let i = closed.length - 1; i >= 0 && closed[i].missed; i--) run.unshift(closed[i].sessionNumber);
  return run;
}

/** The same, for everybody on one check-in, by participant id. */
export async function whoMissedTheCheckInsJustBefore(prisma: any, groundId: string, now: Date = new Date()): Promise<Map<string, number[]>> {
  const out = new Map<string, number[]>();
  if (!prisma?.groundParticipant?.findMany) return out;
  let people: any[] = await prisma.groundParticipant.findMany({
    where: { groundId, leftAt: null },
    select: {
      id: true, groundId: true, userId: true, partyType: true, managingOnly: true, cameThroughTheLink: true, joinedAt: true,
      user: { select: { id: true } },
      ground: { select: { organizationId: true, cadence: true, cadenceDays: true, timelineDays: true, runsUntilEnded: true } },
      checkIns: {
        select: {
          id: true, sessionNumber: true, status: true, isSetup: true, optional: true, closedReason: true, availableFrom: true,
          createdAt: true, completedAt: true, missedReason: true, turns: { where: { role: 'PERSON' as any }, orderBy: { createdAt: 'asc' }, take: 1, select: { id: true, createdAt: true } },
        },
      },
    },
  }).catch(() => []);
  const notJoined = await whoHasNotJoinedYet(prisma, people ?? []);
  /* Who is not let in yet, by the one reader at the door (group C third review). */
  people = await withWhoIsNotLetInMarked(prisma, people ?? []);
  const theirs = (people ?? []).filter((p) => !checksInOnlyWhenTheyChoose(p, people) && !notJoined.has(p.id) && !isNotLetInYet(p));
  if (!theirs.length) return out;
  const leave = await leaveOfThePeopleOn(prisma, [groundId]).catch(() => new Map<string, Stretch[]>());
  const clocks = await theClocksOf(prisma, people ?? [], now);
  const began = whenEachBegan(people ?? []);
  const pausedSince = await whenTheseOrganisationsPaused(prisma, theirs.map((p) => p.ground?.organizationId), now);
  const pausesOver = await thePausesThatAreOver(prisma, theirs.map((p) => p.ground?.organizationId));
  const sent = await whatEachPersonSent(prisma, [groundId]).catch(() => new Map<string, Date[]>());
  for (const p of theirs) {
    const run = theMissesJustBefore(withWhatTheySent(p.checkIns ?? [], sent.get(p.id) ?? [], now), leave.get(p.id) ?? [], now, { opensDaily: opensDaily(p), theClocksSession: clocks.get(groundId), pausedFrom: pausedSince.get(p.ground?.organizationId) ?? null, pausesOver: pausesOver.get(p.ground?.organizationId) ?? null, joinedAt: p.joinedAt ?? null, checkInBeganAt: began.get(groundId) ?? null });
    if (run.length) out.set(p.id, run);
  }
  return out;
}

/**
 * WHAT THE PERSON'S OWN SESSION IS HANDED when the two or more check-ins before this one closed without
 * their answer (decision 136's facts, decision 138 part 2's push). Facts, never a label: which sessions,
 * and that nothing was said in them. Then the same asks as for everybody: what was finished, and the numbers.
 */
export function whatTheSessionIsToldAboutMissing(name: string | null | undefined, missed: number[]): string {
  if (missed.length < 2) return '';
  const who = (name ?? '').trim() || 'The person you are talking to';
  const which = missed.length === 2 ? `sessions ${missed[0]} and ${missed[1]}` : `sessions ${missed.slice(0, -1).join(', ')} and ${missed[missed.length - 1]}`;
  return [
    'THE CHECK-INS BEFORE THIS ONE.',
    `${who} missed the last ${aNumberInWords(missed.length)} check-ins here (${which}). Each one closed with nothing said.`,
    'Say this once, early and plainly, as a fact: for example, "Your last two check-ins closed without an answer, so I have nothing from you since then." Never call it a pattern, never give it a label, and never guess why.',
    'Then ask what was finished since the last time they answered, or since the check-in began if they never have, and ask for the numbers, as you would ask anybody: how many, of what, and what shows it. "Fine" or "nothing" is not yet an answer to either; ask once more for one thing done and one number.',
  ].join('\n');
}

/* ---------------------------------------------------------------- the words ---------------------------------------------------------------- */

/* Her wording keeps the comma before the last "and" when there are three. */
const listed = (xs: string[]) => (xs.length < 2 ? xs.join('') : xs.length === 2 ? `${xs[0]} and ${xs[1]}` : `${xs.slice(0, -1).join(', ')}, and ${xs[xs.length - 1]}`);

/**
 * WHAT THE PERSON READS, first (Hafsah's wording). Only what is true for their check-in: people waiting on
 * them are mentioned only when somebody is (a confirmed wait, change 4). The lead is named where a name can be
 * said; otherwise "your manager".
 */
/**
 * WHAT THE PERSON IS TOLD ABOUT THE LEAD AND WHAT THE LEAD IS TOLD COME FROM ONE RULE (Drop Access run 1, item 25). Joseph missed two in a row
 * and read "Grace will see this.", but Grace is told only from three of the last four missed (TOLD_THE_LEAD, in her morning summary), so
 * she was not. The person's line now reads the same stage the lead's does: "Grace will see this." once she is told, and before that "If you
 * miss the next one as well, Grace will be told."
 */
export function theLeadIsTold(stand: Pick<WhereTheyStand, 'stage'>): boolean {
  return (stand.stage ?? 0) >= TOLD_THE_LEAD;
}

/** How many were missed, whether the lead is told, and how long it takes, without a lecture on what missing costs the team. */
export function whatThePersonReads(stand: Pick<WhereTheyStand, 'inARow'> & Partial<Pick<WhereTheyStand, 'stage'>>, o: { leadName?: string | null; somebodyWaitsOnThem: boolean; /** The day they last said how work they were asked to do stands, outside a check-in. */ heardOn?: string | null }): string {
  const lead = o.leadName && o.leadName !== SOMEONE ? o.leadName.trim() : null;
  const told = theLeadIsTold({ stage: stand.stage ?? whereTheyStandFromARow(stand.inARow) });
  const missed = aNumberInWords(Math.max(2, stand.inARow));
  return [
    /* Somebody who has just said how their work stands is thanked for it, and the misses are still said as they are (29 December 2026). */
    o.heardOn ? `Thank you for telling me on ${o.heardOn} how your work stands. Your last ${missed} check-ins still have no answer.` : `You've missed your last ${missed} check-ins.`,
    ...(o.somebodyWaitsOnThem ? ['Somebody on the team is waiting on you.'] : []),
    told ? `${lead ?? 'Your manager'} will see this.` : `If you miss the next one as well, ${lead ?? 'your manager'} will be told.`,
    IT_TAKES,
  ].join(' ');
}

/** The stage a run of misses in a row alone reaches, where only the run is known: three in a row is three of the last four. */
function whereTheyStandFromARow(inARow: number): Stage {
  return inARow >= 3 ? TOLD_THE_LEAD : inARow >= 2 ? TOLD_THE_PERSON : 0;
}

/**
 * The lead's line: facts and what they do, never a label (Hafsah's wording, with the person's name and no guessed pronoun). The reason the person gave,
 * if they gave one, goes beside the fact it explains; the next step, a suggestion only, goes last.
 */
export function whatTheLeadReads(name: string, stand: Pick<WhereTheyStand, 'ofTheLastFour' | 'lastFour'> & { reason?: string | null; stage?: Stage }, label?: string | null): string {
  const where = label ? ` on "${label}"` : '';
  const reason = theirReasonBesideIt(name, stand.reason);
  const next = stand.stage ? theNextStepSuggested(name, stand.stage) : null;
  return [
    `${name} has missed ${stand.ofTheLastFour} of the last ${stand.lastFour} check-ins${where}.`,
    ...(reason ? [reason] : []),
    `Speak to ${name} this week.`,
    ...(next ? [next] : []),
  ].join(' ');
}

/** The reason, beside the lead's line, in the person's own words. */
export function theirReasonBesideIt(name: string, reason: string | null | undefined): string | null {
  const r = String(reason ?? '').replace(/\s+/g, ' ').trim();
  return r ? `${name} gave this reason: "${r}"` : null;
}

/** The next step, a suggestion only: the lead decides, and Groundwork does nothing by itself. */
export function theNextStepSuggested(name: string, stage: Stage): string | null {
  if (stage === A_SUPPORT_PLAN) return `${name} has kept missing check-ins since you were told. If talking has not helped, a support plan is the next step you could take.`;
  if (stage === A_FORMAL_PROCESS) return `${name} has still kept missing check-ins. If a support plan has not helped, what to do next is your decision.`;
  return null;
}

/* ------------------------------------------------------------- the person, first ------------------------------------------------------------- */

const ENDED = [...A_GROUND_NO_MESSAGE_IS_ABOUT];

export interface WhatThePersonIsTold {
  groundId: string;
  organizationId: string;
  label: string;
  participantId: string;
  /** Their latest missed check-in, where the reason they give is kept. */
  latestMissedCheckInId: string | null;
  /** The reason they already gave in this run, if any. */
  reason: string | null;
  /** The session open for them now, if any, to check in on. */
  openCheckInId: string | null;
  stage: Stage;
  streakFrom: number | null;
  /** The lead's name where it can be said, otherwise null ("your manager"). */
  leadName: string | null;
  /** What the text is made of, for the email's own layout. */
  inARow: number;
  somebodyWaits: boolean;
  leadIsTold: boolean;
  heardOn: string | null;
  text: string;
}

/** The lead of a check-in, by the name a participant may be told, or null when there is no name to say. */
async function theLeadsName(prisma: any, groundId: string): Promise<string | null> {
  const lead = await prisma.groundParticipant?.findFirst?.({
    where: { groundId, partyType: 'INITIATOR' },
    select: { nameGiven: true, user: { select: { firstName: true, lastName: true } } },
  }).catch(() => null);
  const name = lead ? nameToCall(lead) : SOMEONE;
  return name && name !== SOMEONE ? name : null;
}

/** Whether somebody is waiting on them on this check-in, counting only waits that are confirmed (change 4). */
async function somebodyWaitsOn(prisma: any, participantId: string): Promise<boolean> {
  const waits: any[] = await prisma.groundDependency?.findMany?.({
    where: theOpenWaits({ onParticipantId: participantId }),
    select: { id: true, groundId: true, onParticipantId: true, what: true, status: true, triedSaid: true },
  }).catch(() => []) ?? [];
  if (!waits.length) return false;
  return (await theConfirmedWaits(prisma, waits)).size > 0;
}

/** The day, in the last week, this person last said how work they were asked to do stands, from the work itself. */
export async function theDayTheyLastSpokeOfTheirWork(prisma: any, userId: string, organizationId: string, now: Date): Promise<string | null> {
  const me: any = await Promise.resolve(prisma.person?.findFirst?.({ where: { organizationId, linkedUserId: userId, active: true }, select: { externalId: true } })).catch(() => null);
  if (!me?.externalId) return null;
  const work = await theWorkAskedFor(prisma, organizationId, { doers: [me.externalId], endedSince: new Date(now.getTime() - 7 * 86_400_000) });
  const said = work.flatMap((w) => w.updates).filter((u) => u.by === me.externalId && now.getTime() - new Date(u.on).getTime() < 7 * 86_400_000).map((u) => u.on).sort().pop();
  if (!said) return null;
  const zone = (await theOrganisationsZone(prisma, organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
  return new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: zone }).format(new Date(said));
}

/**
 * WHAT A PERSON IS TOLD ABOUT THEIR OWN MISSED CHECK-INS, on each check-in where they have missed two in a row or more. Only their own rows: nobody
 * else is ever told this, and the lead's own skipped sessions never reach here (whoHasMissedCheckIns leaves the lead out).
 */
export async function whatThePersonIsToldAboutMissing(prisma: any, userId: string, organizationId: string | null, now: Date = new Date()): Promise<WhatThePersonIsTold[]> {
  const mine: any[] = await prisma.groundParticipant?.findMany?.({
    where: { userId, leftAt: null, partyType: { not: 'INITIATOR' }, managingOnly: false, ground: { ...(organizationId ? { organizationId } : {}), status: { notIn: ENDED } } },
    select: { groundId: true },
  }).catch(() => []) ?? [];
  if (!mine.length) return [];
  /*
   * NOT WHILE THEY ARE AWAY (fix plan, pattern 4; quarter test, Mercy, 13 November). Today said "You've missed your last three check-ins"
   * on a day of her approved leave, above "You are on leave until Friday 13 November, so this check-in does not wait for you". On leave, a
   * person is not told about missing; they are told when they are back, if the misses still stand.
   */
  if (fallsInLeave(now, await theirApprovedLeave(prisma, userId, organizationId).catch(() => []))) return [];
  const found = (await whoHasMissedCheckIns(prisma, [...new Set(mine.map((m) => m.groundId as string))], now)).filter((f) => f.userId === userId);
  if (!found.length) return [];
  const out: WhatThePersonIsTold[] = [];
  for (const f of found) {
    const g = await prisma.ground.findUnique({ where: { id: f.groundId }, select: { label: true, organizationId: true } }).catch(() => null);
    if (!g) continue;
    /* NOT WHILE THE ORGANISATION IS PAUSED (run 8, day 70): "You've missed your last six check-ins" with "Check in now" was said to Joel in a pause, when no check-in can be opened. Today says it is paused instead (what-needs-you.ts). */
    if ((await whenTheseOrganisationsPaused(prisma, [g.organizationId], now).catch(() => new Map<string, Date>())).has(g.organizationId)) continue;
    const open = await prisma.checkIn.findFirst({
      where: { participantId: f.participantId, isSetup: false, status: { in: ['NOT_STARTED', 'IN_PROGRESS'] }, OR: [{ availableFrom: null }, { availableFrom: { lte: now } }] },
      orderBy: { sessionNumber: 'desc' }, select: { id: true },
    }).catch(() => null);
    out.push({
      groundId: f.groundId,
      organizationId: g.organizationId,
      label: g.label,
      participantId: f.participantId,
      latestMissedCheckInId: f.latestMissedCheckInId,
      reason: f.stand.reason,
      openCheckInId: open?.id ?? null,
      stage: f.stand.stage,
      streakFrom: f.stand.streakFrom,
      leadName: await theLeadsName(prisma, f.groundId),
      inARow: f.stand.inARow,
      somebodyWaits: await somebodyWaitsOn(prisma, f.participantId),
      leadIsTold: theLeadIsTold({ stage: f.stand.stage }),
      heardOn: await theDayTheyLastSpokeOfTheirWork(prisma, userId, g.organizationId, now),
      text: '',
    });
    const t = out[out.length - 1];
    t.text = whatThePersonReads(f.stand, { leadName: t.leadName, somebodyWaitsOnThem: t.somebodyWaits, heardOn: t.heardOn });
  }
  return out;
}

/**
 * THE REASON A PERSON GIVES, kept on their latest missed check-in. Only the person themselves can give it: the check-in must be theirs, and missed.
 * Returns false when it is not theirs or there is nothing missed to give a reason for.
 */
export async function keepTheirReason(prisma: any, userId: string, checkInId: string, reason: string, now: Date = new Date()): Promise<boolean> {
  const text = String(reason ?? '').replace(/\s+/g, ' ').trim().slice(0, 1000);
  if (!text) return false;
  const row = await prisma.checkIn.findUnique({ where: { id: checkInId }, select: { id: true, participant: { select: { userId: true, groundId: true } } } }).catch(() => null);
  if (!row || row.participant?.userId !== userId) return false;
  const told = await whatThePersonIsToldAboutMissing(prisma, userId, null, now);
  if (!told.some((t) => t.latestMissedCheckInId === checkInId)) return false;
  await prisma.checkIn.update({ where: { id: checkInId }, data: { missedReason: text, missedReasonAt: now } });
  return true;
}
