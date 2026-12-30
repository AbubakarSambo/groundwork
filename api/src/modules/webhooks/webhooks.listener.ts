import { theirOwnSessionNumber } from '../grounds/the-session-a-person-is-on';
import { formsOfTheSameNumber } from '../whatsapp/a-number-whatsapp-can-reach';
import { theNumberOnRecord } from '../whatsapp/one-number-for-a-person';
import { theyAnswerByEmail } from '../whatsapp/connect-whatsapp';
import { anotherOpeningWentToday } from '../grounds/one-conversation-a-week';
import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { WebhooksService } from './webhooks.service';
import { GroundworkEvents, RoundCompletedEvent, CheckInCompletedEvent, CheckInOpenedEvent, BlockerEvent, HandoverReadyEvent, ScenarioProposedEvent } from '../../common/events';
import { roundCompletedPayload, checkInCompletedPayload, checkInOpenedPayload, blockerPayload, handoverReadyPayload, scenarioProposedPayload } from './what-a-webhook-may-carry';
import { WorkspaceNotifierService } from '../workspace/workspace-notifier.service';
import { WhatsAppService } from '../whatsapp/whatsapp.service';
import { TEMPLATES } from '../whatsapp/a-message-outside-the-window';
import { FIRST_CONTACT } from '../whatsapp/the-first-message-to-a-number';
import { theCheckInIsOpen } from '../whatsapp/what-goes-to-a-phone';
import { aTeamMembersOpeningFor } from '../conversation/the-one-thing-today';
import { theSameWordsAgain, rememberTheWords, writeDownTheSkip } from '../engagement/never-the-same-words-twice';
import { isHeldForTheNight } from '../whatsapp/quiet-hours-are-the-organisations';
import { isAGuestIn } from '../participants/a-guest-is-never-somebody-on-the-hosts-list';
import { leaveOfThePeopleOn, awayUntilOn } from '../suites/who-is-away';

/**
 * WHERE `round.completed` FINALLY REACHES SOMEBODY.
 *
 * The event has existed since round completion became a server-side fact, and until now nothing
 * listened - it was a correct record of something nobody was told. This is the half that makes it
 * worth having.
 *
 * Every handler is best-effort and swallows its own errors. A webhook is a courtesy to a customer's
 * system; a failure to queue one must never roll back the round that closed or the session that
 * finished. The queue is durable, so a failure here loses a notification, not a fact.
 */
@Injectable()
export class WebhooksListener {
  private readonly logger = new Logger(WebhooksListener.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly webhooks: WebhooksService,
    private readonly config: ConfigService,
    /* A connected Slack or Teams channel. An escalated blocker is the notice that most wants one. */
    private readonly workspace: WorkspaceNotifierService,
    private readonly whatsapp: WhatsAppService,
  ) {}

  /*
   * The same FRONTEND_URL every email link is built from, rather than a new setting. A permalink in
   * a webhook and a permalink in a report have to point at the same place, and two settings that
   * must agree is the failure this codebase keeps finding.
   */
  private appUrl(): string {
    return this.config.get<string>('resend.frontendUrl') ?? 'http://localhost:5173';
  }

  @OnEvent(GroundworkEvents.ROUND_COMPLETED)
  async onRoundCompleted(e: RoundCompletedEvent) {
    try {
      const ground = await this.prisma.ground.findUnique({
        where: { id: e.groundId },
        select: { organizationId: true, label: true },
      });
      if (!ground) return;

      /*
       * TWO NAMES FOR ONE EVENT, FOR ONE RELEASE. "Round" was retired from every human surface and
       * survived as the published name of the first webhook event. `session.completed` is the name
       * now; `round.completed` still fires so no integrator breaks, and goes next release (B13).
       */
      const payload = roundCompletedPayload({
        groundId: e.groundId,
        sessionNumber: e.sessionNumber,
        participantCount: e.participantCount,
        completedAt: new Date(),
        appUrl: this.appUrl(),
      }) as any;
      await this.webhooks.emit(ground.organizationId, 'session.completed', payload);
      await this.webhooks.emit(ground.organizationId, 'round.completed', payload);

      /*
       * AND THE CHANNEL. Distinct from "a report is ready", which fires when an admin RELEASES it:
       * a round finishing is the moment somebody has to decide to. Without this, the person who
       * presses release learns about it only by opening the product.
       */
      await this.workspace
        .tell(ground.organizationId, {
          what: 'a round finished',
          about: ground.label,
          howMany: e.participantCount,
          link: `${this.appUrl()}/grounds/${e.groundId}`,
        })
        .catch((err) => this.logger.warn(`Workspace notice failed for ${e.groundId}: ${err?.message}`));
    } catch (err: any) {
      this.logger.warn(`Could not queue round.completed for ${e.groundId}: ${err.message}`);
    }
  }

