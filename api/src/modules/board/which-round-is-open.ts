import { isASessionOfTheirs } from '../grounds/the-sessions-done';
import { checksInOnlyWhenTheyChoose } from '../grounds/the-lead-checks-in-when-they-choose';
/**
 * THE ROUND THAT IS OPEN IS THE ONE SOMEBODY HAS STARTED.
 *
 * Check-in rows for the next round are written ahead of time, so the newest row that exists is
 * usually next week's. Reading "the current round" off the highest session number produced two
 * separate wrong answers on the same board in one morning:
 *
 *   - Every person read as "has not answered", on the morning a round opened, about a round nobody
 *     was late for. A page of red that meant nothing.
 *   - A target set today was stamped against next week, so the board said "still to be asked" about
 *     people who could have been asked about it in the round that was actually running - and would
 *     go on saying it for a week.
 *
 * Two places had worked it out separately and both got it the same way wrong, which is the argument
 * for it being one function rather than a comment in each.
 *
 * NOT_STARTED is the only status that means untouched: in progress, completed and declined are all
 * somebody having met the round.
 */
export interface Round {
  sessionNumber: number;
  status: string;
}

type ARow = Round & { participantId?: string | null; isSetup?: boolean | null; availableFrom?: Date | string | null; createdAt?: Date | string | null; completedAt?: Date | string | null };
const when = (d: Date | string | null | undefined): number | null => (d ? new Date(d).getTime() : null);
const theDayOf = (t: number): string => new Date(t).toISOString().slice(0, 10);

/**
 * THE TEAM'S SESSIONS ARE THE SCHEDULE'S (retest 18: D-08-R18-02, D-08-R17-02). Every session row is written with the day it opens, on the
 * team's one rhythm (decision 135), so the team's session n is the n-th opening day among the rows: on R9-08, 21 January is the first,
 * 28 January the second. Rehema's rows were stored as 2 and 3 and Juma's as 3, because when they were written early answers had already
 * been read as sessions; by their opening days they are the team's 1 and 2, and 1. An answer given before its own session opened belongs
 * to the session that was open when it was given (the first, before any has opened): Neema's and Rehema's extra check-ins of 17 January,
 * on rows that open on 28 January, are answers in session 1, never a session 2 or 3 that the team has not reached. Null where a session row
 * has no opening day, and the older reading below decides.
 */
function bySchedule<T extends ARow>(sessions: T[]): T[] | null {
  if (!sessions.length || sessions.some((r) => when(r.availableFrom) == null)) return null;
  /* The team's opening days are the first day any session opens and every day a session opens that is not somebody's first: a row that
     opens on a day of its own as a person's first (somebody added part way, whose first session opens when they are added) is in the session
     open that day. So a team of one before others join (Rukia's sessions 1 and 2, then Baraka added on the day of 3) keeps its days. */
  const days = sessions.map((r) => theDayOf(when(r.availableFrom)!));
  const firstDayOf = new Map<string, string>();
  sessions.forEach((r, i) => {
    const who = String(r.participantId ?? '');
    if (!firstDayOf.has(who) || days[i] < firstDayOf.get(who)!) firstDayOf.set(who, days[i]);
  });
  const earliest = [...days].sort()[0];
  const opening = new Set([earliest, ...days.filter((d, i) => d !== firstDayOf.get(String(sessions[i].participantId ?? '')))]);
  const opens = [...opening].map((d) => Date.parse(`${d}T00:00:00Z`)).sort((a, b) => a - b);
  /* Counted on from the first opening day's own number: rows read from part way (Joseph's sessions 5 to 10) keep theirs, so a clock read
     from them and the rows themselves stay in one numbering. */
  const from = Math.min(...sessions.filter((_, i) => days[i] === earliest).map((r) => r.sessionNumber)) - 1;
  const theSessionOpenAt = (t: number): number => from + Math.max(1, opens.filter((o) => o <= t).length);
  return sessions.map((r) => {
    const scheduled = theSessionOpenAt(when(r.availableFrom)!);
    const answered = when(r.completedAt);
    const n = answered != null && answered < when(r.availableFrom)! ? Math.min(scheduled, theSessionOpenAt(answered)) : scheduled;
    return n === r.sessionNumber ? r : { ...r, sessionNumber: n };
  });
}

/**
 * EVERY ROW IN THE TEAM'S NUMBERING (release test, 21 November 2026). A person's sessions are numbered from their own first one, so
 * somebody added in week 3 does their session 1 while the team does session 3. Every count read the raw numbers, so Olu's first session
 * held session 1 open again: Today, the check-ins list and Ask said "6 of 7 have checked in" about session 1, which the team had finished
 * weeks before, while three people had not checked in for this week's; the participant's board said "None of the 12 check-ins is done
 * yet", and the lead's board read "Juma has checked in" from his session 1.
 *
 * The check-in runs on its own rhythm, the same for the whole team (decision 135), so a session is the team's session it opened in. A
 * person whose first row was written while the team was already on session k has their rows moved on by k - 1: Olu's session 1 counts
 * as session 3, his session 2 as session 4. Everybody who was there from the start keeps their numbers. The rows a person sees and
 * answers keep their own numbers (their first session is still their first); only counting reads this. Running it twice changes nothing.
 */
