import { theirPlaceHereOnceAdded, letThemIn, theWeekSays } from './a-guest-is-a-guest-from-the-moment-they-are-added';
import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { theRoleTheLinkGives } from '../users/the-role-an-invitation-gives';
import { waitingForAnAdminsYesIn } from './held-for-a-seat';
import { theAdminAskedAt } from './the-admin-asked';
import { MembershipRequestStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import { BillingService } from '../billing/billing.service';
import { fullNameToCall } from '../engagement/a-name-to-call-them';
import { effectiveJoinDomain, theDomainOf } from '../../common/an-email-domain';

/**
 * THE QUEUE AN ADMIN ANSWERS.
 *
 * Adding an address to a check-in used to make it a member of the organisation on acceptance, with
 * nobody asked - see nobody-joins-your-company-by-being-invited-to-a-check-in.ts for the trace.
 * This is the other end: reading who is waiting, and letting somebody in or not.
 *
 * TWO RULES THAT DECIDE THE SHAPE OF EVERY METHOD HERE.
 *
 * Only an admin OF THAT ORGANISATION may answer. Not the person who did the inviting - a lead can
 * add anybody, and if a lead's own invitation approved the membership the queue would be a
 * formality that lets the same act through twice.
 *
 * And an answer happens once. A request already decided is not re-decided by a second press, a
 * second invitation, or a race between two admins looking at the same list.
 */
@Injectable()
export class WhoIsWaitingAtTheDoorService {
  private readonly logger = new Logger(WhoIsWaitingAtTheDoorService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly billing: BillingService,
  ) {}

  /**
   * THE PERSON WAITING, READING THEIR OWN REQUEST (U.3, #/join/waiting, "Almost in").
   *
   * Only their own, and only while it is pending. The admin is named only when they came through a
   * real invitation (Hafsah, 26 September); a link shared with many people names nobody. Which admin:
   * the one who holds the organisation (its owner) when they are an active admin, otherwise the
   * admin who has been one longest. "Remind" reaches that same person.
   */
  async myOwnRequest(userId: string, organizationId?: string | null) {
    /* Only a request that keeps them out: a join by the organisation's own link or domain, which has no check-in to do meanwhile.
       Somebody on a check-in does it during the admin's week, so their request is the admin's to answer and never a wall in front of them
       (26 November 2026). And only while they are still waiting there, by the one reader of waiting (third review, item 6). */
    const found = await this.prisma.membershipRequest.findFirst({
      /* Only the organisation they are in now (D-19-04, 20-day run): Zuri, an admin of her own firm with a request waiting at
         another, was sent to "Almost in" on every page of her own. A request elsewhere waits there, never in front of this one. */
      where: { userId, status: MembershipRequestStatus.PENDING, groundId: null, ...(organizationId ? { organizationId } : {}) },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, email: true, createdAt: true, lastRemindedAt: true, viaInvitation: true, organizationId: true, requestedByUserId: true,
        organization: { select: { name: true, email: true, joinDomain: true } },
      },
    });
    const request = found && (await waitingForAnAdminsYesIn(this.prisma, found.organizationId, userId)) ? found : null;
    if (!request) return { waiting: false as const, ...(await this.whyTheirCheckInsAreNotListed(userId, organizationId)) };
    const admin = request.viaInvitation ? await this.theAdminAsked(request.organizationId) : null;
    const inviter = request.requestedByUserId
      ? await this.prisma.user.findUnique({ where: { id: request.requestedByUserId }, select: { firstName: true } })
      : null;
    /**
     * THE TRUE REASON, WHEN IT IS SEATS AND NOT "FROM OUTSIDE" (U.8 re-review).
     *
     * Faraji has this organisation's own address - he is not from outside it at all - but the plan
     * simply has no free seat, so an admin still has to make room before he can start. This page
     * said "You're from outside Kilima Traders U8" regardless, because `needsApproval` (the rule
     * that decided he had to wait) knows nothing about seats: it is asked before his account even
     * exists, so it cannot yet tell "a stranger" from "one of ours with nowhere to sit". Whether
     * seats are the actual blocker is knowable now, from the organisation's own billing state, so
     * it is checked here and said honestly instead of guessing at the reason from the queue alone.
     */
    const seats = await this.billing.canInviteMember(request.organizationId);
    /*
     * THE TRUE REASON, WHEN THE PERSON IS ON THE ORGANISATION'S OWN ADDRESS (B-096). halima@msingi.test waiting to be let into Msingi Foods was told
     * "You're from outside Msingi Foods". She is not: the invitation does not make anyone a member, an admin still adds her, and that is what is
     * said. `says` is the whole sentence for each of the three reasons, so a screen never has to guess one.
     */
    const ownDomain = effectiveJoinDomain((request.organization as any) ?? { email: null, joinDomain: null });
    const onTheOrganisationsOwnAddress = !!ownDomain && theDomainOf((request as any).email) === ownDomain;
    const asked = admin ? ` I’ve asked ${[admin.firstName, admin.lastName].filter(Boolean).join(' ').trim() || 'the admins there'}.` : ' I’ve asked the admins there.';
    const adminName = admin ? [admin.firstName, admin.lastName].filter(Boolean).join(' ').trim() : '';
    const says = !seats.allowed
      ? `${request.organization.name} has no free seat right now, so an admin there has to make room before you can start.${asked}`
      : onTheOrganisationsOwnAddress
        ? `${request.viaInvitation && inviter?.firstName ? `${inviter.firstName} invited you. ` : ''}${adminName ? `${adminName}, an admin, has` : 'An admin has'} to add you to ${request.organization.name} first.${adminName ? ''  : ' I’ve asked the admins there.'}`
        : `You’re from outside ${request.organization.name}, so an admin there has to let you in.${asked}`;
    return {
      waiting: true as const,
      onTheOrganisationsOwnAddress,
      says,
      organisationName: request.organization.name,
      askedAt: request.createdAt.toISOString(),
      admin: admin ? { name: [admin.firstName, admin.lastName].filter(Boolean).join(' ').trim(), firstName: admin.firstName } : null,
      inviterFirstName: request.viaInvitation ? (inviter?.firstName ?? null) : null,
      canRemindFrom: this.nextRemindAt(request).toISOString(),
      heldForASeat: !seats.allowed,
    };
  }

  /**
   * WHY THEIR CHECK-INS ARE NOT LISTED YET (20-day run, retest 16, D-12-R16-07). Grace was added to a check-in, answered it by email, and
   * her Check-ins tab showed nothing and said nothing: the lists hold back every check-in of an organisation she waits to be let into
   * (theCheckInsHeldForASeat, by waitingForAnAdminsYesIn, privacy row 5), and nothing told her so. The same reader says why, in one sentence,
   * for the page that holds them back. A request from a check-in is no wall (above), so this is never "Almost in".
   */
  private async whyTheirCheckInsAreNotListed(userId: string, organizationId?: string | null): Promise<{ listedOnceLetIn?: string }> {
    if (!organizationId || !(await waitingForAnAdminsYesIn(this.prisma, organizationId, userId))) return {};
    const org = await Promise.resolve().then(() => this.prisma.organization.findUnique({ where: { id: organizationId }, select: { name: true } })).catch(() => null);
    const name = org?.name ?? 'the organisation';
    return { listedOnceLetIn: `Your check-ins show here once an admin at ${name} lets you in. Until then, you answer each one from the email or WhatsApp message it comes in.` };
  }

  /** "Remind": once a day, counted from the ask or the last reminder, and only to the admin named. */
  async remind(userId: string, now: Date = new Date()) {
    const request = await this.prisma.membershipRequest.findFirst({
      where: { userId, status: MembershipRequestStatus.PENDING },
      orderBy: { createdAt: 'desc' },
      select: { id: true, createdAt: true, lastRemindedAt: true, viaInvitation: true, organizationId: true, email: true, groundId: true, requestedByUserId: true },
    });
    if (!request) throw new NotFoundException('You are not waiting to be let in anywhere.');
    if (!request.viaInvitation) throw new BadRequestException('There is nobody to remind for this request. The admins have already been asked.');
    const next = this.nextRemindAt(request);
    if (now < next) {
      throw new BadRequestException('You can send a reminder once a day. You can send the next one tomorrow.');
    }
    const admin = await this.theAdminAsked(request.organizationId);
    if (!admin) throw new BadRequestException('There is nobody to remind yet. The organisation has no admin who can let you in.');
    await this.prisma.membershipRequest.update({ where: { id: request.id }, data: { lastRemindedAt: now } });
    const [inviter, ground, person, org] = await Promise.all([
      request.requestedByUserId ? this.prisma.user.findUnique({ where: { id: request.requestedByUserId }, select: { firstName: true, lastName: true, email: true } }) : null,
      request.groundId ? this.prisma.ground.findUnique({ where: { id: request.groundId }, select: { label: true } }) : null,
      this.prisma.user.findUnique({ where: { id: userId }, select: { firstName: true, lastName: true } }),
      this.prisma.organization.findUnique({ where: { id: request.organizationId }, select: { name: true } }),
    ]);
    const name = person ? [person.firstName, person.lastName].filter(Boolean).join(' ').trim() : '';
    const addedBy = inviter ? (fullNameToCall({ user: inviter })) : 'somebody on your team';
    await this.email
      .sendSomebodyIsWaiting(admin.email, admin.firstName ?? 'there', request.email, addedBy, ground?.label ?? null, { name, organisationName: org?.name ?? null, organizationId: request.organizationId })
      .catch((err: any) => this.logger.warn(`Reminder to ${admin.email} failed: ${err?.message}`));
    return { reminded: true, canRemindFrom: this.nextRemindAt({ createdAt: request.createdAt, lastRemindedAt: now }).toISOString() };
  }

  private nextRemindAt(r: { createdAt: Date; lastRemindedAt: Date | null }): Date {
    const last = r.lastRemindedAt && r.lastRemindedAt > r.createdAt ? r.lastRemindedAt : r.createdAt;
    return new Date(last.getTime() + 24 * 60 * 60 * 1000);
  }

  private theAdminAsked(organizationId: string) {
    return theAdminAskedAt(this.prisma, organizationId);
  }

  /** Everybody waiting on this organisation, oldest first - a queue is answered in order. */
  async waiting(organizationId: string) {
    const rows = await this.prisma.membershipRequest.findMany({
      where: { organizationId, status: MembershipRequestStatus.PENDING },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true, email: true, createdAt: true, groundId: true, requestedByUserId: true,
        user: { select: { firstName: true, lastName: true } },
      },
    });
    const org = await this.prisma.organization.findUnique({ where: { id: organizationId }, select: { email: true, joinDomain: true } });
    const ownDomain = effectiveJoinDomain(org ?? { email: null, joinDomain: null });

    /* Who asked for them and what for, resolved here rather than by the client making N calls. */
    const askerIds = [...new Set(rows.map((r) => r.requestedByUserId).filter((x): x is string => !!x))];
    const groundIds = [...new Set(rows.map((r) => r.groundId).filter((x): x is string => !!x))];
    const [askers, grounds] = await Promise.all([
      askerIds.length
        ? this.prisma.user.findMany({ where: { id: { in: askerIds } }, select: { id: true, firstName: true, lastName: true, email: true } })
        : [],
      groundIds.length
        ? this.prisma.ground.findMany({ where: { id: { in: groundIds } }, select: { id: true, label: true } })
        : [],
    ]);
    const askerById = new Map(askers.map((a) => [a.id, a]));
    const groundById = new Map(grounds.map((g) => [g.id, g]));

    return rows.map((r) => {
      const asker = r.requestedByUserId ? askerById.get(r.requestedByUserId) : undefined;
      return {
        id: r.id,
        email: r.email,
        name: [r.user?.firstName, r.user?.lastName].filter(Boolean).join(' ') || null,
        waitingSince: r.createdAt,
        /* Named, because "somebody added them" is not something an admin can act on. */
        addedBy: asker ? (fullNameToCall({ user: asker })) : null,
        forCheckIn: r.groundId ? (groundById.get(r.groundId)?.label ?? null) : null,
        /* Whether they are on the organisation's own address, so nobody is called an outsider who is not (B-096). */
        onTheOrganisationsOwnAddress: !!ownDomain && theDomainOf(r.email) === ownDomain,
        /* Two things wait at this door now. See `waitingForASeat` below. */
        kind: 'MEMBERSHIP' as const,
        /* The week an admin has (Hafsah, 26 November 2026), said once here for People, Today and Ask. */
        saying: r.groundId ? theWeekSays(r.createdAt) : null,
      };
    });
  }

  /**
   * AND THE OTHER QUEUE AT THE SAME DOOR: PEOPLE ADDED TO A CHECK-IN WITH NO SEAT FOR THEM.
   *
   * Adding somebody when the account is full no longer refuses the lead - the person is added and
   * simply not written to, because the lead usually cannot fix a seat cap and the person who can is
   * somebody else. This is that somebody else's list.
   *
   * They are NOT membership requests and are deliberately not folded into that table. A membership
   * request is a person from outside asking to join; these are people the lead has already decided
   * on, waiting only on room. The difference matters to the admin answering: one is a judgement
   * about a person, the other is a purchase.
   */
  async waitingForASeat(organizationId: string) {
    const rows = await this.prisma.groundParticipant.findMany({
      /* Not somebody whose week for a yes ran out: they are on the list above, waiting to be let in, and letting them in starts them again. */
      where: { awaitingSeat: true, ground: { organizationId }, NOT: { user: { membershipRequests: { some: { organizationId, status: MembershipRequestStatus.PENDING } } } } },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true, email: true, createdAt: true, addedByUserId: true,
        ground: { select: { label: true, initiator: { select: { firstName: true, lastName: true, email: true } } } },
      },
    });
    /*
     * WHO ADDED THEM (U.4 re-review): the person recorded on their row, who may be the admin who set
     * the check-in up, not the lead who runs it. Older rows record nobody and fall back to the lead.
     */
    const adderIds = [...new Set(rows.map((r) => r.addedByUserId).filter((x): x is string => !!x))];
    const adders = adderIds.length
      ? await this.prisma.user.findMany({ where: { id: { in: adderIds } }, select: { id: true, firstName: true, lastName: true, email: true } })
      : [];
    const nameOf = (u: { firstName: string | null; lastName: string | null; email: string } | null | undefined) =>
      u ? fullNameToCall({ user: u }) : null;
    const adderById = new Map(adders.map((a) => [a.id, a]));
    return rows.map((r) => ({
      id: r.id,
      email: r.email,
      name: null,
      waitingSince: r.createdAt,
      addedBy: (r.addedByUserId ? nameOf(adderById.get(r.addedByUserId)) : null) ?? nameOf(r.ground?.initiator),
      forCheckIn: r.ground?.label ?? null,
      kind: 'SEAT' as const,
      /* The one line an admin needs to know what pressing the button does. */
      saying: 'On the check-in and not yet written to. Their invitation goes out when there is a seat.',
    }));
  }

  /**
   * Let them in: their place here stops being held, so this one write is what makes them a person on
   * the plan and a person who reads the board and the reports.
   *
   * TWO SHAPES OF REQUEST WAIT AT THIS ONE QUEUE (item 11). A check-in invitation carries a `groundId`.
   * The organisation's own invite link or domain has none, and gives the role the link gives.
   */
  async approve(organizationId: string, requestId: string, adminUserId: string) {
    const request = await this.mine(organizationId, requestId);
    const isASecondOrganisationRequest = request.groundId === null;

    /*
     * LET IN BY THE ONE OWNER OF A PERSON'S PLACE (third review, item 3), as every other way in is: their seat, their request answered and
     * any paused check-in started again, counted under the organisation's lock. With no seat for them nothing is written, and the admin is
     * told to make room first. Somebody who asked by the organisation's own link is let in as the role it gives (Hafsah, 21 November 2026).
     */
    const linkGives = isASecondOrganisationRequest
      ? theRoleTheLinkGives(await Promise.resolve((this.prisma as any).organization?.findUnique?.({ where: { id: organizationId }, select: { guestsMayJoin: true, inviteLinkRole: true } })).catch(() => null))
      : undefined;
    const seatsIncluded = await this.billing.theSeatsThePlanIncludes(organizationId);
    const noRoom = `${request.organization.name} has no room for another person on its plan right now. Make room, then let them in.`;
    await this.prisma.$transaction(async (tx) => {
      const placed = await theirPlaceHereOnceAdded(tx as any, organizationId, request.email, {
        byAnAdmin: true, addedBy: adminUserId, groundId: request.groundId ?? null, seatsIncluded,
        ...(linkGives ? { role: linkGives as string, joinedHow: 'link' } : {}),
      });
      if (placed === 'held for a seat') throw new BadRequestException(noRoom);
      /* In already (an older request whose place was never held): the request is answered all the same. */
      if (placed === 'already here') await letThemIn(tx, organizationId, request.userId, adminUserId);
    });
    this.billing.seatsMayHaveChanged?.(organizationId);

    /* By name, which check-in, and who let them in (messages test, 19 October, finding 15). */
    const [them, admin, theCheckIn] = await Promise.all([
      Promise.resolve((this.prisma as any).user?.findUnique?.({ where: { id: request.userId }, select: { firstName: true, lastName: true } })).catch(() => null),
      Promise.resolve((this.prisma as any).user?.findUnique?.({ where: { id: adminUserId }, select: { firstName: true, lastName: true } })).catch(() => null),
      request.groundId ? Promise.resolve((this.prisma as any).ground?.findUnique?.({ where: { id: request.groundId }, select: { label: true } })).catch(() => null) : Promise.resolve(null),
    ]);
    this.email
      .sendYouAreInNow(request.email, request.organization.name, {
        organizationId,
        firstName: (them as any)?.firstName ?? null,
        checkInLabel: (theCheckIn as any)?.label ?? null,
        letInBy: [(admin as any)?.firstName, (admin as any)?.lastName].filter(Boolean).join(' ').trim() || null,
      })
      .catch((err: any) => this.logger.warn(`Could not tell ${request.email} they were approved: ${err.message}`));

    /* And whoever invited them (U.4): the People page promises both are told. */
    if (request.requestedByUserId && request.requestedByUserId !== adminUserId) {
      const [asker, person, ground] = await Promise.all([
        this.prisma.user.findUnique({ where: { id: request.requestedByUserId }, select: { email: true, firstName: true } }),
        this.prisma.user.findUnique({ where: { id: request.userId }, select: { firstName: true, lastName: true } }),
        request.groundId ? this.prisma.ground.findUnique({ where: { id: request.groundId }, select: { label: true } }) : null,
      ]);
      const who = fullNameToCall({ user: person });
      if (asker?.email) {
        this.email
          .sendTheyAreInNow(asker.email, asker.firstName ?? 'there', who, ground?.label ?? null, request.email, organizationId)
          .catch((err: any) => this.logger.warn(`Could not tell ${asker.email} that ${request.email} was let in: ${err.message}`));
      }
    }

    return { approved: true, email: request.email };
  }

  /**
   * Or do not. The account STAYS and the flag stays set, so they remain unable to check in here -
   * deleting somebody's account because one organisation said no would take their own work with it,
   * and an address that has been declined once may belong to somebody who is a member elsewhere.
   */
  async decline(organizationId: string, requestId: string, adminUserId: string, reason?: string) {
    const request = await this.mine(organizationId, requestId);

    /* Not let in: their check-ins here stop now, rather than at the end of the week, and what they said stays theirs (Hafsah, 26 November 2026). */
    if (request.groundId) {
      await this.prisma.groundParticipant.updateMany({ where: { userId: request.userId, awaitingSeat: false, leftAt: null, ground: { organizationId } }, data: { awaitingSeat: true } });
    }
    await this.prisma.membershipRequest.update({
      where: { id: request.id },
      data: {
        status: MembershipRequestStatus.DECLINED,
        decidedByUserId: adminUserId,
        decidedAt: new Date(),
        reason: reason?.trim() || null,
      },
    });

    /* Not told by mail, deliberately. "A company you were invited to has refused you" is a message
       with nothing in it a person can act on, and the person who invited them is the one who
       should say so if anything is to be said. The lead is told instead. */
    if (request.requestedByUserId) {
      const [asker, person] = await Promise.all([
        this.prisma.user.findUnique({
          where: { id: request.requestedByUserId },
          select: { email: true, firstName: true },
        }),
        request.userId ? this.prisma.user.findUnique({ where: { id: request.userId }, select: { firstName: true, lastName: true } }) : null,
      ]);
      if (asker?.email) {
        /* Their name, never the address in its place (Hafsah, 6 October); the address goes in a sentence of its own. */
        this.email
          .sendTheyWereNotLetIn(asker.email, asker.firstName ?? 'there', fullNameToCall({ user: person }), reason?.trim() || null, request.email, { id: organizationId, name: request.organization?.name ?? null })
          .catch((err: any) => this.logger.warn(`Could not tell ${asker.email} about the decline: ${err.message}`));
      }
    }

    return { declined: true, email: request.email };
  }

  /** The request, if it belongs to this organisation and nobody has answered it yet. */
  private async mine(organizationId: string, requestId: string) {
    const request = await this.prisma.membershipRequest.findUnique({
      where: { id: requestId },
      select: {
        id: true, organizationId: true, userId: true, email: true, status: true, requestedByUserId: true, groundId: true,
        organization: { select: { name: true } },
      },
    });
    if (!request) throw new NotFoundException('That request could not be found, so refresh the page to see what is waiting.');
    /* Not found rather than forbidden: an admin of another organisation may not learn that an id
       here is real. */
    if (request.organizationId !== organizationId) throw new NotFoundException('That request could not be found, so refresh the page to see what is waiting.');
    if (request.status !== MembershipRequestStatus.PENDING) {
      throw new BadRequestException('Somebody has already answered this one.');
    }
    return request;
  }
}

