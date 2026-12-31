import { A_GROUND_NO_MESSAGE_IS_ABOUT } from '../grounds/a-ground-that-has-ended';
import { whereThisOrganisationStands } from '../billing/the-trial-grace';
import { PAUSED } from '../../common/subscription';
import { theOrganisationsZone, THE_PRODUCTS_OWN_ZONE } from '../../common/the-organisations-own-day';
import { theClockThere, inThisRunsOrganisation } from '../../common/at-each-organisations-own-hour';
import { QUIET_HOURS_HELD } from '../whatsapp/quiet-hours-are-the-organisations';
import { NOT_TODAY, THEY_SAID_NOT_NOW } from '../whatsapp/a-message-outside-the-window';
import { theAddressForHer } from '../executive-onboarding/onboard-an-executive';
import { hasBeenToldOnce, nowToldOnce, isAlreadyHeld, whenItWasTold } from './a-message-sent-once';
import { isAMadeUpWorkspaceName } from '../assistant/ask-name';
import { theNameTheyGave } from '../users/a-name-out-of-an-address';
import { theirRoutineMessagesToday, THEY_HAD_ONE_TODAY } from './one-routine-message-a-day';
import { aNumberInWords } from './a-number-in-words';
import { A_NEW_LINE, aNumber, b, button, headline, say, sayAll, t, theYearsReport, type AWrittenEmail } from '../email/the-email-parts';

/**
 * THE YEAR-END OFFER AND THE WELCOME BACK (Hafsah's year-end plan, 11 December 2026, Y.3, Y.4 and Y.5).
 *
 * People are closing the year and writing their 2027 plans. Each person who runs a check-in, and each admin, of an organisation that is not
 * paused, is sent two messages, each once:
 *
 *   - in December, on a working day: Groundwork offers to write their year-end report from what their team said this year, as a Word, PDF or
 *     PowerPoint file, if they reply "year-end report", and asks for their three priorities for the first quarter, or their 2027 plan, to set up
 *     check-ins that start on the first working day of January;
 *   - on 5 January: what came in over the break, from 20 December, read from the record, and one step to set up the first quarter if they
 *     have not.
 *
 * Each is that person's one routine message of the day, under the one-a-day rule (one-routine-message-a-day.ts): it goes after the lead's
 * morning summary (THE_MORNING_JOBS, grounds.cron.ts), and only on a day nothing routine has gone to them yet; otherwise it waits for the next
 * day. It goes by email, and on WhatsApp too where they have a number, WhatsApp is on for the organisation and they have not said stop
 * (Hafsah, 11 December 2026: "both is fine"). The two are one message on two doors, so they count once. The email carries the assistant's
 * address as its Reply-To, so a reply reaches the assistant.
 * No nudge or reminder is changed, held or quietened by these.
 *
 * Each names the organisation it is about, because somebody in four of them read four emails with one subject, folded into one by their mail
 * program (31 December 2026). Neither goes where the check-ins hold nothing to report: a report of a year nobody answered in cannot be written.
 *
 * Their reply goes through the roads that exist: the one reading of every message is told what Groundwork wrote to them (theNewYearMessage
 * WaitingFor, read by AssistantService.whatAskIsWaitingOn), so "year-end report" is a report on request, and three priorities or a plan is
 * setting up check-ins by talking, whose first turn is told the same words, start day included.
 *
 * The dates and the words are kept here, as constants, as the other one-off messages to leads keep theirs (the follow-up after a report, who
 * has gone quiet, waiting on the people you invited).
 */

/** The days that are holidays where the product's organisations are, in this stretch: Christmas, Boxing Day as it is kept, and New Year's Day. */
export const THE_HOLIDAYS: ReadonlySet<string> = new Set(['2026-12-25', '2026-12-28', '2027-01-01']);
/** The offer goes on a working day in December 2026. */
export const THE_OFFER_GOES = { from: '2026-12-01', until: '2026-12-31' } as const;
/** The break, for the welcome back: from 20 December. */
export const THE_BREAK_BEGAN = '2026-12-20';
/** The welcome back goes on 5 January 2027, or on the next working day that week when the day's one routine message had already gone. */
export const THE_WELCOME_BACK_GOES = { from: '2027-01-05', until: '2027-01-08' } as const;
/** How long a reply is still read as an answer to one of these: until the end of January. */
const A_REPLY_IS_READ_UNTIL = '2027-01-31';

