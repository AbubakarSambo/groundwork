import { WHAT_SAYS_THEY_ARE_STILL_HERE, theyHaveLeft } from '../users/still-in-this-organisation';
import { howManyPromisesNow } from '../board/where-each-thing-stands-now';
import { GroundStatus } from '@prisma/client';
import { A_GROUND_NO_MESSAGE_IS_ABOUT } from '../grounds/a-ground-that-has-ended';
import { theEngagementMoment } from './the-engagement-release-moment';
import { everyRowAPageAtATime } from '../whatsapp/every-row-a-page-at-a-time';
import { aNumberInWords } from './a-number-in-words';
import { hasBeenToldOnce, nowToldOnce, isAlreadyHeld } from './a-message-sent-once';
import { theNextCheckInFor, theSuggestionSaid } from './the-next-check-in-from-what-happened';
import { aSubjectThatFits } from './the-first-insight';
import { whenItWas } from '../../common/a-date-reads-the-same-everywhere';
import { inThisRunsOrganisation } from '../../common/at-each-organisations-own-hour';
import { theOpenWaits, theWaitsEndedBetween } from '../account/a-wait-is-open';

/**
 * THE FOLLOW-UP AFTER A REPORT (decision 109; spec sections 11 and 36, journey 6).
 *
 * The email that was meant for a lead sitting on a report asked for a status (REPORT_READY) that has not been written since June, so it never went. This
 * replaces it. A week after a report went out, if the lead has not opened a next session, she is sent ONE message, once, that says what changed since
 * and what has not: things people said they would do that were done, handoffs cleared, handoffs still waiting, things still open. Counts only, from the
 * record. It then suggests one next check-in, from what the record shows (the-next-check-in-from-what-happened.ts).
 *
 * EXISTING CLIENTS ONLY GET BETTER (decision 109 item 2): only a report released at or after the release moment is followed up, and never one on a check-in
 * that has stalled, ended or is held.
 */
export const REPORT_FOLLOW_UP_SENDER = 'sendTheReportFollowUp';
export const A_WEEK = 7;
const DAY = 86_400_000;

export interface WhatChangedSinceTheReport {
  done: number; cleared: number; waiting: number; open: number; scenario?: string | null; daysSinceTheReport?: number;
  /** What the shared picture found still open, as a clause that follows "found that", where the report is readable for the lead. Absent otherwise. */
  difference?: string | null;
}

/** A long name cut at a word, never in the middle of one. */
export function cutAtAWord(label: string, max: number): string {
  if (label.length <= max) return label;
  const cut = label.slice(0, max);
  /* The cut falls exactly at the end of a word: keep it whole. */
  if (label[max] === ' ') return `${cut.trimEnd()}...`;
  const at = cut.lastIndexOf(' ');
  return `${(at > 8 ? cut.slice(0, at) : cut).trimEnd()}...`;
}

const things = (n: number, one: string, many: string) => `${aNumberInWords(n)} ${n === 1 ? one : many}`;
const capital = (s: string) => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;

/** The finding is said as "The report found", never "the shared picture". */
export function theFollowUpWords(firstName: string | null | undefined, label: string, wentOut: Date, c: WhatChangedSinceTheReport) {
  const changed: string[] = [];
  if (c.done > 0) changed.push(`${things(c.done, 'thing people said they would do was', 'things people said they would do were')} done`);
  /* In plain words, never "handoffs" (release test, 22 November 2026). */
  if (c.cleared > 0) changed.push(`people stopped waiting on ${things(c.cleared, 'thing', 'things')}`);
  const stillThere: string[] = [];
  if (c.waiting > 0) stillThere.push(`people are still waiting on ${things(c.waiting, 'thing', 'things')}`);
  if (c.open > 0) stillThere.push(`${things(c.open, 'thing people said they would do is', 'things people said they would do are')} still open`);
  /* A subject that carries the finding and stays short (under about a hundred characters): counts in words, the check-in's name cut if it is long. */
  const name = cutAtAWord(label, 30);
  const moved = c.done + c.cleared;
  const subject = moved > 0 && c.waiting > 0
    ? `${capital(things(moved, 'thing', 'things'))} on "${name}" moved after the report, and people wait on ${things(c.waiting, 'thing', 'things')}`
    : moved > 0
      ? `${capital(things(moved, 'thing', 'things'))} on "${name}" moved after the report went out`
      : c.waiting > 0
        /* "Nothing has moved", as the subjects beside it say "moved": "nothing has been marked done" made a long name's subject too long (22 November 2026). */
        ? `People on "${name}" still wait on ${things(c.waiting, 'thing', 'things')}, and nothing has moved since the report`
        : `Nothing has been marked done or cleared on "${name}" since the report went out`;
  /* THE FINDING, WHERE THERE IS ONE (engagement spec section 11). The message goes only when no next session has been opened, so no picture has been made since
     and the difference the report found has not been looked at again: that is said as what it is, and not as "still unresolved". */
  const looked = c.difference
    ? [`The report found this. ${capital(c.difference.trim().replace(/[.!?]+$/, ''))}. No check-in has been held since, so that has not been looked at again.`]
    : [];
  const lines = [
    `Hello ${firstName?.trim() || 'there'}. The report for "${label}" went out on ${whenItWas(wentOut, 'day')}.`,
    ...looked,
    changed.length ? `Since then, ${changed.join(' and ')}.` : 'Since then, nothing has been marked done or cleared.',
    ...(stillThere.length ? [`${capital(stillThere.join(' and '))}.`] : []),
    theSuggestionSaid(theNextCheckInFor(c)),
  ];
  return { subject: c.difference ? aSubjectThatFits(`${capital(c.difference.trim().replace(/[.!?]+$/, ''))}, in "${name}", and it has not been looked at again`, `In "${name}", a difference the report found has not been looked at again`) : subject, lines, linkLabel: 'See where it stands' };
}

