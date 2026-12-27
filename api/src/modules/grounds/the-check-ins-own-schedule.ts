import { isAPublicHoliday } from './public-holidays';
import { Cadence } from '@prisma/client';
import { theDayIn } from './when-a-handoff-is-due';
import { workingDaysOf, everyDayThatTheyWork } from './which-days-this-team-works';
import { THE_PRODUCTS_OWN_ZONE, isAZone } from '../../common/the-organisations-own-day';

/**
 * EVERY NEXT SESSION OPENS ON THE CHECK-IN'S OWN SCHEDULE (decision 135, B-161).
 *
 * The next session used to open exactly 7 (or 14) days after the person FINISHED the last one, then
 * roll forward to the check-in's day. Brian answered a Monday check-in on Tuesday at 13:02; Tuesday plus
 * seven is a Tuesday, which rolled on to the Monday after, so his week 2 opened 13 days later and he lost
 * a week. Wairimu finished at 07:32, so her next one opened at 07:32 a week later, not at the start of
 * the day. The schedule belonged to each person's finishing minute instead of to the check-in.
 *
 * Now the check-in has one schedule, the same for the whole team: its rounds open on its own days, at the
 * start of that day in the organisation's time zone. Which day a person's next session opens is worked out
 * from the round their last session belonged to, never from when they finished it:
 *
 *   - the round of the session just finished is the latest round day on or before the day it opened
 *     (a session opened before the first round day counts as the first round);
 *   - the next session opens on the round day after that one;
 *   - when that day has already come (somebody answered a whole round late), they get the round that is
 *     running now, straight away, never a round already gone. So nobody loses a week, and nobody is handed
 *     two missed rounds in one week.
 *
 * THE ROUND DAYS. Round 0 is the check-in's first set day on or after the day it started (its start date,
 * else the day it was made), and every round after is one more step of the rhythm (roundDay). With no set
 * day, the day comes from the start itself, so a check-in that began on a Wednesday meets on Wednesdays.
 * Each round day is moved forward to a day the team works, as before.
 *
 * Sessions already made keep the day they were given; this rule only decides the day of the next one made.
 * Because the round of an old session is read from the day it opened, an old drifted day (07:32, or a week
 * pushed back) is read as the round it fell in, and the next one is the round after: never backwards, never
 * twice in the same round.
 *
 * DAILY, WEEKLY, FORTNIGHTLY and MONTHLY only. ONE_TIME has no next session and SEQUENTIAL opens when the
 * lead checks in; both are decided by the caller, as before.
 */

const DAY = 86_400_000;

export type TheSchedule = {
  cadence: Cadence;
  /** Weekly and fortnightly: 0 = Sunday .. 6 = Saturday. Monthly: the day of the month, 1 to 31. */
  anchorDay?: number | null;
  /** Weekly, twice or more a week: the weekdays it meets on, 0 = Sunday .. 6 = Saturday (Ground.cadenceDays). */
  days?: number[] | null;
  workingDays?: number[] | null;
  /** The check-in's start date, else the day it was made. */
  startedAt: Date;
  /** The organisation's own time zone. */
  zone?: string | null;
  /** The check-in's own time of day, "HH:MM" in that zone (Ground.opensAt); null or unreadable is 8 in the morning. */
  opensAt?: string | null;
};

/** A calendar day as midnight UTC, so the weekday and the date never depend on the server's zone. */
type Day = number;

const theDay = (zone: string, at: Date): Day => theDayIn(zone, at).getTime();

/* A day they work: one of the team's working days, and not a public holiday where the organisation is (public-holidays.ts), when the zone is known. */
function onADayTheyWork(day: Day, workingDays: number[] | null | undefined, zone?: string | null): Day {
  const days = workingDaysOf(workingDays);
  const off = (d: Day) => (days.length > 0 && !days.includes(new Date(d).getUTCDay() as any)) || (zone !== undefined && isAPublicHoliday(d, zone));
  let d = day;
  for (let i = 0; i < 14 && off(d); i += 1) d += DAY;
  return d;
}

