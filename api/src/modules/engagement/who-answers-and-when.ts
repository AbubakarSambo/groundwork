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
 * ON TIME is the account's to count (account/the-account.ts, people[].checkIns): how many check-ins each person answered before their next
 * one opened, and how many of the latest in a row. This file kept a second count of its own, "on time N days running", which said "2 days
 * running" after one day (the 21 December demo run, F2.3); it is gone, and every reader says the account's count with theFactSaid.
 *
 * MISSED DAYS. A day after the last day they checked in, before today, on which a session of theirs opened and was not answered that day.
 * Two or more in a row is when the lead is told to call them, and when the same opening or reminder is not sent to them again.
 *
 * FACTS ONLY. Nothing here is a label on a person: a sentence built from it says what happened and on which day.
 */

import { theyAnsweredIn, whenTheyAnswered } from '../board/a-day-they-checked-in';
import { theAccountOf } from '../account/the-account';
import { theAccountForThisReader } from '../account/the-account-for-this-reader';
import { theFactSaid } from '../account/the-facts-said';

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

  return { opensDaily: mine.length ? mine.some((c) => !!c.opensDaily) : undefined, participantId, dueToday, answeredToday, answeredOnTimeToday, lateAfter, lateToday, lastCheckedIn, missedDays, paused };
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

/** Whether the lead may nudge them today: their session is open and not answered, and they are late today or missed a day before it. */
export const mayBeNudged = (d: TheirDay) => d.dueToday && !d.answeredToday && (d.lateToday || d.missedDays.length > 0);

/**
 * ON THEIR OWN PAGE (their own report): "You answered 5 of 5 check-ins, 5 of them on time, the last 5 in a row." As the account counts it,
 * cut for the person whose report it is (the route serves a session's report to its owner alone). Null where their latest check-in was not
 * answered on time.
 */
export async function onTimeForThemselves(prisma: any, groundId: string | null | undefined, participantId: string, now: Date = theQuietHoursNow()): Promise<string | null> {
  try {
    if (!groundId) return null;
    const a = theAccountForThisReader(await theAccountOf(prisma, groundId, now), { participantId, runsIt: false, onlyTheirOwn: true });
    if (!a.people.find((p) => p.participantId === participantId)?.checkIns.onTimeInARow) return null;
    const said = theFactSaid({ fact: 'onTime', ref: participantId }, a, new Map([[participantId, 'you']]));
    return said ? `You ${said}.` : null;
  } catch {
    return null;
  }
}