  @OnEvent(GroundworkEvents.CHECK_IN_OPENED)
  async onCheckInOpened(e: CheckInOpenedEvent) {
    try {
      const ground = await this.prisma.ground.findUnique({ where: { id: e.groundId }, select: { organizationId: true, label: true, overWhatsApp: true, simplerWords: true } });
      if (!ground) return;
      /*
       * AND ON WHATSAPP, EVERY SESSION, ON WHICHEVER NUMBER THE ORGANISATION USES (survey item 7).
       *
       * This went only to an organisation with its own number connected, so on Groundwork's number
       * the first session was never announced on WhatsApp at all, and later ones went as a second,
       * separate message from the session-ready sweep. Now this is the one notice for every session:
       * `sendFor` sends from the organisation's own number when it has one, and from Groundwork's
       * otherwise. The person replies to this message and the reply is their first answer. Best
       * effort: a message that could not go is recorded and logged, and the webhook below still fires.
       */
      await this.announceOnWhatsApp(e, ground).catch((err) => this.logger.warn(`WhatsApp opening notice failed for ${e.checkInId}: ${err?.message}`));
      await this.webhooks.emit(
        ground.organizationId,
        'checkin.opened',
        checkInOpenedPayload({
          groundId: e.groundId,
          checkInId: e.checkInId,
          sessionNumber: e.sessionNumber,
          personExternalId: e.personExternalId,
          openedAt: new Date(),
          appUrl: this.appUrl(),
        }) as any,
      );
    } catch (err: any) {
      this.logger.warn(`Could not queue checkin.opened for ${e.checkInId}: ${err.message}`);
    }
  }