/** The instant a calendar day starts in a time zone (midnight there), counted through a change of clocks. */
export function theStartOfTheDayIn(zone: string, day: Day): Date {
  const offsetAt = (instant: number) => {
    const p = new Intl.DateTimeFormat('en-GB', {
      timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
    }).formatToParts(new Date(instant));
    const n = (t: string) => Number(p.find((x) => x.type === t)?.value);
    return Date.UTC(n('year'), n('month') - 1, n('day'), n('hour'), n('minute'), n('second')) - instant;
  };
  let guess = day - offsetAt(day);
  guess = day - offsetAt(guess);
  return new Date(guess);
}

/**
 * Round k's day, before it is moved to a day the team works.
 *
 * THE FIRST ROUND IS ON THE CHECK-IN'S OWN DAY (Msingi round 5, R5-1). Round 0 was the day the check-in started, whatever its set day, and
 * round 1 the set day after it, with a "Now" rule keeping the gap at least half a cycle. So a weekly Friday check-in set up on Sunday 1
 * November had a session from Sunday that closed on Friday morning, before anybody's Friday: Fatuma's first Friday answer went into
 * session 2, she read "Yours is the last one" before her first Friday, and her board said she did one of two check-ins and missed Sunday
 * 1 November. A Wednesday one counted all four people's first Wednesday answers as late, three days after "the day it opened".
 *
 * Now round 0 is the first set day on or after the start (the start itself where there is no set day), and every round after is one more
 * step of the rhythm: one session per set day, the first on the first set day. Nobody is given a session before the team's first day, so
 * no "Now" rule is needed to keep two sessions apart.
 */
function roundDay(s: TheSchedule, start: Day, k: number): Day {
  const anchor = s.anchorDay;
  const weekday = (d: Day) => new Date(d).getUTCDay();
  if (s.cadence === Cadence.MONTHLY) {
    const from = new Date(start);
    const y = from.getUTCFullYear();
    const wanted = anchor != null && anchor >= 1 && anchor <= 31 ? anchor : from.getUTCDate();
    const on = (month: number) => Date.UTC(y, month, Math.min(wanted, new Date(Date.UTC(y, month + 1, 0)).getUTCDate()));
    /* The set day still to come in the start's own month is the first round (item 5): a start on the 11th for "the 20th" meets on the 20th. */
    const firstMonth = on(from.getUTCMonth()) >= start ? from.getUTCMonth() : from.getUTCMonth() + 1;
    return on(firstMonth + k);
  }
  if (s.cadence === Cadence.DAILY) return start + k * DAY;
  /* TWICE OR MORE A WEEK (2 November 2026): round 0 is the first chosen weekday on or after the start, and round k the k-th chosen weekday
     after it, so "Monday and Thursday" from a Sunday start meets Monday, Thursday, Monday, and so on. */
  const chosen = theWeekdaysItMeets(s);
  if (chosen.length >= 2) {
    let d = start;
    while (!chosen.includes(weekday(d))) d += DAY;
    for (let i = 0; i < k; ) { d += DAY; if (chosen.includes(weekday(d))) i += 1; }
    return d;
  }
  /* Weekly and fortnightly: the set day on or after the start, "every Monday" from Sunday 11 October meeting Monday 12, then a step at a
     time. With no set day, the start's own weekday. */
  const step = s.cadence === Cadence.FORTNIGHTLY ? 14 : 7;
  let first = start;
  if (anchor != null && anchor >= 0 && anchor <= 6) while (weekday(first) !== anchor) first += DAY;
  return first + k * step * DAY;
}

