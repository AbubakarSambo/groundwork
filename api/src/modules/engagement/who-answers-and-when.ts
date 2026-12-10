import { withWhatEachPersonSent } from '../board/did-they-say-anything';
import { A_SESSION_OF_THEIRS } from '../grounds/the-sessions-done';
import { theQuietHoursNow } from '../../common/the-clock';
import { workingDaysOf } from '../grounds/which-days-this-team-works';
import { aRoundCouldHaveBeenAnswered, whenACheckInBegan } from '../grounds/a-round-that-could-be-answered';
/**
 * WHO HAS ANSWERED TODAY, BY THEIR USUAL TIME, AND WHO KEEPS ANSWERING ON TIME (nudges that get answers; Hafsah, 20 October 2026; behind
 * `organizations.direct_morning_on`, organisation/the-direct-morning-switch.ts, wherever it changes what somebody reads).
 *
 * Read from the check-ins on record and nothing else: when each session opened, and when it was answered. Never from what anybody said.
 *
 * THEIR USUAL TIME. The middle (median) time of day at which they answered, over their last 10 sessions that they answered on the day those
 * opened, read in the organisation's own zone. It needs at least 3 such answers. Somebody is "late today" once an hour has passed after
 * their usual time and today's session is still not answered.
 *   Where there are fewer than 3, the check-in's own opening is used instead: three hours after today's session opened (a check-in that
 *   opens at 8am is late at 11am). Which of the two was used is kept with the answer (`from`), so a sentence can say it.
 *
 * ON TIME. A session answered on the day it opened, by their usual time and its hour (or, with no usual time yet, within three hours of
 * its opening). "Days running" is the number of their latest sessions, one after another, each answered on time.
 *
 * MISSED DAYS. A day after the last day they checked in, before today, on which a session of theirs opened and was not answered that day.
 * Two or more in a row is when the lead is told to call them, and when the same opening or reminder is not sent to them again.
 *
 * FACTS ONLY. Nothing here is a label on a person: a sentence built from it says what happened and on which day.
 */

import { theyAnsweredIn, whenTheyAnswered } from '../board/a-day-they-checked-in';
import { theOrganisationsZone, THE_PRODUCTS_OWN_ZONE } from '../../common/the-organisations-own-day';

export const AN_HOUR_AFTER_THEIR_USUAL_TIME = 60;
export const THREE_HOURS_AFTER_IT_OPENED = 180;
export const SESSIONS_READ = 10;
export const ANSWERS_FOR_A_USUAL_TIME = 3;

export interface ASessionOnRecord {
  id?: string;
  participantId: string;
  sessionNumber?: number | null;
  status: string;
  isSetup?: boolean | null;
  completedAt?: Date | string | null;
  availableFrom?: Date | string | null;
  createdAt?: Date | string | null;
  closedReason?: string | null;
  /** Their first answer in it (one is enough), where it was read: this is what says they answered, whatever closed the session. */
  turns?: { id?: string; createdAt?: Date | string | null }[] | null;
  /** The first thing they sent to the check-in in this session's window, where it holds no turn of theirs (board/did-they-say-anything.ts). */
  sentInItsWindowAt?: Date | null;
  /**
   * The check-in opens a session each working day (cadence DAILY), and the working days it opens on. A daily session not answered stays
   * open, and no new one opens until it is, so one open session can stand for several working days missed (final real-model check, item 5:
   * Peter answered on Monday and nothing after, and the morning never said he had missed two days, because only Tuesday's session existed).
   */
  opensDaily?: boolean;
  workingDays?: number[] | null;
  /**
   * When Groundwork paused for the organisation this check-in belongs to, if it is paused now (billing/the-trial-grace.ts, the one owner
   * of that date). A round that opened then was never sent to anybody and nothing about the work went out, so nobody could answer it:
   * it is neither a miss nor a check-in made (run 5, 19 November: "so call Asha" for rounds of 19 and 26 January in a paused organisation).
   * Set once, where the sessions are read.
   */
  pausedFrom?: Date | string | null;
  /** When this person joined, set once where the sessions are read (a-round-that-could-be-answered). */
  joinedAt?: Date | string | null;
}

