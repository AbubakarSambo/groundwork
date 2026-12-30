import { Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import { fullNameToCall } from '../engagement/a-name-to-call-them';
import { mayItGo } from '../../common/the-one-outbox';
import { aMomentWrittenOnce } from '../grounds/the-release-moment';
import { waitingForAnAdminsYesIn } from './held-for-a-seat';

/** THE MOMENT THE ADMINS BEGAN TO BE TOLD BY THE OWNER BELOW, written once by its first start: requests from before it were told by the
    ways in themselves, so they are never told twice, and none after it is lost to a server that was down. */
export const TOLD_WHO_IS_WAITING_FROM_KEY = 'release.admins_told_who_is_waiting_from';

/**
 * THE ONE OWNER OF TELLING THE ADMINS (group C fifth review, item 2). Every request for an admin's yes is written by the one owner of a
 * place (theirPlaceHereOnceAdded), whoever added the person and however they came. Telling the admins was left to each caller, and the
 * lead adding somebody from a check-in never did. Now this, run every minute, tells the admins once of every request still waiting, after
 * the transaction that wrote it has committed, so no caller has to remember it and a slow mail never rolls back somebody's place. Still
 * waiting is the one reader's fact (waitingForAnAdminsYesIn). Each request is told once: its key in the one outbox is the request and when
 * it was asked, so a request reopened later is news again. How they came is read from the record: a check-in's join link (a request on a check-in that
 * no invitation made), the organisation's link, or added by somebody.
 */
export async function tellTheAdminsOfEveryoneNewlyWaiting(deps: { prisma: PrismaService; email: EmailService; logger: Logger }, now: Date = new Date()): Promise<number> {
  const db = deps.prisma as any;
  const from = await aMomentWrittenOnce(db, TOLD_WHO_IS_WAITING_FROM_KEY, 'the first start of telling the admins who is waiting', now);
  const asked: any[] = (await db.membershipRequest.findMany({
    where: { status: 'PENDING', createdAt: { gte: from } },
    select: { id: true, organizationId: true, userId: true, email: true, groundId: true, requestedByUserId: true, viaInvitation: true, createdAt: true },
    orderBy: { createdAt: 'asc' },
  })) ?? [];
  let told = 0;
  for (const r of asked) {
    if (!(await waitingForAnAdminsYesIn(db, r.organizationId, r.userId))) continue;
    if (!(await mayItGo(db, `waiting-notice|${r.id}|${new Date(r.createdAt).getTime()}`))) continue;
    const [here, org] = await Promise.all([
      db.organizationMembership.findUnique({ where: { userId_organizationId: { userId: r.userId, organizationId: r.organizationId } }, select: { joinedHow: true } }),
      db.organization.findUnique({ where: { id: r.organizationId }, select: { inviteLinkByUserId: true } }),
    ]);
    const throughTheOrganisationsLink = !r.groundId && here?.joinedHow === 'link';
    await tellTheAdminsSomebodyIsWaiting(deps, r.organizationId, r.groundId ?? null, r.requestedByUserId ?? (throughTheOrganisationsLink ? org?.inviteLinkByUserId ?? null : null), r.email, {
      cameThroughTheLink: !!r.groundId && !r.viaInvitation,
      cameThroughTheOrganisationsLink: throughTheOrganisationsLink,
    }).catch((err: any) => deps.logger.warn(`Could not tell the admins about ${r.email}: ${err?.message}`));
    told++;
  }
  return told;
}

/**
 * AND TELL THE PEOPLE WHO CAN ANSWER IT.
 *
 * Every admin of the organisation is told that somebody is waiting to be let in, who added them and to which check-in, in the same
 * sentence whichever way they came. Only the owner above calls it. The queue is visible on the People page whether or not this arrives.
 */
export async function tellTheAdminsSomebodyIsWaiting(
  deps: { prisma: PrismaService; email: EmailService; logger: Logger },
  organizationId: string,
  /* No check-in when they came through the organisation's own invite link (group C fourth review): the same mail, without one. */
  groundId: string | null,
  inviterId: string | null,
  who: string,
  /* How they came (messages test, 19 October, finding 7): through the check-in's join link nobody invited them. */
  how: { cameThroughTheLink?: boolean; cameThroughTheOrganisationsLink?: boolean } = {},
): Promise<void> {
  const [admins, inviter, ground, person, org] = await Promise.all([
    deps.prisma.user.findMany({
      where: { organizationId, role: 'ADMIN', isActive: true, deletedAt: null },
      select: { email: true, firstName: true },
    }),
    inviterId ? deps.prisma.user.findUnique({ where: { id: inviterId }, select: { firstName: true, lastName: true, email: true } }) : null,
    groundId ? deps.prisma.ground.findUnique({ where: { id: groundId }, select: { label: true } }) : null,
    /* Their name, if they gave one, and the organisation's, for the subject (U.4 review). */
    deps.prisma.user.findUnique({ where: { email: who.trim().toLowerCase() }, select: { firstName: true, lastName: true } }),
    deps.prisma.organization.findUnique({ where: { id: organizationId }, select: { name: true } }),
  ]);
  const name = person ? [person.firstName, person.lastName].filter(Boolean).join(' ').trim() : '';
  const addedBy = inviter
    ? fullNameToCall({ user: inviter })
    : 'somebody on your team';
  for (const admin of admins) {
    await deps.email
      .sendSomebodyIsWaiting(admin.email, admin.firstName ?? 'there', who, addedBy, ground?.label ?? null, {
        name, organisationName: org?.name ?? null, organizationId,
        cameThroughTheLink: how.cameThroughTheLink === true,
        cameThroughTheOrganisationsLink: how.cameThroughTheOrganisationsLink === true,
        /* The reader is "you", never their own name (messages test, 19 October, finding 7). */
        theReaderInvitedThem: !!inviter?.email && inviter.email.trim().toLowerCase() === String(admin.email ?? '').trim().toLowerCase(),
      })
      .catch((err: any) => deps.logger.warn(`Waiting-notice to ${admin.email} failed: ${err.message}`));
  }
}
