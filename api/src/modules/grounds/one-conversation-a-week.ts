import { theSessionsNobodyOpened } from './a-session-nobody-opened';
import { theReleaseMoment } from './the-release-moment';
import { CheckInStatus } from '@prisma/client';
import { isAZone, theOrganisationsZone, THE_PRODUCTS_OWN_ZONE } from '../../common/the-organisations-own-day';
import { keptOffThePhone } from '../whatsapp/a-check-in-kept-off-the-phone';
import { theFactsItWasToldIn, nowToldOnce, whenItWasTold } from '../engagement/a-message-sent-once';
import { theSummaryIsStillToCome, whoTheyAre } from '../engagement/one-routine-message-a-day';
import { isEvaluationCheckIn } from '../reports/is-this-an-evaluation-check-in';
import { A_GROUND_NO_MESSAGE_IS_ABOUT } from './a-ground-that-has-ended';
import { theStartOfTheDayIn, theWeekdaysItMeets } from './the-check-ins-own-schedule';
import { workingDaysOf } from './which-days-this-team-works';
import { checksInOnlyWhenTheyChoose, WHO_ELSE_ANSWERS } from './the-lead-checks-in-when-they-choose';
import { theDayIn } from './when-a-handoff-is-due';

/**
 * ONE CONVERSATION A WEEK, COVERING EVERY CHECK-IN A PERSON IS IN (Hafsah, the Busara brief, "The burden test").
 *
 * Every check-in keeps its own session, its own turns and its own readers, so nothing said for one is ever stored in another. What is
 * joined is the conversation: when one session closes, the next one of theirs this week asks its question in the same message, and an
 * answer that also speaks about another of them is split between them (conversation/what-is-about-their-other-check-ins.ts). This is the one
 * reader of which sessions those are, for every door.
 *
 *   - every session of theirs that is open now, whatever its rhythm;
 *   - and, on a weekly, fortnightly or monthly check-in, the one that opens later this week. It keeps the day it was given, so its period is
 *     its own and the next one still opens a whole round later. A daily check-in is the lead's choice of a daily question, so its later
 *     sessions are never pulled together.
 *
 * Only inside one organisation, and never a check-in that has ended, is held, or that they have left.
 */
export type ASessionOfTheWeek = {
  id: string; groundId: string; participantId: string; status: string; sessionNumber: number; label: string;
  about: string | null; keptInTheApp: boolean; opensLater: boolean;
};

const MEETS_AT_MOST_WEEKLY = new Set(['WEEKLY', 'FORTNIGHTLY', 'MONTHLY']);
const DAY = 86_400_000;

/**
 * WHAT IS SAID IN A PRIVATE CHECK-IN NEVER LEAVES IT. One that weighs one person, one the lead keeps in the app, and one whose people are not
 * shown to each other are read by fewer people than the others may be, so no part of an answer given there is ever put anywhere else.
 */
export function whatIsSaidHereStaysHere(ground: { scenario?: string | null; overWhatsApp?: boolean | null; peersVisibleToEachOther?: boolean | null }): boolean {
  return isEvaluationCheckIn(ground.scenario as any) || keptOffThePhone(ground) || ground.peersVisibleToEachOther === false;
}

/** The end of this week where the organisation is: the start of next Monday. */
export function theEndOfThisWeek(now: Date, zone: string | null | undefined): Date {
  const at = isAZone(zone) ? zone : THE_PRODUCTS_OWN_ZONE;
  const today = theDayIn(at, now);
  const daysToMonday = ((8 - today.getUTCDay()) % 7) || 7;
  return theStartOfTheDayIn(at, today.getTime() + daysToMonday * DAY);
}