  /**
   * THE OPENING NOTICE, TO THE PERSON'S PHONE.
   *
   * Their number is the roster's, then the one they gave in Settings; a guest is never matched to an
   * entry on the host's list (see a-guest-is-never-somebody-on-the-hosts-list). Nobody on approved
   * leave today is told, as with the email. A check-in the lead keeps in the app never goes to a
   * phone (`overWhatsApp = false`; null is "whatever the organisation does"). STOP and the 24-hour
   * window are the sender's to keep.
   */
  private async announceOnWhatsApp(
    e: CheckInOpenedEvent,
    ground: { organizationId: string; label: string; overWhatsApp: boolean | null; simplerWords?: boolean | null },
  ): Promise<void> {
    if (ground.overWhatsApp === false) return;
    const participant = await this.prisma.groundParticipant.findUnique({
      where: { id: e.participantId },
      select: { id: true, email: true, userId: true, user: { select: { firstName: true, email: true, phoneNumber: true } } },
    });
    if (!participant) return;
    const guest = await isAGuestIn(this.prisma, ground.organizationId, { userId: participant.userId, email: participant.email, userEmail: participant.user?.email });
    if (guest) return;
    const person = e.personExternalId
      ? await this.prisma.person.findFirst({ where: { organizationId: ground.organizationId, externalId: e.personExternalId }, select: { phone: true } })
      : null;
    /* Then every roster entry that is this person, then their sign-in: the number People and setup shows (one-number-for-a-person.ts). */
    const phone = person?.phone
      ?? (await theNumberOnRecord(this.prisma as any, ground.organizationId, { userId: participant.userId, email: participant.user?.email ?? participant.email }).catch(() => null))
      ?? participant.user?.phoneNumber ?? null;
    if (!phone) return;
    /*
     * EVERYBODY WITH A NUMBER IS TOLD ON WHATSAPP (Hafsah's D2, put back after production, 15 October). "One channel for an
     * opening" (14 October) sent the WhatsApp opening only to people who had already written from their number, so a
     * person whose company added their number was never told there at all. Now: a number and WhatsApp on means the
     * opening goes on WhatsApp (a template outside the 24 hours, as before). Somebody already connected there is told on
     * WhatsApp only; somebody who has never written is told on WhatsApp and by email, both at once (the session-ready
     * sweep in grounds.cron.ts skips the email only for the connected). No number: email only.
     */
    /* Somebody who answers by email is asked there, and the email is the opening (an-opening-goes-on-one-channel.ts). */
    if (await theyAnswerByEmail(this.prisma, { organizationId: ground.organizationId, userId: participant.userId, email: participant.user?.email ?? participant.email })) return;
    const leave = await leaveOfThePeopleOn(this.prisma, [e.groundId]);
    if (awayUntilOn(leave.get(participant.id))) return;
    /* Told once: somebody invited by their number was already sent this opening before they joined (D2). */
    /* Once per number (Drop Access, 21 October; findings 1.4 E): one that went to a number since changed does not stop this one. */
    const already = await Promise.resolve((this.prisma as any).whatsAppSend?.findFirst?.({ where: { checkInId: e.checkInId, kind: { startsWith: 'checkin-open' }, phone: { in: formsOfTheSameNumber(phone) } }, select: { id: true } })).catch(() => null);
    if (already) return;
    /*
     * ONE CHANNEL PER OPENING, FOR SOMEBODY LET IN (messages test, 19 October, the rule check). Amos asked to join through the link, was let in at
     * 09:15 and emailed "You can start your check-in now", added his number, and at 09:30 was sent this opening for the same first session. The
     * approval email is that session's opening, on email: where it was sent after this check-in was made, the first session is not told again.
     */
    if ((await theirOwnSessionNumber(this.prisma, e)) === 1 && await this.theApprovalEmailOpenedIt(e.checkInId, participant)) return;
    /* One opening a day: this one is asked in the conversation of the check-in already opened to them today, or goes another day (grounds/one-conversation-a-week.ts). */
    if (await anotherOpeningWentToday(this.prisma, { email: participant.user?.email ?? participant.email, phone, checkInId: e.checkInId })) return;
    const today = theCheckInIsOpen({ firstName: participant.user?.firstName, label: ground.label }, ground.simplerWords);
    /*
     * THE ONE THING THAT MATTERS TO THEM TODAY IS THE MESSAGE (part 3; conversation/the-one-thing-today), for everybody since batch 1. It
     * is their prepared opener where one is ready, so this message and their check-in say the same words. Inside the 24 hours it goes as
     * the free message; outside them the approved template goes exactly as it is, from the same blanks, and the opener is the first thing
     * they read once they reply START. With nothing specific on record, the notice is today's, word for word.
     */
    const personal = await aTeamMembersOpeningFor(this.prisma, { groundId: e.groundId, participantId: participant.id, sessionNumber: e.sessionNumber }).catch(() => null);
    const said = personal ? { ...today, text: personal.text } : today;
    /* After two missed days, never the same words twice in a row (engagement/never-the-same-words-twice.ts; direct morning only). */
    if (await theSameWordsAgain(this.prisma, { groundId: e.groundId, participantId: participant.id, words: said.text })) {
      await writeDownTheSkip(this.prisma, { channel: 'whatsapp', to: participant.user?.email ?? participant.email ?? phone, sender: said.kind, organizationId: ground.organizationId });
      return;
    }
    /* Business-initiated: goes as free text inside the window, as a template outside it, or not at all. */
    /* Outside the 24 hours the opening's own question goes as its words in the first-contact template, never "Reply START to begin" (a-message-outside-the-window, THE_NEWER_TEMPLATE_FIRST). */
    const went = await this.whatsapp.sendFor(ground.organizationId, phone, said.text, { checkInId: e.checkInId, kind: said.kind, params: said.params, ...(personal ? { paramsFor: { [TEMPLATES[FIRST_CONTACT].name]: [personal.text] } } : {}) });
    if (went?.sent || isHeldForTheNight(went?.error)) await rememberTheWords(this.prisma, e.groundId, participant.id, said.text, new Date(), 'opening');
  }

  /** Whether "You can start your check-in now" went to this person after this check-in was made: that email opened it. */
  private async theApprovalEmailOpenedIt(checkInId: string, participant: { email: string | null; user?: { email?: string | null } | null }): Promise<boolean> {
    const ci = await Promise.resolve((this.prisma as any).checkIn?.findUnique?.({ where: { id: checkInId }, select: { createdAt: true, status: true } })).catch(() => null);
    if (!ci?.createdAt || (ci.status && ci.status !== 'NOT_STARTED')) return false;
    const addresses = [...new Set([participant.email, participant.user?.email].filter((a): a is string => !!a && !!a.trim()).map((a) => a.trim().toLowerCase()))];
    if (!addresses.length) return false;
    const told = await Promise.resolve((this.prisma as any).notification?.findFirst?.({
      where: { channel: 'email', sender: 'sendYouAreInNow', outcome: { in: ['sent', 'held'] }, OR: addresses.map((a) => ({ toAddress: { equals: a, mode: 'insensitive' } })), createdAt: { gte: ci.createdAt } },
      select: { id: true },
    })).catch(() => null);
    return !!told;
  }

