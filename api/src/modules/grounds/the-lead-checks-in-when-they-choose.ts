import { PartyType } from '@prisma/client';

/**
 * THE LEAD CHECKS IN WHEN THEY CHOOSE (decision 133, change 5).
 *
 * Setting a check-in up is its brief, not the lead's first check-in (Hafsah, 30 November 2026, decision 1 of
 * fix-plan-round-2): the lead checks in only when they ask to (check-in-yourself.ts). Their check-ins are optional: they get no participant reminders (only the daily nudge, which
 * never asks them to check in), no session is made for them on the schedule, and they count in a
 * session's numbers only when they check in that session. A session they skip is never counted as
 * missed, late or overdue, on any board, count or message.
 *
 * The same holds for a lead who chose "only the team" before (`managingOnly`): they have the same
 * way back in ("Check in yourself") and are optional like any lead.
 *
 * This is the one rule every count reads. A lead's check-in rows also carry `optional: true`
 * (CheckIn.optional) so a later count, such as the missed check-ins pattern (change 8), can leave
 * them out from the data alone.
 */
export type SomebodyOnTheCheckIn = { partyType?: string | null; managingOnly?: boolean | null; leftAt?: Date | string | null; groundId?: string | null; ground?: { participants?: any } | null };

const SOMEBODY_ELSE_ANSWERS = { partyType: PartyType.PARTICIPANT, managingOnly: false, leftAt: null } as const;

/** What a query of one person's row reads on its check-in (`ground`), so the rule below knows whether anybody else answers. */
export const WHO_ELSE_ANSWERS = { where: SOMEBODY_ELSE_ANSWERS, select: { partyType: true, managingOnly: true }, take: 1 } as const;

/**
 * True for the lead of a team (and any managing-only row): nobody waits on them, and a skipped session is never missed.
 *
 * A LEAD WHO IS THE ONLY PERSON ANSWERING KEEPS THE CHECK-IN'S OWN DAYS (the Busara run, B2.3). The decision is about a lead with a team to
 * hear from. Somebody who set up a weekly check-in to answer alone was told "You will check in every Tuesday", and no second session ever
 * came. So their sessions are scheduled, opened, counted and missed like anybody else's, until somebody else answers in it too. `everybody`
 * is the check-in's people; where a query reads one row, they are on its `ground` (WHO_ELSE_ANSWERS). Not known, it is a team, as before.
 */
export function checksInOnlyWhenTheyChoose(p: SomebodyOnTheCheckIn | null | undefined, everybody: readonly SomebodyOnTheCheckIn[] | null | undefined = p?.ground?.participants): boolean {
  if (!p || (p.partyType !== PartyType.INITIATOR && p.managingOnly !== true)) return false;
  if (p.managingOnly !== false || !everybody) return true;
  return everybody.some((o) => o.partyType !== PartyType.INITIATOR && !o.managingOnly && !o.leftAt && (!o.groundId || !p.groundId || o.groundId === p.groundId));
}

/** The lead who answers alone, for a query. */
const THE_LEAD_WHO_ANSWERS_ALONE = { partyType: PartyType.INITIATOR, managingOnly: false, ground: { participants: { none: SOMEBODY_ELSE_ANSWERS } } };

/**
 * A session made on the schedule for a lead who answered alone, once somebody else answers too: theirs to take up when they choose, so no
 * message opens it or chases it. For the queries of the messages that do.
 */
export const NOT_LEFT_TO_THEIR_CHOICE = {
  NOT: { sessionNumber: { gt: 1 }, availableFrom: { not: null }, participant: { partyType: PartyType.INITIATOR, ground: { participants: { some: SOMEBODY_ELSE_ANSWERS } } } },
};

/** Whether a session waits on this person. The lead of a team never; everybody else as before. */
export function owesThisSession(p: SomebodyOnTheCheckIn | null | undefined, everybody: readonly SomebodyOnTheCheckIn[] | null | undefined = p?.ground?.participants): boolean {
  return !!p && !checksInOnlyWhenTheyChoose(p, everybody);
}

/**
 * The Prisma filter for "the people a session counts": everybody who owes it, and the lead of a team
 * only when they answered that session.
 */
export function whoASessionCounts(sessionNumber: number, anAnswer: readonly string[]) {
  return {
    OR: [
      { managingOnly: false, partyType: PartyType.PARTICIPANT },
      /* A set-up conversation is never an answer (the anchor's own rule). */
      { checkIns: { some: { sessionNumber, status: { in: [...anAnswer] as any }, isSetup: false } } },
      THE_LEAD_WHO_ANSWERS_ALONE,
    ],
  };
}