export interface TheirDay {
  /** Whether the check-in opens a session each working day, where the rows say (cadence DAILY). Only then is a miss counted in days. */
  opensDaily?: boolean;
  participantId: string;
  /** A session of theirs is open today (it opened today or before, and was not answered before today). */
  dueToday: boolean;
  answeredToday: boolean;
  /** Today's session answered by their usual time. */
  answeredOnTimeToday: boolean;
  /** The time of day they are late after, in minutes from midnight in the zone, and where it came from. Null with nothing due today. */
  lateAfter: { minutes: number; from: 'their usual time' | 'the opening' } | null;
  /** Due today, not answered, and past `lateAfter`. */
  lateToday: boolean;
  /** The day (YYYY-MM-DD, in the zone) they last checked in, or null. */
  lastCheckedIn: string | null;
  /** Days before today, after the last day they checked in, on which a session opened and was not answered that day, oldest first. */
  missedDays: string[];
  /** Their latest sessions answered on time, one after another. */
  onTimeRunning: number;
  /** The day of the latest of those, or null. */
  onTimeLastDay: string | null;
  /**
   * What one of those sessions is, read from the days they opened (browser test, 20 October 2026: a weekly check-in read "5 days
   * running"). 'day' where each opened within four days of the one before (a daily check-in, over a weekend); 'week' where each
   * opened five to nine days after the one before; 'time' otherwise. Absent on a day built before this was kept, which reads as 'day'.
   */
  onTimeEvery?: 'day' | 'week' | 'time';
  /** Groundwork is paused for the organisation: nothing is open and nobody can answer, so nothing is late and nothing is missed (run 10: "has checked in" beside "hasn't checked in since 13 January"). */
  paused?: boolean;
}

const DAY = 86_400_000;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const aDayIn = (d: Date, zone: string) => new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
export function minutesIn(d: Date, zone: string): number {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d);
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  return (h % 24) * 60 + m;
}
const noon = (key: string) => new Date(`${key}T12:00:00Z`);
const plus = (key: string, n: number) => new Date(noon(key).getTime() + n * DAY).toISOString().slice(0, 10);

