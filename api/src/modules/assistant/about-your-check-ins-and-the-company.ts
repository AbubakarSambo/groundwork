import { whenItWas } from '../../common/a-date-reads-the-same-everywhere';
import { NotReachedNow } from './a-reply-is-a-payload-not-a-string';
import { theOrganisationsZone, THE_PRODUCTS_OWN_ZONE } from '../../common/the-organisations-own-day';
import { A_GROUND_IS_OVER, A_GROUND_HAS_STOPPED, A_GROUND_IS_HELD, howACheckInStands } from '../grounds/a-ground-that-has-ended';
import { theHourACheckInOpens, THE_TIME_IT_OPENS } from '../grounds/the-check-ins-own-schedule';
import { theCheckInsHeldForASeat } from '../participants/held-for-a-seat';
import { theBriefAsTheLeadReadsIt, theirOwnFirstNameAsYour } from '../grounds/what-a-participant-is-told-about-this';
import { isEvaluationCheckIn } from '../reports/is-this-an-evaluation-check-in';
import { whoCanReadWhatYouSay, groundsAViewerMayList } from '../grounds/who-may-read-this-check-in';
import { whatSomeoneWhoDoesNotRunItReads } from '../grounds/what-someone-who-does-not-run-it-reads';
import { readTheCompanyPage, NOT_YOUR_COMPANY } from '../grounds/company.service';
import { DirectionService } from '../direction/direction.service';
import { keptInTheApp, mayBeRead } from './a-check-in-kept-in-the-app-is-not-read-on-whatsapp';
import { WHO_SHOULD_I_INVITE } from './the-people-page-by-asking';

/**
 * THE QUESTIONS ASK ITSELF SUGGESTS (requests 179 and 180 item 1, 7 October 2026).
 *
 * "When is my next check-in?", "What is my check-in for, and who reads it?", "What are the company's priorities right now?",
 * "Is the strategy moving?" and "Ask for leave, or to spend money." were all offered by Ask and all answered "I cannot answer that one yet."
 * Each answer below reads only what the person may already read: their own check-ins that have not ended and that they are not held a seat
 * for, and the company page exactly as it serves them (a guest is refused it, and a reading that rests on a check-in they may not open is
 * left out by the page itself). Nothing is written.
 */