/** The weekdays a weekly check-in meets on when it meets on more than one, sorted; empty otherwise. */
export function theWeekdaysItMeets(s: { cadence?: Cadence | string | null; days?: number[] | null }): number[] {
  if (s.cadence !== Cadence.WEEKLY) return [];
  const days = [...new Set((s.days ?? []).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b);
  return days.length >= 2 ? days : [];
}

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const TIMES = ['', 'once', 'twice', 'three times', 'four times', 'five times', 'six times', 'seven times'];

/**
 * HOW OFTEN, IN WORDS, WHEN IT MEETS MORE THAN ONCE A WEEK: "twice a week, on Monday and Thursday", the one wording every sentence on
 * the server uses (the check-in's own line, what it asks). Null when it meets once a week or less.
 */
export function timesAWeekInWords(s: { cadence?: Cadence | string | null; days?: number[] | null }): string | null {
  const days = theWeekdaysItMeets(s);
  if (!days.length) return null;
  const names = days.map((d) => WEEKDAY_NAMES[d]);
  const listed = names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  return `${TIMES[days.length]} a week, on ${listed}`;
}

/**
 * WHAT ONE ROUND COVERS, WORDED ONCE: 'day', 'week', 'fortnight' or 'month' where the check-in repeats once or less a day... and null for one that
 * meets more than once a week, runs one time or has no fixed schedule. A number a person gives in a round is their count for this period, so it is
 * never the same thing counted again in the next round. The one owner: the model's context (thePeriodOfARound) and the comparison of what a person
 * said in two rounds (whatDoesNotAddUp) both read it here.
 */
export function theUnitOfARound(s: { cadence?: Cadence | string | null; days?: number[] | null }): 'day' | 'week' | 'fortnight' | 'month' | null {
  if (timesAWeekInWords(s)) return null;
  return s.cadence === 'DAILY' ? 'day' : s.cadence === 'WEEKLY' ? 'week' : s.cadence === 'FORTNIGHTLY' ? 'fortnight' : s.cadence === 'MONTHLY' ? 'month' : null;
}

const ordinal = (n: number) => (n % 10 === 1 && n !== 11 ? `${n}st` : n % 10 === 2 && n !== 12 ? `${n}nd` : n % 10 === 3 && n !== 13 ? `${n}rd` : `${n}th`);

/**
 * HOW OFTEN A CHECK-IN RUNS, WORDED ONCE (staging check S18, 4 November 2026). The same check-in read "Every day", "Every weekday,
 * Monday to Friday" and "Daily on weekdays" on three pages, because three functions worded it. This is the one wording on the server,
 * as part of a sentence: "every weekday, Monday to Friday", "every day", "twice a week, on Monday and Thursday", "every Thursday",
 * "every other Thursday", "on the 5th of each month", "once". The invitation, People and setup, the assistant and the context chat all
 * read it, and the screens' own `howOftenTheTeamChecksIn` (client/src/lib/the-closing-after-your-first-check-in.ts) says the same words.
 * A daily check-in with no days saved runs Monday to Friday, as the scheduler runs it (workingDaysOf), so it is never said as "every day".
 */
export function howOftenItRuns(g: { cadence?: Cadence | string | null; workingDays?: number[] | null; cadenceAnchorDay?: number | null; cadenceDays?: number[] | null }): string {
  const anchor = g.cadenceAnchorDay;
  const aWeekday = anchor != null && anchor >= 0 && anchor <= 6 ? WEEKDAY_NAMES[anchor] : null;
  switch (g.cadence) {
    case 'DAILY':
      return everyDayThatTheyWork(g.workingDays);
    case 'WEEKLY':
      return timesAWeekInWords({ cadence: g.cadence, days: g.cadenceDays }) ?? (aWeekday ? `every ${aWeekday}` : 'every week');
    case 'FORTNIGHTLY':
      return aWeekday ? `every other ${aWeekday}` : 'every two weeks';
    case 'MONTHLY':
      return anchor != null && anchor >= 1 && anchor <= 31 ? `on the ${ordinal(anchor)} of each month` : 'once a month';
    case 'SEQUENTIAL':
      return 'each time a new round is opened';
    case 'ONE_TIME':
      return 'once';
    default:
      return 'when it opens';
  }
}

/**
 * HOW MANY ROUNDS FALL FROM THE START UP TO AND INCLUDING THE END (journey test, 12 October 2026).
 *
 * The setup screen, the saved count and the invitation said 12, then 65, then 261 for one check-in,
 * because the saved count walked its own dates (one step at a time from the start, no set day, no
 * "Now" rule) while setup listed the rounds this schedule really opens. Counting the rounds here, with
 * the same round days `whenTheNextSessionOpens` uses, makes the number saved the number the team gets.
 *
 * Both days are calendar days as midnight UTC. Rounds moved onto the same working day count once.
 */
export function howManyRoundsUpTo(s: Omit<TheSchedule, 'startedAt' | 'zone'>, startDay: number, endDay: number): number {
  const sched = s as TheSchedule;
  const zone = (s as TheSchedule).zone;
  const start = onADayTheyWork(startDay, s.workingDays, zone);
  let last: Day = -Infinity;
  let count = 0;
  for (let k = 0; k < 5000; k += 1) {
    const d = onADayTheyWork(roundDay(sched, start, k), s.workingDays, zone);
    if (d > endDay) break;
    if (d > last) { count += 1; last = d; }
  }
  return count;
}

/**
 * The day the next session opens, as the instant that day starts in the organisation's zone.
 *
 * `lastOpenedAt` is when the session just finished became available (its `availableFrom`, else when it was
 * made). `now` is when it was finished.
 */
export function whenTheNextSessionOpens(s: TheSchedule, lastOpenedAt: Date, now: Date = new Date()): Date {
  const zone = isAZone(s.zone) ? s.zone : THE_PRODUCTS_OWN_ZONE;
  const today = theDay(zone, now);
  /*
   * THE ROUND AFTER, AT LEAST HALF A ROUND ON (channels month, run 6, R6-29). A weekly Monday check-in moved to Tuesday put Joseph's Monday
   * session in a round that ended the next day, so finishing it late opened another at once: two in a row. The next round is the first one
   * at least half a round after the last one opened, whatever the schedule was when it opened: half a week, a fortnight or a month (a daily
   * one, or one that meets several days a week, has no such gap). A session that opened on its own day is a whole round from the next, so
   * nothing else changes.
   */
  const opened = theDay(zone, lastOpenedAt);
  const halfARound = ({ week: 3.5, fortnight: 7, month: 14 } as Record<string, number>)[theUnitOfARound(s) ?? ''] ?? 0;
  let next = theRoundOnADay(s, zone, opened).nextDay;
  while (next != null && next - opened < halfARound * DAY) next = theRoundOnADay(s, zone, next).nextDay;
  const after = next ?? today + DAY;
  /*
   * AT ITS OWN TIME, EVEN WHEN ITS DAY HAS ALREADY BEGUN (the 19 December demo recording, issue 1). A session quiet all day closes at midnight
   * where the office is, which is already the next round's day, so the next one opened at once, a minute after midnight, and its message was
   * held for the night and sent at seven: not the 8am set, and not the 10am Patience chose. Now it opens at the check-in's own time that day.
   * Only once that time has passed (a whole round late, or later that day) does it open straight away, never in a round already gone.
   */
  const at = theHourItOpens(s, zone, after);
  return at > now ? at : now;
}

/**
 * A CHECK-IN OPENS AT 8 IN THE MORNING, IN THE ORGANISATION'S OWN ZONE (Hafsah, 13 October 2026, evening, for daily; every rhythm since the
 * channel test of 20 November 2026, W27). A daily one opened at midnight, so every person on WhatsApp was written to at 11pm ("opens in an
 * hour") and again after midnight ("is open"). A weekly one still opened at midnight, so Chidi's check-in said "opens on Friday 27 November at
 * 12am". Every rhythm now opens at 8 where the team is. A check-in already running changes from its next session: the one open now closes
 * when the next one opens, at 8, so there are never two at once.
 */
export const A_CHECK_IN_OPENS_AT_HOUR = 8;
/*
 * AT THE CHECK-IN'S OWN TIME, WHERE IT HAS ONE (the 19 December demo recording, issue 3). Every check-in opened at 8, so "Send the Federal liaison
 * question at 9am" had nowhere to go. Ground.opensAt holds the time, "HH:MM" in the organisation's day, and this is its one reader: every
 * session's opening, the round's close, and every sentence that says when it asks. Null, or anything that is not a time, is 8 as before.
 */
export function theTimeACheckInOpens(cadence: string, opensAt?: string | null): { hour: number; minute: number } | null {
  if (cadence === Cadence.ONE_TIME || cadence === Cadence.SEQUENTIAL) return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(opensAt ?? '').trim());
  const hour = m ? Number(m[1]) : NaN;
  const minute = m ? Number(m[2]) : NaN;
  return hour >= 0 && hour < 24 && minute >= 0 && minute < 60 ? { hour, minute } : { hour: A_CHECK_IN_OPENS_AT_HOUR, minute: 0 };
}
/** The hour of the day a check-in opens: its own (opensAt), else 8, for every rhythm that has a next session; null for one that opens when it is made or when the lead checks in. */
export const theHourACheckInOpens = (cadence: string, opensAt?: string | null): number | null => theTimeACheckInOpens(cadence, opensAt)?.hour ?? null;
/** The Ground field a select needs for the time a check-in opens. Cast until the client is generated with Ground.opensAt. */
export const THE_TIME_IT_OPENS = { opensAt: true } as {};
function theHourItOpens(s: Pick<TheSchedule, 'cadence' | 'opensAt'>, zone: string, day: Day): Date {
  const t = theTimeACheckInOpens(String(s.cadence), s.opensAt) ?? { hour: A_CHECK_IN_OPENS_AT_HOUR, minute: 0 };
  return theStartOfTheDayIn(zone, day + t.hour * 3_600_000 + t.minute * 60_000);
}