export const NEW_YEAR_SENDER = 'sendTheNewYearMessage';
export const NEW_YEAR_KIND = 'new-year';
export const theOffersKey = (userId: string) => `new-year.offer.${userId}`;
export const theWelcomeBacksKey = (userId: string) => `new-year.welcome-back.${userId}`;

/** A YYYY-MM-DD day that is Monday to Friday and not a holiday. */
export function isAWorkingDay(day: string): boolean {
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
  return weekday >= 1 && weekday <= 5 && !THE_HOLIDAYS.has(day);
}

/** The first working day of January of a year, as YYYY-MM-DD: 4 January in 2027, since the 1st is New Year's Day and the 2nd and 3rd are a weekend. */
export function theFirstWorkingDayOfJanuary(year: number): string {
  for (let d = 1; d <= 14; d += 1) {
    const day = `${year}-01-${String(d).padStart(2, '0')}`;
    if (d > 1 && isAWorkingDay(day)) return day;
  }
  return `${year}-01-04`;
}

/** The first working day of January 2027, the day the check-ins set up from the offer start. */
export const THE_FIRST_WORKING_DAY = theFirstWorkingDayOfJanuary(2027);

/** "Monday 4 January". */
export const aDaySaid = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

const hello = (firstName: string | null | undefined) => (firstName?.trim() ? `Hello ${firstName.trim()}.` : 'Hello.');

/** `paragraphs` is the message on WhatsApp; `byEmail` the same offer as its email, given the address a reply goes to and where the app is. */
export interface ANewYearMessage { paragraphs: string[]; byEmail: (replyTo: string | null, base: string) => AWrittenEmail }

/** The year the report is of. */
const THE_YEAR = THE_OFFER_GOES.from.slice(0, 4);
/** A reply already written, which reads as the words the offer asks for. */
const aReplyWritten = (to: string, as: string) => `mailto:${to}?subject=${encodeURIComponent('Year-end report')}&body=${encodeURIComponent(`Year-end report, as a ${as} file please.`)}`;

/** " at Halden", or nothing where the organisation has no name of its own yet. */
const at = (organisation: string | null | undefined) => (organisation?.trim() ? ` at ${organisation.trim()}` : '');

/** The offer (Y.3 and Y.4), word for word as a lead reads it. */
export function theYearEndOffer(firstName: string | null | undefined, organisation: string | null = null, startsOn: string = THE_FIRST_WORKING_DAY): ANewYearMessage {
  return {
    byEmail: (replyTo) => {
      const title = 'Your team’s year, in one report';
      const from = 'Made from what they told me in their check-ins.';
      return {
        subject: `Your team’s ${THE_YEAR}${at(organisation)}, in one report`,
        html: headline(firstName?.trim() ? `Hello ${firstName.trim()}` : 'Hello')
          + theYearsReport({
            year: THE_YEAR, title,
            line: replyTo ? `${from} Which one shall I send?` : `${from} Reply “year-end report” and say if you want it in Word, PDF or PowerPoint.`,
            choices: replyTo ? ['Word', 'PDF', 'PowerPoint'].map((words) => ({ words, url: aReplyWritten(replyTo, words) })) : [],
          })
          + say(t`${b('What matters most in January?', '#1A1916')}${A_NEW_LINE}Reply with your three priorities. Check-ins on them will start on ${aDaySaid(startsOn)}.`, 18),
      };
    },
    paragraphs: [
      `${hello(firstName)} As you close the year, I can write your year-end report from what your team${at(organisation)} said in their check-ins this year. Reply "year-end report" and I will send it to you as a Word, PDF or PowerPoint file.`,
      `I can also set up the new year for you. Reply with your three priorities for the first quarter, or send me your 2027 plan, and I will set up check-ins that start on ${aDaySaid(startsOn)}.`,
    ],
  };
}

/** What came in over the break, for one check-in. */
export interface WhatCameIn { label: string; answers: number; groundId?: string }

