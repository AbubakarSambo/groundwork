import { GroundStatus } from '@prisma/client';
import { A_GROUND_NO_MESSAGE_IS_ABOUT, A_GROUND_IS_HELD } from '../grounds/a-ground-that-has-ended';
import { theEngagementMoment } from './the-engagement-release-moment';
import { theWaitingWords, whoIsWaitedOn, WHAT_WAITING_READS } from './waiting-on-the-people-you-invited';
import { theRestOfTheWeekIn, theReportsWordsHeldToTheRecord, type AWeekInOneCheckIn } from '../email/the-leads-weekly-letter';
import { whatTheLeadsWeeklyReportSays, type TheWeeklyReportAsServed } from './the-leads-own-weekly-report';
import { COMES_FROM } from '../reports/the-weekly-report';

/**
 * WHAT A LEAD IS TOLD ON TODAY THAT THE MAIL ALSO TELLS HER (screens request 198, b).
 *
 * Two facts reached a lead only by email: that nobody she invited has started and Groundwork is following up (the first-reminder message), and what Groundwork
 * would do this week (the Friday letter and the first-insight mail). Today now carries them, from the same functions that write the mail
 * (`theWaitingWords`, `theRestOfTheWeekIn` over the weekly report's own "for you to do next week"), so Today and the mail can never disagree.
 *
 * A LEAD ONLY, for the check-ins she runs. Nothing for a participant, and nothing that is not hers. What Today already says is left out where
 * Today's one list is put together (what-needs-you-said-once.ts), by the records each thing is about, never by comparing its words here.
 */
export interface WhatTheLeadIsToldOnToday {
  /** Check-ins where everybody invited is still to start and Groundwork is reminding them: the mail's own subject, sentences and link words. */
  nobodyHasStarted: { groundId: string; label: string; subject: string; lines: string[]; linkLabel: string; to: string }[];
  /**
   * What Groundwork would do this week, for each check-in she runs that has something: each thing, in the Friday letter's words, and the
   * records it is about (the weekly report's `aboutIds`), so Today says each thing once beside the same record's risk or wait.
   */
  whatIWouldDoThisWeek: { groundId: string; label: string; things: { says: string; about: string[] }[] }[];
}

/*
 * WHAT THE REPORT KEEPS STILL OPEN IS PUT ON TODAY BY THE BOARD, ONCE (Msingi round 8, R8-12). On 27 November Baraka's Today asked twice
 * for an owner for the remaining depot: the board's row, from the report's "Still open" line as it stands today, and this row, from the
 * stored weekly report's older copy of the same line. Today reads the board's, which is the current one; the week's copy is left out here.
 * The weekly letter, which has no board beside it, still says it.
 */
function theWeekWithoutWhatTheBoardSays(read: TheWeeklyReportAsServed | null | undefined) {
  if (!read?.forNextWeek) return read;
  return { ...read, forNextWeek: read.forNextWeek.filter((t) => t.comesFrom !== COMES_FROM['something still open']) };
}

export async function whatTheLeadIsToldOnToday(
  prisma: any,
  reader: { userId: string; role?: string | null; organizationId: string },
  deps: {
    /** The weekly report as she is served it (TheWeeklyReportService.read), or absent. */
    weeklyReport?: (groundId: string, now: Date) => Promise<any>;
  },
  now: Date = new Date(),
): Promise<WhatTheLeadIsToldOnToday | null> {
  const grounds: any[] = await prisma.ground.findMany({
    where: { initiatorId: reader.userId, organizationId: reader.organizationId, status: { notIn: [...A_GROUND_NO_MESSAGE_IS_ABOUT, ...A_GROUND_IS_HELD, GroundStatus.AWAITING_APPROVAL] } },
    select: { ...WHAT_WAITING_READS, createdAt: true, chasingStopped: true },
    orderBy: { createdAt: 'asc' },
  });
  if (!grounds.length) return null;
  const me = await prisma.user.findUnique({ where: { id: reader.userId }, select: { firstName: true } }).catch(() => null);
  const release = await theEngagementMoment(prisma, now).catch(() => null);

  const nobodyHasStarted: WhatTheLeadIsToldOnToday['nobodyHasStarted'] = [];
  const whatIWouldDoThisWeek: WhatTheLeadIsToldOnToday['whatIWouldDoThisWeek'] = [];
  for (const g of grounds) {
    try {
      /* The mail is for check-ins made after the engagement messages began, and not for one whose reminders the lead stopped. */
      if (release && new Date(g.createdAt) >= release && !g.chasingStopped) {
        const facts = await whoIsWaitedOn(prisma, g, now);
        if (facts) {
          const w = theWaitingWords(me?.firstName, facts);
          /* The mail opens "Hello Wairimu."; Today has already greeted her ("Morning, Wairimu"), so a card on it does not greet her again (test bed copy a, 9 October). */
          const hello = `Hello ${me?.firstName?.trim() || 'there'}. `;
          const lines = w.lines.map((l, i) => (i === 0 && l.startsWith(hello) ? l.slice(hello.length) : l));
          nobodyHasStarted.push({ groundId: g.id, label: g.label, subject: w.subject, lines, linkLabel: w.linkLabel, to: `/grounds/${g.id}` });
        }
      }
      const read = theWeekWithoutWhatTheBoardSays(await deps.weeklyReport?.(g.id, now).catch(() => null));
      /* The report's own words, held to the record by the final check, as the letter holds them (the-leads-weekly-letter). */
      const says = await theReportsWordsHeldToTheRecord(prisma, g.id, whatTheLeadsWeeklyReportSays(read, now));
      if (says?.toDo.length) {
        const week: AWeekInOneCheckIn = { groundId: g.id, label: g.label, ofHowMany: 0, checkedIn: 0, notYet: [], saidWhatNext: 0, done: 0, waiting: 0, toDo: [] };
        /* Each thing in the letter's own words (its line after "Here is what needs you this week."), with what it is about. */
        const things = says.toDo.slice(0, 3)
          .map((t) => ({ says: theRestOfTheWeekIn({ ...week, toDo: [t] }, 1)[1] ?? '', about: t.aboutIds ?? [] }))
          .filter((t) => t.says);
        if (things.length) whatIWouldDoThisWeek.push({ groundId: g.id, label: g.label, things });
      }
    } catch {
      /* One check-in that could not be read never stops the others, and never fails Today. */
    }
  }
  return nobodyHasStarted.length || whatIWouldDoThisWeek.length ? { nobodyHasStarted, whatIWouldDoThisWeek } : null;
}