/** The day the round after the one a session opened in begins, or null when the schedule has none. */
function theRoundAfter(s: TheSchedule, zone: string, lastOpenedAt: Date): Day | null {
  return theRoundOnADay(s, zone, theDay(zone, lastOpenedAt)).nextDay;
}

/**
 * WHICH ROUND A DAY FALLS IN, the one walk of the round days (Halden round 3, group 4): its number from 0, and the day the next round begins
 * (null when the schedule has none). A day before the first round day is in the first round. Rounds moved onto the same working day count
 * once, as `howManyRoundsUpTo` counts them, so round k here is the k+1th of the rounds setup listed.
 */
function theRoundOnADay(s: TheSchedule, zone: string, day: Day): { index: number; nextDay: Day | null } {
  const start = onADayTheyWork(theDay(zone, s.startedAt), s.workingDays, zone);
  let last: Day = -Infinity;
  let index = -1;
  for (let k = 0; k < 5000; k += 1) {
    const d = onADayTheyWork(roundDay(s, start, k), s.workingDays, zone);
    if (d <= last) continue;
    last = d;
    if (index >= 0 && d > day) return { index, nextDay: d };
    index += 1;
  }
  return { index: Math.max(0, index), nextDay: null };
}

/** The round a moment falls in, by the day it is in the organisation's zone: its number from 0 (grounds/the-session-for-a-day.ts reads this). */
export function theRoundOn(s: TheSchedule, at: Date): number {
  const zone = isAZone(s.zone) ? s.zone : THE_PRODUCTS_OWN_ZONE;
  return theRoundOnADay(s, zone, theDay(zone, at)).index;
}

