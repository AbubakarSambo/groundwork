import { leaveDaysInWords, overTheAllowanceSaid } from './a-leave-request-as-the-approver-reads-it';
import { type AWrite } from '../assistant/what-was-done';
import { readLeaveCalendars, leaveDaysUsed, theLastDayAfter } from './the-leave-calendar';
import type { PrismaService } from '../prisma/prisma.service';
import { whenItWas } from '../../common/a-date-reads-the-same-everywhere';
import type { Day } from './the-leave-board.service';
import { whoApprovesFor } from './who-approves';
import { readWorkflow, whoInWords } from './the-approval-steps';
import { theStepsFor, whoDecidesNow, nobodyElseCanDecide, NOBODY_ELSE_CAN_DECIDE } from './who-may-decide';
import { theThresholdCrossed } from './the-spending-rules';
import { whereTheySit } from './the-people-and-their-lines';
import { everyDayCounts, hereSince, inASentence, moreThanWorkingDays, readLeaveRules, theCalendarRulesOf, theKindOf, theKindSaid, theRulesThatApply, type ALeaveKind, type LeaveRules } from './the-leave-rules';

/**
 * LEAVE DATES SAID IN CHAT GO TO THE LEAVE SUITE, NEVER TO THE RECORD (week 20, request 21).
 *
 * "I need next Thursday and Friday off", said in the setup conversation or to Ask Groundwork, is a
 * request for time off. It is said back with the exact days, the days left and who else is off, and
 * it is sent to the person who approves it only after a yes. Nothing about it is kept as context, in
 * a check-in's record, in a report or as organisation memory, and no reason is asked for or kept.
 * While the leave suite is off it says so plainly and keeps nothing.
 *
 * THE DAYS ARE READ BY RULES, NOT BY A MODEL, because a day nobody asked for is the worst way to be
 * wrong here (audit A2). Anything that is not certain is not guessed: "Monday and Wednesday" could
 * mean Tuesday as well, and is not read at all, so it is asked again.
 */

export const LEAVE_SUITE_OFF = 'Leave requests are not switched on in your organisation, so I have not sent or kept these dates. An admin can switch them on under Suites.';
export const LEAVE_NOT_SENT = 'I have not sent it. Nothing was kept.';
export const LEAVE_NOTHING_WAITING = 'There is no leave request waiting to be sent. Tell me the days again and I will ask.';
/** Leave was asked for, but the days could not be read without guessing. Nothing is sent or kept. */
/* The example is a whole sentence the rules read as leave: "from next Monday to next Wednesday" on its own names no leave and is not read (checked 19 November 2026). */
const FOR_EXAMPLE = 'for example "I want leave from next Monday to next Wednesday"';
export const LEAVE_WHICH_DAYS = `I could not tell exactly which days you mean, so I have not sent anything. Tell me the first day and the last day in one sentence, ${FOR_EXAMPLE}, and I will ask again.`;

/**
 * WHETHER THE WORDS PLAINLY ASK FOR TIME OFF, so days that cannot be read are asked for again rather
 * than answered with a shrug (found live, 1 October 2026, item 6: "I need Monday and Wednesday off
 * next week" was answered "I cannot answer that one yet"). Narrower than `soundsLikeLeave`: "off"
 * counts only where it ends the request or comes before a day, so "I am off to Kisumu" is not one.
 */
/**
 * SOMEBODY WANTS TIME OFF AND SAID NO DAYS ("I want to apply for leave", "can I get 3 days off?"). Asked for the days, or told plainly
 * that leave is not switched on, which is what they would read once they gave them.
 */
export const LEAVE_TELL_ME_THE_DAYS = `Tell me the first day and the last day you want off in one sentence, ${FOR_EXAMPLE}. I will say it back to you, and send it only when you say yes.`;
export const LEAVE_IS_NOT_ON = 'Leave requests are not switched on in your organisation, so I cannot send one for you. An admin can switch them on under Suites.';
/* Said to whoever may switch it on (Hafsah, 20 November 2026: Ruth, an admin, was told "An admin can switch them on"). */
export const LEAVE_IS_NOT_ON_YET_FOR_YOU = 'Leave requests are not switched on yet, so I cannot send one for you. You can set them up now, and I will take you through it.';
export async function whenNoDaysAreSaid(prisma: any, organizationId: string): Promise<string> {
  const suite = await Promise.resolve(prisma.organizationSuite?.findUnique?.({ where: { organizationId_suite: { organizationId, suite: 'leave' } } })).catch(() => null);
  return suite?.isOn ? LEAVE_TELL_ME_THE_DAYS : LEAVE_IS_NOT_ON;
}

