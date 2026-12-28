import { AsyncLocalStorage } from 'async_hooks';
import { A_GROUND_NO_MESSAGE_IS_ABOUT } from '../grounds/a-ground-that-has-ended';
import { FIRST_MESSAGES } from '../whatsapp/a-message-outside-the-window';
import { formsOfTheSameNumber } from '../whatsapp/a-number-whatsapp-can-reach';
import { NOT_LEFT_TO_THEIR_CHOICE } from '../grounds/the-lead-checks-in-when-they-choose';
import { isAZone, theOrganisationsZone, THE_PRODUCTS_OWN_ZONE } from '../../common/the-organisations-own-day';

/**
 * ONE ROUTINE MESSAGE A PERSON A DAY, ACROSS EMAIL AND WHATSAPP TOGETHER (decision 109, item 6; engagement spec section 26 and 33).
 *
 * Email had no count at all, and WhatsApp kept its own (`howOftenToday`), so a person could be chased by both on one morning. A person is
 * one person: the count is theirs, whichever door the message used. A ROUTINE message is one Groundwork decided to send this morning, with
 * nobody having asked for it. The exceptions are written down here, by name, and are never counted and never held:
 *
 *   - an approval waiting for somebody (decisions 13, 83 and 92 already say so);
 *   - a check-in opening for them, which is never held by the count, but is the day's one message: nothing routine follows it that day;
 *   - the time running out on a check-in, the only warning before it stops;
 *   - everything somebody asked for, which is not routine at all (a report they took part in, an invitation, a sign-in link);
 *   - what is about the running of the product for an admin (a dying webhook).
 *
 * The day is the UTC day, as WhatsApp's count always was. What was held back is not written down as sent. Whether it is tried again is the sender's:
 * the sweeps that stamp nothing until it went (this week's messages, the test and what-is-new emails) try again on another day. The ones that are
 * events, or that must not be late, are NOT in the lists below and so are never held: a code about to expire, and a participant being blocked.
 *
 * ONE OWNER, FOR BOTH DOORS (the Busara brief, the burden test: "one message a day at most, none when nothing needs them"). Whether something
 * goes out unasked is decided by whatBecomesOfIt, at the bottom of this file, and by nothing else: the email door and the WhatsApp door both
 * ask it, and no sender keeps a rule of its own.
 */
export const ROUTINE_EMAILS: ReadonlySet<string> = new Set([
  'sendNudge', 'sendAbsenceReminder', 'sendActivationReminder', 'sendFeedbackRequest',
  'sendRoundDigest', 'sendHeresWhatIsNew', 'sendYourWeek', 'sendTheReportFollowUp', 'sendWhoHasGoneQuiet', 'sendWaitingOnThePeople', 'sendWhoHasNotStarted', 'sendTheLeadsDailyNudge', 'sendMissedCheckIns',
  /* The free month's reminder to an admin (15 October): Groundwork decides to send it, so it is the day's one. Not the four weeks'
     countdown after it (sendGroundworkPausesSoon, 2 November): a day's email held to another day would say the wrong number of days. */
  'sendFreeMonthEndsSoon',
  /* The day's routine WhatsApp message, by email when WhatsApp could not take it (whatsapp/by-email-instead.ts): still the day's one. */
  'sendTheRoutineMessageByEmail',
  /* The year-end progress note (Ebele, increment 4): only when something meaningful is new, and then still the day's one. */
  'sendTheYearEndProgress',
  /* The year-end offer and the welcome back (engagement/the-new-year.ts, 11 December 2026): Groundwork decides to send them, so each is the day's one. */
  'sendTheNewYearMessage',
  /* An invitation about to lapse is that day's reminder about the check-in: its sweep goes before the nudges (grounds.cron.ts), so the two are one. */
  'sendInviteAboutToLapse',
  /* Not 'sendTimeRunningOut' (Release 1, pull request 5): "runs out in 7 days" is the only warning before a check-in is stalled, and the
     summary's lines can be cut for room, so it stays an email of its own rather than waiting for the summary and folding into it
     (docs/release-questions.md). It never holds the summary back: the summary is never held by the day's count. */
]);

