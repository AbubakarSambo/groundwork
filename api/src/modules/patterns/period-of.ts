/**
 * WHAT COUNTS AS A PERIOD. ONE FUNCTION, USED EVERYWHERE THE THREE-PERIOD RULE COUNTS.
 *
 * Decision 57, item 1 (30 September 2026): "A period is at least a week. For a weekly (or slower)
 * check-in, each session is a period. For a daily check-in (cadence DAILY, or several sessions
 * within one week), each calendar week is a period."
 *
 * Before this, every counter in the product - `patterns.service.ts`'s `periodsObserved` and
 * `seenInSessions`, the coaching step's "two sessions", the "how often" sentence - treated a
 * session as a period unconditionally. On a WEEKLY or slower ground that is exactly right: one
 * session a week is one period a week. On a DAILY ground it is wrong by a factor of about seven -
 * three sessions is three days, not three weeks of a behaviour recurring, and calling it "three
 * periods" overstates how settled a pattern is.
 *
 * `periodOf` is the one place that decides. A WEEKLY-or-slower ground's period is its session
 * number, unchanged. A DAILY ground's period is the calendar week its session falls in, so several
 * sessions in the same week collapse into the one period the rule means.
 *
 * `when` is the session's own date (its `completedAt`, `startedAt`, or `createdAt` - whichever the
 * caller has to hand). Without one there is nothing to compute a calendar week from, so the session
 * number stands in, which is the same answer this whole codebase gave before this file existed. It
 * never throws and never returns something smaller than session 1.
 */

import { THE_TIME_IT_OPENS } from '../grounds/the-check-ins-own-schedule';
import { thePeriodOf, type AScheduledCheckIn } from '../grounds/the-session-for-a-day';

/** What a reader selects of a check-in to say which period a session is in: the schedule, the one source. */
export const THE_SCHEDULE_FOR_A_PERIOD = {
  cadence: true, cadenceDays: true, cadenceAnchorDay: true, ...THE_TIME_IT_OPENS, workingDays: true,
  startsAt: true, createdAt: true, endsAt: true, runsUntilEnded: true, timelineDays: true,
} as const;

/** The day a session belongs to: the day it opened, which is how the schedule places it (grounds/the-session-for-a-day.ts). */
export function theDayASessionOpened(c: { availableFrom?: Date | null; createdAt?: Date | null; startedAt?: Date | null; completedAt?: Date | null }): Date | null {
  return c.availableFrom ?? c.createdAt ?? c.startedAt ?? c.completedAt ?? null;
}

export interface SessionForPeriod {
  sessionNumber: number;
  when?: Date | string | null;
}

/** The cadence, and, where the caller has it, the rest of the check-in's schedule (its start, rhythm, days and end). */
export interface GroundForPeriod extends Omit<AScheduledCheckIn, 'cadence'> {
  cadence?: string | null;
}

/** The one cadence a session is more frequent than a period. Every other cadence is weekly or slower. */
const PERIOD_IS_NARROWER_THAN_A_SESSION = new Set(['DAILY']);

/**
 * ISO-ish week number, stable within the server's own clock (dates are already stored in UTC
 * everywhere they matter to this rule). Combined with the year so weeks never collide across a
 * ground that runs past December: week 1 of 2027 is a bigger number than week 52 of 2026.
 */
export function calendarWeekNumber(when: Date): number {
  const d = new Date(Date.UTC(when.getUTCFullYear(), when.getUTCMonth(), when.getUTCDate()));
  // Move to the Thursday of this week (ISO 8601: weeks belong to the year holding their Thursday).
  const dayNum = (d.getUTCDay() + 6) % 7; // Mon=0..Sun=6
  d.setUTCDate(d.getUTCDate() - dayNum + 3);
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const firstDayNum = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - firstDayNum + 3);
  const week = 1 + Math.round((d.getTime() - firstThursday.getTime()) / (7 * 24 * 60 * 60 * 1000));
  return d.getUTCFullYear() * 100 + week;
}

/**
 * The period a session belongs to, honestly. For a weekly-or-slower ground this is the session
 * number, exactly as every caller already used it. For a daily ground it is the calendar week, so
 * several sessions in one week are the one period the three-period rule means.
 */
/*
 * A PERIOD IS THE SCHEDULE'S PERIOD, NOT A COUNT OF SESSIONS (Halden round 3, group 13). Where the caller has the check-in's schedule,
 * a weekly, fortnightly or monthly session's period is the round of the schedule it fell in (grounds/the-session-for-a-day.ts, the one
 * source group 4 made for "which period"), counted from 1. Ibrahim's blame-shifting candidate was shown after one week because several
 * sessions had been made in it; counted by the schedule, one week is one period however many sessions it holds. Without the schedule,
 * the session number stands in, as before.
 */
export function periodOf(session: SessionForPeriod, ground: GroundForPeriod | null | undefined): number {
  const isDaily = PERIOD_IS_NARROWER_THAN_A_SESSION.has(String(ground?.cadence ?? ''));
  if (!session.when) return session.sessionNumber;
  const d = new Date(session.when);
  if (Number.isNaN(d.getTime())) return session.sessionNumber;
  if (isDaily) return calendarWeekNumber(d);
  if (!ground || !(ground.startsAt || ground.createdAt)) return session.sessionNumber;
  const p = thePeriodOf(ground as AScheduledCheckIn, null, d);
  return p ? p.index + 1 : session.sessionNumber;
}

/**
 * HOW MANY PERIODS THE RECORD REALLY HOLDS, as decision 57 counts them: the distinct periods among the
 * sessions that were answered (a setup conversation is not one). One session is one period, whatever
 * anybody claimed, and several sessions in one week of a daily check-in are the one period.
 */
export function periodsTheRecordHolds(
  answeredSessions: { sessionNumber: number; when?: Date | string | null }[],
  ground: GroundForPeriod | null | undefined,
): number {
  return new Set(answeredSessions.map((s) => periodOf(s, ground))).size;
}

/**
 * A COUNT OF PERIODS THAT CAN ONLY BE TRUE. The synthesis model reports how many periods a pattern was
 * "visible across", and that is a claim: it read 2 after a single session (request 79). The count is never
 * more than the periods the record holds, and never below one for something that was seen at all.
 */
export function aTruePeriodCount(claimed: unknown, periodsHeld: number): number {
  const said = Math.floor(Number(claimed));
  if (!Number.isFinite(said) || said < 1) return Math.min(1, Math.max(0, periodsHeld));
  return Math.min(said, Math.max(0, periodsHeld));
}
