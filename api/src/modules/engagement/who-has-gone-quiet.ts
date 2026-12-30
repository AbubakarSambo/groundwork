import { WHAT_SAYS_THEY_ARE_STILL_HERE, theyHaveLeft } from '../users/still-in-this-organisation';
import { isAnAccountGiven } from '../grounds/an-answer-includes-a-refusal';
import { thePromisesNow } from '../board/where-each-thing-stands-now';
import { isNotLetInYet, withWhoIsNotLetInMarked } from '../grounds/who-an-admin-did-not-let-in';
import { GroundStatus } from '@prisma/client';
import { theSessionAndItsCount } from '../grounds/this-sessions-count';
import { markedWithWhatEachSent, whatEachPersonSent } from '../board/did-they-say-anything';
import { A_GROUND_NO_MESSAGE_IS_ABOUT } from '../grounds/a-ground-that-has-ended';
import { theEngagementMoment } from './the-engagement-release-moment';
import { nameToCall } from './a-name-to-call-them';
import { b, button, headline, rows, say, sayAll, small, stillOnYourTeam, t, type AWrittenEmail } from '../email/the-email-parts';
import { whenItWas } from '../../common/a-date-reads-the-same-everywhere';
import { nowAskedAbout } from './who-they-were-asked-about';
import { everyRowAPageAtATime } from '../whatsapp/every-row-a-page-at-a-time';
import { whoOnACheckInIsAway } from '../suites/who-is-away';
import { hasBeenToldOnce, nowToldOnce, isAlreadyHeld } from './a-message-sent-once';
import { inThisRunsOrganisation } from '../../common/at-each-organisations-own-hour';

/**
 * WHO HAS GONE QUIET, SAID TO THE LEAD AS AN INSIGHT AND NOT AS A REMINDER (decision 109; spec sections 15 to 17 and 36, journeys 7 and 9).
 *
 * Two kinds of quiet, told apart from rows that already exist: somebody who has NEVER answered, and somebody who answered a session before and has not
 * answered the latest. The lead is told how many of each, in which check-in, and, for the second kind only, who (an answer before is a fact she can
 * already read on her board). Nothing is said about why, and a check-in is never assumed to be too long: the message says it has not been changed.
 *
 * JOURNEY 9: when MORE THAN HALF of one check-in's people, and at least three, have not answered the latest session, that is one thing about the team and
 * is said once as that. JOURNEY 7: when it is spread, three or more people across the lead's check-ins, it is said once across them, a sentence each.
 * One message a lead a week, and never about a check-in made before the release, stalled, ended or held.
 */
export const QUIET_SENDER = 'sendWhoHasGoneQuiet';
const DAY = 86_400_000;
export const QUIET_AFTER_DAYS = 7;

export interface AQuietCheckIn {
  label: string;
  /** Set only when ONE person closed ALL of what was closed in the last two weeks here: a plain fact about them, and never a comparison (decision 109 item 3). */
  closedAllBy?: { name: string; count: number } | null;
  /** People who can answer, besides the lead. */
  ofHowMany: number;
  neverAnswered: number;
  /** First names of those who answered before and have not answered the latest. */
  stoppedAfterAnswering: string[];
  /** Each of them, with the last time they answered and how many sessions have opened since. */
  people: AQuietPerson[];
}
export interface AQuietPerson { participantId: string; userId: string | null; name: string; lastAnswered: Date | null; missedSince: number }

export const quietIn = (c: AQuietCheckIn) => c.neverAnswered + c.stoppedAfterAnswering.length;

/** Journey 9: most of one check-in's people. */
export function mostOfTheTeamIs(c: AQuietCheckIn): boolean {
  return quietIn(c) >= 3 && quietIn(c) * 2 > c.ofHowMany;
}

/** "Amani finished 4 things they said they would do." Said only where one person closed all of what was closed: a plain fact about them, never a comparison. */
const theDoneByOne = (cs: AQuietCheckIn[]): string[] => cs.filter((c) => !!c.closedAllBy && c.closedAllBy.count > 0 && c.closedAllBy.name !== 'you')
  .map((c) => `${c.closedAllBy!.name} finished ${c.closedAllBy!.count === 1 ? 'one thing' : `${c.closedAllBy!.count} things`} they said they would do${cs.length > 1 ? `, in ${c.label}` : ''}.`);

