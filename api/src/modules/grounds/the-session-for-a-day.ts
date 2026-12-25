import { Cadence, CheckInStatus } from '@prisma/client';
import { theRoundOn, whenTheFirstRoundOpens, type TheSchedule } from './the-check-ins-own-schedule';
import { theQuietHoursNow } from '../../common/the-clock';
import { totalSessionsFor } from './session-count';
import { checksInOnlyWhenTheyChoose } from './the-lead-checks-in-when-they-choose';
import { isShut, A_GROUND_IS_OVER, A_GROUND_HAS_STOPPED, A_GROUND_IS_HELD } from './a-ground-that-has-ended';
import { theOrganisationsZone } from '../../common/the-organisations-own-day';
import { WHAT_WOULD_YOU_LIKE_TO_ADD } from '../conversation/add-something';

/**
 * A SESSION IS A PERIOD, NOT A MESSAGE (Halden round 3, group 4; Msingi round 2, M7 and M8).
 *
 * A message between check-ins pulled the next session forward to that minute, so every message used up a period. Msingi's stock check-in
 * used up its four sessions by 19 November and Imani was told "This is your closing check-in" eleven days early; Lerato's and Imani's week 4
 * corrections were then told "You have no check-in open right now", and Halden read "Check-in 14 of 13". Three doors (WhatsApp, email and
 * Ask) each had their own rule for "nothing open".
 *
 * Now the check-in's schedule (its start, its rhythm, the days the team works and its end) is the one source for which session any day
 * belongs to:
 *   - every day falls in one period, the round of the schedule it is in (the-check-ins-own-schedule.ts, `theRoundOn`);
 *   - before the first period is the first period, and after the last is the last;
 *   - the closing session is the session of the period that holds the end date;
 *   - a person's session for a period is the one that opened in it. A finished one still takes words for the rest of its period: finishing
 *     ends the conversation, not the period. With none, the session they are waiting to open is it, and with neither it is made.
 *
 * ONE_TIME has one session, and SEQUENTIAL opens when the lead checks in, so neither has periods: their latest session is the one.
 */

/**
 * WHAT SOMEBODY IN NO RUNNING CHECK-IN IS TOLD, the one case left where there is nowhere to put what they send. Anybody in a check-in that
 * is running has their session for this period, so "no check-in open" is never said to them. Every door words it from this.
 */
export const NOT_IN_A_RUNNING_CHECK_IN = 'You are not in a check-in that is running';

export type AScheduledCheckIn = {
  cadence?: Cadence | string | null;
  cadenceAnchorDay?: number | null;
  cadenceDays?: number[] | null;
  workingDays?: number[] | null;
  startsAt?: Date | null;
  createdAt?: Date | null;
  endsAt?: Date | null;
  runsUntilEnded?: boolean | null;
  timelineDays?: number | null;
};

const HAS_PERIODS = new Set<string>([Cadence.DAILY, Cadence.WEEKLY, Cadence.FORTNIGHTLY, Cadence.MONTHLY]);

function theScheduleOf(g: AScheduledCheckIn, zone: string | null): TheSchedule | null {
  if (!g.cadence || !HAS_PERIODS.has(String(g.cadence))) return null;
  return {
    cadence: g.cadence as Cadence,
    anchorDay: g.cadenceAnchorDay ?? null,
    days: g.cadenceDays ?? null,
    workingDays: g.workingDays ?? [],
    startedAt: g.startsAt ?? g.createdAt ?? new Date(),
    zone,
  };
}

/**
 * WHEN A PERSON'S FIRST SESSION OPENS, written on the row when it is made (Msingi round 5, R5-1): the check-in's first round, on its own
 * set day, while that is still to come. Null once the first round has opened (they join the round that is running, open now), and for a
 * check-in with no periods (one time, or sequential), whose callers decide as before. Every reader of when a session opened reads the row.
 */
