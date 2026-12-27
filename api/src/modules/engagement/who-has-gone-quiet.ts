import { WHAT_SAYS_THEY_ARE_STILL_HERE, theyHaveLeft } from '../users/still-in-this-organisation';
import { isAnAccountGiven } from '../grounds/an-answer-includes-a-refusal';
import { thePromisesNow } from '../board/where-each-thing-stands-now';
import { isNotLetInYet, withWhoIsNotLetInMarked } from '../grounds/who-an-admin-did-not-let-in';
import { GroundStatus } from '@prisma/client';
import { theSessionAndItsCount } from '../grounds/this-sessions-count';
import { markedWithWhatEachSent, whatEachPersonSent } from '../board/did-they-say-anything';
import { A_GROUND_NO_MESSAGE_IS_ABOUT } from '../grounds/a-ground-that-has-ended';
import { theEngagementMoment } from './the-engagement-release-moment';
import { nameToCall, namesWithTheRestCounted } from './a-name-to-call-them';
import { aSubjectThatFits } from './the-first-insight';
import { everyRowAPageAtATime } from '../whatsapp/every-row-a-page-at-a-time';
import { whoOnACheckInIsAway } from '../suites/who-is-away';
import { aNumberInWords } from './a-number-in-words';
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
}

const capital = (s: string) => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;
const listed = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
export const quietIn = (c: AQuietCheckIn) => c.neverAnswered + c.stoppedAfterAnswering.length;

/** "two have never answered, and Omar and Vera answered before and have not answered since". */
function theKinds(c: AQuietCheckIn): string {
  const parts: string[] = [];
  if (c.neverAnswered > 0) parts.push(`${aNumberInWords(c.neverAnswered)} ${c.neverAnswered === 1 ? 'has' : 'have'} never answered`);
  if (c.stoppedAfterAnswering.length > 0) parts.push(`${listed(namesWithTheRestCounted(c.stoppedAfterAnswering, aNumberInWords))} answered before and ${c.stoppedAfterAnswering.length === 1 ? 'has' : 'have'} not answered since`);
  return parts.join(', and ');
}

/** Journey 9: most of one check-in's people. */
export function mostOfTheTeamIs(c: AQuietCheckIn): boolean {
  return quietIn(c) >= 3 && quietIn(c) * 2 > c.ofHowMany;
}

/** "Four things people said they would do were done, all by Amani." Said only where one person closed all of what was closed (a plain fact about them, never a comparison). */
function theDoneByOne(c: AQuietCheckIn): string | null {
  if (!c.closedAllBy || c.closedAllBy.count <= 0) return null;
  const n = c.closedAllBy.count;
  return `${capital(aNumberInWords(n))} ${n === 1 ? 'thing people said they would do was' : 'things people said they would do were'} done, ${n === 1 ? 'by' : n === 2 ? 'both by' : 'all by'} ${c.closedAllBy.name}`;
}

/** Who has not answered and what to do, without defending the check-in. */
export function theTeamWords(firstName: string | null | undefined, c: AQuietCheckIn) {
  const n = quietIn(c);
  /* THE POSITIVE IS NOT LEFT OUT WHEN MOST OF A TEAM IS QUIET (spec sections 16 and 21, journey 7): "seven have not answered" and, as a plain fact on its own, who did
     what got done. "And", never "but": it sets nobody against anybody. */
  const done = theDoneByOne(c);
  const base = `${capital(aNumberInWords(n))} of ${aNumberInWords(c.ofHowMany)} people on "${c.label}" have not answered the latest check-in`;
  return {
    subject: done ? aSubjectThatFits(`${base}, and ${done.charAt(0).toLowerCase()}${done.slice(1)}`, base) : base,
    lines: [
      `Hello ${firstName?.trim() || 'there'}. ${capital(aNumberInWords(n))} of the ${aNumberInWords(c.ofHowMany)} people on "${c.label}" have not answered the latest check-in, which opened more than a week ago.`,
      `${capital(theKinds(c))}.`,
      ...(done ? [`${done}.`] : []),
      'If you want to know what is in the way, asking one of them directly is the quickest way to find out.',
    ],
    linkLabel: 'See who has answered',
  };
}

