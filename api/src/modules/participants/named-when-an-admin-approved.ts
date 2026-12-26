import { theQuietHoursNow } from '../../common/the-clock';
import { theFirstDayItAsks } from './when-it-asks';
import { aDayInItsZone } from '../board/a-day-said-in-full';
import { theOrganisationsZone } from '../../common/the-organisations-own-day';
import { howTheyStandIn, isAnAdminOf, needsApproval, whoToAsk } from './nobody-joins-your-company-by-being-invited-to-a-check-in';
import { waitingForAnAdminsYesIn } from './held-for-a-seat';
import { theAdminAskedAt } from './the-admin-asked';
import { whoIsNotLetInYet } from '../grounds/who-an-admin-did-not-let-in';

/**
 * WHO GOES STRAIGHT IN, AND WHO WAITS FOR AN ADMIN (Hafsah, 12 October 2026).
 *
 * "Invitees: people listed on a check-in when an admin approves it go straight in; people a non-admin lead adds
 * afterwards wait for an admin, as production does. The invitation and invite page say plainly which applies."
 *
 * An admin approving a check-in has seen who is on it, so everybody on it at that moment was let in by that
 * admin. Somebody a lead who is not an admin adds after the approval still waits, exactly as before. Somebody an
 * admin added, somebody already in the organisation, and somebody from another organisation (a guest) never wait.
 */
export interface TheGround { organizationId: string; initiatorId: string; approvedById?: string | null; approvedAt?: Date | string | null }
export interface TheRow { createdAt?: Date | string | null; addedByUserId?: string | null }

/** True when this row was on the check-in when an admin of its organisation approved it. */
export function namedWhenAnAdminApproved(ground: TheGround, row: TheRow, approver: { role?: string | null; organizationId?: string | null } | null): boolean {
  if (!ground.approvedById || !ground.approvedAt || !row.createdAt) return false;
  if (new Date(row.createdAt).getTime() > new Date(ground.approvedAt).getTime()) return false;
  return isAnAdminOf(ground.organizationId, approver as any);
}

/** Whether this person, arriving now, waits for an admin. The same rule accept() applies. */
export async function theyWaitForAnAdmin(db: any, ground: TheGround, row: TheRow & { email: string; id?: string }): Promise<boolean | 'a week'> {
  const user = await db.user.findUnique({ where: { email: row.email.toLowerCase() }, select: { id: true, organizationId: true } }).catch(() => null);
  /* Added by somebody who is not an admin, new here or a guest: they check in at once, and an admin has a week (Hafsah, 26 November 2026).
     Read through the one reader at the door, so somebody who has checked in is never told they wait (D-02-R15-04). */
  if (user && (await waitingForAnAdminsYesIn(db, ground.organizationId, user.id))) {
    const held = row.id ? (await whoIsNotLetInYet(db, [{ id: row.id, userId: user.id }], ground.organizationId).catch(() => new Map())).get(row.id) : true;
    return held ? 'a week' : false;
  }
  const alreadyAMemberHere = user
    ? user.organizationId === ground.organizationId
      || !!(await db.organizationMembership?.findUnique?.({ where: { userId_organizationId: { userId: user.id, organizationId: ground.organizationId } }, select: { id: true } }).catch(() => null))
    : false;
  /* As they stand in the check-in's organisation, not in whichever one they have open (15 October). */
  const inviter = await howTheyStandIn(db, whoToAsk(row.addedByUserId, ground.initiatorId), ground.organizationId);
  const approver = ground.approvedById ? await howTheyStandIn(db, ground.approvedById, ground.organizationId) : null;
  return needsApproval({
    groundOrganizationId: ground.organizationId,
    theirHomeOrganizationId: user?.organizationId ?? null,
    alreadyAMemberHere,
    addedByAnAdminOfThisOrg: isAnAdminOf(ground.organizationId, inviter) || namedWhenAnAdminApproved(ground, row, approver),
  });
}

/** The one plain sentence the invitation and the invite page say. */
export function whatHappensWhenYouJoin(waits: boolean | 'a week', organisationName: string | null, firstAsks: string | null = null, admin: string | null = null): string {
  const org = organisationName?.trim() || 'the organisation';
  /* "At once" only when it is open now; a first check-in still to come is said with its day (D-246M: "can check in at once" 5 to 19 days early). */
  const when = firstAsks ? `your first check-in opens on ${firstAsks}` : 'you can check in at once';
  /* Who adds them, by name where the door knows the admin it asks (D-02-R15-04: "An admin at Baraka Logistics Group has a week to let you
     in" to somebody of that organisation, whom the lead had added). The admin's week, 11 December, is unchanged. */
  if (waits === 'a week') return `When you join, ${when}. ${admin ? `${admin}, an admin at ${org},` : `An admin at ${org}`} has to add you to ${org} within a week, and the board and the reports open once they do.`;
  return waits
    ? `When you join, an admin at ${org} has to let you in before you can check in, and you will be told by email when they have.`
    : firstAsks ? `When you join, you go straight in, and ${when}.` : 'When you join, you go straight in and can check in at once.';
}

/**
 * THE ONE SENTENCE FOR AN INVITATION: WHETHER THEY GO STRAIGHT IN OR WAIT FOR AN ADMIN (Hafsah, 12 October), read for one
 * person on a check-in. Kept here, beside the rule, so the email copy reads only the sentence (one-word-for-the-thing-on-
 * the-server-too reads every line of the email service as copy).
 */
export async function whatHappensWhenThisPersonJoins(prisma: any, participantId: string): Promise<string | null> {
  const row: any = await prisma.groundParticipant.findUnique({
    where: { id: participantId },
    select: { email: true, createdAt: true, addedByUserId: true, groundId: true, ground: { select: { organizationId: true, initiatorId: true, approvedById: true, approvedAt: true, startsAt: true, organization: { select: { name: true } } } } },
  });
  if (!row?.ground) return null;
  const waits = await theyWaitForAnAdmin(prisma, row.ground, { ...row, id: participantId });
  const admin = waits === 'a week' ? await theAdminAskedAt(prisma, row.ground.organizationId).catch(() => null) : null;
  return whatHappensWhenYouJoin(waits, row.ground.organization?.name ?? null, await theFirstDaySaid(prisma, row.groundId, row.ground), admin ? [admin.firstName, admin.lastName].filter(Boolean).join(' ').trim() || null : null);
}

/** The day it first asks, as people read it in the organisation's own zone, while it is still to come (theFirstDayItAsks). */
export async function theFirstDaySaid(prisma: any, groundId: string | null | undefined, ground: { organizationId: string; startsAt?: Date | string | null }): Promise<string | null> {
  const first = await theFirstDayItAsks(prisma, groundId, ground.startsAt ?? null).catch(() => null);
  if (!first) return null;
  const zone = (await Promise.resolve().then(() => theOrganisationsZone(prisma, ground.organizationId)).catch(() => null)) || 'Africa/Lagos';
  return aDayInItsZone(first, zone, true, theQuietHoursNow());
}