/** The names of the check-ins as a list in a sentence: "A", "A and B", "A, B and C". */
const inWords = (names: string[]) => (names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

async function theirCheckIns(prisma: any, organizationId: string, userId: string) {
  /* On WhatsApp, never a check-in its lead keeps in the app (decision 82, item 7): Ask now reads this with every question (Halden round 3, group 5). */
  const kept = await keptInTheApp(prisma, organizationId).catch(() => new Set<string>(['*']));
  const grounds: any[] = await prisma.ground.findMany({
    /* The one she runs is hers from the moment it is set up, waiting for an admin included, and said with how it stands (D-177); somebody named in it reads it only once it is accepted, as before. */
    where: { organizationId, status: { notIn: A_GROUND_IS_OVER as any }, OR: [{ initiatorId: userId }, { participants: { some: { userId } }, status: { not: 'AWAITING_APPROVAL' } }] },
    select: { id: true, label: true, status: true, initiatorId: true, brief: true, toldToParticipants: true, cadence: true, cadenceAnchorDay: true, ...THE_TIME_IT_OPENS, subjectsToCover: true, scenario: true, peersVisibleToEachOther: true, createdAt: true, organization: { select: { name: true } }, initiator: { select: { firstName: true } } },
    orderBy: { createdAt: 'asc' },
  }).catch(() => []);
  const held = await theCheckInsHeldForASeat(prisma, grounds.map((g) => g.id), userId).catch(() => new Set<string>());
  /* Held for a seat keeps their place and their own words (decision 110, B3), so they are named, as being in it with no seat yet. Held for the organisation's approval is left out whole, as before. */
  const noSeat: Set<string> = new Set(
    held.size
      ? ((await prisma.groundParticipant?.findMany?.({ where: { userId, awaitingSeat: true, groundId: { in: [...held] } }, select: { groundId: true } })?.catch?.(() => [])) ?? []).map((r: any) => r.groundId)
      : [],
  );
  return grounds.filter((g) => mayBeRead(kept, g.id) && (!held.has(g.id) || noSeat.has(g.id))).map((g) => ({ ...g, noSeatYet: noSeat.has(g.id) }));
}

/** Said of a check-in the person is in but holds no seat for yet. No part of the check-in itself is told. */
export const noSeatYetSays = (label: string) =>
  `You are in "${label}", but there is no seat for you on the plan yet, so you cannot answer a new check-in. What you have already said is still yours, and you will get your invitation as soon as there is a seat.`;

/**
 * WHEN A CHECK-IN OPENS, SAID THE WAY THE CHECK-IN ITSELF SAYS IT (channel test, 20 November 2026, W27): "today at 8am", "tomorrow at 8am",
 * "on Friday 27 November at 8am", in the organisation's own day. Ask said "opens on 26 November 2026" while the check-in said "opens on
 * Friday 27 November at 12am" for the same session: Ask counted the day in another zone and gave no hour. The screen's sentence is the owner
 * (client/src/lib/what-the-end-of-a-check-in-can-say.ts, theNextOne); this says the same.
 *
 * THE HOUR ONLY WHERE THE CHECK-IN HAS ONE (20-day test, day 01, retest 7). Brian in Nairobi read "your own check-in opens tomorrow at 3am"
 * for a one-time check-in set for Thursday 14 January: it was stored as the start of that day in UTC, and a one-time check-in has no set
 * hour (theHourACheckInOpens). The hour is said only when the schedule sets one; otherwise the day alone, "tomorrow".
 */
export function whenItOpensSaid(opens: Date, now: Date, zone: string, hasASetHour = true): string {
  const at = hasASetHour ? ` at ${whenItWas(opens, 'hourOfDay', zone).replace(/\s/g, '').replace(':00', '').toLowerCase()}` : '';
  const day = (d: Date) => whenItWas(d, 'day', zone);
  if (day(opens) === day(now)) return `today${at}`;
  if (day(opens) === day(new Date(now.getTime() + 86_400_000))) return `tomorrow${at}`;
  return `on ${whenItWas(opens, 'weekdayAndDay', zone)}${at}`;
}

/**
 * WHAT WAITS FOR HER AS AN ADMIN (D-382M). Efua, an admin, read "You have no check-in waiting for you right now" by email while two check-ins
 * waited for her to accept them, which her WhatsApp had told her ten minutes before. They are said with what waits for her.
 *
 * AND CHECK-INS NOBODY HAS BEEN INVITED TO YET (the 21 December demo run, F4.D1). Patience, the office's admin, said "Hi" while both of its
 * check-ins had nobody invited to them, and was not asked who to invite until she asked. Read from the same rows the check-in reads (still in,
 * not whoever runs it, invited or joined), and said with the one question that asks who to invite. Only check-ins she may list are read, so an
 * evaluation check-in she was not given is never named.
 */
async function waitingForYouToAccept(prisma: any, organizationId: string, userId: string): Promise<string | null> {
  const m = await Promise.resolve(prisma.organizationMembership?.findUnique?.({ where: { userId_organizationId: { userId, organizationId } }, select: { role: true } })).catch(() => null);
  if (m?.role !== 'ADMIN') return null;
  const quoted = (xs: any[]) => xs.map((g) => `"${String(g.label ?? '').trim()}"`).filter((n) => n !== '""');
  const inWords = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0]);
  const rows: any[] = (await Promise.resolve(prisma.ground?.findMany?.({ where: { organizationId, status: 'AWAITING_APPROVAL' }, select: { label: true, status: true }, orderBy: { createdAt: 'asc' }, take: 10 })).catch(() => [])) ?? [];
  const names = quoted(rows.filter((g) => g.status === 'AWAITING_APPROVAL'));
  /* Only the check-ins an admin may list (groundsAViewerMayList): a performance plan she was not given is never named to her, empty or not. */
  const empty = quoted((await Promise.resolve(prisma.ground?.findMany?.({
    where: {
      ...groundsAViewerMayList(userId, { userId, role: 'ADMIN', organizationId }, organizationId), status: { notIn: [...A_GROUND_IS_OVER, ...A_GROUND_HAS_STOPPED, ...A_GROUND_IS_HELD, 'AWAITING_APPROVAL', 'AWAITING_LEAD'] },
      participants: { none: { leftAt: null, managingOnly: false, partyType: { not: 'INITIATOR' }, OR: [{ invitedAt: { not: null } }, { userId: { not: null } }] } },
    },
    select: { label: true }, orderBy: { createdAt: 'asc' }, take: 10,
  })).catch(() => [])) ?? []);
  const lines = [
    names.length === 1 ? `The check-in ${names[0]} is waiting for you to accept it, as an admin. Nobody in it is asked anything until you do.`
      : names.length ? `${names.length} check-ins are waiting for you to accept them, as an admin: ${inWords(names)}. Nobody in them is asked anything until you do.` : '',
    empty.length ? `Nobody has been invited to ${inWords(empty)} yet, so nobody is asked anything in ${empty.length === 1 ? 'it' : 'them'}. ${WHO_SHOULD_I_INVITE}` : '',
  ].filter(Boolean);
  return lines.length ? lines.join('\n') : null;
}