export function plainlyAsksForLeave(message: string): boolean {
  const t = (message ?? '').trim();
  if (!soundsLikeLeave(t)) return false;
  return /\b(?:leave|holiday|vacation|days? off|time off|off work)\b|\boff\b(?=\s+(?:next|this|on|from|until|till)\b|\s*[.!?]?\s*$)/i.test(t);
}

export interface LeaveDates { startsOn: Day; endsOn: Day }
/** The days, and the kind of leave when the admin has set kinds (build step 8). */
export interface LeaveAsked extends LeaveDates {
  kind?: string | null;
  /** Who covers their work while they are away, when they named somebody here (D-13-12). Kept on the request as its stand-in. */
  standIn?: { userId: string; name: string } | null;
}

const DAY_MS = 86_400_000;
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTH_RE = `(${MONTHS.join('|')}|${MONTHS.map((m) => m.slice(0, 3)).join('|')})`;
const WEEKDAY_RE = `(${WEEKDAYS.join('|')})`;
const ITS_DAY = `(?:\\s+\\d{1,2}(?:st|nd|rd|th)?)?`;

const iso = (d: Date) => d.toISOString().slice(0, 10);
const midnight = (d: Date) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
const monthNo = (m: string) => MONTHS.findIndex((x) => x === m || x.slice(0, 3) === m.slice(0, 3));

/** A sentence about time off, in the first person. Somebody else's leave, said by the lead, is not this. */
const ASKS_FOR_TIME_OFF = /\b(?:days? off|time off|off work|annual leave|leave|holiday|vacation|out of (?:the )?office|away|(?<!sign[- ])(?<!kick[- ])off)\b/i;
const FIRST_PERSON = /\b(?:i|i'm|i am|i'll|i will|i'd|i would|i need|i want|my)\b/i;

/** Time off is mentioned, by the person, about themselves: enough to ask the model what they mean, never enough to act on. */
export function mentionsTimeOff(message: string): boolean {
  const t = (message ?? '').trim();
  return ASKS_FOR_TIME_OFF.test(t) && FIRST_PERSON.test(t);
}

export function soundsLikeLeave(message: string): boolean {
  const t = (message ?? '').trim();
  if (!ASKS_FOR_TIME_OFF.test(t) || !FIRST_PERSON.test(t)) return false;
  /* "Off" alone is too common ("kick off", "sign off"): it needs a day, a date or "next week" beside it. */
  /* A month or a weekday is a WORD: "decided" holds "dec", and "What leave have I asked for, and what was decided?" was read as a request for leave in December. */
  return new RegExp(`\\b(?:${WEEKDAYS.join('|')}|${MONTHS.join('|')}|${MONTHS.map((m) => m.slice(0, 3)).join('|')}|sept)\\b|\\d{4}-\\d{2}-\\d{2}|tomorrow|next week|\\bthe\\s+\\d{1,2}(?:st|nd|rd|th)\\b`, 'i').test(t);
}

function dateOn(day: number, month: number, today: Date, year?: number): Date | null {
  if (day < 1 || day > 31 || month < 0) return null;
  let y = year ?? today.getUTCFullYear();
  let d = new Date(Date.UTC(y, month, day));
  if (d.getUTCMonth() !== month) return null;
  /* No year said: the next time that date comes round, never one already gone. */
  if (!year && d < midnight(today)) { y += 1; d = new Date(Date.UTC(y, month, day)); }
  return d;
}

/** The Monday of the week after this one. */
function mondayOfNextWeek(today: Date): Date {
  const t = midnight(today);
  const back = (t.getUTCDay() + 6) % 7;
  return new Date(t.getTime() + (7 - back) * DAY_MS);
}

function weekdayFrom(name: string, how: 'next' | 'this', today: Date): Date {
  const want = WEEKDAYS.indexOf(name);
  if (how === 'next') {
    const monday = mondayOfNextWeek(today);
    return new Date(monday.getTime() + ((want + 6) % 7) * DAY_MS);
  }
  const t = midnight(today);
  const ahead = ((want - t.getUTCDay() + 7) % 7) || 7;
  return new Date(t.getTime() + ahead * DAY_MS);
}

/**
 * HOW LONG, WHEN A WEEK OR MORE IS SAID (found in the 4 October review): "a week off from 19 October"
 * was read as the one day, 19 October. Whole weeks only; any other length is not read, so it is asked.
 */
const WORDS: Record<string, number> = { a: 1, one: 1, '1': 1, two: 2, '2': 2, three: 3, '3': 3, four: 4, '4': 4 };
function weeksSaid(t: string): number | null {
  const m = /\b(a|one|two|three|four|[1-4])\s+(?:whole\s+)?weeks?\b(?!\s+(?:from\s+now|ago))/.exec(t);
  return m ? WORDS[m[1]] : null;
}
const endOf = (start: Date, weeks: number | null) => (weeks ? new Date(start.getTime() + (weeks * 7 - 1) * DAY_MS) : start);

/** "the 23rd": the next time that day of the month comes round, never one already gone. */
function theNextDayNumbered(day: number, today: Date): Date | null {
  if (day < 1 || day > 31) return null;
  const t = midnight(today);
  for (let m = 0; m < 13; m++) {
    const d = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + m, day));
    if (d.getUTCDate() === day && d >= t) return d;
  }
  return null;
}