/**
 * THE DAY'S DIGESTS (Hafsah, the Busara brief, "The burden test": "One message a day at most. Reminders, summaries and digests for a person are
 * combined into a single daily message at most"). News about a check-in that loses nothing by waiting for the morning. The first message of the
 * day may be one of these; where the person has already had one, by either door, it is kept and goes inside their next day's message, as one
 * mail (email.service.ts, keepUntil). Kept, and never dropped like a reminder, because nothing says it again.
 */
export const THE_DAYS_DIGESTS: ReadonlySet<string> = new Set([
  'sendReportReady', 'sendTeamUpdateAllIn', 'sendParticipantCheckedIn', 'sendTheLeadsWeeklyLetter', 'sendStalledNotification', 'sendReopenedNotification', 'sendGroundClosed', 'sendGroundApproved',
  /* The month's cashflow report, which nobody asked for (reports-on-request/the-cashflow-each-month.ts). */
  'sendTheCashflowReport',
]);
/**
 * WHAT ASKS NOTHING OF THE PERSON IS NEVER SENT UNASKED: it stays on the page they open. "You set up "Monday check-in", and nobody else is in it
 * yet", "Try it now on one real situation", and "Rafiki confirmed Savings groups".
 */
export const THEY_ASK_NOTHING: ReadonlySet<string> = new Set(['sendLeadFirstCheckIn', 'sendTestCheckInMovesOn', 'sendTheLeadConfirmedIt']);

/** Every mail that is somebody's one message of the day: the routine ones, the digests, and a check-in opening. What the count reads, and what held digests go inside. */
export const THE_DAYS_EMAILS: ReadonlySet<string> = new Set([...ROUTINE_EMAILS, ...THE_DAYS_DIGESTS, 'sendSessionReady']);

/**
 * THE LEAD'S DAILY SUMMARY WINS (standing decision, 18 October 2026; Drop Access run 1, items 16 and 24). For somebody who runs a check-in,
 * the morning summary is the one routine message of the day. Routine mail to her asked for before the summary's hour waits until just after
 * it, and then goes only if the summary did not (one a day), so "session 8 is complete" or "runs out in 7 days" can never take the
 * summary's place. What they said is in the summary: what needs her, what is late, and the risks, the end of the check-in among them.
 * Approvals and security mail are not routine and are never held by this. The summary itself is never held back by the day's count.
 */
export const THE_SUMMARY_SENDERS: ReadonlySet<string> = new Set(['sendTheLeadsDailyNudge']);
/** The summary on WhatsApp, and Friday's weekly insight, which takes its place (decision 105 item 2). */
const THE_SUMMARY_KINDS: ReadonlySet<string> = new Set(['lead-summary', 'anchor-weekly-insight']);
/** Whether this address runs a check-in that is still going: the person whose morning summary routine mail waits for. */
export async function theyRunACheckIn(prisma: any, email: string): Promise<boolean> {
  return !!(await aCheckInTheyRun(prisma, email));
}
async function aCheckInTheyRun(prisma: any, email: string): Promise<{ organizationId?: string | null } | null> {
  return (await Promise.resolve(prisma?.ground?.findFirst?.({
    where: { initiator: { email: { equals: String(email ?? '').trim(), mode: 'insensitive' } }, status: { notIn: A_GROUND_NO_MESSAGE_IS_ABOUT } },
    select: { id: true, organizationId: true },
  })).catch(() => null)) ?? null;
}

/** The summary goes at 9am in Lagos (grounds.cron.ts, sendTheLeadsDailyNudges); routine mail to a lead waits until half an hour after. */
export function justAfterTheSummary(now: Date): Date {
  const lagos = new Date(now.getTime() + 60 * 60 * 1000);
  const at = new Date(Date.UTC(lagos.getUTCFullYear(), lagos.getUTCMonth(), lagos.getUTCDate(), 8, 30));
  return at;
}

/** A WhatsApp message Groundwork writes first that is the day's routine one: every first message except a check-in opening. */
export function aRoutineWhatsApp(kind: string | null | undefined): boolean {
  const base = (kind ?? '').split(':')[0];
  return !!base && FIRST_MESSAGES.has(base) && base !== 'checkin-open';
}

export const THEY_HAD_ONE_TODAY = 'They have already been sent one routine message today, by email or on WhatsApp, and one a day is the most Groundwork sends.';

