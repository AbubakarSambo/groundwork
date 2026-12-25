/**
 * ONE PATTERN, NAMED TO THE PERSON IT IS ABOUT, IN THEIR OWN CHECK-IN (Halden round 3, group 14; Hafsah's D4, 1 December 2026).
 *
 * Musa waited for each ship's arrival before he raised the paperwork, quarter after quarter, and no coaching step ever reached him: a
 * step could only come from the assessment's eight kinds of pattern, and late escalation is not one of them. The library holds it (K6,
 * group 13), counted by period and never stored against somebody whose cause was outside their control. So the step now comes from the
 * pattern the library has surfaced for this person, and the pattern is named to them, on Hafsah's terms:
 *   - only in their own check-in, privately (the block is built when their check-in starts, from what they alone may read, and is never
 *     stored, so no lead, colleague, admin, memory file or report ever reads it);
 *   - with two or more of its days;
 *   - after they have answered first (the library's own question);
 *   - never as a label (the plain name says what the record shows happening, never what somebody is);
 *   - once (a pattern raised with them is never raised again), with one dated step agreed, which later check-ins follow up.
 *
 * THE ROWS ARE READ THROUGH patternRowsThisReaderMayRead, with the person as the reader, the one rule that says a stored pattern is read
 * by the person it is about and by nobody else, and only after three periods. A lead's own pattern, such as several people waiting on her
 * (R1), is kept on one of her rows; every row of hers in the organisation is hers, so it is raised with her in her own check-in, once.
 */
import { PATTERN_ROW_SELECT, patternRowsThisReaderMayRead, periodsSeen, whatHappenedIn, type APatternRow } from '../patterns/who-reads-a-pattern';
import { plainNameOf } from '../patterns/plain-pattern-names';
import { whatToAskAbout } from '../patterns/pattern-library';
import { periodOf, theDayASessionOpened, THE_SCHEDULE_FOR_A_PERIOD } from '../patterns/period-of';
import type { APatternNamed } from './one-step-at-a-time';

/** Days it came up before a pattern is named to them. */
export const DAYS_BEFORE_A_PATTERN_IS_NAMED = 2;

/**
 * THE STEP A NAMED PATTERN LEAVES THEM WITH, as their own page and Ask read it ("One thing to try this week is to do the one step you
 * agreed in your check-in, by the day you agreed."). The step itself is agreed in the conversation and kept as their promise. This line
 * holds no pattern's name, so nobody who reads a step (memory, the platform's coaching list) learns the pattern from it.
 */
export const THE_STEP_AGREED = 'Does the one step they agreed in their check-in, by the day they agreed.';

/** One time it came up: the period, and the day of their check-in in it, or the first day of the week it was counted in. */
export interface AWhenItCameUp { period: number; on: string; aWeek: boolean }

/** A pattern counted in calendar weeks rather than in one check-in's periods: who waits on somebody, across all their check-ins. */
const COUNTED_IN_CALENDAR_WEEKS = new Set(['R1']);

/** The Monday of a calendar week numbered as calendarWeekNumber numbers it (year * 100 + ISO week), as YYYY-MM-DD. */
export function theMondayOf(week: number): string {
  const year = Math.floor(week / 100);
  const n = week % 100;
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const monday = new Date(jan4.getTime() - ((jan4.getUTCDay() + 6) % 7) * 86400000 + (n - 1) * 7 * 86400000);
  return monday.toISOString().slice(0, 10);
}