/** "Friday " before a date: "from Monday 19 October to Friday 23 October" is the whole range, not one day (B-124). */
const ONE_OF_THE_DAYS = `(?:(?:${WEEKDAYS.join('|')})\\s+)?`;

/** The days a message asks for, or null when they cannot be read without guessing. */
export function readLeaveDates(message: string, today: Date = new Date()): LeaveDates | null {
  const t = (message ?? '').toLowerCase().replace(/[,]/g, ' ').replace(/\s+/g, ' ');
  if (!soundsLikeLeave(t)) return null;
  const out = (a: Date | null, b: Date | null): LeaveDates | null =>
    a && b && b >= a ? { startsOn: iso(a), endsOn: iso(b) } : null;

  /*
   * TODAY, NEVER DROPPED (found live, 1 October 2026, item 6). "I need leave today and tomorrow" was
   * read as tomorrow alone, because nothing read "today", and the person was asked to send one day
   * when they had asked for two. Today with tomorrow, or with a weekday after it, is read; today with
   * anything else is not read at all, so it is asked again rather than half read. (Today on its own
   * never gets here: a message is read as leave only when it also names a day, a date or a week.)
   */
  if (/\btoday\b/.test(t)) {
    const now = midnight(today);
    if (new RegExp(`\\b(?:from\\s+)?today\\s*(?:and|to|until|till|through|-)\\s*tomorrow\\b`).test(t)) return out(now, new Date(now.getTime() + DAY_MS));
    const until = new RegExp(`\\b(?:from\\s+)?today\\s*(?:to|until|till|through|-)\\s*(?:(next|this)\\s+)?${WEEKDAY_RE}\\b`).exec(t);
    if (until) return out(now, until[1] === 'next' ? weekdayFrom(until[2], 'next', today) : weekdayFrom(until[2], 'this', today));
    return null;
  }

  /* 2026-10-08 to 2026-10-09, or one day. */
  const isos = [...t.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)].map((m) => new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])));
  if (isos.length === 1) return out(isos[0], isos[0]);
  if (isos.length === 2) return out(isos[0], isos[1]);
  if (isos.length > 2) return null;

  /*
   * A RANGE OR A LIST IS READ WHOLE (D-13-02, 20-day run): "9 and 10 February" was read as 10 February
   * alone, because "and" was not a joiner here and the one-day reader below took the last date. A list
   * ("9 and 10 February", "9, 10 and 11 February", "February 9 and 10", "31 January and 1 February")
   * is the days from its first to its last when they run on; days with a gap are not read, so they are
   * asked again rather than half read, as with "Monday and Wednesday".
   */
  const runsOn = (days: (Date | null)[]): boolean =>
    days.every((d, i) => d && (i === 0 || d.getTime() - (days[i - 1] as Date).getTime() === DAY_MS));
  const NUM = `${ONE_OF_THE_DAYS}\\d{1,2}(?:st|nd|rd|th)?`;
  const JOIN = `(?:\\s*[-&]\\s*|\\s+(?:(?:to|until|till|through|and)\\s+)?)`;
  const listDayFirst = new RegExp(`\\b(${NUM}(?:${JOIN}${NUM})+)\\s+${MONTH_RE}(?:\\s+(\\d{4}))?`).exec(t);
  const listMonthFirst = listDayFirst ? null : new RegExp(`\\b${MONTH_RE}\\s+(\\d{1,2}(?:st|nd|rd|th)?(?:${JOIN}\\d{1,2}(?:st|nd|rd|th)?)+)\\b(?:\\s+(\\d{4}))?`).exec(t);
  const list = listDayFirst
    ? { said: listDayFirst[1], month: listDayFirst[2], year: listDayFirst[3], text: listDayFirst[0] }
    : listMonthFirst ? { said: listMonthFirst[2], month: listMonthFirst[1], year: listMonthFirst[3], text: listMonthFirst[0] } : null;
  if (list) {
    const month = monthNo(list.month);
    const year = list.year ? +list.year : undefined;
    const nums = [...list.said.matchAll(/\d{1,2}/g)].map((m) => +m[0]);
    const days = nums.map((n) => dateOn(n, month, today, year));
    const isRange = nums.length === 2 && /(?:-|\bto\b|\buntil\b|\btill\b|\bthrough\b)/.test(list.said);
    if (isRange) return out(days[0], days[1]);
    return runsOn(days) ? out(days[0], days[days.length - 1]) : null;
  }
  /* 12 to 16 October, 12 October to 16 October, 31 January and 1 February, 12th - 16th october 2026. */
  const dayFirst = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?(?:\\s+${MONTH_RE})?\\s*(-|to|until|till|through|and|&)\\s*${ONE_OF_THE_DAYS}(\\d{1,2})(?:st|nd|rd|th)?\\s+${MONTH_RE}(?:\\s+(\\d{4}))?`).exec(t);
  if (dayFirst) {
    const m2 = monthNo(dayFirst[5]);
    const m1 = dayFirst[2] ? monthNo(dayFirst[2]) : m2;
    const year = dayFirst[6] ? +dayFirst[6] : undefined;
    const a = dateOn(+dayFirst[1], m1, today, year);
    const b = dateOn(+dayFirst[4], m2, today, year);
    if ((dayFirst[3] === 'and' || dayFirst[3] === '&') && !runsOn([a, b])) return null;
    return out(a, b);
  }
  /* October 12 to 16, October 12 to October 16, January 31 and February 1. */
  const monthFirst = new RegExp(`\\b${MONTH_RE}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\s*(-|to|until|till|through|and|&)\\s*${ONE_OF_THE_DAYS}(?:${MONTH_RE}\\s+)?(\\d{1,2})(?:st|nd|rd|th)?(?:\\s+(\\d{4}))?`).exec(t);
  if (monthFirst) {
    const m1 = monthNo(monthFirst[1]);
    const m2 = monthFirst[4] ? monthNo(monthFirst[4]) : m1;
    const year = monthFirst[6] ? +monthFirst[6] : undefined;
    const a = dateOn(+monthFirst[2], m1, today, year);
    const b = dateOn(+monthFirst[5], m2, today, year);
    if ((monthFirst[3] === 'and' || monthFirst[3] === '&') && !runsOn([a, b])) return null;
    return out(a, b);
  }
  /* One day: 12 October, October 12. */
  const one = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${MONTH_RE}(?:\\s+(\\d{4}))?|\\b${MONTH_RE}\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:\\s+(\\d{4}))?`).exec(t);
  if (one) {
    const day = +(one[1] ?? one[5]);
    const month = monthNo(one[2] ?? one[4]);
    const year = one[3] ?? one[6];
    const d = dateOn(day, month, today, year ? +year : undefined);
    return out(d, d && endOf(d, weeksSaid(t)));
  }
  /* The 23rd, with no month said. */
  const numbered = /\bthe\s+(\d{1,2})(?:st|nd|rd|th)\b/.exec(t);
  if (numbered) {
    const d = theNextDayNumbered(+numbered[1], today);
    return out(d, d && endOf(d, weeksSaid(t)));
  }

  /* Next Thursday and Friday, this Monday to Wednesday, Thursday. */
  /* A weekday may carry its day of the month ("Monday 16 and Tuesday 17", staging S5: read as Tuesday alone). */
  const wd = new RegExp(`\\b(?:(next|this)\\s+)?${WEEKDAY_RE}${ITS_DAY}(?:\\s*(and|to|until|till|through|-)\\s*(?:(?:next|this)\\s+)?${WEEKDAY_RE}${ITS_DAY})?`).exec(t);
  if (wd) {
    /* "Friday off next week" is next week's Friday: "next" after the day counts as much as before it. A day nobody asked for is the worst way to be wrong here. */
    const how = wd[1] === 'next' || (!wd[1] && new RegExp(`\\b${wd[4] ?? wd[2]}\\b(?:\\s+(?:off|of|on))?\\s+next week\\b`, 'i').test(t)) ? 'next' : 'this';
    const first = weekdayFrom(wd[2], how, today);
    if (!wd[4]) return out(first, endOf(first, weeksSaid(t)));
    const want = WEEKDAYS.indexOf(wd[4]);
    const ahead = (want - first.getUTCDay() + 7) % 7;
    const second = new Date(first.getTime() + ahead * DAY_MS);
    /* "Monday and Wednesday" may or may not mean Tuesday: two days that are not side by side are not read. */
    if (wd[3] === 'and' && ahead !== 1) return null;
    return out(first, second);
  }
  if (/\btomorrow\b/.test(t)) { const d = new Date(midnight(today).getTime() + DAY_MS); return out(d, d); }
  if (/\bnext week\b/.test(t)) { const m = mondayOfNextWeek(today); return out(m, new Date(m.getTime() + 4 * DAY_MS)); }
  return null;
}