/** The sessions of this person that belong in this week's conversation, the ones open now first, then by the day they open. */
export async function theirSessionsThisWeek(prisma: any, who: { organizationId: string; userId: string; except?: string | null; finishedToo?: boolean }, now: Date = new Date()): Promise<ASessionOfTheWeek[]> {
  const zone = await theOrganisationsZone(prisma, who.organizationId).catch(() => null);
  const theirs = {
    participant: { userId: who.userId, awaitingSeat: false, leftAt: null, ground: { organizationId: who.organizationId, status: { notIn: A_GROUND_NO_MESSAGE_IS_ABOUT } } },
    isSetup: false, isSelfCorrection: false,
  };
  const select = {
    id: true, groundId: true, participantId: true, status: true, sessionNumber: true, availableFrom: true,
    participant: { select: { partyType: true, managingOnly: true } },
    ground: { select: { label: true, brief: true, cadence: true, cadenceDays: true, overWhatsApp: true, participants: WHO_ELSE_ANSWERS } },
  };
  const read = (args: any): Promise<any[]> => Promise.resolve(prisma?.checkIn?.findMany?.({ ...args, select })).then((r) => (Array.isArray(r) ? r : []), () => []);
  const open = await read({
    where: { ...theirs, status: { in: [CheckInStatus.NOT_STARTED, CheckInStatus.IN_PROGRESS] }, OR: [{ availableFrom: null }, { availableFrom: { lt: theEndOfThisWeek(now, zone) } }] },
    orderBy: [{ availableFrom: 'asc' }, { sessionNumber: 'asc' }],
  });
  /* A session they finished in the last week still takes what they say about its work (the-session-for-a-day.ts), where none of that check-in is open. */
  const finished = who.finishedToo ? await read({
    /* One just finished has no completedAt until its record is written (conversation.service, finishTheSession). */
    where: { ...theirs, status: CheckInStatus.COMPLETED, OR: [{ completedAt: { gte: new Date(now.getTime() - 7 * DAY) } }, { completedAt: null, startedAt: { gte: new Date(now.getTime() - 7 * DAY) } }] },
    orderBy: { sessionNumber: 'desc' },
  }) : [];
  const rows = [...open, ...finished];
  const later = (r: any) => r.status === CheckInStatus.NOT_STARTED && !!r.availableFrom && new Date(r.availableFrom) > now;
  const oncePerCheckIn = new Map<string, any>();
  for (const r of rows) {
    if (!r?.ground || r.id === who.except) continue;
    /* The lead of a team checks in when they choose, so a later one of theirs is never pulled in. */
    if (later(r) && checksInOnlyWhenTheyChoose(r.participant, r.ground.participants)) continue;
    if (later(r) && !(MEETS_AT_MOST_WEEKLY.has(String(r.ground.cadence)) && (r.ground.cadenceDays ?? []).length <= 1)) continue;
    if (!oncePerCheckIn.has(r.groundId)) oncePerCheckIn.set(r.groundId, r);
  }
  return [...oncePerCheckIn.values()]
    .sort((a, b) => Number(later(a)) - Number(later(b)))
    .map((r) => ({
      id: r.id, groundId: r.groundId, participantId: r.participantId, status: r.status, sessionNumber: r.sessionNumber,
      label: String(r.ground.label ?? 'your other check-in'), about: r.ground.brief ?? null,
      keptInTheApp: keptOffThePhone(r.ground), opensLater: later(r),
    }));
}

/**
 * WHETHER THIS WAS THEIR LAST CHECK-IN CONVERSATION OF THE WEEK: no session of another of their check-ins is left this week, and no check-in of
 * theirs that meets more than once a week meets again before it is over. A check-in they run asks them nothing, so it never counts.
 */
export async function nothingIsLeftThisWeek(prisma: any, who: { organizationId: string; userId: string; justFinished: string }, now: Date = new Date()): Promise<boolean> {
  const finished: any = await prisma.checkIn.findUnique({ where: { id: who.justFinished }, select: { groundId: true } });
  if ((await theirSessionsThisWeek(prisma, { ...who, except: who.justFinished }, now)).some((s) => s.groundId !== finished?.groundId)) return false;
  const theirs: any[] = await prisma.groundParticipant.findMany({
    where: { userId: who.userId, leftAt: null, awaitingSeat: false, ground: { organizationId: who.organizationId, status: { notIn: A_GROUND_NO_MESSAGE_IS_ABOUT } } },
    select: { partyType: true, managingOnly: true, ground: { select: { cadence: true, cadenceDays: true, workingDays: true, endsAt: true, participants: WHO_ELSE_ANSWERS } } },
  });
  const zone = await theOrganisationsZone(prisma, who.organizationId).catch(() => null);
  const today = theDayIn(isAZone(zone) ? zone : THE_PRODUCTS_OWN_ZONE, now);
  const place = (weekday: number) => (weekday + 6) % 7;
  return !theirs.some((p) => {
    if (checksInOnlyWhenTheyChoose(p)) return false;
    const meets = p.ground.cadence === 'DAILY' ? workingDaysOf(p.ground.workingDays) : theWeekdaysItMeets({ cadence: p.ground.cadence, days: p.ground.cadenceDays });
    return meets.some((d: number) => {
      const daysAhead = place(d) - place(today.getUTCDay());
      return daysAhead > 0 && !(p.ground.endsAt && new Date(p.ground.endsAt).getTime() < today.getTime() + daysAhead * DAY);
    });
  });
}