/**
 * WHEN THE ROUND A SESSION OPENED IN CLOSES (journey test, round 3, 12 October 2026): the instant the next
 * round begins, at the start of that day in the organisation's zone. A session nobody opened is closed by
 * the clock then, as missed. Null when the schedule has no next round.
 */
export function whenTheRoundCloses(s: TheSchedule, openedAt: Date): Date | null {
  const zone = isAZone(s.zone) ? s.zone : THE_PRODUCTS_OWN_ZONE;
  const after = theRoundAfter(s, zone, openedAt);
  return after == null ? null : theHourItOpens(s, zone, after);
}

/**
 * WHEN THE FIRST ROUND OPENS: its day (the first set day on or after the start, on a day the team works) at the hour a check-in opens, in
 * the organisation's zone. A person's first session opens then, so its own day is the team's first day, and every reader of when a session
 * opened (on time, missed, reminders, which round it is) reads that day (Msingi round 5, R5-1).
 */
export function whenTheFirstRoundOpens(s: TheSchedule): Date {
  const zone = isAZone(s.zone) ? s.zone : THE_PRODUCTS_OWN_ZONE;
  const start = onADayTheyWork(theDay(zone, s.startedAt), s.workingDays, zone);
  return theHourItOpens(s, zone, onADayTheyWork(roundDay(s, start, 0), s.workingDays, zone));
}