export function inTheTeamsNumbering<T extends ARow>(rows: T[]): T[] {
  /* Only sessions number the team's sessions: a lead's own extra check-in (optional) is not one, so it never moved the team on to session 3
     before session 1 had opened (D-335W, Mombasa road). */
  const onlySessions = (rows ?? []).filter((r) => isASessionOfTheirs(r as any));
  const scheduled = bySchedule(onlySessions);
  if (scheduled) return scheduled;
  const sessions = onlySessions.filter((r) => r.participantId);
  const firstOf = new Map<string, T>();
  for (const r of sessions) {
    const f = firstOf.get(r.participantId!);
    if (!f || r.sessionNumber < f.sessionNumber) firstOf.set(r.participantId!, r);
  }
  const shift = new Map<string, number>();
  for (const [who, first] of firstOf) {
    const written = when(first.createdAt);
    if (written == null) continue;
    /* The team's session when their first row was written: the newest session anybody else had open by then. */
    const opened = sessions.filter((r) => r.participantId !== who && (when(r.availableFrom) ?? when(r.createdAt) ?? Infinity) <= written).map((r) => r.sessionNumber);
    /* A lead's set-up holds the numbers below her first own check-in (her set-up is session 1, so "Check in yourself" opened her 2): those
       numbers are not sessions, so her first own check-in is the team's first, never one ahead of it (D-192: "1 of 11 sessions done" and
       "Check-in 2 of 15" before anybody had answered). */
    const setUpBelow = (rows ?? []).filter((r) => r.isSetup && r.participantId === who && r.sessionNumber < first.sessionNumber).length;
    const theTeams = opened.length ? Math.max(...opened) : first.sessionNumber - setUpBelow;
    const by = Math.max(theTeams - first.sessionNumber, -setUpBelow);
    if (by !== 0) shift.set(who, by);
  }
  /* And only the sessions come back (D-335W, retest 9): the lead's extra check-ins were left out of the working-out above but handed back,
     so a board numbering its session lines from these read "Check-in 3 has not opened yet" under "Check-in 1 of 11". */
  if (!shift.size) return onlySessions;
  return onlySessions.map((r) => (r.participantId && shift.has(r.participantId) ? { ...r, sessionNumber: r.sessionNumber + shift.get(r.participantId)! } : r));
}

/**
 * THE TEAM'S SESSION IS THE LATEST ONE THAT HAS BEGUN (Hafsah, 22 November 2026: "Should a session count as over once the next one has
 * started, even if some people missed it?" "Yes, move it on").
 *
 * This held the team at the lowest round somebody had not finished, so two people who never answered session 2 kept the board on
 * "Check-in 2 of 12" after three check-ins, Today counted session 2 while the board's own lines counted session 4, and the weekly letter
 * disagreed with both. A session has begun once somebody has started it or its day to open has come (`now`); a row written ahead for next
 * week has not. The latest begun is the team's session, and every earlier one is over: whoever did not answer it missed it
 * (missed-check-ins.ts reads every session before this one as closed). Before anything has begun, the first is the one about to open.
 * Read in the team's numbering, so somebody added late never pulls it back.
 */
export function whichRoundIsOpen(given: (Round & { availableFrom?: Date | string | null })[], now?: Date): number {
  if (!given.length) return 0;
  const rows = inTheTeamsNumbering(given as ARow[]);
  const begun = rows.filter((r) => r.status !== 'NOT_STARTED' || (!!now && when(r.availableFrom) != null && when(r.availableFrom)! <= now.getTime()));
  return begun.length ? Math.max(...begun.map((r) => r.sessionNumber)) : Math.min(...rows.map((r) => r.sessionNumber));
}

/**
 * THE TEAM'S ROUND, NEVER THE LEAD'S OWN EXTRA ONE (journey test, 12 October 2026; the same rule as the
 * client's rail-attention.ts). After their first check-in the lead checks in when they choose (decision
 * 133), so a "Check in yourself" session of theirs can run ahead of the team. The open round is read from
 * the rows of the people a round waits on; only where nobody else has a row is it read from the lead's.
 */
export function theTeamsOpenRound(
  rows: (Round & { participantId?: string | null })[],
  people: { id: string; partyType?: string | null; managingOnly?: boolean | null }[],
  now?: Date,
): number {
  const choosesWhen = new Set((people ?? []).filter((p) => checksInOnlyWhenTheyChoose(p, people)).map((p) => p.id));
  const theTeams = (rows ?? []).filter((r) => !r.participantId || !choosesWhen.has(r.participantId));
  return whichRoundIsOpen(theTeams.length ? theTeams : rows ?? [], now);
}