const longDay = (d: Day) => whenItWas(new Date(`${d}T00:00:00.000Z`), 'weekdayAndDay', 'UTC');

/** The exact days as a person reads them: "on Friday 9 October", "from Thursday 8 October to Friday 9 October". */
export function theDaysAsRead(d: LeaveDates): string {
  return d.startsOn === d.endsOn ? `on ${longDay(d.startsOn)}` : `from ${longDay(d.startsOn)} to ${longDay(d.endsOn)}`;
}

interface LeaveLike {
  mine(reader: { userId: string; organizationId: string }, today?: Date): Promise<{ daysLeft: number | null; kinds?: { key: string; daysLeft: number | null }[] }>;
  ask(organizationId: string, userId: string, input: { startsOn: Day; endsOn: Day; proposalId?: string; kind?: string; standInUserId?: string }): Promise<unknown>;
}

/**
 * Whom the person asks (the one answer in who-approves.ts: their line manager, or an admin) and their
 * team, for the say-back. `days` is the request's working days, so leave by length is read.
 */
async function whoApproves(prisma: PrismaService, organizationId: string, userId: string, days?: number, kind?: string | null) {
  /* Their team as People gives it (the-people-and-their-lines.ts), the one answer every leave reader uses (D-13-R2-02). */
  const me = (await whereTheySit(prisma, organizationId, [userId])).get(userId);
  const who = await whoApprovesFor(prisma, { organizationId, personUserId: userId, managerExternalId: me?.managerExternalId ?? null, ...(days != null ? { days } : {}), ...(kind ? { kind } : {}) });
  return { name: who.kind === 'admin' ? null : who.firstName, team: me?.team ?? null, managerExternalId: me?.managerExternalId ?? null };
}