/**
 * ONE OPENING A DAY. Two check-ins that open on one morning sent two messages, though one conversation covers both. The second is not sent
 * while the first is today's: once the first is answered the second is asked in the same conversation, and where neither is answered it goes
 * on another day. Read from what really went (or is held for the morning), by email or on WhatsApp.
 */
export async function anotherOpeningWentToday(prisma: any, who: { email?: string | null; phone?: string | null; checkInId: string }, now: Date = new Date()): Promise<boolean> {
  const them = await whoTheyAre(prisma, who).catch(() => ({ emails: [] as string[], phones: [] as string[] }));
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const onWhatsApp: any[] = them.phones.length ? await Promise.resolve(prisma?.whatsAppSend?.findMany?.({
    where: { phone: { in: them.phones }, createdAt: { gte: today }, kind: { startsWith: 'checkin-open' }, checkInId: { not: who.checkInId } },
    select: { kind: true, sentAt: true, checkInId: true },
  })).catch(() => []) ?? [] : [];
  if ((Array.isArray(onWhatsApp) ? onWhatsApp : []).some((r) => r.checkInId && r.checkInId !== who.checkInId && (r.sentAt || /:quiet-hours$/.test(r.kind ?? '')))) return true;
  for (const email of them.emails) if (await whenItWasTold(prisma, theDaysSummaryCarried(email, now)).catch(() => null)) return true;
  const byEmail = them.emails.length ? await Promise.resolve(prisma?.notification?.findFirst?.({
    where: { channel: 'email', sender: 'sendSessionReady', outcome: { in: ['sent', 'held'] }, createdAt: { gte: today }, toAddress: { in: them.emails } },
    select: { id: true },
  })).catch(() => null) : null;
  return !!byEmail;
}

/**
 * THE OPENING GOES INSIDE THE LEAD'S DAILY SUMMARY (the Busara brief: "Reminders, summaries and digests for a person are combined into a single
 * daily message at most"). Somebody who runs one check-in and answers in another was sent the summary and the opening, two messages on one
 * morning. The summary now carries the question of the check-in that opens this morning, and that opening is not sent on its own. Which
 * opening the day's summary carried is kept once, here, and read by everything that sends an opening.
 */
const theDaysSummaryCarried = (email: string, now: Date) => `the-summary-carried-an-opening.${email.trim().toLowerCase()}.${now.toISOString().slice(0, 10)}`;
/** A check-in that opens before the summaries are done for the morning; one that opens later in the day asks about that day, and goes at its own hour. */
const THE_SUMMARY_COVERS_MS = 135 * 60_000;

/**
 * THIS WEEK'S SESSION, MADE BEFORE THE SUMMARY IS WRITTEN, for a lead who did not answer last week's in a check-in somebody else runs. A next session is
 * made when the last one closes, and one nobody answered closes only as this week's opens: Jabali's summary went at 04:00 on 16 November with nothing
 * to carry, the session was made at 05:00, and its opening went at 05:15, a second message that morning. (Rafiki the same, 30 November and
 * 7 December.) Last week's session is left open until its own round closes, so nothing is counted as missed early and it can still be answered.
 * Gives the sessions about to close, whose opening is not this morning's.
 */
export async function theSessionThatOpensThisMorningIsMade(prisma: any, makeTheNext: (groundId: string, participantId: string, sessionNumber: number) => Promise<unknown>, lead: { userId: string; organizationId: string }, now: Date = new Date()): Promise<string[]> {
  const theirs: any[] = await Promise.resolve(prisma?.checkIn?.findMany?.({
    where: {
      status: CheckInStatus.NOT_STARTED, isSetup: false, isSelfCorrection: false, OR: [{ availableFrom: null }, { availableFrom: { lte: now } }],
      participant: { userId: lead.userId, awaitingSeat: false, leftAt: null, ground: { organizationId: lead.organizationId, status: { notIn: A_GROUND_NO_MESSAGE_IS_ABOUT } } },
    },
    select: { id: true },
  })).catch(() => []) ?? [];
  if (!Array.isArray(theirs) || !theirs.length) return [];
  const releasedAt = await theReleaseMoment(prisma, now);
  const closing: string[] = [];
  for (const { id } of theirs) {
    /* The clock's own rule for what it will close, asked about the hour the summary covers. */
    for (const s of await theSessionsNobodyOpened(prisma, new Date(now.getTime() + THE_SUMMARY_COVERS_MS), releasedAt, { checkInId: id })) {
      if (s.checkInId !== id) continue;
      await makeTheNext(s.groundId, s.participantId, s.sessionNumber);
      closing.push(id);
    }
  }
  return closing;
}