const theDay = (on: string) => new Date(`${on.slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });

/** "on 3 September", or "in the week of 1 September". */
export const saidAs = (w: AWhenItCameUp) => (w.aWeek ? `in the week of ${theDay(w.on)}` : `on ${theDay(w.on)}`);

/** Each period the row was seen in, with its day: the first of their check-ins in that period, or the week's Monday. */
export function whenItCameUp(row: Pick<APatternRow, 'seenInSessions'>, theirCheckIns: { period: number; on: string }[], inCalendarWeeks: boolean): AWhenItCameUp[] {
  const periods = [...new Set(row.seenInSessions ?? [])].filter(Number.isFinite).sort((a, b) => a - b);
  return periods.flatMap((period): AWhenItCameUp[] => {
    if (inCalendarWeeks) return period > 100000 ? [{ period, on: theMondayOf(period), aWeek: true }] : [];
    const day = theirCheckIns.filter((c) => c.period === period).map((c) => c.on).sort()[0];
    return day ? [{ period, on: day, aWeek: false }] : [];
  });
}

export interface APatternToName {
  code: string;
  /** How many periods it had been seen in, kept with the step so a later period shows whether it came back. */
  seen: number;
  named: APatternNamed;
}

/**
 * THE ONE PATTERN TO NAME TO THIS PERSON, or null. Only what they may read of their own (three periods, a plain name), only something
 * worth their attention (never good news or carrying, which are not theirs to fix), never one their lead marked wrong, never one already
 * raised with them, and only with two or more days. The one seen in most periods comes first, then the latest.
 */
export function thePatternToName(
  rows: readonly APatternRow[],
  self: string,
  alreadyRaised: ReadonlySet<string>,
  whenFor: (row: APatternRow) => AWhenItCameUp[],
  opts: { now?: Date } = {},
): APatternToName | null {
  /* Every row given is one of theirs: read as the person, through the one rule. */
  const theirs = patternRowsThisReaderMayRead(rows.map((r) => ({ ...r, participantId: self })), { participantId: self, runsIt: false }, opts);
  const candidates = theirs
    .filter((r) => plainNameOf(r.code)?.kind === 'attention' && r.leadMark !== 'WRONG' && !alreadyRaised.has(r.code))
    .map((r) => ({ r, when: whenFor(r) }))
    .filter((c) => c.when.length >= DAYS_BEFORE_A_PATTERN_IS_NAMED)
    .sort((a, b) => periodsSeen(b.r) - periodsSeen(a.r) || b.when[b.when.length - 1].on.localeCompare(a.when[a.when.length - 1].on));
  const c = candidates[0];
  if (!c) return null;
  return {
    code: c.r.code,
    seen: periodsSeen(c.r),
    named: { name: plainNameOf(c.r.code)!.name, days: c.when.map(saidAs), whatHappened: whatHappenedIn(c.r.observationText), askFirst: whatToAskAbout(c.r.code) },
  };
}

/** Every participant row of this person in their organisation: all their check-ins, whatever part they have in each. */
export async function theirRowsOf(prisma: any, participantId: string): Promise<string[]> {
  const p = await prisma.groundParticipant.findUnique({ where: { id: participantId }, select: { id: true, userId: true, ground: { select: { organizationId: true } } } }).catch(() => null);
  if (!p?.userId || !p.ground?.organizationId || !prisma.groundParticipant.findMany) return [participantId];
  const rows = await prisma.groundParticipant.findMany({ where: { userId: p.userId, ground: { organizationId: p.ground.organizationId } }, select: { id: true } }).catch(() => []);
  return [...new Set([participantId, ...(rows ?? []).map((r: any) => r.id)])];
}

/** The library rows of a pattern, for this person, as stored now; and when each came up, from their own check-ins. */
async function theirRowsAndDays(prisma: any, theirRows: string[]) {
  const rows: (APatternRow & { groundId?: string })[] = await prisma.patternDetection.findMany({
    where: { participantId: { in: theirRows } }, select: { ...PATTERN_ROW_SELECT, groundId: true },
  }).catch(() => []);
  const checkIns: any[] = prisma.checkIn?.findMany ? await prisma.checkIn.findMany({
    where: { participantId: { in: theirRows }, isSetup: false },
    select: { participantId: true, groundId: true, sessionNumber: true, completedAt: true, startedAt: true, createdAt: true, availableFrom: true, ground: { select: THE_SCHEDULE_FOR_A_PERIOD } },
  }).catch(() => []) : [];
  const answered = (checkIns ?? []).filter((c) => c.completedAt || c.startedAt);
  const whenFor = (row: APatternRow & { groundId?: string }) => {
    const here = answered.filter((c) => c.participantId === row.participantId);
    const daily = here.some((c) => c.ground?.cadence === 'DAILY');
    const periods = here.map((c) => ({
      period: periodOf({ sessionNumber: c.sessionNumber, when: theDayASessionOpened(c) }, c.ground),
      on: new Date(c.completedAt ?? c.startedAt).toISOString().slice(0, 10),
    }));
    return whenItCameUp(row, periods, daily || COUNTED_IN_CALENDAR_WEEKS.has(row.code));
  };
  return { rows: rows ?? [], whenFor };
}

/** The patterns already raised with this person, in any of their check-ins: never raised twice. */
async function alreadyRaisedWith(prisma: any, theirRows: string[]): Promise<Set<string>> {
  const states = prisma.coachingState?.findMany
    ? await prisma.coachingState.findMany({ where: { participantId: { in: theirRows } }, select: { history: true } }).catch(() => [])
    : [];
  return new Set((states ?? []).flatMap((s: any) => (Array.isArray(s.history) ? s.history : []).filter((h: any) => h?.pattern && h?.raisedAtSession != null).map((h: any) => String(h.pattern))));
}

/** The one pattern to raise with this person next, read from what they alone may read. */
export async function thePatternToNameTo(prisma: any, participantId: string, now = new Date()): Promise<APatternToName | null> {
  const theirRows = await theirRowsOf(prisma, participantId);
  const [{ rows, whenFor }, raised] = await Promise.all([theirRowsAndDays(prisma, theirRows), alreadyRaisedWith(prisma, theirRows)]);
  return thePatternToName(rows, participantId, raised, whenFor as any, { now });
}

/** The named pattern a chosen step rests on, read again when it is raised, from what they alone may read; null when it no longer holds. */
export async function theNamedPattern(prisma: any, participantId: string, code: string, now = new Date()): Promise<APatternToName | null> {
  const theirRows = await theirRowsOf(prisma, participantId);
  const { rows, whenFor } = await theirRowsAndDays(prisma, theirRows);
  return thePatternToName(rows.filter((r) => r.code === code), participantId, new Set(), whenFor as any, { now });
}

/** Whether a named pattern came back after it was raised: seen in a period after the one it was raised in. */
export async function cameBackSince(prisma: any, participantId: string, code: string, seenWhenRaised: number): Promise<boolean | null> {
  const theirRows = await theirRowsOf(prisma, participantId);
  const rows: APatternRow[] = await prisma.patternDetection.findMany({ where: { participantId: { in: theirRows }, code }, select: PATTERN_ROW_SELECT }).catch(() => []);
  if (!rows?.length) return null;
  return Math.max(...rows.map((r) => periodsSeen(r))) > seenWhenRaised;
}