/** Journey 7: spread over several check-ins, or fewer than most of one. */
export function theAcrossWords(firstName: string | null | undefined, cs: AQuietCheckIn[]) {
  const quiet = cs.filter((c) => quietIn(c) > 0);
  const total = quiet.reduce((n, c) => n + quietIn(c), 0);
  const one = quiet.length === 1 ? quiet[0] : null;
  /* A positive fact is said only for a check-in where one person did all of it, as a plain fact with their name, and on its own line. Otherwise it is left out. */
  const positives = cs.filter((c) => !!c.closedAllBy && c.closedAllBy.count > 0)
    .map((c) => `${one ? '' : `In "${c.label}", `}${one ? capital(aNumberInWords(c.closedAllBy!.count)) : aNumberInWords(c.closedAllBy!.count)} ${c.closedAllBy!.count === 1 ? 'thing people said they would do was' : 'things people said they would do were'} done, ${c.closedAllBy!.count === 1 ? 'by' : c.closedAllBy!.count === 2 ? 'both by' : 'all by'} ${c.closedAllBy!.name}.`);
  return {
    subject: one
      ? `${capital(aNumberInWords(total))} ${total === 1 ? 'person has' : 'people have'} not answered the latest check-in in "${one.label}"`
      : `${capital(aNumberInWords(total))} people have not answered the latest check-in across ${aNumberInWords(quiet.length)} of your check-ins`,
    lines: [
      one
        ? (one.ofHowMany === 1
          ? `Hello ${firstName?.trim() || 'there'}. The one person in "${one.label}" has not answered the latest check-in.`
          : `Hello ${firstName?.trim() || 'there'}. ${capital(aNumberInWords(total))} of the ${aNumberInWords(one.ofHowMany)} people in "${one.label}" ${total === 1 ? 'has' : 'have'} not answered the latest check-in.`)
        : `Hello ${firstName?.trim() || 'there'}. ${capital(aNumberInWords(total))} people have not answered the latest check-in, across ${aNumberInWords(quiet.length)} of your check-ins.`,
      /* One check-in is named once, in the subject and the first line, not again in every sentence. */
      ...quiet.map((c) => (one ? `${capital(theKinds(c))}.` : `In "${c.label}", ${theKinds(c)}.`)),
      ...positives,
      'If you want to know what is in the way, asking one of them directly is the quickest way to find out.',
    ],
    linkLabel: one ? 'See who has answered' : 'See your check-ins',
  };
}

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
  const stopped: string[] = [];
  for (const r of counted) {
    if (answered(r)) continue;
    const opened = opensAt(r);
    if (opened < release.getTime() || now.getTime() - opened < QUIET_AFTER_DAYS * DAY) continue;
    const before = rows.some((x) => x.participantId === r.participantId && (x.sessionNumber ?? 0) < (r.sessionNumber ?? 0) && answered(x));
    if (before) stopped.push(nameToCall(r.participant));
    else never++;
  }
  if (never === 0 && !stopped.length) return null;
  return { label, ofHowMany: one.onTheCheckIn.length, neverAnswered: never, stoppedAfterAnswering: stopped.filter((n) => !!n) };
}

export async function sendWhoHasGoneQuiet(
  deps: { prisma: any; email: { sendWhoHasGoneQuiet: (to: string, subject: string, lines: string[], linkLabel: string, linkUrl: string) => Promise<'sent' | 'held' | 'suppressed' | unknown> }; frontendUrl: string },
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
  const byLead = new Map<string, { id: string; label: string }[]>();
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
          select: { participantId: true, sessionNumber: true, status: true, createdAt: true, availableFrom: true, closedReason: true, turns: { where: { role: 'PERSON' }, take: 1, select: { id: true } }, participant: { select: { userId: true, managingOnly: true, leftAt: true, nameGiven: true, user: { select: { firstName: true, lastName: true } } } } },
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
      const w = mostOf ? theTeamWords(user.firstName, mostOf) : theAcrossWords(user.firstName, found);
      const link = mostOf ? `${base}/grounds/${mostOf.groundId}/board` : `${base}/grounds`;
      const went = await deps.email.sendWhoHasGoneQuiet(user.email, w.subject, w.lines, w.linkLabel, link);
      await nowToldOnce(prisma, once, went, { sender: QUIET_SENDER, to: user.email });
      if (went !== 'suppressed') tried++;
    } catch {
      /* One lead's message that could not be put together never stops the others. */
    }
  }
  return { tried };
}