const day = (d: Date) => whenItWas(d, 'dayAndMonthLong');

/**
 * THE EMAIL. One person is one question, with two answers that open a page which asks once more, so a scanner opening links answers for nobody.
 * Several are a row each, and the way to find out why.
 */
export function theQuietByEmail(cs: (AQuietCheckIn & { groundId: string })[], base: string): AWrittenEmail {
  const quiet = cs.filter((c) => quietIn(c) > 0);
  const each = quiet.flatMap((c) => c.people.map((p) => ({ ...p, label: c.label, groundId: c.groundId })));
  const people = new Set(each.map((p) => p.userId ?? p.participantId));
  if (people.size === 1) {
    const p = each[0];
    const page = (answer: 'yes' | 'no') => `${base}/grounds/${p.groundId}/still-here/${p.participantId}?answer=${answer}`;
    return {
      subject: `Is ${p.name} still on your team?`,
      html: stillOnYourTeam({
        name: p.name, question: `Is ${p.name} still on your team?`,
        line: p.lastAnswered ? `Their last check-in was on ${day(p.lastAnswered)}.` : 'They haven’t checked in yet.',
        missedSince: p.lastAnswered ? p.missedSince : 0,
        yes: { url: page('yes'), words: 'Yes, keep asking' }, no: { url: page('no'), words: 'No, stop' },
      }) + GAP_BEFORE_SMALL + small('If you say no, everything they already told me is kept.'),
    };
  }
  const one = quiet.length === 1 ? quiet[0] : null;
  const said = one ? `${each.length} of ${one.ofHowMany} people have gone quiet` : `${people.size} people have gone quiet`;
  const shown = each.slice(0, MOST_ROWS);
  return {
    subject: said,
    html: headline(said)
      + rows(shown.map((p) => ({ title: p.name, line: `${p.lastAnswered ? `Last answered on ${day(p.lastAnswered)}.` : 'Has never answered.'}${one ? '' : ` In ${p.label}.`}`, colour: p.lastAnswered ? 'amber' as const : 'grey' as const })))
      + (each.length > shown.length ? say(`${each.length - shown.length} more are on your board.`) : '')
      + say(one ? t`The latest ${b(one.label)} check-in opened more than a week ago. The quickest way to find out why is to ask one of them.`
        : 'Their latest check-ins opened more than a week ago. The quickest way to find out why is to ask one of them.')
      + sayAll(...theDoneByOne(cs))
      + button(one ? `${base}/grounds/${one.groundId}/board` : `${base}/grounds`, one ? 'See who has answered' : 'See your check-ins'),
  };
}
const MOST_ROWS = 8;
const GAP_BEFORE_SMALL = '<div style="height:14px;font-size:0">&nbsp;</div>';

const TERMINAL: GroundStatus[] = A_GROUND_NO_MESSAGE_IS_ABOUT;

/**
 * THE SAME CHECK-IN ROWS, WITH WHO IS NOT LET IN YET MARKED ON THEIR PARTICIPANT by the one reader at the door (group C third review), so
 * somebody waiting for an admin's yes, or declined, is never counted as gone quiet (decision 77).
 */
export async function withTheDoorMarkedOn<T extends { participantId: string; participant?: any }>(prisma: any, rows: T[]): Promise<T[]> {
  const seen = [...new Map((rows ?? []).filter((r) => r.participant).map((r) => [r.participantId, { id: r.participantId, userId: r.participant.userId ?? null }])).values()];
  const held = new Set((await withWhoIsNotLetInMarked(prisma, seen)).filter(isNotLetInYet).map((p) => p.id));
  return (rows ?? []).map((r) => (held.has(r.participantId) && r.participant ? { ...r, participant: { ...r.participant, notLetIn: true } } : r));
}

/**
 * One check-in's quiet people, from its rows. EVERYONE who can answer is counted, not only those with a row for the newest session: a person still on an
 * earlier session has been asked and has said nothing, and was left out before (six people, four of them behind, read as "the one person who can answer").
 * A person is quiet when the newest session they have been given is not answered and opened more than a week ago. Null when nobody is quiet or it began
 * before the release.
 */