/** Whether, since their summary asked this session's question, they answered in the one before it, which was still open: then this one has not been answered or asked for. */
export async function theyAnsweredTheOneBeforeIt(prisma: any, checkIn: { participantId: string; sessionNumber: number }, now: Date = new Date()): Promise<boolean> {
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  return !!(await Promise.resolve(prisma?.checkIn?.findFirst?.({
    where: { participantId: checkIn.participantId, sessionNumber: checkIn.sessionNumber - 1, turns: { some: { role: 'PERSON', createdAt: { gte: today } } } }, select: { id: true },
  })).catch(() => null));
}

/** The one check-in of this lead's own that opens this morning, in a check-in somebody else runs or one they answer alone. Null when there is none. */
export async function theirOpeningThisMorning(prisma: any, lead: { userId: string; organizationId: string }, now: Date = new Date(), aboutToClose: readonly string[] = []): Promise<{ checkInId: string; groundId: string; participantId: string; sessionNumber: number; label: string; keptInTheApp: boolean } | null> {
  const rows: any[] = await Promise.resolve(prisma?.checkIn?.findMany?.({
    where: {
      status: CheckInStatus.NOT_STARTED, isSetup: false, isSelfCorrection: false, sessionReadyNotifiedAt: null, openedAnnouncedAt: null,
      availableFrom: { lte: new Date(now.getTime() + THE_SUMMARY_COVERS_MS) },
      participant: { userId: lead.userId, awaitingSeat: false, leftAt: null, ground: { organizationId: lead.organizationId, status: { notIn: A_GROUND_NO_MESSAGE_IS_ABOUT } } },
    },
    orderBy: { availableFrom: 'asc' },
    select: { id: true, groundId: true, participantId: true, sessionNumber: true, participant: { select: { userId: true, partyType: true, managingOnly: true } }, ground: { select: { label: true, scenario: true, overWhatsApp: true, participants: WHO_ELSE_ANSWERS } } },
  })).catch(() => []) ?? [];
  const one = (Array.isArray(rows) ? rows : []).find((r) => r?.ground && !aboutToClose.includes(r.id) && r.participant?.userId === lead.userId && !checksInOnlyWhenTheyChoose(r.participant, r.ground.participants) && !isEvaluationCheckIn(r.ground.scenario));
  return one ? { checkInId: one.id, groundId: one.groundId, participantId: one.participantId, sessionNumber: one.sessionNumber, label: String(one.ground.label ?? 'your check-in'), keptInTheApp: keptOffThePhone(one.ground) } : null;
}

/** The summary went with it: the check-in counts as opened to them, and nothing opens it again. */
export async function theSummaryCarriedTheOpening(prisma: any, email: string, checkInId: string, now: Date = new Date()): Promise<void> {
  await nowToldOnce(prisma, theDaysSummaryCarried(email, now), 'sent', null, checkInId);
  await Promise.resolve(prisma?.checkIn?.update?.({ where: { id: checkInId }, data: { sessionReadyNotifiedAt: now } })).catch(() => undefined);
}

/** Whether today's summary carried this very opening. */
export async function theSummaryCarried(prisma: any, email: string | null | undefined, checkInId: string, now: Date = new Date()): Promise<boolean> {
  return !!email && (await theFactsItWasToldIn(prisma, theDaysSummaryCarried(email, now)).catch(() => undefined)) === checkInId;
}

/** Their summary may still go this morning, so an opening of theirs waits for it, as the rest of a lead's routine mail does. Never for a check-in whose team they lead. */
export async function theirSummaryIsStillToCome(prisma: any, who: { organizationId: string; email?: string | null; partyType?: any; managingOnly?: boolean | null; ground?: any }, now: Date = new Date()): Promise<boolean> {
  return !!who.email && !checksInOnlyWhenTheyChoose(who as any) && theSummaryIsStillToCome(prisma, who.email, now);
}
