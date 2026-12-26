/**
 * WHEN A CHECK-IN'S CLOCK STARTS, IN ONE PLACE.
 *
 * `Ground.startsAt` has existed since the create flow first collected it, and it gates when the
 * first check-in becomes available. It does not gate the timeline: the deadline, the days
 * remaining, and how far through the run a session believes it is were all computed from
 * `createdAt`, in three separate expressions.
 *
 * So a lead setting up a 90 day onboarding three weeks before the person starts had 90 days that
 * began the moment they pressed create. Three of those weeks ran against an empty check-in, the
 * sessions told everybody they were further through than they were, and the stall cron measured
 * lateness against a date nobody had agreed to.
 *
 * FALLING BACK TO `createdAt` IS THE OLD BEHAVIOUR EXACTLY, so a check-in with no start date
 * behaves as it always has and nothing needed backfilling.
 */
export interface HasAClock {
  createdAt: Date;
  startsAt?: Date | null;
  timelineDays?: number | null;
  /** Runs until the lead ends it (request 37): there is no deadline, so nothing can be out of time. */
  runsUntilEnded?: boolean | null;
  /** The end the lead chose, when there is one. It is the deadline (U.6 review). */
  endsAt?: Date | null;
}

export const clockStartsAt = (g: HasAClock): Date => g.startsAt ?? g.createdAt;

export function deadlineOf(g: HasAClock): Date | null {
  if (g.runsUntilEnded) return null;
  /* An end chosen as a day ("until 30 October") is kept as that day's midnight: it runs to the end of that day, not its first second (fix plan, pattern 4). */
  if (g.endsAt) { const e = new Date(g.endsAt); return e.getUTCHours() === 0 && e.getUTCMinutes() === 0 && e.getUTCSeconds() === 0 && e.getUTCMilliseconds() === 0 ? new Date(e.getTime() + 86_400_000 - 1) : e; }
  if (!g.timelineDays || g.timelineDays <= 0) return null;
  /* No start date AND no creation date is a row nobody has a clock for, and "1 January 1970 plus
     ninety days" is worse than saying nothing. It threw here the first time a caller passed a row
     selected without createdAt (22 September 2026). */
  const from = clockStartsAt(g);
  if (!from || Number.isNaN(from.getTime?.() ?? NaN)) return null;
  return new Date(from.getTime() + g.timelineDays * 86_400_000);
}

/**
 * THE LAST DAY OF THE CHECK-IN, AS A DAY PEOPLE READ: the one owner of the end date every page shows (batch 2, group 2; round 50: 26
 * October 2027 on the check-in page and 25 October on the board). An end the lead chose is that day. Otherwise it is the day the clock
 * runs out. `deadlineOf` stays the instant lateness is measured against: the chosen day's last millisecond in UTC, which read in Lagos
 * is already the next day, so it is never shown as the date.
 */
export function theLastDayOf(g: HasAClock): Date | null {
  if (g.runsUntilEnded) return null;
  return g.endsAt ? new Date(g.endsAt) : deadlineOf(g);
}

/**
 * Whole days left, never negative.
 *
 * FLOOR RATHER THAN ROUND, and it is the opposite call from the one in the suggestions lane. There,
 * rounding up stops somebody being told "0 days" on the last day something can be acted on. Here
 * the number is a promise about how long is left, and rounding a day and a half up to two days
 * means the product says two on the morning something is due tomorrow.
 */
export function daysRemaining(g: HasAClock, now: Date): number | null {
  const end = deadlineOf(g);
  if (!end) return null;
  /* Counted from the later of today and the start: before it starts, what is left is the whole run, never more (D-192: "107 days left"
     of a 105-day run). */
  const start = clockStartsAt(g) ? new Date(clockStartsAt(g)).getTime() : NaN;
  const from = Number.isNaN(start) ? now.getTime() : Math.max(now.getTime(), start);
  return Math.max(0, Math.floor((end.getTime() - from) / 86_400_000));
}

/** How long the run is, in whole days from its start to its last day, read from the one end date (theLastDayOf), never a stored length. */
export function theLengthOfTheRun(g: HasAClock): number | null {
  const end = deadlineOf(g);
  const start = clockStartsAt(g) ? new Date(clockStartsAt(g)).getTime() : NaN;
  /* A row with no clock to measure from keeps the length it was set with. */
  if (!end || Number.isNaN(start)) return g.runsUntilEnded ? null : g.timelineDays ?? null;
  /* Counted the way days left are (daysRemaining, whole days, rounded down), so before it starts the two are the same number: rounding
     made 13 January to 31 March 78 days on a check-in that started at midnight and 77 on one that started later (D-192). */
  return Math.max(0, Math.floor((end.getTime() - start) / 86_400_000));
}

/** True before the clock has started at all - a check-in set up for a date still to come. */
export const notStartedYet = (g: HasAClock, now: Date): boolean => clockStartsAt(g).getTime() > now.getTime();

/**
 * AN END BEFORE ITS START IS REFUSED, HERE AND NOWHERE ELSE (20-day run day 02, D-171). A monthly check-in starting on 1 February with its
 * end on 20 January was accepted by the API and stored. Every way a check-in is made reads this one sentence: the API and the screens
 * refuse with it, and Ask asks for a new end with it before anything is said back. Null when the dates can stand.
 */
export function anEndBeforeItsStart(startsAt: string | Date | null | undefined, endsAt: string | Date | null | undefined, cadence?: string | null): string | null {
  if (!startsAt || !endsAt) return null;
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  const day = (d: Date) => d.toISOString().slice(0, 10);
  const said = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  /* A check-in that comes round every week, two weeks or month and ends on the day it starts never comes round (D-206: a weekly one
     starting and ending on 1 February was stored with seven days beside an end on its first day). A daily or one-time one can. */
  if (day(end) === day(start) && ['WEEKLY', 'FORTNIGHTLY', 'MONTHLY'].includes(String(cadence ?? ''))) {
    return `A check-in that comes round every ${cadence === 'WEEKLY' ? 'week' : cadence === 'FORTNIGHTLY' ? 'two weeks' : 'month'} cannot start and end on the same day. It starts on ${said(start)}. Give an end date after ${said(start)}.`;
  }
  if (day(end) >= day(start)) return null;
  return `A check-in cannot end before it starts. It starts on ${said(start)}, and the end you gave is ${said(end)}. Give an end date on or after ${said(start)}.`;
}