const TERMINAL: GroundStatus[] = A_GROUND_NO_MESSAGE_IS_ABOUT;

export async function sendTheReportFollowUps(
  deps: { prisma: any; email: { sendTheReportFollowUp: (to: string, subject: string, lines: string[], linkLabel: string, linkUrl: string) => Promise<'sent' | 'held' | 'suppressed' | unknown> }; frontendUrl: string;
    /** What the shared picture found still open for the lead's people, as she is served it (ReportsService.sessionReport), as a clause; null where it cannot be read. */
    theDifference?: (r: { groundId: string; organizationId: string; leadUserId: string; lastReleasedSession: number }) => Promise<string | null>;
  },
  now: Date = new Date(),
): Promise<{ tried: number }> {
  const { prisma } = deps;
  let release: Date;
  try { release = await theEngagementMoment(prisma, now); } catch { return { tried: 0 }; }
  const reports: any[] = await everyRowAPageAtATime((page: any) => prisma.report.findMany({
    where: { releasedAt: { gte: release, lte: new Date(now.getTime() - A_WEEK * DAY) }, ground: { status: { notIn: TERMINAL }, ...inThisRunsOrganisation() } },
    select: { groundId: true, releasedAt: true, releasedSessions: true, ground: { select: { label: true, scenario: true, initiatorId: true, organizationId: true, initiator: { select: { email: true, firstName: true, ...WHAT_SAYS_THEY_ARE_STILL_HERE } } } } },
    orderBy: { releasedAt: 'asc' },
    ...page,
  }), 500);
  const base = (deps.frontendUrl || '').replace(/\/$/, '');
  let tried = 0;
  for (const r of reports) {
    try {
      const lead = r.ground?.initiator;
      if (!lead?.email || theyHaveLeft(lead, r.ground.organizationId)) continue;
      const once = `report-follow-up:${r.groundId}`;
      if (await hasBeenToldOnce(prisma, once) || await isAlreadyHeld(prisma, REPORT_FOLLOW_UP_SENDER, lead.email)) continue;
      /* She has opened a next session: the work went on, so there is nothing to follow up. */
      /* "She has opened a next session" means a later session has been STARTED since the report went out. Its rows are made when the one before is answered, a week
         before it opens, so the row's own date is always before the report's and says nothing (found on the test bed). */
      const lastReleased = Math.max(1, ...((r.releasedSessions as number[] | undefined) ?? [1]));
      const next = await prisma.checkIn.findFirst({
        where: { groundId: r.groundId, sessionNumber: { gt: lastReleased }, OR: [{ startedAt: { gt: r.releasedAt } }, { completedAt: { gt: r.releasedAt } }] },
        select: { id: true },
      });
      if (next) continue;
      const since = { gte: r.releasedAt as Date, lte: now };
      const [done, cleared, waiting, open] = await Promise.all([
        howManyPromisesNow(prisma, { groundId: r.groundId, status: 'DONE', settledAt: since }),
        theWaitsEndedBetween(prisma, { groundId: r.groundId }, since.gte, since.lte).then((x) => x.length),
        prisma.groundDependency.count({ where: theOpenWaits({ groundId: r.groundId }) }),
        howManyPromisesNow(prisma, { groundId: r.groundId, status: 'UNKNOWN' }),
      ]);
      const difference = deps.theDifference
        ? await deps.theDifference({ groundId: r.groundId, organizationId: r.ground.organizationId, leadUserId: r.ground.initiatorId, lastReleasedSession: Math.max(1, ...((r.releasedSessions as number[] | undefined) ?? [1])) }).catch(() => null)
        : null;
      const w = theFollowUpWords(lead.firstName, r.ground.label, r.releasedAt, { done, cleared, waiting, open, difference, scenario: r.ground.scenario, daysSinceTheReport: Math.floor((now.getTime() - new Date(r.releasedAt).getTime()) / DAY) });
      const went = await deps.email.sendTheReportFollowUp(lead.email, w.subject, w.lines, w.linkLabel, `${base}/grounds/${r.groundId}/board`);
      await nowToldOnce(prisma, once, went, { sender: REPORT_FOLLOW_UP_SENDER, to: lead.email });
      if (went !== 'suppressed') tried++;
    } catch {
      /* One lead's follow-up that could not be put together never stops the others. */
    }
  }
  return { tried };
}