export async function whenIsMyNextCheckIn(prisma: any, organizationId: string, userId: string | null, now = new Date(), asked?: string | null): Promise<string> {
  if (!userId) return 'You have no check-in waiting for you right now. When one is coming up for you, I will tell you when it opens.';
  const toAccept = await waitingForYouToAccept(prisma, organizationId, userId).catch(() => null);
  const said = await whenIsMyNextCheckInOfMyOwn(prisma, organizationId, userId, now, asked, !!toAccept);
  return [said, toAccept].filter(Boolean).join('\n');
}

async function whenIsMyNextCheckInOfMyOwn(prisma: any, organizationId: string, userId: string, now: Date, asked: string | null | undefined, somethingElseWaits: boolean): Promise<string> {
  const none = somethingElseWaits
    ? 'You have no check-in of your own to answer right now.'
    : 'You have no check-in waiting for you right now. When one is coming up for you, I will tell you when it opens.';
  const all = await theirCheckIns(prisma, organizationId, userId);
  /* The one they named, where they named one of theirs: "When does D2W2 VAT returns first ask the team?" was answered with three other check-ins (D-357M). */
  const question = String(asked ?? '').toLowerCase();
  const named = question ? all.filter((g: any) => g.label && question.includes(String(g.label).toLowerCase())) : [];
  const everyOne = named.length ? named : all;
  const noSeat = everyOne.filter((g: any) => g.noSeatYet);
  const mine = everyOne.filter((g: any) => !g.noSeatYet);
  if (!mine.length) return noSeat.length ? noSeat.slice(0, 3).map((g: any) => noSeatYetSays(g.label)).join('\n') : none;
  /* A check-in that waits for an admin or for its lead asks nobody anything, whatever sessions it holds: its own state says so, never its
     session rows (retest 25, D-11-R25-04: Sipho read that D2 Payables daily "is open for the people in it now" while it waited for
     Thandiwe's approval). */
  const waits = (g: any) => g.status === 'AWAITING_APPROVAL' || g.status === 'AWAITING_LEAD';
  const rows: any[] = await prisma.checkIn.findMany({
    where: {
      groundId: { in: mine.filter((g) => !waits(g)).map((g) => g.id) }, status: { in: ['NOT_STARTED', 'IN_PROGRESS'] }, isSetup: false,
      participant: { userId, managingOnly: false },
    },
    select: { groundId: true, status: true, availableFrom: true, sessionNumber: true },
    orderBy: [{ availableFrom: 'asc' }, { sessionNumber: 'asc' }],
  }).catch(() => []);
  /* A check-in they run and answer no session of themselves: when it next asks the people in it (D-243M: Kwabena's "when is the first session of
     D2X2 Payroll filings?" read "You have no check-in waiting for you right now"). */
  const theirOwn = new Set(rows.map((r) => r.groundId));
  const runs = mine.filter((g: any) => g.initiatorId === userId && !theirOwn.has(g.id));
  const forTheTeam: any[] = runs.length ? await Promise.resolve(prisma.checkIn.findMany({
    where: { groundId: { in: runs.map((g: any) => g.id) }, status: { in: ['NOT_STARTED', 'IN_PROGRESS'] }, isSetup: false },
    select: { groundId: true, status: true, availableFrom: true },
    orderBy: [{ availableFrom: 'asc' }],
  })).catch(() => []) ?? [] : [];
  if (!rows.length && !runs.length) return noSeat.length ? noSeat.slice(0, 3).map((g: any) => noSeatYetSays(g.label)).join('\n') : none;
  const label = (id: string) => mine.find((g) => g.id === id)?.label ?? 'your check-in';
  /* The organisation's own day, whichever door asked (WhatsApp has no signed-in request to set it). */
  const zone = (await theOrganisationsZone(prisma, organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
  const teamLines = runs.flatMap((g: any) => {
    const next = forTheTeam.find((r) => r.groundId === g.id);
    /* Said with how it stands, never left out: waiting for his own confirm, D2W2 VAT returns was not named at all (D-357M). */
    if (g.status === 'AWAITING_LEAD') return [`The check-in "${g.label}", which you run, has not asked anybody anything yet. It is waiting for you to confirm it. When you confirm it, the people in it get their invitations and can answer.`];
    if (g.status === 'AWAITING_APPROVAL') return [`The check-in "${g.label}", which you run, has not asked anybody anything yet. It is waiting for an admin to accept it. When an admin accepts it, the people in it get their invitations and can answer.`];
    if (!next) return [`The check-in "${g.label}", which you run, has not asked anybody anything yet.`];
    const opens = next.availableFrom ? new Date(next.availableFrom) : null;
    if (next.status === 'IN_PROGRESS' || !opens || opens.getTime() <= now.getTime()) return [`The check-in "${g.label}", which you run, is open for the people in it now.`];
    return [`The check-in "${g.label}", which you run, next asks the people in it ${whenItOpensSaid(opens, now, zone, theHourACheckInOpens(String(g.cadence ?? '')) != null)}.`];
  });
  /*
   * ONE COUNT OF WHAT IS WAITING (D-358M). Mercy read three "waiting for you now" and "There are 3 more after those" by email (six), and "You
   * have 5 check-ins waiting for you right now" on WhatsApp: one of the three more opened on Monday. The count is of the sessions open to her
   * now, the started one first; each one still to open is said after them, with when it opens.
   */
  const isOpen = (r: any) => r.status === 'IN_PROGRESS' || !r.availableFrom || new Date(r.availableFrom).getTime() <= now.getTime();
  const waitingNow = [...rows.filter((r) => r.status === 'IN_PROGRESS'), ...rows.filter((r) => r.status !== 'IN_PROGRESS' && isOpen(r))];
  const later = rows.filter((r) => !isOpen(r));
  const lines: string[] = waitingNow.length > 1 ? [`You have ${waitingNow.length} check-ins waiting for you now.`] : [];
  lines.push(...waitingNow.slice(0, 3).map((r) => (r.status === 'IN_PROGRESS' ? `You have started your check-in in "${label(r.groundId)}", and you can carry on with it now.` : `Your check-in in "${label(r.groundId)}" is waiting for you now.`)));
  if (waitingNow.length > 3) lines.push(`The other ${waitingNow.length - 3 === 1 ? 'one is' : `${waitingNow.length - 3} are`} waiting for you now too.`);
  for (const r of later.slice(0, 3)) {
    const cadence = String(mine.find((g) => g.id === r.groundId)?.cadence ?? '');
    lines.push(`Your next check-in in "${label(r.groundId)}" opens ${whenItOpensSaid(new Date(r.availableFrom), now, zone, theHourACheckInOpens(cadence) != null)}.`);
  }
  lines.push(...teamLines.slice(0, 3));
  for (const g of noSeat.slice(0, 3)) lines.push(noSeatYetSays((g as any).label));
  return lines.join('\n');
}

/**
 * WHAT A CHECK-IN IS FOR, WITH WHAT THE TEAM IS AIMING FOR NOW (release test, 22 November evening, bug 28). Amani read the check-in's
 * description and not the waitlist goal her lead had set. `theTeamsGoals` gives the team's goals as this person's own board serves
 * them (BoardService.get, as them), so Ask names what their board shows and nothing it does not.
 *
 * WRITTEN AS AN ANSWER TO WHAT THEY ASKED (channels month, run 12, R12-11). Juma asked "What do I need to answer every Monday?" and read a
 * fixed block: "This is what "Monday check-in" is for. This is a Monday check-in on your weekly work.", then who reads his report, which
 * he had not asked and the standards keep out of messages. The model now answers his question from what is on record about his check-ins
 * (how often it asks, what it is for, what it asks about, the team's goal), short, in the language he wrote in. Who reads what is unchanged;
 * it is said only when they ask it. Where the model is not reached, the facts are said plainly, once each.
 */
export const WHAT_A_CHECK_IN_IS_FOR_PROMPT = `Somebody asked Groundwork, their work assistant, about the check-ins they are in. Below is their question and what is on record about every check-in they run or are in, the newest first: who runs it, when it was set up, when they were added, when it next asks them, how often it asks them, what it is for, what it asks about, the team's goal now, and who reads what they say in it.

Answer their question from that alone, in two or three short, plain sentences, speaking to them as "you". When they ask what they will be asked, say what it asks about and when, in everyday words ("Every Monday I will ask you what you finished last week, what you are working on and where you need help."). Say each thing once, and never repeat the check-in's name as a sentence of its own. Say who reads what they say only when their question asks who reads it. Never add anything that is not below. Write in the language their question is written in.`;

const WHAT_A_CHECK_IN_IS_FOR_SCHEMA = {
  name: 'what_a_check_in_is_for',
  description: 'The answer to their question about their check-ins.',
  input_schema: { type: 'object' as const, properties: { answer: { type: 'string', description: 'What they read, in short plain sentences.' } }, required: ['answer'] },
};

type AnEngine = { extract?: (p: string, h: { role: 'user' | 'assistant'; content: string }[], t: any, o?: any) => Promise<any> } | null | undefined;

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** How often a check-in asks, as people say it: "every Monday", "every other Monday", "every day". */
function howOftenItAsks(g: { cadence?: string | null; cadenceAnchorDay?: number | null }): string | null {
  const day = typeof g.cadenceAnchorDay === 'number' && g.cadenceAnchorDay >= 0 && g.cadenceAnchorDay <= 6 ? DAY_NAMES[g.cadenceAnchorDay] : null;
  if (g.cadence === 'DAILY') return 'every day';
  if (g.cadence === 'WEEKLY') return day ? `every ${day}` : 'every week';
  if (g.cadence === 'FORTNIGHTLY') return day ? `every other ${day}` : 'every two weeks';
  if (g.cadence === 'MONTHLY') return 'every month';
  return null;
}

/**
 * EVERY CHECK-IN THEY RUN OR ARE IN, NEWEST FIRST, FOR THE MODEL TO JUDGE (20-day run, D-09-R6-01). Wambui asked on WhatsApp "is there a new
 * check-in Amani added me to tonight?" and read "Amani runs two check-ins here": the model was given her three oldest check-ins and a count
 * of the rest, so the one set up 35 minutes before, R6-09 Hold-ups, never reached it, nor did when any of them was set up, when she was
 * added or when it next asks her. Now it is given every one, newest first, each with those facts, and it judges what the question asks.
 * Where the model is not reached, the three newest are said and the rest counted.
 */
export async function whatMyCheckInIsFor(prisma: any, organizationId: string, userId: string | null, theTeamsGoals?: (groundId: string) => Promise<string[]>, asked?: { question: string; engine: AnEngine }, now = new Date()): Promise<string> {
  const none = 'You are not in a check-in that is still running, so there is nothing to say about what one is for.';
  if (!userId) return none;
  const mine = (await theirCheckIns(prisma, organizationId, userId)).reverse();
  if (!mine.length) return none;
  /* "Zawadi's first weeks" is "your first weeks" to Zawadi here too, as on her check-in page (6ae83da4): only the possessive of her own first name. */
  const meHere: { firstName?: string | null; lastName?: string | null } | null = (await prisma.user?.findUnique?.({ where: { id: userId }, select: { firstName: true, lastName: true } })?.catch?.(() => null)) ?? null;
  const myFirstName: string | null = meHere?.firstName ?? null;
  const zone = (await theOrganisationsZone(prisma, organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
  const ids = mine.map((g: any) => g.id);
  /* When they were added to each, and their own next session in each, read once for all of them. */
  const added: any[] = (await Promise.resolve(prisma.groundParticipant?.findMany?.({ where: { userId, groundId: { in: ids } }, select: { groundId: true, createdAt: true } })).catch(() => [])) ?? [];
  const sessions: any[] = (await Promise.resolve(prisma.checkIn?.findMany?.({
    where: { groundId: { in: ids }, status: { in: ['NOT_STARTED', 'IN_PROGRESS'] }, isSetup: false, participant: { userId, managingOnly: false } },
    select: { groundId: true, status: true, availableFrom: true },
    orderBy: [{ availableFrom: 'asc' }],
  })).catch(() => [])) ?? [];
  const when = (d: any) => (d ? `${whenItWas(d, 'weekdayAndDay', zone)} at ${whenItWas(d, 'hourOfDay', zone).replace(/\s/g, '').toLowerCase()}` : null);
  /* The team's goals come from each board as they are served, which is a whole board read, so only the three newest are read. */
  const goals = new Map<string, string[]>();
  for (const g of mine.slice(0, 3)) if (!g.noSeatYet && theTeamsGoals) goals.set(g.id, await theTeamsGoals(g.id).catch(() => [] as string[]));
  const each = mine.map((g: any) => {
    if (g.noSeatYet) return { said: noSeatYetSays(g.label), facts: noSeatYetSays(g.label) };
    const runsIt = g.initiatorId === userId;
    const leads = (g.initiator?.firstName ?? '').trim();
    /* What the lead wrote is the lead's; a person taking part is told what the product wrote for them, the one rule every route serves. */
    const forWhat = ((runsIt ? theBriefAsTheLeadReadsIt(g.brief) : theirOwnFirstNameAsYour(whatSomeoneWhoDoesNotRunItReads(g, meHere), myFirstName)) ?? '').trim().replace(/[.!?]*$/, '.');
    const often = howOftenItAsks(g);
    const asks = (Array.isArray(g.subjectsToCover) ? g.subjectsToCover : []).map((x: any) => String(x?.ask ?? '').trim()).filter(Boolean);
    const aims = (goals.get(g.id) ?? []).map((n) => String(n ?? '').trim().replace(/[.!?\s]*$/, '.')).filter((n) => n.length > 1);
    const aimingFor = aims.length ? ` ${aims.length === 1 ? 'The team’s goal now, as your board shows it, is this.' : 'The team’s goals now, as your board shows them, are these.'} ${aims.join(' ')}` : '';
    const said = `${often ? `"${g.label}" asks you ${often}.` : `You are in "${g.label}".`}${forWhat.length > 1 ? ` ${forWhat}` : ''}${aimingFor}`;
    const setUp = when(g.createdAt);
    const addedOn = when(added.find((a) => a.groundId === g.id)?.createdAt);
    const next = sessions.find((r) => r.groundId === g.id);
    const opensAt = next?.availableFrom ? new Date(next.availableFrom) : null;
    const nextSaid = !next ? null
      : next.status === 'IN_PROGRESS' ? 'They have started their check-in in it and can carry on now.'
        : !opensAt || opensAt.getTime() <= now.getTime() ? 'Their check-in in it is waiting for them now.'
          : `Their next check-in in it opens ${whenItOpensSaid(opensAt, now, zone, theHourACheckInOpens(String(g.cadence ?? '')) != null)}.`;
    const facts = [
      `Check-in "${g.label}"${runsIt ? ', which they run' : leads ? `, run by ${leads}` : ''}${howACheckInStands(g.status)}.`,
      setUp ? `It was set up on ${setUp}.` : null,
      addedOn && !runsIt ? `They were added to it on ${addedOn}.` : null,
      nextSaid,
      often ? `It asks them ${often}.` : null,
      forWhat.length > 1 ? `What it is for, as they are told it: ${forWhat}` : null,
      asks.length ? `What it asks everybody about: ${asks.join(' ')}` : null,
      aims.length ? `The team's goal now, as their board shows it: ${aims.join(' ')}` : null,
      runsIt ? 'Who reads it: they run it, so they read its report.' : `Who reads what they say: ${whoCanReadWhatYouSay(g, leads)}${!g.scenario || isEvaluationCheckIn(g.scenario) ? '' : ' Admins can read its board and reports.'}`,
    ].filter(Boolean).join('\n');
    return { said, facts };
  });
  if (asked?.question && typeof asked.engine?.extract === 'function') {
    const content = [`Their question: ${asked.question.slice(0, 600)}`, `It is now ${when(now)}. Every check-in they run or are in follows, the newest first.`, ...each.map((e) => e.facts)].join('\n\n');
    const out: any = await asked.engine.extract(WHAT_A_CHECK_IN_IS_FOR_PROMPT, [{ role: 'user', content }], WHAT_A_CHECK_IN_IS_FOR_SCHEMA, { fast: true }).catch(() => null);
    const answer = typeof out?.answer === 'string' ? out.answer.trim() : '';
    if (answer) return answer;
  }
  const more = mine.length > 3 ? `You are in ${mine.length - 3} more, and I can tell you about any of them if you name it.` : null;
  return [...each.slice(0, 3).map((e) => e.said), ...(more ? [more] : [])].join('\n');
}

export async function theCompanysPriorities(prisma: any, grounds: any, reader: { userId: string | null; email?: string; organizationId: string; role: string }): Promise<string> {
  if (!reader.userId) return 'I need your sign-in to say what the company is working on.';
  let page: any;
  try { page = await readTheCompanyPage(prisma, grounds, { userId: reader.userId, email: reader.email ?? '', organizationId: reader.organizationId, role: reader.role }); }
  catch (err: any) { if (err?.status === 403) return NOT_YOUR_COMPANY; throw new NotReachedNow('The Desk'); }
  const priorities: any[] = page.priorities ?? [];
  if (!priorities.length) return 'The company has not set any priorities here yet. When it does, they will be on the Desk and I will tell you them.';
  const lines = priorities.map((p) => `${p.number}. ${p.title}${p.owner ? `, owned by ${p.owner}` : ''}`);
  return [page.strategy?.says ? `${page.strategy.says}` : null, `The company's priorities right now are:`, ...lines].filter(Boolean).join('\n');
}

export async function isTheStrategyMoving(prisma: any, grounds: any, reader: { userId: string | null; email?: string; organizationId: string; role: string }): Promise<string> {
  if (!reader.userId) return 'I need your sign-in to say how the strategy is moving.';
  let page: any;
  try { page = await readTheCompanyPage(prisma, grounds, { userId: reader.userId, email: reader.email ?? '', organizationId: reader.organizationId, role: reader.role }); }
  catch (err: any) { if (err?.status === 403) return NOT_YOUR_COMPANY; throw new NotReachedNow('The Desk'); }
  /* Where the company has set a direction, where it stands comes first: who has agreed what it means for their team, and who is still
     asked (D-07-R7-01: "Where are we with the direction, who has agreed, who am I waiting on?" was told only that two priorities stalled). */
  const direction = await whereTheDirectionStands(prisma, reader);
  const priorities: any[] = page.priorities ?? [];
  if (!priorities.length) return direction ?? 'The company has not set any priorities here yet, so there is no strategy to say anything about.';
  const read = priorities.filter((p) => p.reading?.says);
  if (!read.length) {
    return [direction, `Nothing you can read says yet how ${inWords(priorities.map((p) => `"${p.title}"`))} ${priorities.length === 1 ? 'is' : 'are'} moving. The Desk shows each priority as soon as there is something you may read about it.`].filter(Boolean).join('\n');
  }
  const lines = read.map((p) => `Priority ${p.number}, "${p.title}". ${String(p.reading.says).trim()}`);
  const notReaching = (page.notReaching ?? []).length;
  if (notReaching) lines.push(`The Desk also shows ${notReaching === 1 ? 'one place' : `${notReaching} places`} where the strategy is not reaching the work.`);
  return [direction, ...lines].filter(Boolean).join('\n');
}

/**
 * THE COMPANY DIRECTION AS THIS READER MAY READ IT, AND WHERE IT STANDS: the one reading of the direction for Ask (D-07-R11, D-07-R10-05).
 * Read from its owner (DirectionService.read, the Direction page's own read for this reader's role): what was set and what changed, what it
 * means for each one asked and whether they have agreed, the reader's own manager from People, and the count. Ask's answer about the
 * strategy and its answer from the documents (theDirectionTheyMayRead) both read this, so Johan is told who his manager is in either.
 * Null where there is no direction, or Release 6 is off.
 */
export async function whereTheDirectionStands(prisma: any, reader: { userId: string | null; organizationId: string; role: string }): Promise<string | null> {
  if (!reader.userId) return null;
  const page: any = await new DirectionService(prisma).read({ userId: reader.userId, organizationId: reader.organizationId, role: reader.role } as any).catch(() => null);
  const d = page?.direction;
  if (!d) return null;
  const teams: any[] = d.teams ?? [];
  const who = (t: any) => (t.youLeadIt ? 'you' : String(t.lead ?? '').trim() || 'its lead');
  const lines = [`The company direction was set on ${d.setOn}${d.setByYou ? ' by you' : d.setBy ? ` by ${d.setBy}` : ''}.`];
  for (const p of d.now ?? []) lines.push(`${p.title}. ${p.says}`);
  for (const p of d.whatChanged ?? []) lines.push(`${p.label} ${p.says}`);
  const forWhat = (t: any) => (t.for === 'person' ? (t.youLeadIt ? 'you' : 'them') : t.title);
  const written = (t: any) => (t.written ? `, written as “${String(t.says).trim().replace(/[.]+$/, '')}”` : '');
  for (const t of teams.filter((x) => x.approved)) lines.push(`${who(t) === 'you' ? 'You have' : `${who(t)} has`} agreed what it means for ${forWhat(t)}${written(t)}.`);
  for (const t of teams.filter((x) => !x.approved)) lines.push(`What it means for ${forWhat(t)}${written(t)}${t.written ? ',' : ''} is still waiting for ${who(t)} to agree to it${t.youLeadIt ? ', on the Direction page or by telling me' : ''}.`);
  /* Who the reader reports to, from People, so "has my boss signed it off" is answered from the record (D-07-R10-05). */
  const boss = d.yourManager;
  if (boss?.name) lines.push(`${boss.name} is your manager. ${!boss.mustAgree ? `${boss.name} is not one of the people asked to agree to the direction.` : boss.agreed ? `${boss.name} has agreed what it means for them.` : `${boss.name} has not agreed yet.`}`);
  else if (boss === null && !d.setByYou) lines.push('Nobody is set as your manager on the People page.');
  /* The count is said from the same list as the lines above (D-07-05), so the two never disagree. */
  if (d.realignedSays) lines.push(String(d.realignedSays).replace(/^(?:Not yet|Yes)\.\s*/, '').replace(/^./, (c: string) => c.toUpperCase()));
  /* Nobody has said who must agree: the person who may say it is asked (Hafsah, 19 December). */
  if (d.whoMustAgreeAsks) lines.push(d.whoMustAgreeAsks);
  return lines.join('\n');
}

/** "Ask for leave" and "Ask to spend money" with nothing said yet: what to say, for what is switched on. */
export const THE_REQUEST_STARTERS = /^\s*ask\s+(?:for\s+leave|to\s+spend(?:\s+money)?)(?:\s*,?\s+or\s+(?:for\s+leave|to\s+spend(?:\s+money)?))?\s*[.?!]?\s*$/i;

export function howToAskForLeaveOrSpending(on: { leave: boolean; spend: boolean }): string {
  if (!on.leave && !on.spend) return 'Leave and spending requests are not switched on for your organisation yet. An admin can switch them on.';
  const leave = 'For leave, tell me which days you want off, for example "I would like leave on 20 and 21 October".';
  const spend = 'To spend money, tell me how much, what it is for and when you need it.';
  const end = 'I will say it back to you first, and it goes to the person who approves it only once you say yes.';
  return [on.leave ? leave : null, on.spend ? spend : null, end].filter(Boolean).join(' ');
}




/**
 * "WHAT IS MSINGI FOODS WORKING ON THIS QUARTER?" and "what is the company working on?" are the Company page's question (B-134). They were
 * answered "I cannot answer that one yet." because the router cannot know the organisation's name. Only the company, "we" or the
 * organisation's own name counts: "What is Amani working on this quarter?" is about a person and stays where it was.
 */
export function asksWhatTheCompanyIsWorkingOn(message: string, organisationName: string | null | undefined): boolean {
  const m = /\bwhat\s+(?:is|are)\s+(.+?)\s+working\s+on(?:\s+(?:this|next)\s+(?:quarter|year|month|week)|\s+right\s+now|\s+at\s+the\s+moment|\s+these\s+days)?\s*[?.!]*\s*$/i.exec(message ?? '');
  if (!m) return false;
  const who = m[1].toLowerCase().replace(/[’]/g, "'").replace(/^(?:the|our)\s+/, '').trim();
  if (['company', 'organisation', 'organization', 'business', 'we', 'us'].includes(who)) return true;
  const name = (organisationName ?? '').toLowerCase().replace(/[’]/g, "'").trim();
  return !!name && who === name;
}