export async function whenTheirFirstSessionOpens(db: any, groundId: string, now: Date = theQuietHoursNow()): Promise<Date | null> {
  const g: any = await Promise.resolve(db?.ground?.findUnique?.({
    where: { id: groundId },
    select: { organizationId: true, cadence: true, cadenceAnchorDay: true, cadenceDays: true, workingDays: true, startsAt: true, createdAt: true },
  })).catch(() => null);
  if (!g) return null;
  const s = theScheduleOf(g, g.organizationId ? await theOrganisationsZone(db, g.organizationId).catch(() => null) : null);
  if (!s) return null;
  const opens = whenTheFirstRoundOpens(s);
  return opens > now ? opens : null;
}

/**
 * THE PERIOD A MOMENT FALLS IN: `round` is the schedule's own round (from 0), `index` the period it counts as (the last, once past the end),
 * and `last` the period that holds the end date (null when it runs until somebody ends it). With no end date, the last is the planned
 * count's, the same count every "session N of M" reads. Null for a check-in with no periods.
 */
export function thePeriodOf(g: AScheduledCheckIn, zone: string | null, at: Date): { round: number; index: number; last: number | null } | null {
  const s = theScheduleOf(g, zone);
  if (!s) return null;
  const round = theRoundOn(s, at);
  const planned = g.runsUntilEnded ? null : totalSessionsFor(g.timelineDays ?? null, g.cadence as Cadence, g.cadenceDays);
  const last = g.endsAt ? theRoundOn(s, g.endsAt) : planned != null ? planned - 1 : null;
  return { round, index: last != null ? Math.min(round, last) : round, last };
}

/** A session that opens at this moment is the closing session: its period holds the end date (or comes after it). */
export function opensInTheClosingPeriod(g: AScheduledCheckIn, zone: string | null, at: Date): boolean {
  const p = thePeriodOf(g, zone, at);
  return !!p && p.last != null && p.round >= p.last;
}

/** No session opens after the period that holds the end date. */
export function isAfterTheLastPeriod(g: AScheduledCheckIn, zone: string | null, at: Date): boolean {
  const p = thePeriodOf(g, zone, at);
  return !!p && p.last != null && p.round > p.last;
}

export type TheirSession = { id: string; status: CheckInStatus | string; sessionNumber: number; groundId: string };

/**
 * THEIR SESSION FOR THE PERIOD A DAY FALLS IN, made if it is missing. Null for somebody who checks in only when they choose (the lead), and
 * for a check-in that has ended, is held or has stopped. Nothing is moved: a session keeps the day it was given.
 */
export async function theSessionForADay(prisma: any, participantId: string, at: Date = new Date()): Promise<TheirSession | null> {
  const p: any = await prisma.groundParticipant.findUnique({
    where: { id: participantId },
    select: {
      id: true, groundId: true, partyType: true, managingOnly: true,
      ground: { select: { status: true, organizationId: true, cadence: true, cadenceAnchorDay: true, cadenceDays: true, workingDays: true, startsAt: true, createdAt: true, endsAt: true, runsUntilEnded: true, timelineDays: true } },
    },
  });
  if (!p?.ground || checksInOnlyWhenTheyChoose(p) || isShut(p.ground.status)) return null;
  const sessions: any[] = (await prisma.checkIn.findMany({
    where: { participantId, isSetup: false, isSelfCorrection: false },
    orderBy: { sessionNumber: 'asc' },
    select: { id: true, status: true, sessionNumber: true, availableFrom: true, createdAt: true, groundId: true },
  })) ?? [];
  const zone = p.ground.organizationId ? await theOrganisationsZone(prisma, p.ground.organizationId).catch(() => null) : null;
  const period = thePeriodOf(p.ground, zone, at);
  if (!period) return sessions[sessions.length - 1] ?? null;
  const ofThisPeriod = sessions.filter((c) => thePeriodOf(p.ground, zone, new Date(c.availableFrom ?? c.createdAt))?.index === period.index);
  const found = ofThisPeriod[ofThisPeriod.length - 1]
    ?? sessions.find((c) => c.status === CheckInStatus.NOT_STARTED || c.status === CheckInStatus.IN_PROGRESS);
  if (found) return found;
  const data = {
    groundId: p.groundId, participantId, sessionNumber: (sessions[sessions.length - 1]?.sessionNumber ?? 0) + 1,
    status: CheckInStatus.NOT_STARTED, availableFrom: at, isFinal: period.last != null && period.round >= period.last,
  };
  const select = { id: true, status: true, sessionNumber: true, groundId: true };
  return prisma.checkIn.create({ data, select }).catch((err: any) => {
    if (err?.code !== 'P2002') throw err;
    return prisma.checkIn.findUnique({ where: { participantId_sessionNumber: { participantId, sessionNumber: data.sessionNumber } }, select });
  });
}