/**
 * LEAVE BY LENGTH (the-leave-rules.ts). When the request is longer than a threshold whose steps are more
 * than one, the say-back names who approves after the first person, as spending does over a threshold:
 * "This is more than ten working days, so Wairimu approves it first, and then Joseph, who heads Sales."
 * Null when no threshold is crossed, or its steps are one.
 */
async function longerLeaveSaid(prisma: PrismaService, organizationId: string, userId: string, rules: LeaveRules, days: number, first: string | null, managerExternalId: string | null, kind?: string | null): Promise<string | null> {
  const crossed = theThresholdCrossed(rules, days);
  if (!crossed || crossed.steps.length < 2) return null;
  const workflow = await readWorkflow(prisma, organizationId, 'leave');
  const steps = theStepsFor('leave', { workflow, rules }, days, kind);
  const then: string[] = [];
  for (let step = 1; step < steps.length; step++) {
    const later = await whoDecidesNow(prisma, steps, { organizationId, requesterUserId: userId, suite: 'leave', managerExternalId }, { step });
    then.push(await whoInWords(prisma, later.who, later.team, userId));
  }
  return `This is ${moreThanWorkingDays(crossed.above)}, so ${first ?? 'an admin'} approves it first, and then ${then.join(', and then ')}.`;
}