export function theQuietIn(
  asRead: any[], label: string, leadUserId: string, now: Date, release: Date, away: ReadonlySet<string> = new Set(),
  /* What each person sent (board/did-they-say-anything.ts): a session answered only by a file is not quiet, as the count reads it. */
  sent: ReadonlyMap<string, readonly (Date | string)[]> | null = null,
): AQuietCheckIn | null {
  const rows = markedWithWhatEachSent(asRead, sent, now);
  if (!rows.length) return null;
  const opensAt = (r: any) => new Date(r.availableFrom ?? r.createdAt).getTime();
  /* Each person's own newest row. A session opens when it becomes available, not when its row was made: the row is made when the one before is answered, a week or more earlier (found on the test bed). */
  const newestOf = new Map<string, any>();
  for (const r of rows) {
    const had = newestOf.get(r.participantId);
    if (!had || (r.sessionNumber ?? 0) > (had.sessionNumber ?? 0)) newestOf.set(r.participantId, r);
  }
  /*
   * "OF THE THREE PEOPLE" IS THE ONE COUNT (how-many-have-answered.ts, 1 November 2026): everybody its newest session counts, as the
   * board and the report count them. Today said "Two of the three people" while the Check-ins page said "4 people.". The lead, who
   * checks in when she chooses, is never quiet.
   */
  /* Read by the one count of the round (theSessionAndItsCount, one-source audit R4), in the team's numbering: somebody away is not counted. */
  const people = [...newestOf.values()].filter((r) => !r.participant?.leftAt && !away.has(r.participantId)).map((r) => ({
    id: r.participantId, userId: r.participant?.userId ?? null, managingOnly: r.participant?.managingOnly ?? false,
    partyType: r.participant?.userId && r.participant.userId === leadUserId ? 'INITIATOR' : 'PARTICIPANT',
    user: r.participant?.user ?? null, notLetIn: r.participant?.notLetIn === true,
  }));
  const { count, bySession } = theSessionAndItsCount({ participants: people, checkIns: rows.filter((x) => people.some((p) => p.id === x.participantId)), sent }, { now });
  const one = { onTheCheckIn: bySession[count.session]?.onTheCheckIn ?? count.waitingOn };
  const on = new Set(one.onTheCheckIn);
  const counted = [...newestOf.values()].filter((r) => on.has(r.participantId) && r.participant?.userId !== leadUserId);
  if (!counted.length) return null;
  /* Answered means they said something: a session the clock closed with nothing said is a missed one, not an answer
     (night quality run 1, Jared Okoth: two clock-closed sessions read as answered, so he was never counted as quiet). */
  const answered = (r: any) => isAnAccountGiven(r);
  let never = 0;
  const quietOnes: AQuietPerson[] = [];
  const stopped: string[] = [];
  for (const r of counted) {
    if (answered(r)) continue;
    const opened = opensAt(r);
    if (opened < release.getTime() || now.getTime() - opened < QUIET_AFTER_DAYS * DAY) continue;
    const before = rows.some((x) => x.participantId === r.participantId && (x.sessionNumber ?? 0) < (r.sessionNumber ?? 0) && answered(x));
    if (before) stopped.push(nameToCall(r.participant));
    else never++;
    const theirs = rows.filter((x) => x.participantId === r.participantId);
    const last = theirs.filter(answered).sort((x, y) => (y.sessionNumber ?? 0) - (x.sessionNumber ?? 0))[0] ?? null;
    quietOnes.push({
      participantId: r.participantId, userId: r.participant?.userId ?? null, name: nameToCall(r.participant),
      lastAnswered: last ? new Date(last.completedAt ?? last.availableFrom ?? last.createdAt) : null,
      missedSince: theirs.filter((x) => (x.sessionNumber ?? 0) > (last?.sessionNumber ?? 0) && opensAt(x) <= now.getTime()).length,
    });
  }
  if (never === 0 && !stopped.length) return null;
  return { label, ofHowMany: one.onTheCheckIn.length, neverAnswered: never, stoppedAfterAnswering: stopped.filter((n) => !!n), people: quietOnes };
}