  @OnEvent(GroundworkEvents.CHECK_IN_COMPLETED)
  async onCheckInCompleted(e: CheckInCompletedEvent) {
    try {
      const ground = await this.prisma.ground.findUnique({
        where: { id: e.groundId },
        select: { organizationId: true },
      });
      if (!ground) return;

      await this.webhooks.emit(
        ground.organizationId,
        'checkin.completed',
        checkInCompletedPayload({
          groundId: e.groundId,
          sessionNumber: e.sessionNumber,
          completedAt: new Date(),
          appUrl: this.appUrl(),
        }) as any,
      );
    } catch (err: any) {
      this.logger.warn(`Could not queue checkin.completed for ${e.checkInId}: ${err.message}`);
    }
  }

  @OnEvent(GroundworkEvents.BLOCKER_RAISED)
  async onBlockerRaised(e: BlockerEvent) {
    await this.sendBlocker('blocker.raised', e);
  }

  @OnEvent(GroundworkEvents.BLOCKER_ESCALATED)
  async onBlockerEscalated(e: BlockerEvent) {
    await this.sendBlocker('blocker.escalated', e);
  }

  /**
   * Both blocker events differ only in their name and whether a duration is known, so they share
   * one path. Keeping them apart would mean two chances for the payload rules to drift, and the
   * payload rules are the whole reason this file is careful.
   */
  private async sendBlocker(event: 'blocker.raised' | 'blocker.escalated', e: BlockerEvent) {
    try {
      const ground = await this.prisma.ground.findUnique({
        where: { id: e.groundId },
        select: { organizationId: true, label: true },
      });
      if (!ground) return;

      await this.webhooks.emit(
        ground.organizationId,
        event,
        blockerPayload({
          groundId: e.groundId,
          blockerId: e.blockerId,
          waitingDays: e.waitingDays,
          occurredAt: new Date(),
          appUrl: this.appUrl(),
        }) as any,
      );

      /*
       * AND THE CHANNEL, WHERE ONE IS CONNECTED.
       *
       * `what-a-channel-may-be-told.ts` defines four kinds of notice and exactly one was ever
       * sent, so an admin who wired up Slack saw the test post and then near-silence. This is the
       * one that most wants a channel: somebody is waiting on somebody else, and the person who
       * can unblock it is often neither of them.
       *
       * The check-in's LABEL and a link, never who is blocked or on what — that file's whole
       * argument is that a channel is read by more people than a check-in, which is why `Notice`
       * has nowhere to put a name. Escalations only: a blocker raised in the ordinary course of a
       * conversation is not news, and a channel that reports every one stops being read.
       */
      if (event === 'blocker.escalated') {
        await this.workspace
          .tell(ground.organizationId, {
            what: 'somebody is blocked',
            about: ground.label,
            link: `${this.appUrl()}/grounds/${e.groundId}`,
          })
          .catch((err) => this.logger.warn(`Workspace notice failed for ${e.groundId}: ${err?.message}`));
      }
    } catch (err: any) {
      this.logger.warn(`Could not queue ${event} for ${e.blockerId}: ${err.message}`);
    }
  }


  @OnEvent(GroundworkEvents.HANDOVER_READY)
  async onHandoverReady(e: HandoverReadyEvent) {
    try {
      await this.webhooks.emit(
        e.organizationId,
        'handover.ready',
        handoverReadyPayload({
          roleAssignmentId: e.roleAssignmentId,
          empty: e.empty,
          occurredAt: new Date(),
          appUrl: this.appUrl(),
        }) as any,
      );
    } catch (err: any) {
      this.logger.warn(`Could not queue handover.ready for ${e.roleAssignmentId}: ${err.message}`);
    }
  }


  @OnEvent(GroundworkEvents.SCENARIO_PROPOSED)
  async onScenarioProposed(e: ScenarioProposedEvent) {
    try {
      await this.webhooks.emit(
        e.organizationId,
        'scenario.proposed',
        scenarioProposedPayload({
          candidateId: e.candidateId,
          scenario: e.scenario,
          occurredAt: new Date(),
          appUrl: this.appUrl(),
        }) as any,
      );
    } catch (err: any) {
      this.logger.warn(`Could not queue scenario.proposed for ${e.candidateId}: ${err.message}`);
    }
  }

}