/** Who else in the person's team is off on any of those days, by first name. */
/**
 * WHO ELSE IN THE TEAM IS OFF THEN, AND WHO HAS ASKED (D-13-03, 20-day run): Daniel asked for 10 February while Brian, in his team, had
 * asked for 8 to 12 February, and nothing was said, because only approved leave was read. Approved leave is "off"; a request still
 * waiting is "asked for", said apart, so the requester knows before the approver does.
 */
async function alsoOff(prisma: PrismaService, organizationId: string, userId: string, team: string | null, d: LeaveDates): Promise<{ off: string[]; asked: string[] }> {
  if (!team) return { off: [], asked: [] };
  const rows = await prisma.leaveRequest.findMany({
    where: {
      organizationId, status: { in: ['approved', 'waiting'] }, userId: { not: userId },
      startsOn: { lte: new Date(`${d.endsOn}T00:00:00.000Z`) }, endsOn: { gte: new Date(`${d.startsOn}T00:00:00.000Z`) },
    },
    select: { userId: true, status: true },
  }) as { userId: string; status?: string }[];
  if (!rows.length) return { off: [], asked: [] };
  /* The same team as People gives it, for everybody (the-people-and-their-lines.ts): somebody added under People is in it too. */
  const sits = await whereTheySit(prisma, organizationId, rows.map((r) => r.userId));
  const inIt = rows.filter((r) => sits.get(r.userId)?.team === team);
  const firsts = new Map<string, string>(((await (prisma as any).user?.findMany?.({ where: { id: { in: [...new Set(inIt.map((r) => r.userId))] } }, select: { id: true, firstName: true } })?.catch?.(() => [])) ?? []).map((u: any) => [u.id, String(u.firstName ?? '').trim()]));
  const names = (status: string) => [...new Set(inIt.filter((r) => (r.status ?? 'approved') === status).map((r) => firsts.get(r.userId) || null).filter((n): n is string => !!n))];
  const off = names('approved');
  return { off, asked: names('waiting').filter((n) => !off.includes(n)) };
}

/**
 * The say-back, or the plain refusal when the suite is off (then nothing is offered and nothing is kept).
 *
 * THE LEAVE RULES (decision 85, build step 8). When the admin has set kinds of leave, the kind is read
 * from what the person said ("sick leave tomorrow"), or else the first kind, and the days left are of
 * that kind. Each rule that applies is said before the question, which then asks whether to send it
 * anyway: "Annual leave needs two weeks’ notice, and this starts in five days. Shall I still send it to
 * Wairimu?" A rule never stops the request. With no rules set, the say-back is exactly what it was.
 * `said` is the person's own message, read only for the kind of leave.
 */