const startOfTheDay = (now: Date) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

/** Every email address and number this person is known by, from the rosters they are on, starting from either one. */
export async function whoTheyAre(prisma: any, from: { email?: string | null; phone?: string | null }): Promise<{ emails: string[]; phones: string[] }> {
  const emails = new Set<string>(from.email ? [from.email.trim().toLowerCase()] : []);
  const phones = new Set<string>(from.phone ? formsOfTheSameNumber(from.phone) : []);
  /* A number kept only on the sign-in, with no roster row, is still this person's: the account links the address and the number. */
  const users = prisma?.user?.findMany;
  if (users) {
    const or: any[] = [];
    if (from.email) or.push({ email: { equals: from.email.trim(), mode: 'insensitive' } });
    if (from.phone) or.push({ phoneNumber: { in: formsOfTheSameNumber(from.phone) } });
    if (or.length) {
      const rows: any[] = await Promise.resolve(users.call(prisma.user, { where: { OR: or }, select: { email: true, phoneNumber: true } })).catch(() => []);
      for (const r of Array.isArray(rows) ? rows : []) {
        if (r.email) emails.add(String(r.email).trim().toLowerCase());
        if (r.phoneNumber) formsOfTheSameNumber(String(r.phoneNumber)).forEach((f) => phones.add(f));
      }
    }
  }
  const find = prisma?.person?.findMany;
  if (find) {
    const or: any[] = [];
    if (from.email) or.push({ email: { equals: from.email.trim(), mode: 'insensitive' } });
    if (from.phone) or.push({ phone: { in: formsOfTheSameNumber(from.phone) } });
    if (or.length) {
      const rows: any[] = await Promise.resolve(find.call(prisma.person, { where: { OR: or }, select: { email: true, phone: true } })).catch(() => []);
      for (const r of Array.isArray(rows) ? rows : []) {
        if (r.email) emails.add(String(r.email).trim().toLowerCase());
        if (r.phone) formsOfTheSameNumber(String(r.phone)).forEach((f) => phones.add(f));
      }
    }
  }
  return { emails: [...emails], phones: [...phones] };
}

/** How many of the day's messages this person has been sent today, by each door, a check-in opening among them (the burden test). Counts only what went. A lookup that fails counts nothing: the message is not lost for it. */
export async function theirRoutineMessagesToday(prisma: any, from: { email?: string | null; phone?: string | null }, now: Date = new Date()): Promise<{ email: number; whatsapp: number; theSummary: boolean; anOpening: boolean }> {
  const them = await whoTheyAre(prisma, from);
  const today = startOfTheDay(now);
  const emailRows: any[] = them.emails.length && prisma?.notification?.findMany
    ? await Promise.resolve(prisma.notification.findMany({
        where: { channel: 'email', outcome: 'sent', createdAt: { gte: today }, toAddress: { in: them.emails }, sender: { in: [...THE_DAYS_EMAILS] } },
        select: { sender: true },
      })).catch(() => [])
    : [];
  const whatsappRows: any[] = them.phones.length && prisma?.whatsAppSend?.findMany
    ? await Promise.resolve(prisma.whatsAppSend.findMany({
        where: { phone: { in: them.phones }, createdAt: { gte: today }, sentAt: { not: null } },
        select: { kind: true },
      })).catch(() => [])
    : [];
  const mails = Array.isArray(emailRows) ? emailRows : [];
  const texts = (Array.isArray(whatsappRows) ? whatsappRows : []).map((r) => String(r.kind ?? '').split(':')[0]).filter((kind) => FIRST_MESSAGES.has(kind));
  return {
    email: mails.length,
    whatsapp: texts.length,
    theSummary: mails.some((r) => THE_SUMMARY_SENDERS.has(r.sender)) || texts.some((kind) => THE_SUMMARY_KINDS.has(kind)),
    anOpening: mails.some((r) => r.sender === 'sendSessionReady') || texts.includes('checkin-open'),
  };
}

/** The summary goes at seven or at nine where the organisation is (grounds.cron.ts); by this time it has gone, or there is none today. */
const THE_SUMMARIES_ARE_DONE_BY = 9 * 60 + 15;