/** "Monday 19 October". */
export function aDayByName(key: string): string {
  const [, m, d] = key.split('-').map(Number);
  return `${WEEKDAYS[noon(key).getUTCDay()]} ${d} ${MONTHS[m - 1]}`;
}
/** "today", "yesterday", "on Monday 19 October". */
export function whenTheyLastCheckedIn(key: string, today: string): string {
  if (key === today) return 'today';
  if (key === plus(today, -1)) return 'yesterday';
  return `on ${aDayByName(key)}`;
}
/** "10:40", in the zone. */
export function aTimeOfDay(d: Date, zone: string): string {
  const m = minutesIn(d, zone);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

const openedAt = (c: ASessionOnRecord): Date | null => (c.availableFrom ? new Date(c.availableFrom) : c.createdAt ? new Date(c.createdAt) : null);
/**
 * Answered, read by the one owner of "checked in" (board/a-day-they-checked-in.ts): they said something in it, whatever closed it. A
 * round the clock closed after they gave their number is an answer; one closed with nothing from them is not.
 */
const asHappened = (c: ASessionOnRecord) => ({ ...c, answers: Array.isArray(c.turns) ? c.turns.length : null, firstAnsweredAt: c.turns?.[0]?.createdAt ?? null });
export const wasAnswered = (c: ASessionOnRecord): boolean => theyAnsweredIn(asHappened(c));
/** When they answered in it: their first answer, else when it was finished. */
export const whenAnswered = (c: ASessionOnRecord): Date | null => whenTheyAnswered(asHappened(c));

/** Their usual time of day, from their own answers; null with fewer than three answered on the day they opened. */
export function theirUsualTime(sessions: ASessionOnRecord[], zone: string, beforeDay: string): number | null {
  const sameDay = sessions
    .filter((c) => !c.isSetup && wasAnswered(c) && whenAnswered(c) && openedAt(c) && aDayIn(whenAnswered(c)!, zone) < beforeDay)
    .filter((c) => aDayIn(whenAnswered(c)!, zone) === aDayIn(openedAt(c)!, zone))
    .sort((a, b) => whenAnswered(b)!.getTime() - whenAnswered(a)!.getTime())
    .slice(0, SESSIONS_READ)
    .map((c) => minutesIn(whenAnswered(c)!, zone))
    .sort((a, b) => a - b);
  if (sameDay.length < ANSWERS_FOR_A_USUAL_TIME) return null;
  const mid = Math.floor(sameDay.length / 2);
  return sameDay.length % 2 ? sameDay[mid] : Math.round((sameDay[mid - 1] + sameDay[mid]) / 2);
}

/** The time of day after which a session that opened at `opened` is late, for somebody whose usual time is `usual`. */
export function lateAfterFor(usual: number | null, opened: Date | null, zone: string): TheirDay['lateAfter'] {
  if (usual !== null) return { minutes: usual + AN_HOUR_AFTER_THEIR_USUAL_TIME, from: 'their usual time' };
  if (!opened) return null;
  return { minutes: minutesIn(opened, zone) + THREE_HOURS_AFTER_IT_OPENED, from: 'the opening' };
}

/** One person's day, from their own sessions. */
export function theirDay(participantId: string, all: ASessionOnRecord[], now: Date, zone: string): TheirDay {
  const today = aDayIn(now, zone);
  const nowMinutes = minutesIn(now, zone);
  const mine = all.filter((c) => c.participantId === participantId && !c.isSetup && openedAt(c) && openedAt(c)! <= now)
    .sort((a, b) => openedAt(a)!.getTime() - openedAt(b)!.getTime() || Number(a.sessionNumber ?? 0) - Number(b.sessionNumber ?? 0));
  const usual = theirUsualTime(mine, zone, today);
  const answeredOn = (c: ASessionOnRecord) => (wasAnswered(c) && whenAnswered(c) && whenAnswered(c)! <= now ? aDayIn(whenAnswered(c)!, zone) : null);

  /* What is due today: a session open now, or answered today. */
  const answeredTodaySessions = mine.filter((c) => answeredOn(c) === today);
  const openNow = mine.filter((c) => !answeredOn(c) && !/auto|expired|timed|missed/i.test(String(c.closedReason ?? '')) && String(c.status ?? '').toUpperCase() !== 'COMPLETED');
  const todays = answeredTodaySessions[answeredTodaySessions.length - 1] ?? openNow[openNow.length - 1] ?? null;
  const dueToday = !!todays;
  const lateAfter = dueToday ? lateAfterFor(usual, openedAt(todays!), zone) : null;
  const onTimeFor = (c: ASessionOnRecord): boolean => {
    const day = answeredOn(c);
    const opened = openedAt(c);
    if (!day || !opened || day !== aDayIn(opened, zone)) return false;
    const by = lateAfterFor(usual, opened, zone);
    return !!by && minutesIn(whenAnswered(c)!, zone) <= by.minutes;
  };
  const answeredToday = answeredTodaySessions.length > 0;
  const answeredOnTimeToday = answeredTodaySessions.some(onTimeFor);
  const paused = mine.some((c) => !!c.pausedFrom && new Date(c.pausedFrom).getTime() <= now.getTime());
  const lateToday = !paused && dueToday && !answeredToday && !!lateAfter && nowMinutes > lateAfter.minutes;

  const days = mine.map(answeredOn).filter((k): k is string => !!k).sort();
  const lastCheckedIn = days.length ? days[days.length - 1] : null;

  /* Missed days: after the last day they checked in, before today, a session of theirs opened and was not answered that day. */
  /* A day they answered any session on is a day they checked in (polish round 15; board/a-day-they-checked-in.ts). */
  const answeredDays = new Set(days);
  const missed = new Set<string>();
  /* A round that opened before the person joined, before anybody had said anything in the check-in, or once Groundwork was paused could not have been
     answered: never a miss (the one owner, a-round-that-could-be-answered). */
  const checkInBeganAt = whenACheckInBegan(all.map((c) => ({ isSetup: c.isSetup, turns: c.turns })));
  const couldNotAnswer = (c: ASessionOnRecord) => !aRoundCouldHaveBeenAnswered(openedAt(c), { pausedFrom: c.pausedFrom, joinedAt: c.joinedAt, checkInBeganAt });
  for (const c of mine) {
    if (couldNotAnswer(c)) continue;
    const k = aDayIn(openedAt(c)!, zone);
    if (k >= today || (lastCheckedIn && k <= lastCheckedIn)) continue;
    if (answeredOn(c) === k || (c.opensDaily && answeredDays.has(k))) continue;
    missed.add(k);
  }
  /* A daily session still open is missed on each working day since it opened, up to yesterday: no new session opened on those days. */
  for (const c of mine) {
    if (!c.opensDaily || answeredOn(c) || String(c.status ?? '').toUpperCase() === 'COMPLETED' || /auto|expired|timed|missed/i.test(String(c.closedReason ?? ''))) continue;
    if (couldNotAnswer(c)) continue;
    const works = new Set<number>(workingDaysOf(c.workingDays));
    const pausedDay = c.pausedFrom ? aDayIn(new Date(c.pausedFrom), zone) : null;
    for (let k = aDayIn(openedAt(c)!, zone), n = 0; k < today && n < 400; k = plus(k, 1), n++) {
      if (lastCheckedIn && k <= lastCheckedIn) continue;
      if (pausedDay && k >= pausedDay) break;
      if (works.has(noon(k).getUTCDay())) missed.add(k);
    }
  }
  const missedDays = [...missed].sort();

  /* On time, running: their latest sessions, newest first, skipping today's while it is still open and not late. */
  let onTimeRunning = 0;
  let onTimeLastDay: string | null = null;
  const runningOpened: string[] = [];
  for (const c of [...mine].reverse()) {
    const opened = aDayIn(openedAt(c)!, zone);
    if (!answeredOn(c) && opened === today && !lateToday) continue;
    /*
     * A session left quiet on a day they answered another does not break the run (polish round 15). Kevin answered every day, but his Tuesday
     * session, opened from his email the evening before and closed by the clock that morning, stopped his run: "on time 4 days running".
     */
    if (!answeredOn(c) && c.opensDaily && answeredDays.has(opened)) continue;
    if (!onTimeFor(c)) break;
    onTimeRunning++;
    onTimeLastDay = onTimeLastDay ?? answeredOn(c);
    runningOpened.push(opened);
  }
  const gaps = runningOpened.slice(1).map((d, i) => Math.round((new Date(`${runningOpened[i]}T12:00:00Z`).getTime() - new Date(`${d}T12:00:00Z`).getTime()) / 86_400_000));
  const onTimeEvery: TheirDay['onTimeEvery'] = gaps.every((g) => g <= 4) ? 'day' : gaps.every((g) => g >= 5 && g <= 9) ? 'week' : 'time';
  return { opensDaily: mine.length ? mine.some((c) => !!c.opensDaily) : undefined, participantId, dueToday, answeredToday, answeredOnTimeToday, lateAfter, lateToday, lastCheckedIn, missedDays, onTimeRunning, onTimeLastDay, onTimeEvery, paused };
}

/** Whether the days follow one another, counting only the days the team works. */
export function oneAfterAnother(days: string[], workingDays: number[] | null | undefined): boolean {
  const works = new Set<number>(workingDaysOf(workingDays));
  for (let i = 1; i < days.length; i++) {
    let k = plus(days[i - 1], 1);
    for (let n = 0; n < 7 && !works.has(noon(k).getUTCDay()); n++) k = plus(k, 1);
    if (k !== days[i]) return false;
  }
  return true;
}

const listed = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0] ?? '');