export async function sayBackLeave(
  prisma: PrismaService,
  leave: LeaveLike | undefined,
  reader: { userId: string; organizationId: string },
  datesSaid: LeaveDates,
  today: Date = new Date(),
  said?: string,
  /** What the model read of the request (a-request-read-by-the-model.ts): the type of leave, and whether only its first day was said. */
  read: { kind?: string | null; onlyTheStart?: boolean; standIn?: { name: string } | null; standInSaid?: { as: string; which: string[] } | null } = {},
): Promise<{ ok: true; say: string; kind?: string; dates?: LeaveDates } | { ok: false; say: string }> {
  const suite = await prisma.organizationSuite.findUnique({
    where: { organizationId_suite: { organizationId: reader.organizationId, suite: 'leave' } },
    select: { isOn: true },
  });
  if (!suite?.isOn || !leave) return { ok: false, say: LEAVE_SUITE_OFF };
  const mine = await leave.mine(reader, today).catch(() => null);
  if (!mine) return { ok: false, say: LEAVE_SUITE_OFF };

  const rules: LeaveRules = await readLeaveRules(prisma, reader.organizationId).catch(() => ({}));
  /* The type the model read, when it is one the organisation has; else the type named in their words; else the first. */
  const kind: ALeaveKind | null = (read.kind && rules.kinds?.find((k) => k.key === read.kind)) || theKindSaid(said, rules);
  const cal = (await readLeaveCalendars(prisma, reader.organizationId, theCalendarRulesOf(rules)).catch(() => null))?.of(reader.userId);
  /* "I want to start maternity leave on 3 March": a type taken for a set length each time runs that length from the day said. */
  const dates: LeaveDates = read.onlyTheStart && kind?.per === 'occasion' && kind.days && cal && datesSaid.startsOn === datesSaid.endsOn
    ? { startsOn: datesSaid.startsOn, endsOn: theLastDayAfter(cal, datesSaid.startsOn, kind.days, kind) }
    : datesSaid;
  const n = cal ? leaveDaysUsed(cal, dates.startsOn, dates.endsOn, kind) : 0;
  const every = everyDayCounts(rules, kind);
  const { name, team, managerExternalId } = await whoApproves(prisma, reader.organizationId, reader.userId, n, kind?.key);
  /* The only admin is told now that nobody else could decide it, not offered "send it to an admin" (B-137). */
  if (name == null) {
    const role = (await (prisma as any).organizationMembership?.findUnique?.({ where: { userId_organizationId: { userId: reader.userId, organizationId: reader.organizationId } }, select: { role: true } }).catch(() => null))?.role ?? null;
    const workflow = await readWorkflow(prisma, reader.organizationId, 'leave').catch(() => null);
    if (await nobodyElseCanDecide(prisma, theStepsFor('leave', { workflow, rules }, n, kind?.key), { organizationId: reader.organizationId, requesterUserId: reader.userId, suite: 'leave', managerExternalId }, role)) {
      return { ok: false, say: NOBODY_ELSE_CAN_DECIDE };
    }
  }
  const off = await alsoOff(prisma, reader.organizationId, reader.userId, team, dates);
  const longer = await longerLeaveSaid(prisma, reader.organizationId, reader.userId, rules, n, name, managerExternalId, kind?.key).catch(() => null);
  const daysLeft = kind ? (mine.kinds?.find((k) => k.key === kind.key)?.daysLeft ?? null) : mine.daysLeft;

  const left = daysLeft == null ? null : `You have ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} of ${kind ? inASentence(kind) : 'leave'} left this year`;
  const andOf = (xs: string[]) => (xs.length === 1 ? xs[0] : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
  const others = !team ? null
    : off.off.length === 0 ? (off.asked.length ? null : `nobody else in ${team} is off then`)
    : `${andOf(off.off)} ${off.off.length === 1 ? 'is' : 'are'} also off then`;
  const asked = off.asked.length ? `${andOf(off.asked)} ${off.asked.length === 1 ? 'has' : 'have'} also asked for leave then, and it is not decided yet.` : '';
  const middle1 = left && others ? `${left}, and ${others}.` : left ? `${left}.` : others ? `${others[0].toUpperCase()}${others.slice(1)}.` : '';
  const middle0 = [middle1, asked].filter(Boolean).join(' ');
  /* Over the allowance, said plainly (Batch S, round 2, T9). */
  const over = overTheAllowanceSaid('you', n, daysLeft, every);
  const middle = over ? `${middle0} ${over}`.trim() : middle0;
  /* What the policy says of this type that the person should know before it is sent: unpaid. */
  const unpaid = kind?.paid === false && kind.key !== 'unpaid' ? `${kind.name} is unpaid.` : kind?.paid === false ? 'It is not paid.' : null;
  const applies = theRulesThatApply(rules, {
    kind, startsOn: dates.startsOn, endsOn: dates.endsOn, days: n, askedOn: today.toISOString().slice(0, 10),
    hereSince: (rules as any).eligibleAfterDays ? await hereSince(prisma, reader.organizationId, reader.userId).catch(() => null) : null,
  }, { you: true });
  const ask = applies.length ? `Shall I still send it to ${name ?? 'an admin'}?` : `Shall I send it to ${name ?? 'an admin'} to approve?`;
  /* Who covers their work, said back with the request and kept on it (D-13-12); a name that is nobody here is said, never guessed. */
  /* Two people with that name are both said, and they are asked which one; "could not find" only when nobody here has it (D-13-R4-02). */
  const st = read.standInSaid;
  const cover = read.standIn ? `${read.standIn.name} will cover your work while you are away.`
    : st && st.which.length > 1 ? `There are ${st.which.length === 2 ? 'two' : st.which.length} people here called ${st.as}, ${andOf(st.which)}, so nobody is named to cover your work yet. Tell me the days again with the full name of the one who covers, and I will ask again.`
    : st ? `Nobody here is called ${st.as}, so nobody is named to cover your work.` : null;
  return {
    ok: true,
    say: `You asked for ${kind ? inASentence(kind) : 'leave'} ${theDaysAsRead(dates)}, which is ${leaveDaysInWords(n, every)}. ${middle ? `${middle} ` : ''}${unpaid ? `${unpaid} ` : ''}${applies.length ? `${applies.join(' ')} ` : ''}${longer ? `${longer} ` : ''}${cover ? `${cover} ` : ''}${ask}`,
    ...(kind ? { kind: kind.key } : {}),
    /* Only when the days are not the ones said: a type taken for a set length, run from its first day. */
    ...(dates !== datesSaid ? { dates } : {}),
  };
}

/**
 * After the yes: sent through the leave suite, and nowhere else. `saidBack` is the parked say-back the
 * person said yes to, kept as a reference in the record of who did what (decision 85, build step 5). It hands back what the suite wrote,
 * and the caller says it through whatWasDone, so a request the suite did not write is never said sent.
 */
export async function sendLeave(
  leave: LeaveLike | undefined,
  prisma: PrismaService,
  reader: { userId: string; organizationId: string },
  dates: LeaveAsked,
  saidBack?: { proposalId: string },
): Promise<AWrite> {
  if (!leave) return { kind: 'not written', why: LEAVE_SUITE_OFF };
  const asked: { startsOn: Day; endsOn: Day; proposalId?: string; kind?: string; standInUserId?: string } = { startsOn: dates.startsOn, endsOn: dates.endsOn };
  if (saidBack?.proposalId) asked.proposalId = saidBack.proposalId;
  if (dates.kind) asked.kind = dates.kind;
  if (dates.standIn?.userId) asked.standInUserId = dates.standIn.userId;
  let request: any;
  try {
    request = await leave.ask(reader.organizationId, reader.userId, asked);
  } catch (err: any) {
    return { kind: 'not written', why: typeof err?.message === 'string' && err.message ? `I could not send it. ${err.message}` : 'I could not send it.' };
  }
  /* Said sent only from the request the leave suite hands back (assistant/what-was-done.ts). */
  return { kind: 'written', wrote: request?.id ?? null, says: await theLeaveRequestSent(prisma, reader, dates) };
}

/**
 * THE SENTENCE AFTER A LEAVE REQUEST WAS SENT, whichever way it was asked for: said in a chat, or filed from the form
 * (request 165). One sentence, so the two can never differ.
 */
export async function theLeaveRequestSent(prisma: PrismaService, reader: { userId: string; organizationId: string }, dates: LeaveAsked): Promise<string> {
  const rules: LeaveRules = await readLeaveRules(prisma, reader.organizationId).catch(() => ({}));
  const kind = dates.kind ? theKindOf(dates.kind, rules) : null;
  const cal = (await readLeaveCalendars(prisma, reader.organizationId, theCalendarRulesOf(rules)).catch(() => null))?.of(reader.userId);
  const n = cal ? leaveDaysUsed(cal, dates.startsOn, dates.endsOn, kind) : 0;
  const { name } = await whoApproves(prisma, reader.organizationId, reader.userId, n, kind?.key);
  const what = kind ? `request for ${inASentence(kind)}` : 'leave request';
  const cover = dates.standIn?.name ? ` ${dates.standIn.name} is named to cover your work while you are away.` : '';
  return `I have sent your ${what} ${theDaysAsRead(dates)} to ${name ?? 'an admin'}. It is not approved until they decide, and you will see it under your leave.${cover}`;
}