/**
 * A FINISHED SESSION TAKES WORDS FOR THE REST OF ITS PERIOD. It is under way again, so what they say is answered and read like any answer,
 * and when it closes again the record and the report take what was added (a line already on the record is not written twice).
 */
export async function aFinishedSessionTakesWords(prisma: any, checkInId: string): Promise<void> {
  await prisma.checkIn.updateMany({ where: { id: checkInId, status: CheckInStatus.COMPLETED }, data: { status: CheckInStatus.IN_PROGRESS, closedReason: null } });
}

/**
 * THE SESSION TAKES WHAT THEY SENT, BY ANY DOOR (Msingi round 3, M3 and M21). What a person sends in their session is their answer, whether it
 * came on WhatsApp or by email, with words, with files, or both. A session waiting for them opens, the way "Add something" opens one ("What
 * would you like to add?" kept on the record and not sent), and a finished one takes words for the rest of its period. Fatuma's sheets and
 * Tobi's job cards came by email with files, and that door kept them as documents without opening the session, so Fatuma's check-in never
 * opened and Tobi's week 3 stayed waiting until his week 4 answer filled it.
 *
 * Returns the session that took it: today's, where the one asked for had a round that had closed (conversation.open closes that one as missed).
 */
export async function theSessionTakesIt(
  prisma: any,
  conversation: { open: (checkInId: string, userId: string, alreadyWritten?: string) => Promise<any> },
  session: { id: string; status: CheckInStatus | string },
  userId: string,
): Promise<string> {
  if (session.status === CheckInStatus.NOT_STARTED) {
    const opened: any = await conversation.open(session.id, userId, WHAT_WOULD_YOU_LIKE_TO_ADD).catch(() => null);
    if (opened) session.status = CheckInStatus.IN_PROGRESS;
    return opened?.checkInId ?? session.id;
  }
  if (session.status === CheckInStatus.COMPLETED) { await aFinishedSessionTakesWords(prisma, session.id); session.status = CheckInStatus.IN_PROGRESS; }
  return session.id;
}

/**
 * THEIR SESSION FOR THIS PERIOD IN EACH CHECK-IN THEY ARE IN THAT IS RUNNING, by id, made where missing. The one read every door uses for
 * "what is theirs to answer now" between check-ins: WhatsApp, mail, and what Ask says to a hello on WhatsApp. Never one they run: the lead checks
 * in when she chooses (decision 133). Empty for somebody in no running check-in, who is told NOT_IN_A_RUNNING_CHECK_IN.
 */
export async function theirSessionsNow(prisma: any, organizationId: string, userId: string, warn: (s: string) => void = () => undefined): Promise<string[]> {
  const theirs: any[] = (await Promise.resolve(prisma.groundParticipant.findMany?.({
    where: { userId, ground: { organizationId, status: { notIn: [...A_GROUND_IS_OVER, ...A_GROUND_HAS_STOPPED, ...A_GROUND_IS_HELD] as any } } },
    select: { id: true },
  })).catch(() => [])) ?? [];
  const ids: string[] = [];
  for (const p of theirs) {
    const session = await theSessionForADay(prisma, p.id).catch((err: any) => { warn(`Their session for this period could not be found: ${err?.message ?? err}`); return null; });
    if (session) ids.push(session.id);
  }
  return ids;
}