/* ------------------------------------------------------------------------------------------------------------------------- */
/* The sentences the lead reads                                                                                                */
/* ------------------------------------------------------------------------------------------------------------------------- */

/** "Peter hasn't checked in for 2 days, on Monday 19 October and Tuesday 20 October, so call Peter." Null under two missed days. */
export function twoMissedDaysSaid(who: string, d: TheirDay, workingDays: number[] | null | undefined): string | null {
  const n = d.missedDays.length;
  if (n < 2) return null;
  const names = d.missedDays.map(aDayByName);
  /* Days only for a check-in that opens each day: two sessions of a weekly check-in that opened on Sunday and Monday are two times it
     opened, never "2 days" (release test, 21 November 2026: "Amani hasn't checked in for 2 days" about a weekly check-in). */
  const gapOf = (i: number) => Math.round((new Date(`${d.missedDays[i + 1]}T12:00:00Z`).getTime() - new Date(`${d.missedDays[i]}T12:00:00Z`).getTime()) / 86_400_000);
  const weekly = d.missedDays.slice(1).every((_, i) => gapOf(i) >= 5 && gapOf(i) <= 9);
  if (oneAfterAnother(d.missedDays, workingDays) && (weekly || d.opensDaily !== false)) {
    /* A check-in that opens once a week is missed in weeks, not days (browser test, 21 October 2026: a borrower who checks in each
       Monday read "Peter hasn't checked in for 4 days, since Monday 28 September"). */
    const unit = weekly ? 'weeks' : 'days';
    return n === 2
      ? `${who} hasn't checked in for 2 ${unit}, on ${listed(names)}, so call ${who}.`
      : `${who} hasn't checked in for ${n} ${unit}, since ${names[0]}, so call ${who}.`;
  }
  return `${who} hasn't checked in the last ${n} times the check-in opened, on ${listed(names)}, so call ${who}.`;
}