export async function sendWhoHasGoneQuiet(
  deps: { prisma: any; email: { sendWhoHasGoneQuiet: (to: string, mail: AWrittenEmail, organizationId?: string) => Promise<'sent' | 'held' | 'suppressed' | unknown> }; frontendUrl: string },
  now: Date = new Date(),
): Promise<{ tried: number }> {
  const { prisma } = deps;
  let release: Date;
  try { release = await theEngagementMoment(prisma, now); } catch { return { tried: 0 }; }
  const grounds: any[] = await everyRowAPageAtATime((page: any) => prisma.ground.findMany({
    /* Gated by the check-in's own date, as this file says: nothing about a check-in made before the engagement messages began. */
    where: { status: { notIn: TERMINAL }, createdAt: { gte: release }, ...inThisRunsOrganisation() },
    select: { id: true, label: true, initiatorId: true, organizationId: true, initiator: { select: WHAT_SAYS_THEY_ARE_STILL_HERE } },
    orderBy: { id: 'asc' },
    ...page,
  }), 1000);
  const byLead = new Map<string, { id: string; label: string; organizationId: string }[]>();
  for (const g of grounds) if (!theyHaveLeft(g.initiator, g.organizationId)) byLead.set(g.initiatorId, [...(byLead.get(g.initiatorId) ?? []), g]);
  const base = (deps.frontendUrl || '').replace(/\/$/, '');
  const week = `${now.getUTCFullYear()}-${Math.floor((now.getTime() - Date.UTC(now.getUTCFullYear(), 0, 1)) / (7 * DAY))}`;
  let tried = 0;
  for (const [leadId, theirs] of byLead) {
    try {
      const once = `gone-quiet:${leadId}:${week}`;
      if (await hasBeenToldOnce(prisma, once)) continue;
      const found: (AQuietCheckIn & { groundId: string })[] = [];
      for (const g of theirs) {
        const rows: any[] = await withTheDoorMarkedOn(prisma, await prisma.checkIn.findMany({
          where: { groundId: g.id },
          select: { participantId: true, sessionNumber: true, status: true, createdAt: true, availableFrom: true, completedAt: true, closedReason: true, turns: { where: { role: 'PERSON' }, take: 1, select: { id: true } }, participant: { select: { userId: true, managingOnly: true, leftAt: true, nameGiven: true, user: { select: { firstName: true, lastName: true } } } } },
        }));
        /* Somebody on approved leave is not one who has gone quiet. */
        const away = await Promise.resolve(whoOnACheckInIsAway(prisma, g.id, now)).catch(() => new Map());
        const q = theQuietIn(rows, g.label, leadId, now, release, new Set([...(away as Map<string, unknown>).keys()]), await whatEachPersonSent(prisma, [g.id]).catch(() => null));
        if (q && quietIn(q) > 0) {
          const closed: any[] = await thePromisesNow(prisma, { groundId: g.id, status: 'DONE', participantId: { not: null }, settledAt: { gte: new Date(now.getTime() - 14 * DAY) } }, { select: { participantId: true } });
          const by = new Map<string, number>();
          for (const c of Array.isArray(closed) ? closed : []) by.set(c.participantId, (by.get(c.participantId) ?? 0) + 1);
          const onlyOne = by.size === 1 ? [...by][0] : null;
          const who = onlyOne ? rows.find((r) => r.participantId === onlyOne[0])?.participant : null;
          const name = who ? (who.userId === leadId ? 'you' : nameToCall(who)) : null;
          found.push({ ...q, groundId: g.id, closedAllBy: name && onlyOne ? { name, count: onlyOne[1] } : null });
        }
      }
      const total = found.reduce((n, c) => n + quietIn(c), 0);
      if (total < 3) continue;
      const user = await prisma.user.findUnique({ where: { id: leadId }, select: { email: true, firstName: true } });
      if (!user?.email) continue;
      const mostOf = found.find(mostOfTheTeamIs);
      if (await isAlreadyHeld(prisma, QUIET_SENDER, user.email)) continue;
      const said = mostOf ? [mostOf] : found;
      const went = await deps.email.sendWhoHasGoneQuiet(user.email, theQuietByEmail(said, base), theirs[0].organizationId);
      await nowToldOnce(prisma, once, went, { sender: QUIET_SENDER, to: user.email });
      if (went !== 'suppressed') { tried++; await nowAskedAbout(prisma, said.flatMap((c) => c.people.map((p) => p.participantId))); }
    } catch {
      /* One lead's message that could not be put together never stops the others. */
    }
  }
  return { tried };
}