const aList = (xs: string[]) => (xs.length <= 1 ? xs[0] ?? '' : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const times = (n: number, one: string, many: string) => `${aNumberInWords(n)} ${n === 1 ? one : many}`;

/** The one step to set up the first quarter, said when they have not set it up. */
export const THE_FIRST_QUARTER_STEP = 'To set up your first quarter, reply with your three priorities for it, or send me your 2027 plan, and I will set up the check-ins.';

/** The welcome back (Y.5), word for word as a lead reads it. */
export function theWelcomeBack(firstName: string | null | undefined, cameIn: WhatCameIn[], people: number, needsTheStep: boolean, organisation: string | null = null): ANewYearMessage {
  const since = aDaySaid(THE_BREAK_BEGAN).replace(/^\S+ /, '');
  const total = cameIn.reduce((n, c) => n + c.answers, 0);
  const named = cameIn.slice(0, 3).map((c) => `${aNumberInWords(c.answers)} in "${c.label}"`);
  const others = cameIn.length - named.length;
  const where = cameIn.length > 1 ? ` That is ${aList(others > 0 ? [...named, `the rest in ${times(others, 'other check-in', 'other check-ins')}`] : named)}.` : cameIn.length === 1 ? ` They are all in "${cameIn[0].label}".` : '';
  const what = `Since ${since}, ${times(total, 'check-in was', 'check-ins were')} answered${at(organisation)}, by ${times(people, 'person', 'people')}.${where} Your board has what they said.`;
  return {
    byEmail: (_, base) => ({
      subject: `Welcome back. ${total} ${total === 1 ? 'check-in' : 'check-ins'} came in${at(organisation)} over the break`,
      html: headline(firstName?.trim() ? `Welcome back, ${firstName.trim()}` : 'Welcome back')
        + aNumber({ colour: 'blue', n: total, after: `${total === 1 ? 'check-in' : 'check-ins'} came in`, below: `From ${people} ${people === 1 ? 'person' : 'people'}, since ${since}.` }) + say('What they said is on your board.')
        + sayAll(needsTheStep && t`${b('What matters most from January to March?')} Reply with your three priorities, or send me your 2027 plan, and I’ll set up the check-ins.`)
        + (cameIn.length === 1 && cameIn[0].groundId ? button(`${base}/grounds/${cameIn[0].groundId}/board`, 'Open your board') : button(`${base}/grounds`, 'Open your boards')),
    }),
    paragraphs: [`${firstName?.trim() ? `Welcome back, ${firstName.trim()}.` : 'Welcome back.'} ${what}`, ...(needsTheStep ? [THE_FIRST_QUARTER_STEP] : [])],
  };
}

export const asOneText = (m: ANewYearMessage) => m.paragraphs.join('\n\n');

export interface TheNewYearDoors {
  prisma: any;
  email: { sendTheNewYearMessage: (to: string, mail: AWrittenEmail, replyTo?: string, sameAsOnWhatsApp?: boolean) => Promise<'sent' | 'held' | 'suppressed' | unknown> };
  whatsapp: {
    sendFor: (organizationId: string, phone: string, text: string, context: any) => Promise<{ sent?: boolean; error?: string | null } | any>;
    hasSaidStop?: (phone: string) => Promise<boolean>;
    isEnabled?: () => Promise<boolean>;
  };
  frontendUrl?: string;
}

/** Somebody these go to: an admin, or somebody who runs a check-in that is still going, in an organisation that is not paused. */
interface AReader { id: string; organizationId: string; organisation: string | null; email: string; firstName: string | null; phoneNumber: string | null; isAnAdmin: boolean; runs: { id: string; label: string; createdAt: Date; startsAt: Date | null }[]; joinedAt?: Date | null }

/** Whether the organisation is paused: its trial's weeks ran out, or its subscription was paused. */
async function itIsPaused(prisma: any, organizationId: string, now: Date): Promise<boolean> {
  const org: any = await Promise.resolve(prisma.organization?.findUnique?.({ where: { id: organizationId }, select: { subscriptionStatus: true } })).catch(() => null);
  if (org?.subscriptionStatus === PAUSED) return true;
  return (await whereThisOrganisationStands(prisma, organizationId, now).catch(() => ({ stands: 'not on a trial' }))).stands === 'paused';
}

/** Everybody these go to in the organisations this run is for, with the check-ins each runs. Never a team member who runs nothing. */
export async function theLeadsAndAdmins(prisma: any, now: Date): Promise<AReader[]> {
  const users: any[] = (await Promise.resolve(prisma.user.findMany({
    where: { deletedAt: null, isActive: true, ...inThisRunsOrganisation() },
    select: {
      id: true, organizationId: true, email: true, firstName: true, lastName: true, phoneNumber: true, role: true, createdAt: true, organization: { select: { name: true } },
      groundsInitiated: { where: { status: { notIn: A_GROUND_NO_MESSAGE_IS_ABOUT } }, select: { id: true, label: true, createdAt: true, startsAt: true, organizationId: true } },
    },
  })).catch(() => [])) ?? [];
  const paused = new Map<string, boolean>();
  const out: AReader[] = [];
  for (const u of users) {
    if (!u.email || !u.organizationId) continue;
    const runs = (u.groundsInitiated ?? []).filter((g: any) => !g.organizationId || g.organizationId === u.organizationId);
    const isAnAdmin = u.role === 'ADMIN';
    if (!isAnAdmin && !runs.length) continue;
    if (!paused.has(u.organizationId)) paused.set(u.organizationId, await itIsPaused(prisma, u.organizationId, now));
    if (paused.get(u.organizationId)) continue;
    out.push({ id: u.id, organizationId: u.organizationId, organisation: u.organization?.name && !isAMadeUpWorkspaceName(u.organization.name) ? u.organization.name : null, email: u.email, firstName: theNameTheyGave(u), phoneNumber: u.phoneNumber ?? null, isAnAdmin, runs, joinedAt: u.createdAt ? new Date(u.createdAt) : null });
  }
  return out;
}

/** Their WhatsApp number: the one on their roster entry, else the one on their sign-in. */
async function theirNumber(prisma: any, r: AReader): Promise<string | null> {
  const entry: any = await Promise.resolve(prisma.person?.findFirst?.({ where: { organizationId: r.organizationId, linkedUserId: r.id, active: true }, select: { phone: true } })).catch(() => null);
  return entry?.phone ?? r.phoneNumber ?? null;
}

/** What WhatsApp said that means "not today": the day's one went, or they said "Not now". The message waits for the next day. */
const NOT_TODAY_ON_WHATSAPP = new Set([NOT_TODAY, THEY_SAID_NOT_NOW, THEY_HAD_ONE_TODAY]);
const HELD_FOR_THE_NIGHT = QUIET_HOURS_HELD(new Date(0)).split(';')[0];

/**
 * ONE MESSAGE TO ONE PERSON, AS THEIR ROUTINE MESSAGE OF THE DAY. Nothing when the day's one has gone (it waits for the next day); on WhatsApp
 * where it can go there, otherwise by email; remembered once only when it went or is held for its hour. Returns what became of it.
 */
async function sendItAsTheirOneToday(deps: TheNewYearDoors, r: AReader, key: string, m: ANewYearMessage, now: Date, whatsAppIsOn: boolean): Promise<'sent' | 'waits'> {
  const { prisma } = deps;
  if (await hasBeenToldOnce(prisma, key)) return 'waits';
  if (await isAlreadyHeld(prisma, NEW_YEAR_SENDER, r.email)) return 'waits';
  const phone = await theirNumber(prisma, r);
  const had = await theirRoutineMessagesToday(prisma, { email: r.email, phone }, now);
  if (had.email + had.whatsapp >= 1) return 'waits';
  const words = asOneText(m);
  const stopped = phone && deps.whatsapp.hasSaidStop ? await deps.whatsapp.hasSaidStop(phone).catch(() => false) : false;
  let onWhatsApp = false;
  if (phone && whatsAppIsOn && !stopped) {
    const result: any = await Promise.resolve(deps.whatsapp.sendFor(r.organizationId, phone, words, { kind: NEW_YEAR_KIND })).catch(() => ({ sent: false }));
    if (NOT_TODAY_ON_WHATSAPP.has(String(result?.error ?? ''))) return 'waits';
    onWhatsApp = result?.sent !== false || String(result?.error ?? '').startsWith(HELD_FOR_THE_NIGHT);
  }
  const replyTo = await theAddressForHer(prisma, r.organizationId).catch(() => undefined);
  const went = await deps.email.sendTheNewYearMessage(r.email, m.byEmail(replyTo ?? null, (deps.frontendUrl ?? '').replace(/\/$/, '')), replyTo, onWhatsApp);
  const either = onWhatsApp || went === 'sent' || went === 'held';
  await nowToldOnce(prisma, key, (onWhatsApp ? 'sent' : went) as any, { sender: NEW_YEAR_SENDER, to: r.email });
  return either ? 'sent' : 'waits';
}

/** The organisation's own day, YYYY-MM-DD. */
async function theDayThere(prisma: any, organizationId: string, now: Date): Promise<string> {
  const zone = (await theOrganisationsZone(prisma, organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
  return theClockThere(now, zone).day;
}

/** WhatsApp is on: the product's WhatsApp works, and it is part of every plan (only-where-whatsapp-is-turned-on.ts). */
async function itIsOn(deps: TheNewYearDoors): Promise<boolean> {
  return !deps.whatsapp.isEnabled || (await deps.whatsapp.isEnabled().catch(() => false));
}

/** THE YEAR-END OFFER, swept each working morning in December after the lead's summary. */
export async function sendTheYearEndOffers(deps: TheNewYearDoors, now: Date = new Date()): Promise<{ sent: number }> {
  let sent = 0;
  for (const r of await theLeadsAndAdmins(deps.prisma, now)) {
    try {
      const day = await theDayThere(deps.prisma, r.organizationId, now);
      if (day < THE_OFFER_GOES.from || day > THE_OFFER_GOES.until || !isAWorkingDay(day)) continue;
      if (!(await whatCameIn(deps.prisma, r, `${THE_YEAR}-01-01`, now)).people) continue;
      if ((await sendItAsTheirOneToday(deps, r, theOffersKey(r.id), theYearEndOffer(r.firstName, r.organisation), now, await itIsOn(deps))) === 'sent') sent += 1;
    } catch { /* One person's message that could not go never stops the others. */ }
  }
  return { sent };
}

/**
 * What came in since a day, from the record: the check-ins somebody answered from then on, in the check-ins they run, or for an admin in
 * the organisation's. ANSWERED IS SOMETHING SAID, NOT A CHECK-IN CLOSED (the 21 December demo run): Tunde and Ngozi had sent their letters and
 * files that morning, their check-ins were still open, and Patience read "Nothing came in from your team over the break".
 */
export async function whatCameIn(prisma: any, r: Pick<AReader, 'id' | 'organizationId' | 'isAnAdmin'>, since: string, now: Date): Promise<{ cameIn: WhatCameIn[]; people: number }> {
  const rows: any[] = (await Promise.resolve(prisma.checkIn.findMany({
    where: {
      isSetup: false,
      turns: { some: { role: 'PERSON', createdAt: { gte: new Date(`${since}T00:00:00Z`), lte: now } } },
      ground: r.isAnAdmin ? { organizationId: r.organizationId } : { organizationId: r.organizationId, initiatorId: r.id },
    },
    select: { participantId: true, ground: { select: { id: true, label: true } } },
  })).catch(() => [])) ?? [];
  const byCheckIn = new Map<string, WhatCameIn>();
  for (const x of rows) {
    const id = x.ground?.id ?? 'unknown';
    const c = byCheckIn.get(id) ?? { label: String(x.ground?.label ?? 'a check-in'), answers: 0, ...(x.ground?.id ? { groundId: x.ground.id } : {}) };
    c.answers += 1;
    byCheckIn.set(id, c);
  }
  return { cameIn: [...byCheckIn.values()].sort((a, b) => b.answers - a.answers), people: new Set(rows.map((x) => x.participantId)).size };
}

/** Whether they set up their first quarter: a check-in of theirs made since the offer went, or one that starts in the new year. */
export function theySetUpTheirFirstQuarter(r: Pick<AReader, 'runs'>): boolean {
  return r.runs.some((g) => new Date(g.createdAt).toISOString().slice(0, 10) >= THE_OFFER_GOES.from || (!!g.startsAt && new Date(g.startsAt).toISOString().slice(0, 10) >= '2027-01-01'));
}

/**
 * Whether they were here before the break began, so there is something to welcome them back from (the 21 December demo run: Patience, added to
 * an office set up on 7 January, read "Welcome back, Patience. Since 20 December, two check-ins were answered", unasked, about a break the
 * office was never in). Somebody whose sign-in was made on or after the break began is not welcomed back.
 */
export const wasHereBeforeTheBreak = (r: Pick<AReader, 'joinedAt'>): boolean => !r.joinedAt || r.joinedAt.toISOString().slice(0, 10) < THE_BREAK_BEGAN;

/** THE WELCOME BACK, on 5 January, or the next working day that week when the day's one had gone. */
export async function sendTheWelcomeBacks(deps: TheNewYearDoors, now: Date = new Date()): Promise<{ sent: number }> {
  let sent = 0;
  for (const r of await theLeadsAndAdmins(deps.prisma, now)) {
    if (!wasHereBeforeTheBreak(r)) continue;
    try {
      const day = await theDayThere(deps.prisma, r.organizationId, now);
      if (day < THE_WELCOME_BACK_GOES.from || day > THE_WELCOME_BACK_GOES.until || !isAWorkingDay(day)) continue;
      const { cameIn, people } = await whatCameIn(deps.prisma, r, THE_BREAK_BEGAN, now);
      if (!people) continue;
      const m = theWelcomeBack(r.firstName, cameIn, people, !theySetUpTheirFirstQuarter(r), r.organisation);
      if ((await sendItAsTheirOneToday(deps, r, theWelcomeBacksKey(r.id), m, now, await itIsOn(deps))) === 'sent') sent += 1;
    } catch { /* One person's message that could not go never stops the others. */ }
  }
  return { sent };
}

/** Both, as the one morning job: each says nothing outside its own days. */
export async function sendTheNewYearMessages(deps: TheNewYearDoors, now: Date = new Date()): Promise<{ sent: number }> {
  const a = await sendTheYearEndOffers(deps, now);
  const b = await sendTheWelcomeBacks(deps, now);
  return { sent: a.sent + b.sent };
}

/**
 * WHAT GROUNDWORK WROTE TO THEM THAT THEIR REPLY MAY ANSWER: the offer or the welcome back, whichever went last, until the end of January.
 * The one reading is given it, so "year-end report" is read as asking for that report and three priorities as setting up check-ins, and the
 * set-up's first turn is given it as what Groundwork had said, so the start day it offered is known. Null when neither went to them.
 */
export async function theNewYearMessageWaitingFor(prisma: any, userId: string | null | undefined, now: Date = new Date()): Promise<{ at: Date; said: string; asked: string } | null> {
  if (!userId || now.toISOString().slice(0, 10) > A_REPLY_IS_READ_UNTIL) return null;
  const told = async (key: string) => ((await hasBeenToldOnce(prisma, key).catch(() => false)) ? await whenItWasTold(prisma, key) : null);
  const [offer, back] = await Promise.all([told(theOffersKey(userId)), told(theWelcomeBacksKey(userId))]);
  if (!offer && !back) return null;
  const user: any = await Promise.resolve(prisma.user?.findUnique?.({ where: { id: userId }, select: { firstName: true, lastName: true, email: true, organization: { select: { name: true } } } })).catch(() => null);
  const at = user?.organization?.name && !isAMadeUpWorkspaceName(user.organization.name) ? user.organization.name : null;
  if (back && (!offer || back.getTime() >= offer.getTime())) return { at: back, said: THE_FIRST_QUARTER_STEP, asked: 'It asked for their three priorities for the first quarter, or their 2027 plan, to set up check-ins for it.' };
  return {
    at: offer as Date,
    said: asOneText(theYearEndOffer(user ? theNameTheyGave(user) : null, at)),
    asked: `It offered to write their year-end report if they reply "year-end report", and asked for their three priorities for the first quarter, or their 2027 plan, to set up check-ins that start on ${aDaySaid(THE_FIRST_WORKING_DAY)}.`,
  };
}