/** Whether the morning summary of somebody who runs a check-in may still come today. */
export async function theSummaryIsStillToCome(prisma: any, email: string, now: Date = new Date()): Promise<boolean> {
  const theirs = await aCheckInTheyRun(prisma, email);
  if (!theirs) return false;
  const zone = theirs.organizationId ? await theOrganisationsZone(prisma, theirs.organizationId).catch(() => null) : null;
  const [hour, minute] = new Intl.DateTimeFormat('en-GB', { timeZone: isAZone(zone) ? zone : THE_PRODUCTS_OWN_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now).split(':').map(Number);
  return hour * 60 + minute < THE_SUMMARIES_ARE_DONE_BY && !(await theirRoutineMessagesToday(prisma, { email }, now)).theSummary;
}

/**
 * Whether a check-in opens for this person today and they have not been told yet, or its opening is held for the morning: that is their message
 * of the day. One that opened a moment ago and is still to be announced counts too: read as "later than now", the close of last week's session
 * and the opening of this week's both went to Amani at 05:00 on 9 November, because the session was open and its opening had not gone yet.
 */
async function theirOpeningIsStillToCome(prisma: any, emails: string[], now: Date): Promise<boolean> {
  if (!emails.length) return false;
  const held = await Promise.resolve(prisma?.scheduledEmail?.findFirst?.({ where: { sender: 'sendSessionReady', toAddress: { in: emails }, sentAt: null }, select: { id: true } })).catch(() => null);
  if (held) return true;
  const opens = await Promise.resolve(prisma?.checkIn?.findFirst?.({
    where: {
      status: 'NOT_STARTED', isSetup: false, isSelfCorrection: false, sessionReadyNotifiedAt: null, openedAnnouncedAt: null,
      availableFrom: { gt: new Date(startOfTheDay(now).getTime() - 1), lt: new Date(startOfTheDay(now).getTime() + 24 * 60 * 60 * 1000) },
      ...NOT_LEFT_TO_THEIR_CHOICE,
      participant: { leftAt: null, awaitingSeat: false, user: { email: { in: emails, mode: 'insensitive' } }, ground: { status: { notIn: A_GROUND_NO_MESSAGE_IS_ABOUT } } },
    },
    select: { id: true },
  })).catch(() => null);
  return !!opens;
}

/**
 * WHAT BECOMES OF SOMETHING ABOUT TO GO OUT UNASKED, by either door, named by its email sender or its WhatsApp kind:
 *   - 'goes': it is not one of the day's messages (a reply, an approval waiting on them, an invitation, a sign-in, billing), or it is their first today;
 *   - 'asks nothing': it needs nothing from them, so it stays on the page and is never sent;
 *   - 'had one': their one message of today has gone, or is the opening still to come today;
 *   - 'after the summary': their morning summary may still come, and it is their one.
 */
export type WhatBecomesOfIt = 'goes' | 'asks nothing' | 'had one' | 'after the summary';
export async function whatBecomesOfIt(prisma: any, what: string, to: { email?: string | null; phone?: string | null }, now: Date = new Date()): Promise<WhatBecomesOfIt> {
  if (THEY_ASK_NOTHING.has(what)) return 'asks nothing';
  const theSummary = THE_SUMMARY_SENDERS.has(what) || THE_SUMMARY_KINDS.has(what);
  /* An opening on WhatsApp is held only by another opening today: one conversation covers both (grounds/one-conversation-a-week.ts). */
  if (what === 'checkin-open') return (await theirRoutineMessagesToday(prisma, to, now)).anOpening ? 'had one' : 'goes';
  if (!theSummary && !ROUTINE_EMAILS.has(what) && !THE_DAYS_DIGESTS.has(what) && !aRoutineWhatsApp(what)) return 'goes';
  const had = await theirRoutineMessagesToday(prisma, to, now);
  if (theSummary) return had.theSummary ? 'had one' : 'goes';
  if (had.email + had.whatsapp >= 1) return 'had one';
  const { emails } = await whoTheyAre(prisma, to);
  for (const email of emails) if (await theSummaryIsStillToCome(prisma, email, now)) return 'after the summary';
  if (await theirOpeningIsStillToCome(prisma, emails, now)) return 'had one';
  /* Another message to them is still on its way and did not finish in time to be counted: it is taken as today's. */
  return theirTurnNow.getStore()?.waitedInVain ? 'had one' : 'goes';
}

/** Whether something is one of the day's messages at all, by its email sender or its WhatsApp kind: what has to wait its turn below. */
export function isOneOfTheDays(what: string | null | undefined): boolean {
  return !!what && (THE_DAYS_EMAILS.has(what) || FIRST_MESSAGES.has(what));
}

/**
 * ONE OF THE DAY'S MESSAGES AT A TIME TO ONE PERSON, BY EITHER DOOR. The count above reads what has already gone, so two messages asked about in
 * the same second both read "none today" and both went: "who has gone quiet" and "who has not started" to Neema at 08:30 on 20 October, a
 * stalled check-in and the weekly letter to Rafiki at 04:00 on 25 December. The question, the send and the record of the send are now one turn
 * a person: the next message waits for it to finish, and then reads a count that is true. A message that failed, was held or was not sent
 * leaves no record, so the next one goes: nothing is used up by a message nobody received.
 *
 * The turn is taken in the one outbox (common/the-one-outbox.ts), where the database lets one asker in, whichever copy of the server asks. It
 * is taken for every address and number the person is known by, so an email and a WhatsApp message meet. A server that stopped in the middle
 * of a send leaves its turn behind; it is nobody's after two minutes. Where the outbox cannot be read, the message goes as it did before.
 */
const A_TURN_IS_LOST_AFTER_MS = 2 * 60_000;
const HOW_LONG_TO_WAIT_MS = 10_000;
const HOW_OFTEN_TO_ASK_MS = 50;
interface ATurn { keys: readonly string[]; over: boolean; waitedInVain: boolean }
const theirTurnNow = new AsyncLocalStorage<ATurn>();

export async function inTheirTurn<T>(prisma: any, what: string | null | undefined, to: { email?: string | null; phone?: string | null }, send: () => Promise<T>): Promise<T> {
  if (!isOneOfTheDays(what) || !prisma?.outboxClaim?.createMany || !prisma.outboxClaim.deleteMany) return send();
  const them = await whoTheyAre(prisma, to).catch(() => ({ emails: [] as string[], phones: [] as string[] }));
  /* In one order, so two askers never each hold what the other waits for. */
  const keys = [...new Set([...them.emails, ...them.phones.map((p) => p.replace(/^\+/, ''))])].sort().map((who) => `the-days-turn|${who}`);
  const already = theirTurnNow.getStore();
  /* The same message by the other door (WhatsApp could not take it, so it goes by email) is still in its own turn. */
  if (!keys.length || (already && !already.over && keys.some((k) => already.keys.includes(k)))) return send();
  const mine: string[] = [];
  const stamp = new Date();
  const until = Date.now() + HOW_LONG_TO_WAIT_MS;
  let waitedInVain = false;
  try {
    for (const key of keys) {
      while (!(await itIsTheirsToTake(prisma, key, stamp))) {
        if (Date.now() >= until) { waitedInVain = true; break; }
        await new Promise((r) => setTimeout(r, HOW_OFTEN_TO_ASK_MS));
      }
      if (waitedInVain) break;
      mine.push(key);
    }
    const turn: ATurn = { keys, over: false, waitedInVain };
    try { return await theirTurnNow.run(turn, send); } finally { turn.over = true; }
  } finally {
    if (mine.length) await Promise.resolve().then(() => prisma.outboxClaim.deleteMany({ where: { key: { in: mine } } })).catch(() => undefined);
  }
}

async function itIsTheirsToTake(prisma: any, key: string, stamp: Date): Promise<boolean> {
  try {
    const now = Date.now();
    /* Either side of now, since the clock of the test bed is moved both ways. */
    await prisma.outboxClaim.deleteMany({ where: { key, OR: [{ createdAt: { lt: new Date(now - A_TURN_IS_LOST_AFTER_MS) } }, { createdAt: { gt: new Date(now + A_TURN_IS_LOST_AFTER_MS) } }] } });
    const took = await prisma.outboxClaim.createMany({ data: [{ key, createdAt: stamp }], skipDuplicates: true });
    return (took?.count ?? 1) > 0;
  } catch { return true; /* a message lost is worse than one sent twice, as the outbox itself says */ }
}