/** "Peter hasn't checked in today, and last checked in on Monday 19 October." Null unless they are late today. */
export function notInTodaySaid(who: string, d: TheirDay, today: string): string | null {
  if (!d.lateToday) return null;
  return d.lastCheckedIn
    ? `${who} hasn't checked in today, and last checked in ${whenTheyLastCheckedIn(d.lastCheckedIn, today)}.`
    : `${who} hasn't checked in today, and has not checked in yet.`;
}

/** "5 days running" for a daily check-in, "5 weeks running" for a weekly one, "5 check-ins in a row" otherwise. */
function running(d: TheirDay): string {
  const n = d.onTimeRunning;
  return d.onTimeEvery === 'week' ? `${n} weeks running` : d.onTimeEvery === 'time' ? `${n} check-ins in a row` : `${n} days running`;
}

/** "Kevin checked in on time 5 days running." / "Kevin checked in on time today." Null with nothing to credit. */
export function onTimeSaid(who: string, d: TheirDay, today: string): string | null {
  if (d.onTimeRunning >= 2) return `${who} checked in on time ${running(d)}.`;
  if (d.onTimeRunning === 1 && d.onTimeLastDay === today) return `${who} checked in on time today.`;
  return null;
}

/** To the person, on their own page: "You checked in on time today, 5 days running." Null with nothing to credit. */
export function onTimeSaidToYou(d: TheirDay, today: string): string | null {
  if (!d.onTimeRunning || !d.onTimeLastDay) return null;
  const when = d.onTimeLastDay === today ? 'today' : whenTheyLastCheckedIn(d.onTimeLastDay, today);
  return d.onTimeRunning >= 2 ? `You checked in on time ${when}, ${running(d)}.` : `You checked in on time ${when}.`;
}

/** Whether the lead may nudge them today: their session is open and not answered, and they are late today or missed a day before it. */
export const mayBeNudged = (d: TheirDay) => d.dueToday && !d.answeredToday && (d.lateToday || d.missedDays.length > 0);

/**
 * ON THEIR OWN PAGE (their own report): "You checked in on time today, 5 days running." For the person whose report it is, read by
 * nobody else (the route serves a session's report to its owner alone). Null with nothing to credit, or with the direct morning off.
 */
export async function onTimeForThemselves(prisma: any, groundId: string | null | undefined, participantId: string, now: Date = theQuietHoursNow()): Promise<string | null> {
  try {
    if (!groundId) return null;
    const g = await prisma?.ground?.findUnique?.({ where: { id: groundId }, select: { organizationId: true, cadence: true, cadenceDays: true, workingDays: true } });
    const zone = (g?.organizationId ? await theOrganisationsZone(prisma, g.organizationId).catch(() => null) : null) ?? THE_PRODUCTS_OWN_ZONE;
    const sessions: ASessionOnRecord[] = await withWhatEachPersonSent(prisma, [groundId], (await prisma?.checkIn?.findMany?.({
      where: { groundId, participantId, ...A_SESSION_OF_THEIRS },
      select: { id: true, participantId: true, sessionNumber: true, status: true, isSetup: true, completedAt: true, availableFrom: true, createdAt: true, closedReason: true, turns: { where: { role: 'PERSON' as any }, orderBy: { createdAt: 'asc' }, take: 1, select: { id: true, createdAt: true } } },
    })) ?? [], now);
    /* Whether it opens each working day, read the same way as the lead's morning (the-direct-morning.ts). */
    const daily = String(g?.cadence ?? '').toUpperCase() === 'DAILY';
    return onTimeSaidToYou(theirDay(participantId, sessions.map((c) => ({ ...c, opensDaily: daily, workingDays: g?.workingDays ?? null })), now, zone), aDayIn(now, zone));
  } catch {
    return null;
  }
}
