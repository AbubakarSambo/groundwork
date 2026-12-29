import { theAssistantTheyCanReplyTo, whoAMailIsFrom } from './the-assistants-address';
import { ABOUT_HOW_LONG } from '../../common/how-long-a-check-in-takes';
import { theOutboxKey, mayItGo, letItGoAgain } from '../../common/the-one-outbox';
import { aNumberInWords } from '../engagement/a-number-in-words';
import { theOrganisationsZone } from '../../common/the-organisations-own-day';
import { whatHappensWhenThisPersonJoins } from '../participants/named-when-an-admin-approved';
import { theEndingSaid, theOutcomeIsThat, TheEndingIsAbout } from '../resolution/end-states';
import { aPersonNeverReadsAnInternalName } from '../../common/no-internal-name-reaches-a-person';
import { THE_EMAILS } from '../grounds/what-is-sent-in-simpler-words';
import { whoThisAddressIs } from './who-this-address-is';
import { theLineAboutItFor, unlessItIsAboutTheReader } from '../grounds/what-someone-who-does-not-run-it-reads';
import { connectWhatsAppFor, youCanAlsoAnswerOnWhatsApp } from '../whatsapp/connect-whatsapp';
import { isAMadeUpWorkspaceName } from '../assistant/ask-name';
import { peersAreNamedByDefaultOn } from '../reports/peers-are-named';

import { theLeadsRuleForASale, withWhatHerRuleSays } from '../engagement/a-question-her-own-rule-answers';
import { keptOffThePhone } from '../whatsapp/a-check-in-kept-off-the-phone';
import { Injectable, Logger, OnModuleInit, Optional } from '@nestjs/common';
import { AnthropicService } from '../conversation/anthropic.service';
import { theTellingInForce } from '../grounds/the-telling-in-force';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { DeliveryService, DeliveryContext } from './delivery.service';
import { PrismaService } from '../prisma/prisma.service';
import { theCheckInForAnEmail } from './the-check-in-for-an-email';
import { STOP_LINE } from '../conversation/ignoring-it-should-be-enough';
import { inTheirTurn, justAfterTheSummary, THE_DAYS_DIGESTS, THE_DAYS_EMAILS, THEY_HAD_ONE_TODAY, WhatBecomesOfIt, whatBecomesOfIt } from '../engagement/one-routine-message-a-day';
import { aPersonWhoWasRemoved } from '../participants/held-for-a-seat';
import { NOT_SENT_WHILE_AWAY, aPauseStops, whatThisMailIs, whetherToSend } from './nothing-goes-out-that-was-turned-off';
import { GROUNDWORK_IS_PAUSED_THERE, thisOrganisationIsPaused } from '../billing/the-trial-grace';
import { whoIsAwayOn } from '../suites/who-is-away';
import { inQuietHours, nextAllowedMoment } from './nothing-lands-at-3am';
import { theQuietHoursNow } from '../../common/the-clock';
import { Resend } from 'resend';
import { type AnAttachment, holdTheAttachments, releaseTheAttachments, whyTheseCannotGo } from './attachments';
import { markTheYearEndFilesSent } from '../year-end/the-year-end-log';
import { markAnIntroductionSent } from '../executive-onboarding/the-introduction-delivery';
import { giveTheAskBack, theAskWent } from '../executive-onboarding/information-gaps';
import * as nodemailer from 'nodemailer';
import { greeting } from './a-greeting-with-no-name';
import { howLongInWords } from '../auth/how-long-a-link-lasts';
import { shouldSayWhatGroundworkIs, withWhatGroundworkIs } from './what-groundwork-is';
import { theOrganisationAMailIsAbout } from './the-organisation-a-mail-is-about';
import { whatTheyReported } from '../engagement/what-they-reported';
import { somebodyCheckedInDirectly, theInvitationDirectly, theInvitationSaid, theReportReadyDirectly, THE_REPLY_LINE, THE_EMAIL_REPLY_LINE, theWelcomeHere, theInvitationHereSaid, type WhatTheyHold } from './the-direct-words';
import { haveNotCheckedInSaid, type WhoIsLeft } from './who-has-not-checked-in-yet';
import { theScheduleOfACheckIn } from '../participants/when-it-asks';
import { whatTheTeamGets, whatTheLeadGets, THE_TEAM_BUTTON, THE_LEAD_BUTTON } from './one-line-one-link-one-report';
import { thePartialPicture } from '../engagement/a-partial-picture-said-honestly';
import { whenItWas } from '../../common/a-date-reads-the-same-everywhere';
import { theAnchorInvitation } from '../entry/the-anchor-people-step';
import { aCheckInStartedFromTheAnchor, theCheckInWasStartedFromTheAnchor } from '../conversation/the-anchor-weekly-check-in';
import { theAnchorScenarioIsOn } from '../admin/what-is-hidden-at-release';
import { MAIL_BUTTON, MAIL_FONT_UI, MAIL_TD, MAIL_TH, dressedInTheKitsLook } from './the-kits-look-in-an-email';
import { REFERENCES_AND_RESOURCES } from '../../common/the-tab-names';

/**
 * Groundwork email library. Per the product rules, every message names
 * something specific and ends with a reason the record matters to THEM,
 * not to the org, not to the founder. Keep that voice when filling these in.
 */
/**
 * Who an invitation to an organisation is from, by first name, the assistant's address a reply reaches, and what the person holds there (the
 * check-ins they run and the lists they keep, whatTheyHoldHere), so the email says what they will be asked about as the WhatsApp welcome does.
 */
export interface AnInvitationFrom { from?: string | null; replyTo?: string | null; holds?: WhatTheyHold | null }

/** One mail as the door takes it. */
type AMail = { to: string; subject: string; html: string; text?: string; replyTo?: string; attachments?: AnAttachment[] };
/** A mail held for its moment, as it is kept (ScheduledEmail). */
type AHeldMail = { toAddress: string; subject: string; html: string; sender: string | null; context: unknown; attachments?: unknown; id?: string; createdAt?: Date };

@Injectable()
export class EmailService implements OnModuleInit {
  private readonly logger = new Logger(EmailService.name);
  /** Made on the first real send, never at start-up. See `theResendClient` below. */
  private resend: Resend | null = null;
  private fromEmail: string;
  private frontendUrl: string;

  constructor(
    private configService: ConfigService,
    private delivery: DeliveryService,
    private prisma: PrismaService,
    /* Only to write what the people in a check-in are told when it is missing (theTellingInForce). */
    @Optional() private anthropic?: AnthropicService,
  ) {
    this.fromEmail = this.configService.get<string>('resend.fromEmail') || 'Groundwork <noreply@myground.work>';
    this.frontendUrl = this.configService.get<string>('resend.frontendUrl') || 'http://localhost:5173';
  }

  /**
   * "You can also answer on WhatsApp: send Hi to <number>", with a "Connect WhatsApp" link that opens
   * WhatsApp with Hi typed (decision 106 item 4). Only while WhatsApp is on for this check-in's organisation,
   * the check-in is not kept in the app, and Groundwork's number has a display number saved. Otherwise nothing.
   */
  async theWhatsAppLine(email: string, context?: DeliveryContext, forTheInvitation = true): Promise<string> {
    try {
      if (!context?.groundId) return '';
      const checkIn = await theCheckInForAnEmail(this.prisma, context.groundId, { organizationId: true, overWhatsApp: true });
      if (!checkIn) return '';
      /* A reminder (fix list, item 5) leaves it out for somebody who already writes from their number: they are reminded there. */
      const connect = await connectWhatsAppFor(this.prisma, this.configService, { organizationId: checkIn.organizationId, email, keptInTheApp: keptOffThePhone(checkIn), forTheInvitation });
      if (!connect) return '';
      return `<p>${escapeHtml(youCanAlsoAnswerOnWhatsApp(connect.number))}</p>
         <p><a href="${connect.link}" style="display:inline-block;background:#FFFFFF;color:#1A1916;padding:10.5px 18.5px;border:1.5px solid #DFD3BE;border-radius:8px;text-decoration:none;font-weight:700;font-size:16px;line-height:20px;font-family:${MAIL_FONT_UI};">${connect.says}</a></p>`;
    } catch {
      return '';
    }
  }

  /** The same line on a reminder, for the check-in this person's place is on (fix list, item 5). */
  private async theWhatsAppLineForAParticipant(email: string, participantId: string): Promise<string> {
    try {
      const groundId = (await (this.prisma as any).groundParticipant.findUnique({ where: { id: participantId }, select: { groundId: true } }))?.groundId;
      return groundId ? await this.theWhatsAppLine(email, { kind: 'REMINDER', groundId }, false) : '';
    } catch {
      /* A reminder never fails for want of this line. */
      return '';
    }
  }

  buildInviteUrl(inviteToken: string): string {
    return `${this.frontendUrl}/invite?token=${inviteToken}`;
  }

  /**
   * The address of an open check-in. This was built by string concatenation inside the reminder
   * cron and nowhere else, which is why nothing but a scheduled email could ever produce one.
   */
  buildCheckInUrl(checkInId: string): string {
    return `${this.frontendUrl}/checkin/${checkInId}`;
  }

  /** Where somebody opens a new one. Here rather than inline, for the same two reasons as
      above: one place knows the path, and the copy guard reads literals in this file. */
  buildNewCheckInUrl(): string {
    return `${this.frontendUrl}/grounds/new`;
  }

  /**
   * DECIDED ON THE CREDENTIAL AND AN EXPLICIT FLAG, NOT ON NODE_ENV (fix plan D20). This returned
   * true whenever NODE_ENV was anything but production, so a staging deployment with real
   * credentials and NODE_ENV unset silently sent nothing, and the log line was the only evidence.
   * Now: mail goes to Resend only when EMAIL_SENDS_FOR_REAL=true AND the key is real. A misjudged
   * condition here starts sending real mail from a staging box, so the flag is explicit.
   */
  private isDev(): boolean {
    return !this.canSendForReal();
  }

  private keyIsAPlaceholder(): boolean {
    const apiKey = this.configService.get<string>('resend.apiKey') ?? '';
    return !apiKey || apiKey.startsWith('re_...') || apiKey === 're_test';
  }

  /**
   * THE CLIENT IS MADE ON THE FIRST REAL SEND, NOT WHEN THE API STARTS.
   *
   * Found by the screens workspace on 26 September 2026, setting up a second computer.
   * `api/.env.example` says to leave `RESEND_API_KEY` empty, and with it empty the API would not
   * start at all: the constructor built a Resend client, Resend refuses an empty key, and the whole
   * process died with "Missing API key" before anything else ran.
   *
   * The service already knew better everywhere else. `keyIsAPlaceholder` treats an empty key,
   * `re_...` and `re_test` as the same thing - nothing leaves this computer and every send is
   * written to the log instead - and the send path below only reaches the client when
   * `canSendForReal()` is true. The one line that made the client was never told.
   *
   * So it is made here, on demand, and an empty key now behaves exactly like a fake one, which is
   * what the example file has always promised. Their workaround of setting `re_test` is no longer
   * needed, though it still works.
   */
  private theResendClient(): Resend {
    if (!this.resend) this.resend = new Resend(this.configService.get<string>('resend.apiKey'));
    return this.resend;
  }

  private canSendForReal(): boolean {
    return this.configService.get<boolean>('resend.sendsForReal') === true && !this.keyIsAPlaceholder();
  }

  /** A deployment that cannot send says so at boot, once, where the deploy log is read. */
  onModuleInit(): void {
    const deployed = (process.env.NODE_ENV ?? 'development') === 'production';
    if (this.canSendForReal()) { this.logger.log('Mail is sent for real through Resend.'); return; }
    const because = this.keyIsAPlaceholder() ? 'RESEND_API_KEY is missing or a placeholder' : 'EMAIL_SENDS_FOR_REAL is not "true"';
    const line = `No mail leaves this deployment: ${because}. Every send is logged here instead.`;
    if (deployed) this.logger.error(line); else this.logger.warn(line);
  }

  /**
   * WHETHER THIS PERSON WANTS THIS KIND OF MAIL.
   *
   * Looked up here, once, rather than at each sender — the opt-out was honoured in three of nine
   * senders and every one of those files looked right on its own. See
   * `nothing-goes-out-that-was-turned-off.ts` for the two kinds and the line between them.
   */
  private async wouldTheyRatherNot(to: string, sender: string, context?: DeliveryContext): Promise<string | null> {
    const kind = whatThisMailIs(sender);
    if (kind === 'the way back in' || kind === 'operational') return null;
    /* GROUNDWORK IS PAUSED THERE (2 November 2026): four weeks after its free month ended, with no plan chosen. Nothing about the work
       goes until it pays; getting in and paying always do. Asked here, once, for every mail, sent now or held for later. */
    if (aPauseStops(kind) && (await thisOrganisationIsPaused(this.prisma, await theOrganisationAMailIsAbout(this.prisma, to, context)))) {
      return GROUNDWORK_IS_PAUSED_THERE;
    }

    const address = to.trim().toLowerCase();
    /* NOBODY WHO WAS REMOVED IS WRITTEN TO (run 7): what a sender "decided to send" or what was "asked for" about work they have left. One owner, asked here for every mail. */
    if (await aPersonWhoWasRemoved(this.prisma as any, address)) return 'they were removed from the check-in, and nothing more is sent to them';
    /*
     * WE STOP WRITING TO A DEAD ADDRESS. A hard bounce was recorded and mirrored, and then the daily
     * sweeps kept mailing it, damaging the sending domain for every tenant. The latest delivery to
     * this address decides: bounced, and nothing delivered since, is dead. The way back in is exempt
     * (it returned above) - refusing a sign-in link to a mailbox that was once full would be a lockout
     * with no way out, and a successful delivery of it is exactly what revives the address.
     */
    const latest = await this.prisma.emailDelivery
      .findFirst({ where: { email: { equals: address, mode: 'insensitive' } }, orderBy: { createdAt: 'desc' }, select: { status: true } })
      .catch(() => null);
    if (latest?.status === 'BOUNCED') return 'the last mail to this address bounced hard, and nothing since has been delivered';
    /* THE STOP LINK STOPS EVERY ENGINE. `remindersStoppedAt` was read by one nudge engine of three;
       it is read here, once, whenever the mail is about a participant. */
    const stopped = context?.participantId
      ? await this.prisma.groundParticipant.findUnique({ where: { id: context.participantId }, select: { remindersStoppedAt: true } }).catch(() => null)
      : null;
    const byAddress = await (async () => this.prisma.emailAddressPreference.findUnique({ where: { email: address }, select: { unsubscribedAt: true } }))().catch(() => null);
    const [user, preference] = await Promise.all([
      this.prisma.user.findUnique({ where: { email: address }, select: { emailNotifications: true, isActive: true, deletedAt: true } }),
      /* Preferences are keyed by (organisation, externalId) and hold no address, so the roster is
         the way in. ANY unsubscribed row for this address stops the mail: somebody who used the
         link said "stop hearing from us", not "stop hearing from one of your tenants" — and
         answering per-organisation would also tell them which ones they are in. */
      this.prisma.person
        .findMany({
          where: { email: { equals: address, mode: 'insensitive' } },
          select: { organizationId: true, externalId: true },
        })
        .then(async (people) => {
          if (people.length === 0) return null;
          const rows = await this.prisma.emailPreference.findMany({
            where: { OR: people.map((p) => ({ organizationId: p.organizationId, personExternalId: p.externalId })) },
            select: { unsubscribedAt: true, roundDigest: true, nudges: true },
          });
          if (!rows.length) return null;
          /* Any unsubscribed row stops; a per-kind switch turned off on any row is off. */
          return {
            unsubscribedAt: rows.find((r) => r.unsubscribedAt)?.unsubscribedAt ?? null,
            roundDigest: rows.every((r) => r.roundDigest),
            nudges: rows.every((r) => r.nudges),
          };
        })
        .catch(() => null),
    ]);

    /* Nobody to ask: a participant invited by address has no account and no preference, and
       refusing to write to them would mean nobody could ever be invited. */
    if (!user && !preference && !stopped && !byAddress?.unsubscribedAt) return null;

    /* APPROVED LEAVE, BY DATES ONLY (week 23). A reminder or a "you have missed" mail does not go to
       somebody who is away today. Only asked for the senders that chase a person to answer. */
    const theirId = user && NOT_SENT_WHILE_AWAY.has(sender)
      ? (await this.prisma.user.findUnique({ where: { email: address }, select: { id: true } }).catch(() => null))?.id ?? null
      : null;
    const awayUntil = theirId
      ? (await whoIsAwayOn(this.prisma as any, [theirId], null).catch(() => new Map<string, string>())).get(theirId) ?? null
      : null;

    const answer = whetherToSend(kind, {
      emailNotifications: user?.emailNotifications,
      unsubscribedAt: preference?.unsubscribedAt ?? byAddress?.unsubscribedAt ?? null,
      remindersStoppedAt: stopped?.remindersStoppedAt ?? null,
      wantsDigest: preference?.roundDigest,
      wantsNudges: preference?.nudges,
      stillHere: context?.answersWhatTheyWrote ? true : user ? user.isActive && !user.deletedAt : undefined,
      awayUntil,
    }, sender);
    return answer.send ? null : answer.because;
  }

  /**
   * THE LINK THAT MAKES "SIMPLY IGNORE THIS" TRUE.
   *
   * Minted here rather than by six callers, and kept once minted - the invite token is cleared on
   * accept and the reminders outlive it, so a stop link tied to that one would die exactly when it
   * starts being needed. Returns null when there is no participant to tie it to (a mail to a lead
   * about their own check-in has a different way out), and never throws: a failure to build the
   * footer must not be the reason somebody's invitation does not arrive.
   */
  /**
   * SOMEBODY IS WAITING TO BE LET INTO YOUR ORGANISATION.
   *
   * To the admins, because they are the only people who can answer it, and adding a person to the
   * organisation is now their decision rather than a side effect of somebody else's invitation.
   */
  async sendSomebodyIsWaiting(
    to: string, adminFirstName: string, who: string, addedBy: string, checkInLabel: string | null,
    /* U.4 review: the subject names the person and the organisation when both are known, rather than
       an address and "your organisation". A name is only ever one the person gave, never guessed. */
    known: { name?: string | null; organisationName?: string | null; cameThroughTheLink?: boolean; cameThroughTheOrganisationsLink?: boolean; theReaderInvitedThem?: boolean } = {},
  ): Promise<void> {
    const name = (known.name ?? '').trim();
    const org = (known.organisationName ?? '').trim();
    /* AN ADDRESS IS NEVER A NAME (Hafsah, 6 October). With no name the person is "Someone", and the address the admin needs is said in a sentence of its own,
       never in the subject or where the name goes. `who` is the address they were invited with. */
    const named = name && !name.includes('@') ? name : 'Someone';
    const by = theInviter(addedBy);
    await this.sendEmail({
      to,
      subject: `${named} is waiting to be let into ${org || 'your organisation'}.`,
      html: this.layout(
        `<p>${greeting(adminFirstName)}</p>
         <p>${theyCameHow(named, checkInLabel, by, known)}, and they are not in your organisation yet.${named === 'Someone' && who?.includes('@') ? ` The address they ${known.cameThroughTheLink || known.cameThroughTheOrganisationsLink ? 'gave' : 'were invited with'} is <strong>${escapeHtml(who)}</strong>.` : ''}</p>
         <p>${checkInLabel
           /* Somebody waiting does their own check-in meanwhile (Hafsah, 26 November 2026), so the admin is not told they cannot start. */
           ? 'They can do their own check-in in the meantime, and the board and the reports open for them once you let them in.'
           : 'They can sign in, and they see nothing of your organisation until you let them in.'}</p>
         <p><a href="${this.frontendUrl.replace(/\/$/, '')}/org/members" style="${MAIL_BUTTON}">See who is waiting</a></p>`,
      ),
    }, undefined, 'sendSomebodyIsWaiting');
  }

  /**
   * "ASK WAIRIMU FOR MORE TIME" (U.3, #/join/outoftime). The lead gets the request with one button,
   * which opens the check-in where giving it more time is one press and reopens it.
   */
  async sendMoreTimeAsked(to: string, leadFirstName: string | null, who: string, checkInLabel: string, groundId: string, asked: { outOfTime?: boolean; theirWords?: string | null } = { outOfTime: true }): Promise<void> {
    /* Out of time, nobody can add to it until the lead gives it more; still open, the person needs longer to answer, in their own words (D-172). */
    const why = asked.outOfTime !== false
      ? 'It reached its end date, so nobody can add to it until you do. Everything already in it is kept.'
      : 'It is still open, and they need longer to answer it.';
    const words = asked.theirWords?.trim() ? `<p>${escapeHtml(who)} wrote, "${escapeHtml(asked.theirWords.trim())}"</p>` : '';
    await this.sendEmail({
      to,
      subject: `${who} asked for more time on ${checkInLabel}`,
      html: this.layout(
        `<p>${greeting(leadFirstName)}</p>
         <p><strong>${escapeHtml(who)}</strong> asked you to give <strong>${escapeHtml(checkInLabel)}</strong> more time. ${why}</p>${words}
         <p><a href="${this.frontendUrl.replace(/\/$/, '')}/grounds/${encodeURIComponent(groundId)}" style="${MAIL_BUTTON}">Give it more time</a></p>`,
      ),
    }, undefined, 'sendMoreTimeAsked');
  }

  /** And the answer, to the person who was waiting. */
  /*
   * BY NAME, AND WHICH CHECK-IN (messages test, 19 October, finding 15): Amos read "Hi, An admin at Drop Access (test) has approved you joining,
   * so the check-in you were invited to is open." with no name, though he gave it, and "invited", though he came by the link.
   */
  async sendYouAreInNow(to: string, organizationName: string, known: { firstName?: string | null; checkInLabel?: string | null; letInBy?: string | null } = {}): Promise<void> {
    const by = (known.letInBy ?? '').trim();
    const letInBy = by && !by.includes('@') && by !== 'Someone' ? `${escapeHtml(by)}, an admin at <strong>${escapeHtml(organizationName)}</strong>,` : `An admin at <strong>${escapeHtml(organizationName)}</strong>`;
    const what = known.checkInLabel?.trim() ? `your check-in for <strong>"${escapeHtml(known.checkInLabel.trim())}"</strong> is open` : 'your check-in is open';
    await this.sendEmail({
      to,
      subject: `You can start your check-in now`,
      html: this.layout(
        `<p>${greeting(known.firstName ?? null)}</p>
         <p>${letInBy} has let you in, so ${what}.</p>
         <p><a href="${this.frontendUrl.replace(/\/$/, '')}/grounds" style="${MAIL_BUTTON}">Open my check-in</a></p>`,
      ),
    }, undefined, 'sendYouAreInNow');
  }

  /**
   * AND WHOEVER INVITED THEM IS TOLD TOO (U.4). The People page says "Letting someone in tells them
   * straight away, and tells whoever invited them." Only the person was told, so the second half was
   * not true: the lead found out when an answer arrived, or did not.
   */
  async sendTheyAreInNow(to: string, firstName: string, who: string, checkIn: string | null, address?: string | null): Promise<void> {
    /* With no name, "the person you invited", and the address they were invited with in its own sentence, never in the name's place. */
    const nameless = !who?.trim() || who.trim() === 'Someone' || who.includes('@');
    await this.sendEmail({
      to,
      subject: nameless ? 'The person you invited can check in now' : `${who} can check in now`,
      html: this.layout(
        `<p>${greeting(firstName)}</p>
         <p>An admin has let in ${nameless ? 'the person you invited' : `<strong>${escapeHtml(who)}</strong>`}, so they can start ${checkIn ? `<strong>${escapeHtml(checkIn)}</strong>` : 'the check-in you invited them to'}. They have been told.${nameless && address?.includes('@') ? ` The address you invited them with is <strong>${escapeHtml(address)}</strong>.` : ''}</p>`,
      ),
    }, undefined, 'sendTheyAreInNow');
  }

  /**
   * A decline goes to whoever did the inviting, NOT to the person declined.
   *
   * "A company you were invited to has refused you" is a message with nothing in it a person can
   * act on, from an organisation they have no relationship with. The lead who invited them is the
   * one who can say something useful, and the one who needs to know their check-in is short a
   * person.
   */
  async sendTheyWereNotLetIn(to: string, firstName: string, who: string, reason: string | null, address?: string | null): Promise<void> {
    /* With no name, "the person you invited", and the address in its own sentence, never in the name's place (Hafsah, 6 October). */
    const nameless = !who?.trim() || who.trim() === 'Someone' || who.includes('@');
    await this.sendEmail({
      to,
      subject: nameless ? 'The person you invited was not added to your organisation' : `${who} was not added to your organisation`,
      html: this.layout(
        `<p>${greeting(firstName)}</p>
         <p>An admin has decided not to add ${nameless ? 'the person you invited' : `<strong>${escapeHtml(who)}</strong>`} to your organisation, so they cannot check in on it.${nameless && address?.includes('@') ? ` The address you invited them with is <strong>${escapeHtml(address)}</strong>.` : ''}</p>
         ${reason ? `<p style="border-left:3px solid #EDE5D6;padding:8px 14px;margin:18px 0;color:#4E4236;">${escapeHtml(reason)}</p>` : ''}
         <p>They have not been told. If they should hear anything about it, that is yours to say.</p>`,
      ),
    }, undefined, 'sendTheyWereNotLetIn');
  }

  /**
   * The unsubscribe link for this address, minted if it does not exist yet. Preferences are keyed by
   * (organisation, person on the roster), so an address with no Person row anywhere has nothing to
   * hang a token on and gets no footer - that is a participant invited by address before they exist
   * here, and the invite itself already says ignoring it is enough.
   */
  private async theWayToStopHearingFromUs(to: string): Promise<string | null> {
    try {
      const person = await this.prisma.person.findFirst({
        where: { email: { equals: to.trim().toLowerCase(), mode: 'insensitive' } },
        select: { organizationId: true, externalId: true },
      });
      if (!person) {
        /* NOBODY ON ANY ROSTER STILL GETS A WAY OUT (decision 109). Somebody invited by address, or with only
           an account, is kept by the address alone. */
        const address = to.trim().toLowerCase();
        const row = await this.prisma.emailAddressPreference.upsert({
          where: { email: address },
          create: { email: address, unsubscribeToken: crypto.randomBytes(32).toString('base64url') },
          update: {},
          select: { unsubscribeToken: true },
        });
        return `${this.frontendUrl.replace(/\/$/, '')}/unsubscribe/${row.unsubscribeToken}`;
      }
      const pref = await this.prisma.emailPreference.upsert({
        where: { organizationId_personExternalId: { organizationId: person.organizationId, personExternalId: person.externalId } },
        create: { organizationId: person.organizationId, personExternalId: person.externalId, unsubscribeToken: crypto.randomBytes(32).toString('base64url') },
        update: {},
        select: { unsubscribeToken: true },
      });
      return `${this.frontendUrl.replace(/\/$/, '')}/unsubscribe/${pref.unsubscribeToken}`;
    } catch (err: any) {
      this.logger.warn(`Could not build an unsubscribe link for ${to}: ${err?.message}`);
      return null;
    }
  }

  private async theWayToStopBeingChased(participantId?: string): Promise<string | null> {
    if (!participantId) return null;
    try {
      const row = await this.prisma.groundParticipant.findUnique({
        where: { id: participantId },
        select: { stopRemindersToken: true },
      });
      if (!row) return null;
      let token = row.stopRemindersToken;
      if (!token) {
        token = crypto.randomBytes(32).toString('base64url');
        await this.prisma.groundParticipant.update({
          where: { id: participantId },
          data: { stopRemindersToken: token },
        });
      }
      return STOP_LINE(`${this.frontendUrl.replace(/\/$/, '')}/stop-reminders/${token}`);
    } catch (err: any) {
      this.logger.warn(`Could not build a stop-reminders link for participant ${participantId}: ${err.message}`);
      return null;
    }
  }

  private async sendEmail(
    /** `text` only where the plain words cannot be read off the HTML well, as with a table (the daily delivery alert). */
    options: { to: string; subject: string; html: string; text?: string; replyTo?: string; attachments?: AnAttachment[] },
    context?: DeliveryContext,
    /** Which sender this is. Defaulted so nothing breaks, and every sender passes it. */
    sender?: string,
  ): Promise<string | undefined> {
    /* What a builder wrote in a template for the next builder is never sent to a reader, whose mail client can show the source. */
    options = { ...options, html: withoutDeveloperComments(options.html) };
    /*
     * AN ADDRESS NOBODY GAVE US IS NEVER WRITTEN TO.
     *
     * Somebody answering through the open link has a participant row before they have given an
     * address, and that row carries a placeholder on a domain that cannot receive mail. Nothing
     * should ever send to it, and "nothing should" is not a guarantee - a nudge, a report-ready
     * mail or a reminder would each reach for it in the ordinary course of things. So the mailer
     * refuses it by name, first, before any other rule gets a say. See the-open-link.
     */
    if (/@unclaimed\.invalid$/i.test(options.to ?? '')) {
      this.logger.log(`Not sending "${options.subject}": that check-in has no address on it yet.`);
      return undefined;
    }
    /* The day's one message is asked about, sent and written down in one turn of this person's, so two at once are never both the first (one-routine-message-a-day.ts). */
    return inTheirTurn(this.prisma, context?.answeringNow ? null : sender, { email: options.to }, () => this.sendInTheirTurn(options, context, sender));
  }

  private async sendInTheirTurn(options: AMail, context?: DeliveryContext, sender?: string): Promise<string | undefined> {
    /* The one outbox is asked at the one door to the mail service (deliverNow), so a mail held now claims its key only when it goes. */
    /* ONE UNASKED MESSAGE A PERSON A DAY, ACROSS EMAIL AND WHATSAPP TOGETHER, asked after the person's own wishes (one-routine-message-a-day.ts). */
    const wish = sender ? await this.wouldTheyRatherNot(options.to, sender, context) : null;
    const becomes: WhatBecomesOfIt = wish || !sender || context?.answeringNow ? 'goes' : await whatBecomesOfIt(this.prisma as any, sender, { email: options.to });
    const rather = wish ?? this.whyItIsNotSent(becomes, sender);
    if (rather) {
      /* Logged rather than silent: an email that did not go out for a good reason is still a thing
         somebody may be waiting for, and "nothing happened" is the hardest kind of bug to chase. */
      this.logger.log(`Not sending "${options.subject}" to ${options.to}: ${rather}`);
      this.writeItDown(options, sender, 'suppressed', rather);
      if (context) context.outcome = 'suppressed';
      await giveTheAskBack(this.prisma, context?.sendKey);
      return undefined;
    }

    /*
     * NOTHING LANDS AT 3AM, AND NOTHING IS LOST EITHER. Quiet hours were honoured by one sender, the
     * digest - and it DROPPED the mail, so a round that completed at 21:00 local was never announced.
     * Every other cron sent on a fixed UTC clock. Now every mail we decided to send asks the one rule
     * here, and one refused for the hour is written down with the moment it may go, and sent then by
     * held-mail.cron.ts. The way-back-in and asked-for mails go at once: somebody who just asked for
     * a sign-in link is awake.
     */
    /* THE LEAD'S SUMMARY WINS (standing decision, 18 October; Drop Access run 1, item 16): the day's mail to somebody who runs a check-in
       waits for the morning summary, and then goes only if the summary did not. See one-routine-message-a-day.ts. */
    if (becomes === 'after the summary') {
      const after = justAfterTheSummary(new Date());
      if (await this.keepUntil(options, context, sender!, after, `waits for the lead's morning summary; goes at ${after.toISOString()} only if the summary did not`)) return undefined;
    }
    /* Every mail but the way back in and the running of the product (release plan Part 0, Drop Access run 1 item 12): "Joseph Kariuki has
       checked in" was an asked-for mail and went at half past two in the morning in Nairobi. Quiet hours hold it until seven. */
    if (!context?.answeringNow && sender && (whatThisMailIs(sender) === 'we decided to send it' || whatThisMailIs(sender) === 'asked for' || whatThisMailIs(sender) === 'about paying')) {
      const held = await this.holdForTheMorning(options, context, sender);
      if (held) { if (context) context.outcome = 'held'; return undefined; }
    }
    /* ONE MESSAGE A DAY AT MOST (the burden test): a digest after the day's message is kept, and goes inside tomorrow's. */
    if (becomes === 'had one') {
      const tomorrow = justAfterTheSummary(new Date(Date.now() + 24 * 60 * 60 * 1000));
      if (await this.keepUntil(options, context, sender!, tomorrow, `they have had their one message today; it goes with tomorrow's, by ${tomorrow.toISOString()}`)) return undefined;
    }
    if (context) context.outcome = undefined;
    const went = await this.withWhatWaitedForTheirDay(options.to, sender, (waited) => this.deliverNow(options, context, sender, ...(waited.length ? [waited] : [])));
    if (context && context.outcome !== 'suppressed') context.outcome = 'sent';
    return went;
  }

  /** Why this mail is not sent at all, or null: news about a check-in (THE_DAYS_DIGESTS) is kept for tomorrow's message instead. */
  private whyItIsNotSent(becomes: WhatBecomesOfIt, sender?: string | null): string | null {
    if (becomes === 'asks nothing') return 'It asks nothing of them, so it stays on the page they open.';
    return becomes === 'had one' && !THE_DAYS_DIGESTS.has(sender ?? '') ? THEY_HAD_ONE_TODAY : null;
  }

  /** The mail is written down to go later. True when it was; one that cannot be written down goes now, so nothing is lost. */
  private async keepUntil(options: AMail, context: DeliveryContext | undefined, sender: string, notBefore: Date, because: string, heldFor?: 'quiet-hours'): Promise<boolean> {
    try {
      /* With its Reply-To, which the held row has no column for: without it the copy that goes later cannot be answered. */
      const kept = { ...(context ?? { kind: 'OTHER' }), ...(heldFor ? { heldFor } : {}), ...(options.replyTo ? { heldReplyTo: options.replyTo } : {}) };
      await this.prisma.scheduledEmail.create({ data: { toAddress: options.to, subject: options.subject, html: options.html, sender, context: kept as any, notBefore, ...this.heldCopyOfTheFiles(options) } });
      this.writeItDown(options, sender, 'held', because);
      if (context) context.outcome = 'held';
      return true;
    } catch (err: any) {
      this.logger.warn(`Could not hold "${options.subject}" for ${options.to}: ${err?.message}; sending now.`);
      return false;
    }
  }

  /**
   * THE DAY'S MESSAGE CARRIES WHAT WAITED FOR IT, as one mail (deliverNow's `together`). Each digest is claimed before it is sent, as the held-mail
   * sweep claims its rows, so it goes once; a mail that could not go lets go of them again.
   */
  private async withWhatWaitedForTheirDay<T>(to: string, sender: string | undefined, send: (waited: { options: AMail; context?: DeliveryContext; sender?: string }[]) => Promise<T>): Promise<T> {
    if (!sender || !THE_DAYS_EMAILS.has(sender)) return send([]);
    const rows: any[] = await Promise.resolve((this.prisma as any).scheduledEmail?.findMany?.({ where: { sentAt: null, sender: { in: [...THE_DAYS_DIGESTS] }, toAddress: { in: [...new Set([to, to.trim().toLowerCase()])] } }, orderBy: { createdAt: 'asc' }, take: 10 })).catch(() => []) ?? [];
    const taken: string[] = [];
    const waited: { options: AMail; context?: DeliveryContext; sender?: string }[] = [];
    try {
      for (const row of Array.isArray(rows) ? rows : []) {
        const claimed = await Promise.resolve(this.prisma.scheduledEmail.updateMany({ where: { id: row.id, sentAt: null }, data: { sentAt: new Date() } })).catch(() => ({ count: 0 }));
        if (!claimed?.count) continue;
        taken.push(row.id);
        const mail = await this.aHeldMailThatMayGo(row);
        if (mail) waited.push(mail);
      }
      return await send(waited);
    } catch (err) {
      if (taken.length) await this.prisma.scheduledEmail.updateMany({ where: { id: { in: taken } }, data: { sentAt: null } }).catch(() => undefined);
      throw err;
    }
  }

  /**
   * The one place quiet hours are read for a held mail: the person's own zone (else the organisation's) and their own quiet hours, from their
   * roster row, as they are right now. The moment the mail may go when it is quiet, null when it may go now or nobody on the roster is meant.
   */
  private async quietUntil(to: string, now: Date): Promise<Date | null> {
    const person = await this.prisma.person.findFirst({
      where: { email: { equals: to.trim().toLowerCase(), mode: 'insensitive' } },
      select: { organizationId: true, externalId: true, timezone: true },
    });
    /*
     * SOMEBODY WITH NO ROSTER ROW HAS THE ORGANISATION'S NIGHT TOO (release test, 21 November 2026, bug 91). Mail to an address with no
     * roster row was never held, so report-ready mails and a nudge went out at three minutes past midnight while every other message,
     * WhatsApp included (quiet-hours-are-the-organisations.ts), waited for seven. Their organisation's zone and the default hours are
     * the rule for them, the same one WhatsApp reads.
     */
    if (!person) {
      const user = await Promise.resolve((this.prisma as any).user?.findFirst?.({ where: { email: { equals: to.trim().toLowerCase(), mode: 'insensitive' } }, select: { organizationId: true } })).catch(() => null);
      if (!user?.organizationId) return null;
      const zone = await theOrganisationsZone(this.prisma as any, user.organizationId).catch(() => null);
      return inQuietHours(now, zone, null) ? nextAllowedMoment(now, zone, null) : null;
    }
    const prefs = await this.prisma.emailPreference.findUnique({
      where: { organizationId_personExternalId: { organizationId: person.organizationId, personExternalId: person.externalId } },
      select: { quietBeforeHour: true, quietAfterHour: true },
    });
    /* Their own zone, else the organisation's (Hafsah, 14 October): mail held overnight went at 8 in UTC, which is 11 in Nairobi. */
    const zone = person.timezone ?? (await theOrganisationsZone(this.prisma as any, person.organizationId).catch(() => null));
    if (!inQuietHours(now, zone, prefs)) return null;
    return nextAllowedMoment(now, zone, prefs);
  }

  /** Whether a mail held for quiet hours may go now: its moment has come, or the person's hours or zone were changed and it is no longer quiet. */
  async mayGoNow(to: string): Promise<boolean> {
    return (await this.quietUntil(to, theQuietHoursNow()).catch(() => null)) === null;
  }

  /** Quiet hours hold the mail until the next allowed moment. True when it was held. */
  private async holdForTheMorning(options: { to: string; subject: string; html: string; replyTo?: string; attachments?: AnAttachment[] }, context: DeliveryContext | undefined, sender: string): Promise<boolean> {
    /* A reply to somebody who has just written to the assistant goes at once: they are awake, and a held copy would lose its Reply-To. */
    if (sender === 'sendTheAssistantsReply') return false;
    const notBefore = await this.quietUntil(options.to, theQuietHoursNow()).catch((err: any) => { this.logger.warn(`Could not read the quiet hours of ${options.to}: ${err?.message}; sending now.`); return null; });
    /* Marked as held for quiet hours, so that the sweep asks the person's hours again and lets it go as soon as they are no longer quiet. */
    return !!notBefore && this.keepUntil(options, context, sender, notBefore, `quiet hours; goes at ${notBefore.toISOString()}`, 'quiet-hours');
  }

  /** The files a held mail carries, in the form the column keeps. Nothing for a mail with none. */
  private heldCopyOfTheFiles(options: { attachments?: AnAttachment[] }): { attachments?: any } {
    const held = holdTheAttachments(options.attachments);
    return held ? { attachments: held as any } : {};
  }

  /**
   * Held mail, when its moment has come: one row, or every row due to one person at once. Skips the hold and the preference gate, both
   * already asked. Each row is decided on its own; the ones that go, go as one mail (held-mail.cron.ts, recording 18, F5.E5).
   */
  async deliverHeld(held: AHeldMail | readonly AHeldMail[]): Promise<void> {
    const rows: readonly AHeldMail[] = Array.isArray(held) ? held : [held as AHeldMail];
    const theDays = rows.find((r) => r.sender && THE_DAYS_EMAILS.has(r.sender));
    return inTheirTurn(this.prisma, theDays?.sender, { email: theDays?.toAddress }, () => this.deliverHeldInTheirTurn(rows));
  }

  private async deliverHeldInTheirTurn(rows: readonly AHeldMail[]): Promise<void> {
    const going: { options: AMail; context?: DeliveryContext; sender?: string }[] = [];
    for (const row of rows) {
      /* Their summary is still to come, so it waits for it; their day's message has gone, so news about a check-in waits for the next, however many days that is. */
      const becomes = row.id && row.sender ? await whatBecomesOfIt(this.prisma as any, row.sender, { email: row.toAddress }) : 'goes';
      if (becomes === 'after the summary' || (becomes === 'had one' && THE_DAYS_DIGESTS.has(row.sender!))) {
        const notBefore = justAfterTheSummary(new Date(Date.now() + (becomes === 'after the summary' ? 0 : 24 * 60 * 60 * 1000)));
        await this.prisma.scheduledEmail.updateMany({ where: { id: row.id }, data: { sentAt: null, notBefore, context: { ...((row.context as any) ?? {}), heldFor: 'their-day' } } });
        continue;
      }
      const mail = await this.aHeldMailThatMayGo(row);
      if (mail) going.push(mail);
    }
    /* One goes as it always went; several to one person go together, through the one door (deliverNow). */
    const [first, ...rest] = going;
    if (!first) return;
    const theDays = going.find((g) => g.sender && THE_DAYS_EMAILS.has(g.sender))?.sender;
    await this.withWhatWaitedForTheirDay(first.options.to, theDays, (waited) => this.deliverNow(first.options, first.context, first.sender, [...rest, ...waited]));
  }

  /** A held mail as it is sent, or null where it may no longer go: they have stopped these emails, or had their one routine message another way. */
  private async aHeldMailThatMayGo(row: AHeldMail): Promise<{ options: AMail; context?: DeliveryContext; sender?: string } | null> {
    const options: AMail = { to: row.toAddress, subject: row.subject, html: row.html, ...((row.context as any)?.heldReplyTo ? { replyTo: (row.context as any).heldReplyTo } : {}), attachments: releaseTheAttachments(row.attachments) };
    const context = (row.context ?? undefined) as DeliveryContext | undefined;
    /* WHILE IT WAS HELD, SOMETHING MAY HAVE CHANGED: they may have stopped these emails, or been sent their one routine message another way. Asked again. */
    const rather = !row.sender ? null : (await this.wouldTheyRatherNot(row.toAddress, row.sender, context))
      ?? this.whyItIsNotSent(await whatBecomesOfIt(this.prisma as any, row.sender, { email: row.toAddress }), row.sender);
    if (!rather) return { options, context, sender: row.sender ?? undefined };
    this.logger.log(`Not sending the held "${row.subject}" to ${row.toAddress}: ${rather}`);
    await this.writeItDown(options, row.sender ?? undefined, 'suppressed', rather);
    /* The questions it carried were never put to anybody: they are let go of, so they are asked another day and never said to have been asked. */
    await giveTheAskBack(this.prisma, context?.sendKey);
    return null;
  }

  /**
   * THE MAIL'S KEY IN THE ONE OUTBOX (common/the-one-outbox.ts; fix plan, pattern 6). The same mail never goes twice: one a day for the same
   * thing, and an invitation once a day to a person for each check-in (D-049). News of the same kind goes once a day (two-week check, 21
   * and 22 January): how a session went is one mail a person a day; a report's news is one mail a check-in a day, the check-in read from its
   * own name. A sign-in link, a code or a password mail claims nothing: the person asked for it.
   */
  private theMailsKey(options: { to: string; subject: string; html: string; text?: string }, context?: DeliveryContext, sender?: string): string | null {
    const askedForNow = /sign-?in|magic|code|password|verify|security|otp|login/i.test(sender ?? '') || context?.kind === 'MAGIC_LINK';
    if (askedForNow) return null;
    /* The year-end files go once for one job, one version and one person, whatever the day: the key is the send key the caller made, and nothing else. */
    if (sender === 'sendTheYearEndFiles' && context?.sendKey) return theOutboxKey({ channel: 'email', to: options.to, kind: 'year-end-files', about: context.sendKey });
    /* An introduction goes once for one person on one channel, whatever the day: the key is the send key the caller made (executive-onboarding/the-introduction-delivery.ts). */
    if (sender === 'sendTheIntroduction' && context?.sendKey) return theOutboxKey({ channel: 'email', to: options.to, kind: 'introduction', about: context.sendKey });
    /* WHAT IS SAID IN ANSWER TO SOMEBODY IS KEYED ON WHAT IT SAYS, NOT ON ITS SUBJECT (Ebele round 1, I-03): the picture of her first forward was dropped because a short thank-you with the same subject had gone that day, and the batch was marked answered. Two different mails with one subject are two mails; the very same words twice within a minute are one. */
    const theWords = `${options.subject}\n${options.text ?? plainTextOf(options.html)}`;
    if (sender && /^(?:sendTheAssistantsReply|sendTheAnswerByEmail|sendTheMessageByEmail)$/.test(sender)) return theOutboxKey({ channel: 'email', to: options.to, kind: 'reply', text: theWords });
    const family = /^(?:sendRoundDigest|sendParticipantCheckedIn)$/.test(sender ?? '') ? 'session-news'
      : /^(?:sendReportReady|sendTheReportFollowUp)$/.test(sender ?? '') ? 'report-news' : null;
    const aboutWhich = family === 'report-news' ? (context?.groundId ?? /["“]([^"”]+)["”]/.exec(options.subject)?.[1] ?? null) : family === 'session-news' ? 'the-day' : (context?.groundId ?? context?.participantId ?? null);
    return theOutboxKey({ channel: 'email', to: options.to, kind: family ?? sender ?? context?.kind ?? null, about: aboutWhich, text: theWords });
  }

  /**
   * THE ONE DOOR TO THE MAIL SERVICE (Hafsah, 29 October). Every mail, sent now or held and sent later, reaches the mail service here and
   * nowhere else, and claims its key in the one outbox first: a key already claimed was already sent, and nothing goes. A mail the service
   * refused gives its key back. the-one-door.spec.ts fails if any other code reaches the mail service.
   */
  private async deliverNow(
    options: AMail,
    context?: DeliveryContext,
    sender?: string,
    /* Held mails to the same person that go with this one (deliverHeld): each claims its own key, and the ones still to go go as one mail. */
    together: readonly { options: AMail; context?: DeliveryContext; sender?: string }[] = [],
  ): Promise<string | undefined> {
    const going: { options: AMail; context?: DeliveryContext; sender?: string; key: string | null }[] = [];
    for (const m of [{ options, context, sender }, ...together]) {
      const key = this.theMailsKey(m.options, m.context, m.sender);
      if (await mayItGo(this.prisma, key)) { going.push({ ...m, key }); continue; }
      this.logger.log(`Not sending "${m.options.subject}": the same mail already went today.`);
      /* Written down like every other mail that did not go, so the ledger says why (release test, 21 November 2026, bug 17: no row said it). */
      this.writeItDown(m.options, m.sender, 'suppressed', 'the same mail already went today');
      if (m.context) m.context.outcome = 'suppressed';
      await giveTheAskBack(this.prisma, m.context?.sendKey);
    }
    const [first, ...rest] = going;
    if (!first) return undefined;
    const theMail: AMail = !rest.length ? first.options : {
      ...first.options,
      subject: `${first.options.subject}, and ${rest.length === 1 ? 'one more message' : `${aNumberInWords(rest.length)} more messages`}`,
      html: going.map((g) => g.options.html).join('<hr style="border:none;border-top:1px solid #EDE5D6;margin:28px 0;">'),
      attachments: going.flatMap((g) => g.options.attachments ?? []),
    };
    try {
      return await this.throughTheDoor(theMail, first.context, first.sender, rest);
    } catch (err) {
      for (const g of going) await letItGoAgain(this.prisma, g.key);
      throw err;
    }
  }

  private async throughTheDoor(
    options: AMail,
    context?: DeliveryContext,
    sender?: string,
    /* Held mails that went inside this one (deliverHeld): each is written down as sent, as if it had gone alone. */
    carried: readonly { options: AMail; context?: DeliveryContext; sender?: string }[] = [],
  ): Promise<string | undefined> {
    /*
     * A REPLY TO A REMINDER OR AN INVITATION REACHES THE ASSISTANT. Decided here, at the one place every mail (sent now or held and sent later)
     * passes, from who the mail is for, so no sender has to remember it and a held copy does not lose it. Where the mail is about a check-in
     * somebody is in, replying to it goes to their organisation's assistant address (the-assistants-address.ts), which reads the reply as theirs.
     */
    /* WHAT A MAIL MAY CARRY IS CHECKED HERE, AT THE ONE DOOR (attachments.ts): a mail with a file that may not go is refused whole, never sent without it. */
    const whyNot = whyTheseCannotGo(options.attachments);
    if (whyNot) {
      this.logger.error(`Not sending "${options.subject}" to ${options.to}: ${whyNot}`);
      this.writeItDown(options, sender, 'failed', whyNot);
      throw new Error(whyNot);
    }
    if (!options.replyTo) {
      const assistant = await theAssistantTheyCanReplyTo(this.prisma, context);
      if (assistant) options = { ...options, replyTo: assistant };
    }
    /* NO INTERNAL NAME OR PLACEHOLDER IS EVER MAILED (night quality run 2). The last line, for every sender. */
    options = { ...options, subject: aPersonNeverReadsAnInternalName(options.subject, `mail "${sender ?? 'unnamed'}" subject`, this.logger), html: aPersonNeverReadsAnInternalName(options.html, `mail "${sender ?? 'unnamed'}"`, this.logger) };

    /*
     * WHAT GROUNDWORK IS, on the mails where somebody might not know. Appended here rather than
     * written into forty-two templates, which is forty-two chances to forget — and the ones that
     * forgot were the ones nobody had read recently. See what-groundwork-is.ts for why the way-back-in
     * mails are excluded.
     */
    /* No paragraph about Groundwork and no note about who sees what on any mail (release batch 1, 4 November 2026). Who can see what never changes. */

    /*
     * EVERY MESSAGE CARRIES A WAY OUT, A TEXT PART, AND ITS OWN HEADERS - HERE, ONCE, FOR ALL
     * FORTY-EIGHT SENDERS. The unsubscribe link was composed in one template (the digest) and nowhere
     * else, and no mail carried a text part or a List-Unsubscribe header, which is what a mail client
     * shows its own "unsubscribe" button from. The way-back-in mails (a sign-in link, a password
     * reset) are transactional and carry no footer: stopping those is not something anybody means.
     */
    /* THE STOP LINK IS ONLY ON MAIL THE STOP ACTUALLY STOPS (8 October). An unsubscribed person is still sent what they asked for (a report they took part in, a review
       appeal, an invitation) and what is about running the product, so "stop them here" under those promised something that was not true. It is on what we decide to send. */
    const wayOut = sender && whatThisMailIs(sender) === 'we decided to send it' ? await this.theWayToStopHearingFromUs(options.to) : null;
    if (wayOut) options = { ...options, html: `${options.html}${UNSUBSCRIBE_FOOTER(wayOut)}` };
    const text = options.text ?? plainTextOf(options.html);
    /* THE KIT'S LOOK, PUT ON ONCE AND LAST (the-kits-look-in-an-email.ts): after every footer, so the footer sits inside the card, and after
       the text part is read, so the frame adds nothing to the words. Only what goes out wears it: the links read below for a local run are
       the mail's own, never the font sheet's. */
    const dressed = dressedInTheKitsLook(options.html);
    /* Sent as the organisation's assistant, at the same address (whoAMailIsFrom). */
    const from = await whoAMailIsFrom(this.prisma, this.fromEmail, options, context);
    /* The one-click POST goes to the API, not the page: a mail program posts it with no person reading anything. */
    const apiOrigin = (this.configService.get<string>('app.publicApiUrl') || '').replace(/\/$/, '');
    /* RFC 8058: the one-click header is promised only where the address in it really takes a POST and stops the mail with no page. That is the API's
       route, so it needs PUBLIC_API_URL. Without it the mail carries only the link to the page, and no one-click promise it cannot keep. */
    const headers: Record<string, string> | undefined = wayOut
      ? (apiOrigin
        ? { 'List-Unsubscribe': `<${apiOrigin}/api/v1/unsubscribe/${wayOut.split('/unsubscribe/')[1]}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' }
        : { 'List-Unsubscribe': `<${wayOut}>` })
      : undefined;

    if (this.isDev()) {
      this.logger.warn(`[DEV EMAIL] To: ${options.to} | Subject: ${options.subject}`);
      /* The body no longer goes to the log (G4): it is somebody's words and it carries their links.
         The links below are what a local run needs to follow the journey; the prose is not. */
      /* THE LINK, WHICH THE BODY ABOVE HAS JUST THROWN AWAY.
         Stripping the tags leaves the anchor TEXT and drops the href, so the one thing anybody
         testing locally needs — the address the person would click — was the one thing not in the
         log. Every link in the mail, in order, so a journey can be followed rather than inferred. */
      const links = [...options.html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
      if (links.length) this.logger.warn(`[DEV EMAIL] Links: ${links.join(' ')}`);
      // Also relay to local mailcatcher (127.0.0.1:1025) so persona tests can read links
      try {
        /* MAIL_CATCHER_PORT is for a test bed only (two testers, two catchers). Unset, it is 1025 as it always was. This branch is only ever reached when nothing is sent for real. */
        const transport = nodemailer.createTransport({ host: '127.0.0.1', port: Number(process.env.MAIL_CATCHER_PORT) || 1025, secure: false, ignoreTLS: true });
        /* The text part too (11 October): this copy is the one a person testing locally reads, and it went with the HTML only, so every mail looked as if its text part were empty. */
        await transport.sendMail({ from, to: options.to, subject: options.subject, html: dressed, text, ...(options.replyTo ? { replyTo: options.replyTo } : {}), ...(options.attachments?.length ? { attachments: options.attachments.map((a) => ({ filename: a.filename, content: a.content, contentType: a.contentType })) } : {}) });
      } catch (_) { /* mailcatcher not running - console log is still available */ }
      const devId = `dev-${crypto.randomUUID()}`;
      for (const m of [{ options, context, sender }, ...carried]) await this.itWent(devId, m);
      // DEV BOUNCE CONVENTION: a recipient containing '+bounce' emits a
      // synthetic email.bounced event through the SAME webhook handler, so
      // the full bounced-state UI is provable at the real local UI. The
      // Resend->endpoint hop itself is prod-verified once at registration.
      if (options.to.includes('+bounce')) {
        await this.delivery.applyEvent({
          type: 'email.bounced',
          data: { email_id: devId, to: options.to, bounce: { message: 'dev-simulated bounce (+bounce convention)' } },
        });
        this.logger.warn(`[DEV EMAIL] simulated bounce for ${options.to}`);
      }
      // Extract first href for easy local testing
      const match = options.html.match(/href="([^"]+)"/);
      return match?.[1];
    }
    const { attachments: theFiles, ...theRest } = options;
    const { data, error } = await this.theResendClient().emails.send({ from, ...theRest, text, html: dressed, ...(headers ? { headers } : {}), ...(theFiles?.length ? { attachments: theFiles.map((a) => ({ filename: a.filename, content: a.content })) } : {}) });
    if (error) {
      this.logger.error(`Failed to send email to ${options.to}: ${error.name} - ${error.message}`);
      this.writeItDown(options, sender, 'failed', `${error.name}: ${error.message}`);
      throw new Error(`Failed to send email: ${error.message}`);
    }
    this.logger.log(`Email sent to ${options.to} (id: ${data?.id})`);
    for (const m of [{ options, context, sender }, ...carried]) await this.itWent(data?.id, m);
    return undefined;
  }

  /** What a mail that went leaves behind: its line in the ledger, its delivery record, and what it carried marked as sent. */
  private async itWent(id: string | undefined, { options, context, sender }: { options: AMail; context?: DeliveryContext; sender?: string }): Promise<void> {
    if (id) await this.delivery.recordSend(id, options.to, context);
    await markTheYearEndFilesSent(this.prisma, context?.sendKey, id);
    await markAnIntroductionSent(this.prisma, context?.sendKey, id);
    await theAskWent(this.prisma, context?.sendKey, theQuietHoursNow());
    /* A mail that is only logged is still written down as sent, the way a real one is: the once-only and one-a-day rules read this record.
       Waited for where it is counted: the day's one routine message is read from this record, and the next send in the same sweep must see it. */
    if (sender && THE_DAYS_EMAILS.has(sender)) await this.writeItDown(options, sender, 'sent', null); else void this.writeItDown(options, sender, 'sent', null);
  }

  /**
   * THE LEDGER. A failure the product knows about, written where a person can find it. Fire-and-forget:
   * a ledger that cannot be written must not stop a mail that can be sent.
   */
  private writeItDown(options: { to: string; subject: string }, sender: string | undefined, outcome: 'sent' | 'held' | 'suppressed' | 'failed', because: string | null): Promise<unknown> {
    return this.prisma.notification
      /* The time is the application's own and not the database's default, because "has this person had their one today" compares it with the application's today
         (decision 109 item 6). They are the same moment in production. On the test bed, whose clock is moved, a row stamped by the database would be days behind. */
      .create({ data: { channel: 'email', toAddress: options.to, sender: sender ?? null, subject: options.subject, outcome, because, createdAt: new Date() } })
      .catch((err: any) => this.logger.warn(`Could not record a notification for ${options.to}: ${err?.message}`));
  }

  private layout(body: string): string {
    return `<div style="font-family:${MAIL_FONT_UI};max-width:600px;margin:0 auto;">${withoutDeveloperComments(body)}</div>`;
  }

  // --- Auth ---

  /**
   * SOMEBODY ASKED TO SPEAK TO A COACH. THE ONLY THING THEY WERE PROMISED IS THIS.
   *
   * So it says three things and stops: that it arrived, roughly when somebody will come back, and what
   * it costs. The cost is repeated here even though the form showed it, because a person who learns
   * the price only after chasing a reply has been wasted, and because the paid option must never read
   * as the thing the product was really for.
   */
  async sendCoachRequestReceived(email: string, firstName: string): Promise<void> {
    const name = firstName?.trim() ? firstName.trim().split(' ')[0] : 'there';
    await this.sendEmail({
      to: email,
      subject: 'I have your request to speak to a coach',
      html: `
        <p>${greeting(name)}</p>
        <p>Thanks for asking. Somebody reads these and will come back to you.</p>
        <p>So there are no surprises, coaching is $700 per month with no retainer, or $7,500 a year for twelve check-ins. I usually suggest two check-ins per issue, back to back: one to understand it, the next to work through it.</p>
        <p>I find a coach suited to the situation: the scenario, the seniority, the language, the industry. You meet them before you commit to anything.</p>
        <p>Nothing has been created in Groundwork and nobody on your team has been contacted. If you would rather just get going, the software works on its own and most teams run it themselves.</p>
        <p>Groundwork</p>
      `,
    /* She has just asked and was told it is on its way now, so it goes now, in quiet hours too (D-12-R3-01: held until seven, it was an untrue line). */
    }, { kind: 'OTHER', answeringNow: true }, 'sendCoachRequestReceived');
  }

  /** The link that confirms an address is theirs, the one place it is written (the verification email, and the first reply by email, R12-8). */
  theLinkThatConfirms(token: string): string {
    return `${this.frontendUrl}/verify-email?token=${token}`;
  }

  async sendVerificationEmail(email: string, firstName: string, token: string): Promise<void> {
    const url = this.theLinkThatConfirms(token);
    await this.sendEmail({
      to: email,
      subject: 'Verify your email to get started on Groundwork',
      html: this.layout(`<p>${greeting(firstName)}</p><p>Confirm your email to get started.</p><p><a href="${url}">Verify email</a></p>`),
    }, undefined, 'sendVerificationEmail');
  }

  /**
   * @param next Where to land after signing in. The link carries no destination without it, and the
   * client falls back to the check-in list - so somebody who clicked an invite to one check-in,
   * was emailed a sign-in link because they were in a different browser, and signed in, arrived on
   * a list of everything and had to find their way back. Reported exactly that way: "when i sign-in,
   * it just takes me to the general checkins page."
   *
   * The flow that sends it already knows the check-in id at that moment. Optional, because five of
   * the six callers are an ordinary sign-in with nowhere particular to be.
   */
  async sendMagicLinkEmail(email: string, firstName: string, token: string, next?: string): Promise<void> {
    const url = `${this.frontendUrl}/verify-email?token=${token}${next ? `&next=${encodeURIComponent(next)}` : ''}`;
    await this.sendEmail({
      to: email,
      subject: 'Your Groundwork sign-in link',
      /*
       * ONE EMAIL FOR SOMEBODY NEW AND SOMEBODY WHO ALREADY HAS A SIGN-IN, ON PURPOSE: sign-up says nothing about who has an account
       * (sign-up-says-nothing-about-who-has-an-account.spec.ts). So it reads as a sign-in link first, which is true for both, and says in one
       * sentence that it also sets things up the first time (request 182 item 7). It no longer says somebody "just signed up".
       */
      html: this.layout(`<p>${greeting(firstName)}</p><p>Click the link below to sign in to Groundwork. No password is needed. If this is your first time, the same link also finishes setting up your sign-in.</p><p><a href="${url}">Sign in</a></p><p>This link lasts ${howLongInWords('verify an address')}.</p><p style="color:#4E4236;font-size:13px;">If you did not ask for this, you can ignore this email. Nothing happens unless you click the link.</p>`),
    }, { kind: 'MAGIC_LINK' }, 'sendMagicLinkEmail');
  }

  async sendSignInLinkEmail(email: string, firstName: string, token: string): Promise<{ devUrl?: string }> {
    const url = `${this.frontendUrl}/verify-email?token=${token}`;
    const devUrl = await this.sendEmail({
      to: email,
      subject: 'Your Groundwork sign-in link',
      html: this.layout(`<p>${greeting(firstName)}</p><p>Click the link below to sign in to Groundwork. No password needed.</p><p><a href="${url}">Sign in</a></p><p>This link lasts ${howLongInWords('verify an address')} and can only be used once.</p>`),
    }, undefined, 'sendSignInLinkEmail');
    return { devUrl };
  }

  /* `usesGoogle`: only somebody who signs in with Google is told a password lets them sign in without it (messages test, 19 October, finding 17). */
  async sendAddPasswordEmail(email: string, firstName: string, token: string, usesGoogle = false): Promise<void> {
    const url = `${this.frontendUrl}/set-password?token=${token}`;
    const thePassword = usesGoogle ? 'Setting a password means you can sign in without Google.' : 'Setting a password means you can come back and sign in with this email address and your password.';
    await this.sendEmail({
      to: email,
      subject: 'Set a password for Groundwork',
      /*
       * TWO SENTENCES AND NO IDEA WHAT GROUNDWORK IS. The audit found this one both nameless and
       * silent about its own window: somebody holding a dead link could not tell whether they were
       * an hour or a week late. The window comes from how-long-a-link-lasts.ts rather than being
       * typed here, so it cannot drift from the row the token was written with.
       */
      html: this.layout(
        `<p>${greeting(firstName)}</p>` +
        `<p>${thePassword}</p>` +
        `<p><a href="${url}">Set password</a></p>` +
        `<p style="color:#4E4236;font-size:13px;">This link lasts ${howLongInWords('set a password from an email')} and can only be used once. If it has expired, ask for a new one from the sign-in page.</p>`,
      ),
    }, undefined, 'sendAddPasswordEmail');
  }

  async sendPasswordResetEmail(email: string, firstName: string, token: string): Promise<{ devUrl?: string }> {
    const url = `${this.frontendUrl}/reset-password?token=${token}`;
    const devUrl = await this.sendEmail({
      to: email,
      subject: 'Reset your Groundwork password',
      html: this.layout(`<p>${greeting(firstName)}</p><p>Reset your password. The link lasts ${howLongInWords('reset a password')}.</p><p><a href="${url}">Reset password</a></p>`),
    }, undefined, 'sendPasswordResetEmail');
    return { devUrl };
  }

  async sendContributorCode(to: string, code: string, sessionsGranted: number): Promise<void> {
    await this.sendEmail({
      to,
      subject: 'Your Groundwork access code',
      html: this.layout(
        `<p>Here is your Groundwork access code. It gives you ${sessionsGranted} check-in${sessionsGranted !== 1 ? 's' : ''} free of charge.</p>
         <p style="font-size:22px;font-weight:700;letter-spacing:0.1em;background:#F7F1E5;border-radius:8px;padding:14px 20px;display:inline-block;font-variant-numeric:lining-nums tabular-nums;">${code}</p>
         <p>To use it: go to <a href="https://app.myground.work">app.myground.work</a>, sign up, set up a check-in, and enter this code when prompted.</p>
         <p>Any questions, reply to this email.</p>
         <p style="color:#4E4236;font-size:13px;">The Groundwork team</p>`,
      ),
    }, undefined, 'sendContributorCode');
  }

  // --- Team invites ---


  /**
   * SOMEBODY ALREADY ON GROUNDWORK, ADDED TO ANOTHER ORGANISATION (Hafsah, 12 October 2026: "Someone already in
   * another organisation gets an email when added to a new one."). They used to get a bare sign-in link that did
   * not say who had added them or that anything had changed. A plain email; no WhatsApp message.
   */
  async sendAddedToAnotherOrganisation(email: string, firstName: string, token: string, orgName: string, by: AnInvitationFrom = {}): Promise<void> {
    const url = `${this.frontendUrl}/verify-email?token=${token}`;
    const named = !isAMadeUpWorkspaceName(orgName);
    const where = named ? orgName : 'another team';
    /* Who invited them, by name, and what happens next, as the welcome says it everywhere (theWelcomeHere; the 19 December demo run, F1.6). */
    const welcome = theWelcomeHere(by.from, where, by.holds);
    await this.sendEmail({
      to: email,
      subject: theInvitationHereSaid(by.from, where),
      ...(by.replyTo ? { replyTo: by.replyTo } : {}),
      html: this.layout(`<p>${greeting(firstName)}</p><p>${escapeHtml(welcome)} Everything you already have stays as it is.</p>${by.replyTo ? `<p>${escapeHtml(THE_EMAIL_REPLY_LINE)}</p>` : ''}<p>Use the link below to sign in. Then choose ${named ? escapeHtml(orgName) : 'the new team'} from your organisations to see what is there for you.</p><p><a href="${url}">Sign in</a></p><p>This link lasts ${howLongInWords('sign in from a team invitation')}.</p><p style="color:#4E4236;font-size:13px;">If you were not expecting this, you can ignore this email.</p>`),
    }, undefined, 'sendAddedToAnotherOrganisation');
  }

  /**
   * THE INVITATION TO AN ORGANISATION IS THE WELCOME (the 19 December demo run, F1.6, F5.D3). It said "Halden has added you to Groundwork" and
   * to accept the invite, so the person did not know who had asked, what they would be asked, or that a reply works. Now it names whoever invited
   * them, says what happens next, and that a reply with a photo, a document or a forwarded letter reaches their assistant (replyTo).
   */
  async sendUserInvite(email: string, firstName: string, token: string, orgName: string, by: AnInvitationFrom = {}): Promise<void> {
    await this.sendTheWelcome(email, firstName, orgName, by, { url: `${this.frontendUrl}/set-password?token=${token}`, choosesAPassword: true });
  }

  /**
   * THE ONE WELCOME EMAIL TO AN ORGANISATION: who invited them, what they will be asked about (the check-ins they run and the lists they keep,
   * read from the record when it goes), how to answer, and the way in on the web. The invitation from People sends it with a link to choose a
   * password; somebody handed check-ins to run is sent it once, naming all of them (the 20 December demo run, F5.D2: Hajiya Fatima was sent one
   * "asked you to lead a check-in" email for each check-in, saying nobody was invited until she confirmed, when everybody already was).
   */
  async sendTheWelcome(email: string, firstName: string | null, orgName: string, by: AnInvitationFrom, { url, choosesAPassword }: { url: string; choosesAPassword: boolean }): Promise<void> {
    /* Groundwork's own placeholder ("Wanjiru's workspace") is not a name anyone says in a sentence. */
    const named = !isAMadeUpWorkspaceName(orgName);
    const welcome = theWelcomeHere(by.from, named ? orgName : 'your team', by.holds);
    const way = choosesAPassword
      ? `<p>To see your work on the web as well, choose a password here.</p><p><a href="${url}">Accept invite</a></p>`
      : `<p>You can see your work on the web as well.</p><p><a href="${url}">Open Groundwork</a></p>`;
    await this.sendEmail({
      to: email,
      subject: theInvitationHereSaid(by.from, named ? orgName : 'your team'),
      ...(by.replyTo ? { replyTo: by.replyTo } : {}),
      html: this.layout(`<p>${greeting(firstName)}</p><p>${escapeHtml(welcome)}</p>${by.replyTo ? `<p>${escapeHtml(THE_EMAIL_REPLY_LINE)}</p>` : ''}${way}<p style="color:#4E4236;font-size:13px;">If you were not expecting this, you can ignore this email.</p>`),
    }, undefined, 'sendUserInvite');
  }

  // --- Ground / conversation lifecycle (see comms library, Part 3) ---

  /** Whether they go straight in or wait for an admin, one plain sentence, as the invite page says it (Hafsah, 12 October). */
  private async whatHappensWhenTheyJoin(context?: DeliveryContext): Promise<string> {
    try {
      if (!context?.participantId) return '';
      const said = await whatHappensWhenThisPersonJoins(this.prisma, context.participantId);
      return said ? `<p>${escapeHtml(said)}</p>` : '';
    } catch {
      return '';
    }
  }

  /** Participant added to a check-in. They are NEVER added silently. */
  /**
   * WHAT A CHECK-IN IS FOR, AS THE PEOPLE IN IT READ IT, IN EVERY INVITATION THAT HAS IT (D-207, D-213). Only a team update's invitation
   * carried it, so Kevin's and Patrick's people never read the words they were promised at the say-back. The sentences written for them
   * (toldToParticipants), never the lead's own card line, and never a sentence about the reader themself (unlessItIsAboutTheReader).
   */
  private async whatItIsForAsTheyReadIt(email: string, groundId: string | null | undefined): Promise<string | null> {
    if (!groundId) return null;
    const told = await theTellingInForce(this.prisma, this.anthropic, groundId).catch(() => null);
    return told ? (unlessItIsAboutTheReader(told, await whoThisAddressIs(this.prisma, email)) ?? null) : null;
  }

  async sendParticipantInvite(email: string, founderName: string, groundLabel: string, token: string, note?: string, context?: DeliveryContext): Promise<{ devUrl?: string }> {
    const url = `${this.frontendUrl}/invite?token=${token}`;
    /*
     * THE FIRST THING MOST PEOPLE EVER SEE OF THIS PRODUCT, AND IT READ LIKE A SUMMONS.
     *
     * "Share your account of", "what you put on record belongs to you", "Add my account" - three
     * filing-cabinet phrases in one mail, sent to somebody who has never heard of us and is being
     * asked to be honest about their own work.
     *
     * AND IT OVERPROMISED, which has been flagged before. "Nobody reads what you write" is not
     * true: the model reads it, the shared picture is built from it, and the lead reads that
     * picture. The narrower claim is the one the product actually enforces - nobody on your team
     * sees the words - and it is worth more than the broad one precisely because it holds.
     *
     * The last paragraph promises that ignoring this is enough. theWayToStopBeingChased is what
     * makes that true.
     */
    /* Who asks, what it is, who sees what they say (the one consent line, where they first agree), and the button. */
    const stopLine = await this.theWayToStopBeingChased(context?.participantId);
    /* THE NAME THE LEAD TYPED, OR THE ONE ON THEIR SIGN-IN (B-002). The mail said "Hi," to a person the lead had named. */
    const them = context?.participantId
      ? await this.prisma.groundParticipant.findUnique({ where: { id: context.participantId }, select: { nameGiven: true, user: { select: { firstName: true } } } }).catch(() => null)
      : null;
    const theirFirstName = (them?.user?.firstName?.trim() || them?.nameGiven?.trim().split(/\s+/)[0] || '') || null;
    /* Free text from the inviter, inside a styled block, in a mail from noreply@: escaped, so a note
       with an ampersand or an angle bracket renders as written rather than as half a sentence. */
    /* The organisation, named in the subject and the first line (recording 21, F1.6A). */
    const organisation = context?.groundId
      ? (await Promise.resolve().then(() => this.prisma.ground.findUnique({ where: { id: context.groundId! }, select: { organization: { select: { name: true } } } })).catch(() => null))?.organization?.name ?? null
      : null;
    const noteHtml = note ? `<p style="border-left:3px solid #EDE5D6;padding:8px 14px;margin:20px 0;color:#4E4236;font-style:italic;">${escapeHtml(note)}</p>` : '';
    const devUrl = await this.sendEmail({
      to: email,
      /* The invitation's own sentence (theInvitationSaid), as its first line says it: "Patience would like your take on Federal requests" sat
         over "Patience invited you to the Federal requests check-in" (recording 16, F1.6). */
      subject: theInvitationSaid(founderName, groundLabel, organisation),
      html: this.layout(theInvitationDirectly({
        hello: greeting(theirFirstName), from: founderName, label: groundLabel, organisation, schedule: await theScheduleOfACheckIn(this.prisma, context?.groundId),
        forWhat: await this.whatItIsForAsTheyReadIt(email, context?.groundId),
        joining: await this.whatHappensWhenTheyJoin(context), noteHtml, url,
        whatsApp: await this.theWhatsAppLine(email, context), stopLine: stopLine ?? '',
      })),
    }, context ?? { kind: 'PARTICIPANT_INVITE' }, 'sendParticipantInvite');
    return { devUrl };
  }

  /** Admin set up a check-in and named someone to lead it. The lead decides when
   * to confirm and begin - this is not a synchronized moment with the admin.
   * `url` is pre-resolved by the caller: a password-setup link for a brand new
   * user, or a direct link to the ground's confirm-lead screen for someone who
   * already has an account. */
  /**
   * An admin accepted the ground somebody set up.
   *
   * Without this the creator watches a page that says "waiting" and has no idea
   * whether anything happened - and the whole point of holding the invites is that
   * they cannot just carry on regardless.
   */
  /**
   * A LEAVE, HOURS OR SPENDING DECISION, BY EMAIL (decision 106 item 7). Sent when the WhatsApp message
   * about it could not go: the person said STOP, has no number, or WhatsApp is off for them. The
   * sentence is the same one WhatsApp would have carried.
   */
  async sendRequestDecided(email: string, sentence: string, what: string, outcome: 'approved' | 'declined'): Promise<void> {
    await this.sendEmail({
      to: email,
      subject: `Your request for ${what} was ${outcome}`,
      html: this.layout(`<p>${escapeHtml(sentence)}</p>`),
    }, undefined, 'sendRequestDecided');
  }

  /**
   * WHAT WAITS FOR AN APPROVER, SAID ONCE (suites at scale). The same paragraph WhatsApp would have carried, sent only when it could
   * not go there: the person said STOP, has no number, or WhatsApp is off for them. One email, however many are waiting.
   */
  async sendApprovalsSummary(email: string, subject: string, greetingLine: string, paragraph: string, url: string): Promise<void> {
    await this.sendEmail({
      to: email,
      subject,
      html: this.layout(
        `<p>${escapeHtml(greetingLine)}</p>
         <p>${escapeHtml(paragraph)}</p>
         <p><a href="${url}" style="${MAIL_BUTTON}">Open Groundwork to read and answer</a></p>`,
      ),
    }, undefined, 'sendApprovalsSummary');
  }

  /**
   * The person who set a check-in up, told it can start. `confirmedBy` is for one set up for somebody else to run: it starts on that lead's
   * own yes, so the sentence names the lead and who is invited now (D-253M: Halima was never told when Bashir confirmed).
   */
  async sendGroundApproved(email: string, firstName: string, groundLabel: string, url: string, invitedNow = 0, leadConfirmsNext?: string): Promise<void> {
    const next = leadConfirmsNext ? `${escapeHtml(leadConfirmsNext)} confirms it next, and the people in it are invited then.` : invitedNow > 0 ? `${invitedNow === 1 ? 'The person' : 'The people'} you named ${invitedNow === 1 ? 'has' : 'have'} now been invited, so you do not need to invite them again.` : 'You can invite the people involved now, and their check-ins can begin.';
    await this.sendEmail({
      to: email,
      subject: `Your check-in is approved: ${groundLabel}`,
      html: this.layout(
        `<p>${greeting(firstName)}</p>
         <p>An admin in your organisation has approved <strong>${escapeHtml(groundLabel)}</strong>. ${next}</p>
         <p><a href="${url}" style="${MAIL_BUTTON}">Open the check-in</a></p>`,
      ),
    }, undefined, 'sendGroundApproved');
  }

  /** The lead confirmed a check-in somebody else set up. It asks nothing of them, so the one-a-day rule keeps it on the page (THEY_ASK_NOTHING). */
  async sendTheLeadConfirmedIt(email: string, firstName: string, groundLabel: string, url: string, confirmedBy: { lead: string; invited: string[] }): Promise<void> {
    const names = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
    const said = `${escapeHtml(confirmedBy.lead)} confirmed <strong>${escapeHtml(groundLabel)}</strong>${confirmedBy.invited.length ? `, and ${escapeHtml(names(confirmedBy.invited))} ${confirmedBy.invited.length === 1 ? 'is' : 'are'} invited now` : ''}.`;
    await this.sendEmail({
      to: email,
      subject: `${confirmedBy.lead} confirmed ${groundLabel}`,
      html: this.layout(
        `<p>${greeting(firstName)}</p>
         <p>${said}</p>
         <p><a href="${url}" style="${MAIL_BUTTON}">Open the check-in</a></p>`,
      ),
    }, undefined, 'sendTheLeadConfirmedIt');
  }

  /**
   * Declined. The reason is included when there is one, because "no" without a reason
   * is the thing that makes people stop asking.
   */
  async sendGroundDeclined(email: string, firstName: string, groundLabel: string, reason: string | null): Promise<void> {
    await this.sendEmail({
      to: email,
      subject: `Your check-in was not approved: ${groundLabel}`,
      html: this.layout(
        `<p>${greeting(firstName)}</p>
         <p>An admin in your organisation has not approved <strong>${escapeHtml(groundLabel)}</strong>, so it will not run and nobody has been invited to it.</p>
         ${reason ? `<p style="border-left:3px solid #EDE5D6;padding:8px 14px;color:#4E4236;">${escapeHtml(reason)}</p>` : ''}
         <p>Nothing you wrote has been shared with anybody. If this was a misunderstanding, the fastest way through it is a conversation with whoever administers Groundwork for your organisation.</p>`,
      ),
    }, undefined, 'sendGroundDeclined');
  }

  async sendLeadInvite(email: string, leadFirstName: string | null, adminName: string, groundLabel: string, url: string, context?: DeliveryContext): Promise<{ devUrl?: string }> {
    /* Greeted by name, and told how often it runs and for how long (D-104). */
    const schedule = await theScheduleOfACheckIn(this.prisma, context?.groundId);
    const devUrl = await this.sendEmail({
      to: email,
      subject: `${adminName} asked you to lead a check-in: ${groundLabel}`,
      html: this.layout(
        `<p>${greeting(leadFirstName)}</p>
         <p><strong>${escapeHtml(adminName)}</strong> set up <strong>${escapeHtml(groundLabel)}</strong> on Groundwork and named you to lead it.</p>
         ${schedule ? `<p>${escapeHtml(schedule)}</p>` : ''}
         <p>You decide when to begin. Review the context they left, add or edit it, and confirm when you are ready. Nobody in it is invited until you confirm it, and then each of them is invited. You can also reply to this email to confirm it.</p>
         <p>The ${REFERENCES_AND_RESOURCES} tab on the check-in is where background goes - notes, and documents like a plan, a brief or a spreadsheet. What you upload is yours by default; mark it open to the check-in and everybody works from it, and their check-ins will have read it too.</p>
         <p><a href="${url}" style="${MAIL_BUTTON}">Review and begin</a></p>`,
      ),
    }, context ?? { kind: 'LEAD_INVITE' }, 'sendLeadInvite');
    return { devUrl };
  }

  /** Report released. Sent to BOTH parties at the same time. */
  /**
   * NOBODY WAS TOLD THEIR INTEGRATION HAD STOPPED RECEIVING.
   *
   * Seven attempts over about twenty-one hours and then the delivery is DEAD, with a warning in our
   * own logs. The customer's first sign was a gap in their own data, found later, by them.
   *
   * Deliberately not alarming and deliberately specific: what we could not reach, what we were
   * trying to send, and that we have stopped trying for that one. Classified in
   * `nothing-goes-out-that-was-turned-off.ts` as something we decided to send.
   */
  async sendWebhookEndpointDying(
    email: string,
    firstName: string | null,
    /* NOT named `...Url`, deliberately. `a-link-in-an-email-has-to-resolve.spec.ts` requires that a
       URL handed to an email be offered as a link, which is the right rule — and this is the
       customer's OWN endpoint address, quoted back so they know which one we cannot reach. It is an
       identifier, not somewhere for them to go, and making it clickable would send an admin's
       browser at their own webhook receiver. */
    endpointAddress: string,
    eventType: string,
    attempts: number,
  ): Promise<void> {
    await this.sendEmail({
      to: email,
      subject: 'Groundwork could not reach your webhook endpoint',
      html: this.layout(
        `<p>${greeting(firstName)}</p>` +
        `<p>We have not been able to deliver events to <b>${endpointAddress}</b>. The last one - a <code>${eventType}</code> - was tried ${attempts} times over about a day and we have now stopped trying for that event.</p>` +
        `<p>We have switched this endpoint off, so nothing more queues against a receiver we know we cannot reach. Nothing has been lost on our side: every attempt and its response is in your delivery log. Once it is reachable again, switch it back on from your integrations page and new events flow to it.</p>` +
        `<p><a href="${this.frontendUrl}/org/integrations">Open your integrations</a></p>` +
        `<p style="color:#4E4236;font-size:13px;">You are getting this because you are an admin on this organisation. One notice a day per endpoint, however many events are affected.</p>`,
      ),
    }, undefined, 'sendWebhookEndpointDying');
  }

  /** Two days before their invitation lapses, the invitee is told, with the link that still works. */
  async sendInviteAboutToLapse(email: string, groundLabel: string, inviteUrl: string, participantId: string): Promise<'sent' | 'held' | 'suppressed'> {
    const context: DeliveryContext = { kind: 'REMINDER', participantId };
    await this.sendEmail({
      to: email,
      subject: `Your invitation to ${groundLabel} lapses in two days`,
      html: this.layout(
        `<p>You were invited to say what you see in <strong>${escapeHtml(groundLabel)}</strong>, and the invitation has not been opened. It lapses in two days.</p>` +
        `<p><a href="${inviteUrl}" style="${MAIL_BUTTON}">Read the check-in</a></p>` +
        `<p style="font-size:13px;color:#4E4236;">You are never obligated to take part. If you would rather not, ignore this and nothing more comes about it.</p>${(await this.theWayToStopBeingChased(participantId)) ?? ''}`,
      ),
    }, context, 'sendInviteAboutToLapse');
    return context.outcome ?? 'sent';
  }

  /** The invitation bounced hard; the lead who sent it is the one who can fix the address. */
  async sendInviteBounced(email: string, firstName: string | null, invitee: string, groundLabel: string, groundUrl: string): Promise<void> {
    await this.sendEmail({
      to: email,
      subject: `An invitation to ${groundLabel} could not be delivered`,
      html: this.layout(
        `<p>${greeting(firstName)}</p>` +
        `<p>The invitation you sent to <strong>${escapeHtml(invitee)}</strong> for <strong>${escapeHtml(groundLabel)}</strong> bounced: that address did not accept it. Nothing more will be sent to it.</p>` +
        `<p>If the address is wrong, correct it on the check-in and the invitation goes again to the new one. If it is right, they may need to ask their mail administrator why it was refused.</p>` +
        `<p><a href="${groundUrl}" style="${MAIL_BUTTON}">Open the check-in</a></p>`,
      ),
    }, undefined, 'sendInviteBounced');
  }

  /* --- The answer to a request for API access. Somebody asked; these are the three things that can become of it. --- */

  async sendApiAccessApproved(email: string, firstName: string | null, link: string): Promise<void> {
    await this.sendEmail({
      to: email,
      subject: 'Your Groundwork API access is approved',
      html: this.layout(
        `<p>${greeting(firstName)}</p>` +
        `<p>Your organisation's request for API access has been approved. The Connect page now shows your keys, the calls, and the reference.</p>` +
        `<p>Next step: issue a key for the system you are connecting, swap it for a token, and send something - the page ticks off each step as it sees it happen.</p>` +
        `<p><a href="${link}" style="${MAIL_BUTTON}">Open Connect</a></p>`,
      ),
    }, undefined, 'sendApiAccessApproved');
  }

  async sendApiAccessDeclined(email: string, firstName: string | null, note: string, link: string): Promise<void> {
    await this.sendEmail({
      to: email,
      subject: 'Your Groundwork API access request was not approved',
      html: this.layout(
        `<p>${greeting(firstName)}</p>` +
        `<p>Your organisation's request for API access was not approved. The reason given:</p>` +
        `<p style="border-left:3px solid #EDE5D6;padding:8px 14px;margin:18px 0;color:#4E4236;">${escapeHtml(note)}</p>` +
        `<p>If that changes what you intend to build, you can ask again from the Connect page, and it is read by a person.</p>` +
        `<p><a href="${link}">Open Connect</a></p>`,
      ),
    }, undefined, 'sendApiAccessDeclined');
  }

  async sendApiAccessWithdrawn(email: string, firstName: string | null, note: string, link: string): Promise<void> {
    await this.sendEmail({
      to: email,
      subject: 'Your Groundwork API access has been withdrawn',
      html: this.layout(
        `<p>${greeting(firstName)}</p>` +
        `<p>Your organisation's API access has been withdrawn, effective now: calls made with your keys will be refused from this point. The reason given:</p>` +
        `<p style="border-left:3px solid #EDE5D6;padding:8px 14px;margin:18px 0;color:#4E4236;">${escapeHtml(note)}</p>` +
        `<p>Nothing you have built is deleted, and the records and reports are unaffected. If you believe this is wrong, reply to this email.</p>` +
        `<p><a href="${link}">Open Connect</a></p>`,
      ),
    }, undefined, 'sendApiAccessWithdrawn');
  }

  /** The base the product's own links are built from, for callers that need to make one. */
  frontendUrlForLinks(): string {
    return this.frontendUrl;
  }

  /**
   * THE ONE-TIME CODE FOR A DESTRUCTIVE ADMIN OPERATION.
   *
   * A real sender rather than a cast past this class's private `sendEmail`. The admin service
   * called `(this.email as any).sendEmail(...)`, which reaches around the type to skip the opt-out
   * check, the sender classification and everything else this class does on the way out. For an OTP
   * that suppression is CORRECT - it is the way back in and nothing may stop it - but doing it by
   * casting means the rule is bypassed by construction rather than by decision, and the next
   * caller to copy the line will be suppressing something that should not be.
   *
   * Classified as "the way back in" in `WHAT_EACH_MAIL_IS`, which is how that suppression is now
   * stated rather than smuggled.
   *
   * RETURNS WHETHER IT WENT. The old path caught a send failure, logged it, and returned
   * `{ sent: true }` regardless - so an admin sat waiting for a code that was never coming.
   */
  async sendAdminOtp(email: string, code: string): Promise<{ sent: boolean; because?: string }> {
    try {
      await this.sendEmail({
        to: email,
        subject: 'Your Groundwork admin code',
        html: this.layout(
          `<p>Your one-time code is <strong>${code}</strong>. It expires in ten minutes.</p>` +
          `<p style="color:#4E4236;font-size:13px;">If you did not ask for this, somebody signed in as you is trying to perform an admin operation that cannot be undone. Tell the team.</p>`,
        ),
      }, undefined, 'sendAdminOtp');
      return { sent: true };
    } catch (err: any) {
      this.logger.error(`Admin OTP to ${email} did not send: ${err?.message}`);
      return { sent: false, because: 'the code could not be emailed' };
    }
  }

  /**
   * THE TEAM IS TOLD. One short mail to everybody on the back-office roster when something outside
   * needs a person here: a new organisation, a request for the API, a request for a call or coaching.
   * Plain lines and one link to where they act. See back-office/the-team-is-told.service.ts.
   */
  async sendTeamAlert(email: string, subject: string, lines: string[], linkLabel: string, linkUrl: string): Promise<{ sent: boolean }> {
    try {
      await this.sendEmail({
        to: email,
        subject,
        html: this.layout(lines.map((l) => `<p>${l}</p>`).join('') + `<p><a href="${linkUrl}">${linkLabel}</a></p>`),
      }, undefined, 'sendTeamAlert');
      return { sent: true };
    } catch (err: any) {
      this.logger.error(`Team alert to ${email} did not send: ${err?.message}`);
      return { sent: false };
    }
  }

  /**
   * THE DAILY DELIVERY ALERT (engagement/the-daily-delivery-alert.ts). Groundwork's own operations email to the one platform address
   * set for it, never to a client. The words and the table are built and escaped there; the text part is its own, because a table read
   * off the HTML runs its cells together.
   */
  async sendTheDailyDeliveryAlert(to: string, subject: string, html: string, text: string): Promise<{ sent: boolean }> {
    try {
      await this.sendEmail({ to, subject, html: this.layout(html), text }, undefined, 'sendTheDailyDeliveryAlert');
      return { sent: true };
    } catch (err: any) {
      this.logger.error(`The daily delivery alert to ${to} did not send: ${err?.message}`);
      return { sent: false };
    }
  }

  /**
   * THE DAILY USAGE SUMMARY (back-office/the-daily-usage-summary.ts). Groundwork's own email to the back-office team: counts and
   * organisation names, built and escaped there, with its own text part.
   */
  async sendTheDailyUsageSummary(to: string, subject: string, html: string, text: string): Promise<{ sent: boolean }> {
    try {
      await this.sendEmail({ to, subject, html: this.layout(html), text }, undefined, 'sendTheDailyUsageSummary');
      return { sent: true };
    } catch (err: any) {
      this.logger.error(`The daily usage summary to ${to} did not send: ${err?.message}`);
      return { sent: false };
    }
  }

  /**
   * THE LEAD'S WEEKLY LETTER (anchor piece 29). The words are built in the-leads-weekly-letter.ts from
   * counts and first names only; here they are escaped, wrapped and posted. The way to stop it is the
   * footer every mail we decide to send carries, and a lead who used it is not written to.
   */
  async sendTheLeadsWeeklyLetter(email: string, subject: string, lines: string[], linkLabel: string, linkUrl: string): Promise<void> {
    await this.sendEmail({
      to: email,
      subject,
      html: this.layout(lines.map((l) => `<p>${escapeHtml(l)}</p>`).join('') + `<p><a href="${linkUrl}">${escapeHtml(linkLabel)}</a></p>`),
    }, undefined, 'sendTheLeadsWeeklyLetter');
  }

  /**
   * A TEST CHECK-IN MOVES TOWARD ONE SMALL REAL ONE (decision 109 item 8). The words come from engagement/a-test-check-in-moves-on.ts:
   * what the lead tried, and one real situation with a few real people. Nobody else's words are in it.
   */
  async sendTestCheckInMovesOn(email: string, subject: string, lines: string[], linkLabel: string, linkUrl: string): Promise<void> {
    await this.sendEmail({
      to: email,
      subject,
      html: this.layout(lines.map((l) => `<p>${escapeHtml(l)}</p>`).join('') + `<p><a href="${linkUrl}">${escapeHtml(linkLabel)}</a></p>`),
    }, undefined, 'sendTestCheckInMovesOn');
  }

  /** "HERE IS WHAT IS NEW", once, to a lead who was already here (decision 109 item 2). Words: engagement/heres-what-is-new.ts. */
  async sendHeresWhatIsNew(email: string, subject: string, lines: string[], linkLabel: string, linkUrl: string): Promise<void> {
    await this.sendEmail({
      to: email,
      subject,
      html: this.layout(lines.map((l) => `<p>${escapeHtml(l)}</p>`).join('') + `<p><a href="${linkUrl}">${escapeHtml(linkLabel)}</a></p>`),
    }, undefined, 'sendHeresWhatIsNew');
  }

  /** THE PARTICIPANT'S WEEK (decision 109, spec 25): their own board, to them only. Words: engagement/the-participants-week.ts. */
  async sendYourWeek(email: string, subject: string, lines: string[], linkLabel: string, linkUrl: string): Promise<void> {
    await this.sendEmail({
      to: email,
      subject,
      html: this.layout(lines.map((l) => `<p>${escapeHtml(l)}</p>`).join('') + `<p><a href="${linkUrl}">${escapeHtml(linkLabel)}</a></p>`),
    }, undefined, 'sendYourWeek');
  }

  /**
   * THE FREE MONTH'S TWO EMAILS, TO AN ADMIN (15 October): three days before it ends, and once it has ended. The words are
   * built in billing/the-free-month-emails.ts; here they are escaped, wrapped and posted, with one link to Plan and billing.
   * Each is the day's one routine message (ROUTINE_EMAILS), so what became of it is returned for the once-only record.
   */
  async sendFreeMonthEndsSoon(email: string, subject: string, lines: string[], linkLabel: string): Promise<'sent' | 'held' | 'suppressed'> {
    const context: DeliveryContext = { kind: 'OTHER' };
    await this.sendEmail({ to: email, subject, html: this.theFreeMonthsHtml(lines, linkLabel) }, context, 'sendFreeMonthEndsSoon');
    return context.outcome ?? 'sent';
  }

  /** The four weeks after the free month (2 November 2026): one a week, then one a day counting down. To admins and leads only. */
  async sendGroundworkPausesSoon(email: string, subject: string, lines: string[], linkLabel: string): Promise<'sent' | 'held' | 'suppressed'> {
    const context: DeliveryContext = { kind: 'OTHER' };
    await this.sendEmail({ to: email, subject, html: this.theFreeMonthsHtml(lines, linkLabel) }, context, 'sendGroundworkPausesSoon');
    return context.outcome ?? 'sent';
  }

  private theFreeMonthsHtml(lines: string[], linkLabel: string): string {
    return this.layout(lines.map((l) => `<p>${escapeHtml(l)}</p>`).join('') + `<p><a href="${this.frontendUrl}/billing">${escapeHtml(linkLabel)}</a></p>`);
  }

  /**
   * "GET UPDATES FROM YOUR TEAM" HAS TWO EMAILS AND THEY ARE THE WHOLE PRODUCT FOR THAT CARD.
   *
   * A two-minute setup is only worth anybody's time because of what arrives in the same week, so
   * neither of these is the ordinary invite or the ordinary report mail. The words are Hafsah's and
   * the reasoning is in one-line-one-link-one-report.
   */
  async sendTeamUpdateAsk(
    email: string,
    leadName: string,
    theOneLine: string,
    url: string,
    by: string | null,
    aTrial = false,
    context?: DeliveryContext,
  ): Promise<{ devUrl?: string }> {
    const { subject, lines } = whatTheTeamGets({ leadName, theOneLine, by, aTrial, schedule: await theScheduleOfACheckIn(this.prisma, context?.groundId) });
    const [who, question, ...rest] = lines;
    const devUrl = await this.sendEmail({
      to: email,
      subject,
      html: this.layout(
        `<p>${escapeHtml(who)}</p>` +
        `<p style="border-left:3px solid #EDE5D6;padding:10px 16px;margin:20px 0;font-size:17px;">${escapeHtml(question)}</p>` +
        rest.map((l) => `<p>${escapeHtml(l)}</p>`).join('') +
        `<p>${escapeHtml(THE_REPLY_LINE)}</p>` +
        `<p><a href="${url}" style="${MAIL_BUTTON}">${THE_TEAM_BUTTON}</a></p>` +
        (await this.theWhatsAppLine(email, context)) +
        /*
         * IT DID NOT GO INTO ONE SUMMARY UNREAD.
         *
         * "Nobody on your team sees what you write" was never true here, and since 5 October it is not
         * said in any invitation (see whoSeesWhatYouSay). It is NOT true of a team update: the person who asked reads every
         * answer, and the report built from them goes back out to everybody who asked for it.
         *
         * Hafsah had the same sentence removed from the answering screen on 23 September 2026. It
         * was still here, in the mail that gets people to that screen.
         */
        `<p style="font-size:13px;color:#4E4236;">${escapeHtml(who.split(' ')[0] || 'Whoever asked')} reads the answers, and they go into one report that everybody who took part receives.</p>`,
      ),
    }, context ?? { kind: 'PARTICIPANT_INVITE' }, 'sendTeamUpdateAsk');
    return { devUrl };
  }

  /**
   * WHICH INVITE THIS GROUND SENDS, DECIDED IN ONE PLACE.
   *
   * "Get updates from your team" has its own ask - one line, one link, two minutes - and it was
   * written and then never reached, because every invite in the product goes through
   * sendParticipantInvite and that is the ordinary one: it explains what a check-in is, that nobody
   * sees the words, and that it takes about ten minutes. All true, none of it what somebody being
   * asked one question by their own manager should read.
   *
   * So the choice lives here rather than at each of the five call sites, and a site added later
   * inherits it. Everything that is not a team update is untouched.
   */
  async sendTheInviteThisGroundSends(
    theCheckIn: { scenario: string; brief: string | null; label: string; toldToParticipants?: string | null },
    email: string,
    leadName: string,
    token: string,
    note?: string,
    context?: DeliveryContext,
    by: string | null = null,
  ): Promise<{ devUrl?: string }> {
    /* A check-in started from the anchor link, with the anchor on, is invited in the anchor's own words. */
    if (await this.isAnAnchorCheckIn(theCheckIn as { startedFrom?: string | null; scenario?: unknown }, context)) {
      return this.sendTheAnchorInvitation(email, leadName, theCheckIn.label, this.buildInviteUrl(token), context);
    }
    /* The one line is what everybody who does not run the check-in reads about it: the sentences written for them, as "you", when it was set up. The brief's
       own first line is the lead's card line ("Fatuma Bello sending the depots' weekly spend every Friday."), not a sentence for the person asked (R7-e). */
    const told = theCheckIn.toldToParticipants || (await theTellingInForce(this.prisma, this.anthropic, context?.groundId).catch(() => null));
    /* And never the lead's own sentence about the person being asked: they get the ordinary invitation instead (R9-8). */
    /* "Asked you for a quick update" is a one-time ask. A check-in that comes round every week or month is invited as one, with its start
       day and what it is for (sendParticipantInvite), never as a quick update (D-231: Tomas's Friday check-in read "Wanjiru asked you for a
       quick update" with no start day). */
    const cadence = context?.groundId ? ((await (this.prisma.ground as any)?.findUnique?.({ where: { id: context.groundId }, select: { cadence: true } }).catch(() => null)) as { cadence?: string | null } | null)?.cadence ?? null : null;
    const comesRound = !!cadence && cadence !== 'ONE_TIME';
    const theLine = theCheckIn.scenario === 'TEAM_UPDATES' && !comesRound ? theLineAboutItFor({ ...theCheckIn, toldToParticipants: told }, false) : null;
    const theOneLine = theLine ? (unlessItIsAboutTheReader(theLine, await whoThisAddressIs(this.prisma, email)) ?? '') : '';
    if (!theOneLine) return this.sendParticipantInvite(email, leadName, theCheckIn.label, token, note, context);
    /* The trial line is carried on the note, which is where the setup form puts her sentence. */
    return this.sendTeamUpdateAsk(
      email, leadName, theOneLine, this.buildInviteUrl(token), by,
      !!note && /trying this out/i.test(note), context,
    );
  }

  /** Whether this invitation is for a check-in the anchor link started, with the anchor on. Read from the row when the caller did not pass it. */
  private async isAnAnchorCheckIn(theCheckIn: { startedFrom?: string | null; scenario?: unknown }, context?: DeliveryContext): Promise<boolean> {
    try {
      const started = theCheckIn.startedFrom !== undefined
        ? aCheckInStartedFromTheAnchor(theCheckIn)
        : !!context?.groundId && (await theCheckInWasStartedFromTheAnchor(this.prisma, context.groundId));
      return started && (await theAnchorScenarioIsOn(this.prisma)) === true;
    } catch {
      return false;
    }
  }

  /**
   * THE ANCHOR'S INVITATION TO A PERSON ON THE TEAM (docs/anchor-scenario.md, section 14; decision 96, items 1 and 8). The words are
   * `theAnchorInvitation`'s, the same ones the invitation page reads, so the email and the page cannot differ. The button is the spec's.
   */
  private async sendTheAnchorInvitation(email: string, leadName: string, groundLabel: string, url: string, context?: DeliveryContext): Promise<{ devUrl?: string }> {
    const named = (leadName ?? '').trim();
    /* The placeholders callers use when they do not know the lead's name are not a name. */
    const words = theAnchorInvitation(!named || /^(your lead|a founder)$/i.test(named) ? null : named.split(' ')[0]);
    const stopLine = await this.theWayToStopBeingChased(context?.participantId);
    const devUrl = await this.sendEmail({
      to: email,
      subject: words.subject,
      html: this.layout(
        `<p><strong>${escapeHtml(words.heading)}</strong></p>` +
        words.lines.map((l) => `<p>${escapeHtml(l)}</p>`).join('') +
        `<p><a href="${url}" style="${MAIL_BUTTON}">${escapeHtml(words.button)}</a></p>` +
        `${await this.theWhatsAppLine(email, context)}` +
        `${stopLine ?? ''}`,
      ),
    }, context ?? { kind: 'PARTICIPANT_INVITE' }, 'sendParticipantInvite');
    return { devUrl };
  }

  /** The moment of value: everybody answered, and here is the one report. */
  async sendTeamUpdateAllIn(email: string, theOneLine: string, whoAnswered: readonly (string | null)[] | number, reportUrl: string, sharedByAnAdminSentence?: string, runsIt?: boolean, label?: string | null, whatCameIn?: string | null): Promise<void> {
    /* Who answered, by name, to whoever runs it; to anybody else their own words, with how many answered. Not said to be the one who runs it, a reader gets a person's words. */
    /* A person who was asked is never told the lead's sentence about them (R9-8). */
    const theLine = runsIt === true ? theOneLine : (unlessItIsAboutTheReader(theOneLine, await whoThisAddressIs(this.prisma, email)) ?? '');
    const { subject, lines } = whatTheLeadGets({ theOneLine: theLine, whoAnswered: typeof whoAnswered === 'number' ? Array.from({ length: whoAnswered }, () => null) : whoAnswered, runsIt: runsIt === true, label, whatCameIn: runsIt === true ? whatCameIn : null });
    const [allIn, question, ...rest] = lines;
    await this.sendEmail({
      to: email,
      subject,
      html: this.layout(
        `<p>${escapeHtml(allIn)}</p>` +
        (question ? `<p style="border-left:3px solid #EDE5D6;padding:10px 16px;margin:20px 0;font-size:17px;">${escapeHtml(question)}</p>` : '') +
        rest.map((l) => `<p>${escapeHtml(l)}</p>`).join('') +
        (sharedByAnAdminSentence ? `<p>${escapeHtml(sharedByAnAdminSentence)}</p>` : '') +
        `<p><a href="${reportUrl}" style="${MAIL_BUTTON}">${THE_LEAD_BUTTON}</a></p>`,
      ),
    }, undefined, 'sendTeamUpdateAllIn');
  }

  /**
   * `sharedByAnAdminSentence`: decision 53, 29 September 2026. Set only when another admin
   * released this in the lead's place because the lead has left the organisation - see
   * reports/who-shared-it-because-the-lead-left.ts, which builds the sentence. Null in the
   * ordinary case, where the lead released it themselves and nothing extra is said.
   */
  async sendReportReady(email: string, groundLabel: string, reportUrl: string, sharedByAnAdminSentence?: string, groundId?: string, subjectLine?: string, theInsight?: string[], theChat?: { url: string; label: string },
    /* Who checked in for this picture, said to this reader (email/who-checked-in-for-this-picture.ts). Null when everybody asked has answered. */
    whoCheckedIn?: string[] | null): Promise<void> {
    /* To the person who runs it, a question her own rule for a sale already answers is answered from the record (Hafsah, 19 October, point 5). */
    if (groundId && theInsight?.length) {
      const g = await Promise.resolve(theCheckInForAnEmail(this.prisma, groundId, { initiator: { select: { email: true } } }))?.catch?.(() => null);
      const runsIt = !!g?.initiator?.email && String(g.initiator.email).trim().toLowerCase() === String(email ?? '').trim().toLowerCase();
      const rule = runsIt ? await theLeadsRuleForASale(this.prisma, groundId).catch(() => null) : null;
      if (rule) theInsight = theInsight.map((l) => withWhatHerRuleSays(l, rule));
    }
    await this.sendEmail({
      to: email,
      subject: subjectLine ?? `Your report for "${groundLabel}" is ready`,
      /*
       * WHAT GROUNDWORK IS, AND WHO CAN SEE THIS.
       *
       * The audit read all 110 emails a hundred journeys produced: not one named the organisation
       * the check-in belongs to, and 54 never said who can see what the reader writes. This is the
       * mail whose whole job is to bring somebody back to read a shared record — sent, in the
       * ordinary case, to a participant who has met the product exactly once, ten minutes ago.
       */
      html: this.layout(theReportReadyDirectly(groundLabel, reportUrl, theInsight, whoCheckedIn, sharedByAnAdminSentence, theChat)),
    }, undefined, 'sendReportReady');
  }



  /** Nudge. Scenario-aware subject, names the specific ground that is still open. */
  /**
   * `participantId` is REQUIRED. Two of three callers left it out, so whether a person could stop being
   * chased depended on which engine chased them; and the stop itself is honoured in sendEmail through
   * the context, so it has to be there.
   */
  async sendNudge(email: string, groundLabel: string, checkInUrl: string, scenario: string | undefined, otherPartyCompleted: boolean | undefined, theAnchorLine: string | null | undefined, participantId: string, simplerWords?: boolean | null): Promise<'sent' | 'held' | 'suppressed'> {
    const mail = await this.theNudge(groundLabel, `<a href="${checkInUrl}">Check in</a>`, scenario, otherPartyCompleted, theAnchorLine, participantId, simplerWords, email);
    const context: DeliveryContext = { kind: 'REMINDER', participantId };
    await this.sendEmail({ to: email, ...mail }, context, 'sendNudge');
    return context.outcome ?? 'sent';
  }

  /**
   * THE LEAD PRESSED "REMIND" (decision 109, review of the one-a-day rule). Somebody asked for this one, so it is never counted toward the person's
   * one routine message of the day and never held back for it. It is still a reminder, so the person's own opt-out still stops it, as it always did.
   */
  async sendNudgeFromAPress(email: string, groundLabel: string, checkInUrl: string, scenario: string | undefined, otherPartyCompleted: boolean | undefined, theAnchorLine: string | null | undefined, participantId: string, simplerWords?: boolean | null): Promise<void> {
    const mail = await this.theNudge(groundLabel, `<a href="${checkInUrl}">Check in</a>`, scenario, otherPartyCompleted, theAnchorLine, participantId, simplerWords, email);
    await this.sendEmail({ to: email, ...mail }, { kind: 'REMINDER', participantId }, 'sendNudgeFromAPress');
  }

  /** The reminder's subject and words, the same whichever way it came. */
  private async theNudge(groundLabel: string, link: string, scenario: string | undefined, otherPartyCompleted: boolean | undefined, theAnchorLine: string | null | undefined, participantId: string, simplerWords?: boolean | null, email?: string): Promise<{ subject: string; html: string }> {
    /* The check-in by its name, how long it takes, and who else is in. No "shared picture", no "their side". */
    const words = THE_EMAILS.nudgeDirect();
    /* Said with the check-in's name, so four waiting check-ins are four different subjects (B-145). */
    const subject = `Your check-in for ${groundLabel} is waiting`;
    const otherPartyNote = otherPartyCompleted
      ? `<p><strong>${words.theOtherHasAnswered}</strong></p>`
      : '';
    return {
      subject,
      /* A reminder with no way to stop it is the whole defect. This is the second mail it goes on. */
      /* On an anchor check-in, the anchor's own line (piece 30): their own open promise said back to them, or what has changed. */
      html: this.layout(`<p>Your check-in for <strong>${escapeHtml(groundLabel)}</strong> ${words.stillOpen}</p>${theAnchorLine ? `<p>${escapeHtml(theAnchorLine)}</p>` : ''}${otherPartyNote}<p>${link}</p>${(await this.theWayToStopBeingChased(participantId)) ?? ''}${email ? await this.theWhatsAppLineForAParticipant(email, participantId) : ''}`),
    };
  }

  /** THE LEAD WHO ADDED NOBODY (decision 109, journey 1). Words: engagement/the-leads-own-first-check-in.ts. */
  async sendLeadFirstCheckIn(email: string, subject: string, lines: string[], linkLabel: string, linkUrl: string, participantId: string): Promise<'sent' | 'held' | 'suppressed'> {
    const context: DeliveryContext = { kind: 'REMINDER', participantId };
    await this.sendEmail({
      to: email,
      subject,
      html: this.layout(lines.map((l) => `<p>${escapeHtml(l)}</p>`).join('') + `<p><a href="${linkUrl}">${escapeHtml(linkLabel)}</a></p>`),
    }, context, 'sendLeadFirstCheckIn');
    return context.outcome ?? 'sent';
  }

  /** THE FOLLOW-UP AFTER A REPORT (decision 109, journey 6). Says what became of it, so the sweep stamps only what is on its way. Words: engagement/the-report-follow-up.ts. */
  async sendTheReportFollowUp(email: string, subject: string, lines: string[], linkLabel: string, linkUrl: string): Promise<'sent' | 'held' | 'suppressed'> {
    const context: DeliveryContext = { kind: 'OTHER' };
    await this.sendEmail({
      to: email,
      subject,
      html: this.layout(lines.map((l) => `<p>${escapeHtml(l)}</p>`).join('') + `<p><a href="${linkUrl}">${escapeHtml(linkLabel)}</a></p>`),
    }, context, 'sendTheReportFollowUp');
    return context.outcome ?? 'sent';
  }

  /** INVITED, AND NOBODY HAS STARTED: what Groundwork is doing, told to the lead while it does it (engagement spec section 5, journey 3). Words: engagement/waiting-on-the-people-you-invited.ts. */
  async sendWaitingOnThePeople(email: string, subject: string, lines: string[], linkLabel: string, linkUrl: string): Promise<'sent' | 'held' | 'suppressed'> {
    const context: DeliveryContext = { kind: 'OTHER' };
    await this.sendEmail({
      to: email,
      subject,
      html: this.layout(lines.map((l) => `<p>${escapeHtml(l)}</p>`).join('') + `<p><a href="${linkUrl}">${escapeHtml(linkLabel)}</a></p>`),
    }, context, 'sendWaitingOnThePeople');
    return context.outcome ?? 'sent';
  }

  /**
   * THE LEAD'S DAILY NUDGE ABOUT WHAT IS OUTSTANDING (decision 120), by email when the lead has no WhatsApp to be told on. It is the lead's one routine message of the
   * day, and the door counts it as such. Words: engagement/the-leads-daily-nudge.ts.
   */
  async sendTheLeadsDailyNudge(
    email: string, subject: string,
    parts: { needsYou: string[]; overdueOnYourTeam: string[]; risks: string[] },
    firstName: string | null | undefined, linkLabel: string, linkUrl: string,
  ): Promise<'sent' | 'held' | 'suppressed'> {
    const context: DeliveryContext = { kind: 'OTHER' };
    const section = (heading: string, lines: string[]) => (lines.length ? `<p><strong>${escapeHtml(heading)}</strong></p>${lines.map((l) => `<p>${escapeHtml(l)}</p>`).join('')}` : '');
    await this.sendEmail({
      to: email,
      subject,
      html: this.layout(
        `<p>Good morning ${escapeHtml(firstName?.trim() || 'there')}. Here is what is outstanding today.</p>`
        + section('Needs you', parts.needsYou) + section('Overdue on your team', parts.overdueOnYourTeam) + section('Risks', parts.risks)
        + `<p><a href="${linkUrl}">${escapeHtml(linkLabel)}</a></p>`,
      ),
    }, context, 'sendTheLeadsDailyNudge');
    return context.outcome ?? 'sent';
  }

  /**
   * THE DIRECT MORNING, BY EMAIL (engagement/the-direct-morning.ts; behind organizations.direct_morning_on): the same four parts as the
   * WhatsApp summary, each under its heading, with no template around them, and the link to the board. Sent as the lead's daily
   * summary, so it is still her one routine message of the day.
   */
  async sendTheDirectMorning(
    email: string, subject: string, firstName: string | null | undefined,
    parts: { heading: string; lines: string[] }[], linkLabel: string, linkUrl: string,
  ): Promise<'sent' | 'held' | 'suppressed'> {
    const context: DeliveryContext = { kind: 'OTHER' };
    const section = (heading: string, lines: string[]) => (lines.length ? `<p><strong>${escapeHtml(heading)}</strong></p>${lines.map((l) => `<p>${escapeHtml(l)}</p>`).join('')}` : '');
    await this.sendEmail({
      to: email,
      subject,
      html: this.layout(
        `<p>Good morning ${escapeHtml(firstName?.trim() || 'there')}.</p>`
        + parts.map((p) => section(p.heading, p.lines)).join('')
        + `<p><a href="${linkUrl}">${escapeHtml(linkLabel)}</a></p>`,
      ),
    }, context, 'sendTheLeadsDailyNudge');
    return context.outcome ?? 'sent';
  }

  /**
   * A MESSAGE WHATSAPP COULD NOT TAKE, BY EMAIL INSTEAD (whatsapp/by-email-instead.ts). The WhatsApp message's own words, as an email
   * says them, and a link to the check-in where there is one. Three senders, so the one door knows what each is: the day's routine
   * message (counted as the day's one), a notice about a check-in, and the answer to the person's own check-in. Says what became of it.
   */
  private whatWhatsAppCouldNotTake(text: string): string {
    return inParagraphs(text);
  }

  async sendTheRoutineMessageByEmail(email: string, subject: string, text: string, linkLabel: string | null, linkUrl: string | null, participantId?: string, replyTo?: string, /** The questions it carries (information-gaps.ts anAskKey): marked asked by this door only when the mail really goes. */ askKey?: string, /** A file the message carries, such as the weekly brief as a PDF. */ attachments?: AnAttachment[]): Promise<'sent' | 'held' | 'suppressed'> {
    const context: DeliveryContext = { kind: 'OTHER', ...(participantId ? { participantId } : {}), ...(askKey ? { sendKey: askKey } : {}) };
    /* A mail that asks somebody a question carries the assistant's address as its Reply-To, so a plain reply reaches the assistant (Ebele round 1, H5: the team's asks had none and went to noreply). */
    await this.sendEmail({ to: email, subject, html: this.layout(this.whatWhatsAppCouldNotTake(text) + (linkUrl ? `<p><a href="${linkUrl}">${escapeHtml(linkLabel || 'Open Groundwork')}</a></p>` : '')), ...(replyTo ? { replyTo } : {}), ...(attachments?.length ? { attachments } : {}) }, context, 'sendTheRoutineMessageByEmail');
    return context.outcome ?? 'sent';
  }

  async sendTheMessageByEmail(email: string, subject: string, text: string, linkLabel: string | null, linkUrl: string | null, participantId?: string): Promise<'sent' | 'held' | 'suppressed'> {
    const context: DeliveryContext = { kind: 'OTHER', ...(participantId ? { participantId } : {}) };
    await this.sendEmail({ to: email, subject, html: this.layout(this.whatWhatsAppCouldNotTake(text) + (linkUrl ? `<p><a href="${linkUrl}">${escapeHtml(linkLabel || 'Open Groundwork')}</a></p>` : '')) }, context, 'sendTheMessageByEmail');
    return context.outcome ?? 'sent';
  }

  /**
   * THE YEAR-END FILES, WITH THEIR WORDS (Ebele, increment 4; the-year-end-delivery.ts decides who may get them and writes the states).
   * Asked for, so never counted as the day's routine message; held for quiet hours like any mail we decided to send, with its files kept in the
   * held row. The send key is one per job, version and person, so the same files never go twice. Says what became of it, and the one door
   * records "sent" itself, at the moment the mail service takes it.
   */
  async sendTheYearEndFiles(to: string, subject: string, text: string, files: AnAttachment[], sendKey: string, replyTo?: string, answeringNow = false): Promise<'sent' | 'held' | 'suppressed'> {
    const context: DeliveryContext = { kind: 'OTHER', sendKey, ...(answeringNow ? { answeringNow: true } : {}) };
    const html = this.layout(inParagraphs(text));
    await this.sendEmail({ to, subject, html, text, attachments: files, ...(replyTo ? { replyTo } : {}) }, context, 'sendTheYearEndFiles');
    return context.outcome ?? 'sent';
  }

  /** The month's cashflow report, with its files, to whoever holds the duty. Nobody asked for it, so it is one of the day's messages (THE_DAYS_DIGESTS). */
  async sendTheCashflowReport(to: string, subject: string, text: string, files: AnAttachment[], sendKey: string, replyTo?: string): Promise<'sent' | 'held' | 'suppressed'> {
    const context: DeliveryContext = { kind: 'OTHER', sendKey };
    await this.sendEmail({ to, subject, html: this.layout(inParagraphs(text)), text, attachments: files, ...(replyTo ? { replyTo } : {}) }, context, 'sendTheCashflowReport');
    return context.outcome ?? 'sent';
  }

  /**
   * AN INTRODUCTION FROM GROUNDWORK TO SOMEBODY AN ADMIN OR A SENIOR PERSON NAMED (executive-onboarding). Plain words, the organisation's
   * assistant address as the Reply-To so that answering it comes back to the right workspace, and a send key so it goes once. Held for the
   * person's quiet hours like any mail Groundwork starts, and marked sent by this door at the moment it really goes.
   */
  async sendTheIntroduction(to: string, subject: string, text: string, replyTo: string, sendKey: string): Promise<'sent' | 'held' | 'suppressed'> {
    const context: DeliveryContext = { kind: 'OTHER', sendKey };
    const html = this.layout(inParagraphs(text));
    await this.sendEmail({ to, subject, html, text, ...(replyTo ? { replyTo } : {}) }, context, 'sendTheIntroduction');
    return context.outcome ?? 'sent';
  }

  /** A short note about the year-end work with no files: what is new, what is missing, or what waits for a decision. Counted as the day's routine message. */
  async sendTheYearEndProgress(to: string, subject: string, text: string, replyTo?: string): Promise<'sent' | 'held' | 'suppressed'> {
    const context: DeliveryContext = { kind: 'OTHER' };
    const html = this.layout(inParagraphs(text));
    await this.sendEmail({ to, subject, html, text, ...(replyTo ? { replyTo } : {}) }, context, 'sendTheYearEndProgress');
    return context.outcome ?? 'sent';
  }

  /**
   * THE YEAR-END OFFER AND THE WELCOME BACK (engagement/the-new-year.ts): the lead's or the admin's routine message that day, by email when it
   * does not go on WhatsApp. It carries the assistant's address as its Reply-To, so "year-end report" or their priorities reach the assistant.
   */
  async sendTheNewYearMessage(to: string, subject: string, text: string, replyTo?: string, sameAsOnWhatsApp = false): Promise<'sent' | 'held' | 'suppressed'> {
    const context: DeliveryContext = { kind: 'OTHER' };
    const html = this.layout(inParagraphs(text));
    /* The same message as the one that just went on WhatsApp is not a second routine message, so the day's count does not hold it back. */
    await this.sendEmail({ to, subject, html, text, ...(replyTo ? { replyTo } : {}) }, context, sameAsOnWhatsApp ? 'sendTheNewYearMessageAsWell' : 'sendTheNewYearMessage');
    return context.outcome ?? 'sent';
  }

  /**
   * THE ASSISTANT'S REPLY TO SOMETHING A TEAM MEMBER FORWARDED OR EMAILED IT. Plain words only, with the organisation's assistant address as
   * the Reply-To so that answering this mail comes straight back (the-assistants-address.ts owns the address). Asked for, so it is never counted as the
   * day's routine message.
   */
  async sendTheAssistantsReply(to: string, subject: string, text: string, replyTo: string, participantId?: string, answersWhatTheyWrote = false): Promise<'sent' | 'held' | 'suppressed'> {
    const context: DeliveryContext = { kind: 'OTHER', ...(participantId ? { participantId } : {}), ...(answersWhatTheyWrote ? { answersWhatTheyWrote } : {}) };
    const html = this.layout(inParagraphs(text));
    await this.sendEmail({ to, subject, html, text, replyTo }, context, 'sendTheAssistantsReply');
    return context.outcome ?? 'sent';
  }

  async sendTheAnswerByEmail(email: string, subject: string, text: string, linkLabel: string | null, linkUrl: string | null, participantId?: string): Promise<'sent' | 'held' | 'suppressed'> {
    const context: DeliveryContext = { kind: 'OTHER', ...(participantId ? { participantId } : {}) };
    await this.sendEmail({ to: email, subject, html: this.layout(this.whatWhatsAppCouldNotTake(text) + (linkUrl ? `<p><a href="${linkUrl}">${escapeHtml(linkLabel || 'Open Groundwork')}</a></p>` : '')) }, context, 'sendTheAnswerByEmail');
    return context.outcome ?? 'sent';
  }

  /**
   * THE LEAD'S OWN NUDGE, BY EMAIL (nudges that get answers, 20 October; engagement/the-leads-own-nudge.ts): one message from the lead by
   * name, about the person's one thing today, where it could not go on WhatsApp. Pressed by the lead, so never counted as the day's routine
   * message and never held for it; still held for quiet hours, and stopped by the person's own stop link or opt-out. Says what became of it.
   */
  async sendTheLeadsNudge(email: string, subject: string, lines: string[], linkLabel: string, linkUrl: string, participantId: string): Promise<'sent' | 'held' | 'suppressed'> {
    const context: DeliveryContext = { kind: 'REMINDER', participantId };
    await this.sendEmail({
      to: email,
      subject,
      html: this.layout(lines.map((l) => `<p>${escapeHtml(l)}</p>`).join('') + `<p><a href="${linkUrl}">${escapeHtml(linkLabel)}</a></p>`),
    }, context, 'sendTheLeadsNudge');
    return context.outcome ?? 'sent';
  }

  /** WHO HAS GONE QUIET, as an insight to the lead (decision 109, journeys 7 and 9). Says what became of it. Words: engagement/who-has-gone-quiet.ts. */
  async sendWhoHasGoneQuiet(email: string, subject: string, lines: string[], linkLabel: string, linkUrl: string): Promise<'sent' | 'held' | 'suppressed'> {
    const context: DeliveryContext = { kind: 'OTHER' };
    await this.sendEmail({
      to: email,
      subject,
      html: this.layout(lines.map((l) => `<p>${escapeHtml(l)}</p>`).join('') + `<p><a href="${linkUrl}">${escapeHtml(linkLabel)}</a></p>`),
    }, context, 'sendWhoHasGoneQuiet');
    return context.outcome ?? 'sent';
  }

  /** MISSED CHECK-INS, told to the person first (decision 136). Says what became of it. Words: grounds/missed-check-ins.ts. */
  async sendMissedCheckIns(email: string, subject: string, lines: string[], linkLabel: string, linkUrl: string, groundId?: string): Promise<'sent' | 'held' | 'suppressed'> {
    const context: DeliveryContext = { kind: 'OTHER' };
    const whatsApp = groundId ? await this.theWhatsAppLine(email, { kind: 'REMINDER', groundId }, false) : '';
    await this.sendEmail({
      to: email,
      subject,
      html: this.layout(lines.filter(Boolean).map((l) => `<p>${escapeHtml(l)}</p>`).join('') + `<p><a href="${linkUrl}">${escapeHtml(linkLabel)}</a></p>` + whatsApp),
    }, context, 'sendMissedCheckIns');
    return context.outcome ?? 'sent';
  }

  /**
   * Your next check-in just opened. Distinct from sendNudge (which reminds
   * someone sitting on an ALREADY-open check-in) - this fires once, the
   * moment a new session becomes available, carrying context from the last
   * check-in so the person doesn't have to remember where they left off.
   */
  async sendSessionReady(email: string, groundLabel: string, checkInUrl: string, simplerWords?: boolean | null, missed?: string[] | null, groundId?: string, opening?: { subject: string; line: string } | null): Promise<string | undefined> {
    const words = THE_EMAILS.nextCheckInOpen(simplerWords);
    /* No "Last time: ..." line (NL-007). It quoted the person's own last record entry into a mailbox
       their administrators can read, forward and export - the one thing the product promises not to do. */
    /* The missed-check-ins notice (decision 136) rides in the opening rather than as a second email the same day (reviewer, 14 October). */
    const theMissed = (missed ?? []).filter((l) => l.trim()).map((l) => `<p>${escapeHtml(l)}</p>`).join('');
    return this.sendEmail({
      to: email,
      /* The direct morning's personal opening, where the caller gives one; without it, as before. */
      subject: opening ? opening.subject : `Your next check-in is open: ${groundLabel}`,
      html: this.layout(`${opening ? `<p>${escapeHtml(opening.line)}</p>` : `<p>${words.before} <strong>${escapeHtml(groundLabel)}</strong>${words.after}</p>`}${theMissed}<p><a href="${checkInUrl}">Check in</a></p>${groundId ? await this.theWhatsAppLine(email, { kind: 'REMINDER', groundId }, false) : ''}`),
    }, undefined, 'sendSessionReady');
  }

  /**
   * Sent to the OTHER party when someone corrects a session after they had
   * already signed off AND the recipient has already activated the shared
   * report - i.e. the correction lands after the recipient may have already
   * made decisions based on what was shared. Never includes the correction
   * text itself, only that an update happened - see reports.service.ts's
   * `updates` field for what the recipient can then go see on the report.
   */
  async sendLateCorrectionNotice(email: string, groundLabel: string, groundUrl: string): Promise<void> {
    await this.sendEmail({
      to: email,
      subject: `Somebody added to what they said on "${groundLabel}"`,
      html: this.layout(
        `<p>One of the parties on <strong>${escapeHtml(groundLabel)}</strong> corrected their account after you had already seen the shared report.</p>
         <p>The report now shows this as an update, flagged with when it happened - it does not show what was changed in their own words.</p>
         <p><a href="${groundUrl}" style="${MAIL_BUTTON}">Open the report</a></p>`,
      ),
    }, undefined, 'sendLateCorrectionNotice');
  }

  /** To the person a performance check-in is about, when it is handed to somebody else to run (Hafsah, 26 December 2026). */
  async sendWhoRunsItNow(email: string, firstName: string | null, groundLabel: string, leadName: string, groundUrl: string): Promise<void> {
    await this.sendEmail({
      to: email,
      subject: `${leadName} now runs "${groundLabel}"`,
      html: this.layout(
        `<p>Hello${firstName ? ` ${escapeHtml(firstName)}` : ''},</p>
         <p>${escapeHtml(leadName)} now runs your check-in <strong>${escapeHtml(groundLabel)}</strong>. What you have said in it is kept, and ${escapeHtml(leadName)} can read it.</p>
         <p><a href="${groundUrl}" style="${MAIL_BUTTON}">Open the check-in</a></p>`,
      ),
    }, undefined, 'sendWhoRunsItNow');
  }

  /** Reminder to the admin that a generated report is waiting to be activated. */
  async sendActivationReminder(email: string, groundLabel: string, groundUrl: string): Promise<void> {
    await this.sendEmail({
      to: email,
      subject: `The shared picture for "${groundLabel}" is waiting for you`,
      html: this.layout(
        `<p>All accounts are in for <strong>${escapeHtml(groundLabel)}</strong> and the shared report has been generated.</p>
         <p>The report shows where accounts agree, where they differ, and what is still unresolved. The people in the check-in can read what each person said.</p>
         <p>Open the check-in to read and release the report to all parties.</p>
         <p><a href="${groundUrl}" style="${MAIL_BUTTON}">Read and release the report</a></p>`,
      ),
    }, undefined, 'sendActivationReminder');
  }

  /** Participant checked in. The lead is told by the person's name, with how many are still to come. */
  async sendParticipantCheckedIn(adminEmail: string, participantName: string, groundLabel: string, groundUrl: string, stillPending?: number | WhoIsLeft, progress?: { answered: string[]; ofHowMany: number; youAreStillToAnswer?: boolean },
    /* Which check-in this was, so that with the direct morning on the lead is told what the person reported (engagement/what-they-reported.ts). */
    about?: { groundId: string; participantId: string; checkInId?: string | null }): Promise<void> {
    const left: WhoIsLeft | undefined = typeof stillPending === 'number' ? { names: [], count: stillPending } : stillPending;
    const partial = progress && progress.answered.length > 0 && progress.answered.length < progress.ofHowMany ? thePartialPicture(groundLabel, progress, left) : null;
    /*
     * "THREE OF FOUR PEOPLE HAVE CHECKED IN ... NOT THE WHOLE TEAM'S VIEW YET" IS NOT SENT (Drop Access run 1, item 24; standing decision of
     * 18 October). Grace had eighteen of these in ten days, on days her own check-in was optional too. Her one routine message is the
     * morning summary, and who has checked in is on the board; she is emailed when everybody is in.
     */
    if (partial) { this.logger.log(`Not sending "${partial.subject}": a partial count goes in the lead's board and summary, not by email.`); return; }
    /* What they reported, the customers, units and money, where the lead may read it on her board. */
    const reported = about ? await whatTheyReported(this.prisma, about, participantName.trim().split(/\s+/)[0] || participantName) : [];
    await this.sendEmail({
      to: adminEmail,
      subject: `${participantName} has checked in on ${groundLabel}`,
      html: this.layout(somebodyCheckedInDirectly({ name: participantName, label: groundLabel, reported, stillToCome: left && left.count > 0 ? haveNotCheckedInSaid(left) : null, url: groundUrl })),
    }, undefined, 'sendParticipantCheckedIn');
  }

  /** Ground stalled. Timeline elapsed without resolution. Both parties notified. (GW-06) */
  /**
   * WHO HAS NOT STARTED, BY NAME, TO THE LEAD.
   *
   * The body is composed in `chasing-belongs-to-the-lead.ts` — the names, and the
   * rule that it is never a count, belong with the decision to send it rather than
   * with the mail. Here it is only wrapped and posted.
   */
  async sendWhoHasNotStarted(email: string, subject: string, text: string): Promise<'sent' | 'held' | 'suppressed'> {
    const escaped = text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const context: DeliveryContext = { kind: 'OTHER' };
    await this.sendEmail({
      to: email,
      subject,
      html: this.layout(escaped.split('\n').map((l) => `<p>${l || '&nbsp;'}</p>`).join('')),
    }, context, 'sendWhoHasNotStarted');
    return context.outcome ?? 'sent';
  }

  /**
   * THE LINK THAT TURNS ASKING TO JOIN INTO JOINING.
   *
   * Deliberately says nothing about whether that address already has an account
   * here — the asking page says the same sentence either way, and an email that
   * said "welcome back" would put the difference back.
   */
  /*
   * WHICH CHECK-IN, WHO RUNS IT AND WHERE (messages test, 19 October, finding 16): "Somebody shared a Groundwork check-in with you" named
   * nothing. What the join page itself shows whoever has the link, and nothing about whether the address has an account here.
   */
  async sendJoinConfirmation(email: string, token: string, about: { firstName?: string | null; checkInLabel?: string | null; leadName?: string | null; organisationName?: string | null } = {}): Promise<void> {
    const url = `${this.frontendUrl}/join/confirm?token=${token}`;
    const label = (about.checkInLabel ?? '').trim();
    const lead = (about.leadName ?? '').trim();
    const org = (about.organisationName ?? '').trim();
    const where = label
      ? `<p>${greeting(about.firstName ?? null)}</p><p>This address was entered on the join page of <strong>"${escapeHtml(label)}"</strong>, a check-in${lead ? ` ${escapeHtml(lead)} runs` : ''}${org && !isAMadeUpWorkspaceName(org) ? ` at ${escapeHtml(org)}` : ''}.</p>`
      : `<p>Somebody shared a Groundwork check-in with you and this address was entered to join it.</p>`;
    await this.sendEmail({
      to: email,
      subject: label ? `Your check-in for "${label}"` : 'Your Groundwork check-in',
      html: this.layout(
        `${where}
         <p>Opening the link below starts your check-in. It lasts 24 hours and works once.</p>
         <p><a href="${url}">Start my check-in</a></p>
         <p style="color:#4E4236;font-size:13px;">If you did not ask for this, nothing has been created and you can ignore it.</p>`,
      ),
    }, undefined, 'sendJoinConfirmation');
  }

  /**
   * THE TIME RAN OUT. AND THIS EMAIL USED TO SAY SOMETHING THAT WAS NOT TRUE.
   *
   * "If you want to continue, either party can reopen the conversation from the check-in page."
   * There was no reopen on the check-in page or anywhere else - STALLED sat with RESOLVED and
   * CLOSED and had no exit at all - so the one email anybody got about it pointed them at a button
   * that did not exist. Reported by a customer who went looking for it: "no clear way to open them
   * back up. i can't easily see where to reopen them or to extend the timeline."
   *
   * There is one now, it belongs to whoever runs the check-in, and this says so.
   */
  async sendStalledNotification(email: string, groundLabel: string, groundUrl: string, subjectLine?: string): Promise<void> {
    await this.sendEmail({
      to: email,
      subject: subjectLine ?? `"${groundLabel}" ran out of time`,
      html: this.layout(
        `<p>The check-in <strong>${escapeHtml(groundLabel)}</strong> has passed the time it was given, so nothing can be added to it right now.</p>
         <p>Everything already answered is kept, exactly as it is. Whoever runs this check-in can give it more time, and it opens again from where it left off.</p>
         <p><a href="${groundUrl}">View check-in</a></p>`,
      ),
    }, undefined, 'sendStalledNotification');
  }

  /**
   * IT IS OPEN AGAIN, and everybody who was told it stalled is told this too.
   *
   * Leaving them with "it stalled" as the last word while the lead looks at a live check-in is how
   * somebody decides it is not worth answering - which is the thing the customer was actually
   * worried about: "the whole thing would be of little to no use even if many of the users checked
   * in."
   */
  async sendReopenedNotification(email: string, groundLabel: string, groundUrl: string, endsAt: Date | null): Promise<void> {
    const until = endsAt ? ` It now runs until ${whenItWas(endsAt, 'day')}.` : '';
    await this.sendEmail({
      to: email,
      subject: `"${groundLabel}" is open again`,
      html: this.layout(
        `<p><strong>${escapeHtml(groundLabel)}</strong> has been given more time and is open again.${escapeHtml(until)}</p>
         <p>Everything already in it is still there. If it was your turn before, it is your turn now.</p>
         <p><a href="${groundUrl}">Check in</a></p>`,
      ),
    }, undefined, 'sendReopenedNotification');
  }

  /**
   * AND THE WARNING THAT NEVER EXISTED.
   *
   * Every check-in that ever stalled did so with no notice: the sweep ran at 3am and the first
   * anybody heard was an email saying it was over. The customer's own account of it - "i let a few
   * check-ins wait" - is the ordinary thing that happens to a busy person, and the product's answer
   * was to write the whole check-in off. This goes to whoever runs it, once, while there is still
   * time to do something.
   */
  async sendTimeRunningOut(email: string, groundLabel: string, groundUrl: string, endsAt: Date, daysLeft: number): Promise<void> {
    const when = whenItWas(endsAt, 'day');
    await this.sendEmail({
      to: email,
      subject: `"${groundLabel}" runs out in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`,
      html: this.layout(
        `<p><strong>${escapeHtml(groundLabel)}</strong> is set to finish on ${escapeHtml(when)}. After that nothing can be added to it until somebody gives it more time.</p>
         <p>If people are still checking in, give it more time now and nothing is interrupted.</p>
         <p><a href="${groundUrl}">Give it more time</a></p>`,
      ),
    }, undefined, 'sendTimeRunningOut');
  }

  /** Someone proposed an end state and the recipient has not yet confirmed. (GW-22) */
  async sendResolutionProposal(email: string, proposerLabel: string, endState: string, groundUrl: string, scenario?: string | null, who?: TheEndingIsAbout | null): Promise<void> {
    const endStateLabel = this.endStateLabel(endState, scenario, who);
    await this.sendEmail({
      to: email,
      subject: `${proposerLabel} suggested how to wrap this up`,
      html: this.layout(
        `<p><strong>${escapeHtml(proposerLabel)}</strong> suggested how this ends.${endStateLabel ? ` <em>${escapeHtml(endStateLabel)}</em>` : ''}</p>
         <p>Whoever runs the check-in decides how it ends. Have a look, and if you see it differently, say so in your own check-in - what you said stays on the record beside what they decided.</p>
         <p><a href="${groundUrl}">Have a look</a></p>`,
      ),
    }, undefined, 'sendResolutionProposal');
  }

  /** Ground closed. All parties confirmed the same end state. (GW-50) */
  async sendGroundClosed(email: string, groundLabel: string, endState: string, groundUrl: string, scenario?: string | null, who?: TheEndingIsAbout | null): Promise<void> {
    const endStateLabel = this.endStateLabel(endState, scenario, who);
    await this.sendEmail({
      to: email,
      subject: `"${groundLabel}" is now closed`,
      html: this.layout(
        `<p><strong>${escapeHtml(groundLabel)}</strong> has been closed.${endStateLabel ? ` ${escapeHtml(theOutcomeIsThat(endStateLabel))}` : ''}</p>
         <p>Everything in the check-in is kept, and the people in it can still read it.</p>
         <p><a href="${groundUrl}">View the check-in</a></p>`,
      ),
    }, undefined, 'sendGroundClosed');
  }

  /** Post-resolution feedback request. Sent ~24h after close. (GW-50) */
  async sendFeedbackRequest(email: string, groundLabel: string, feedbackUrl: string): Promise<void> {
    await this.sendEmail({
      to: email,
      subject: `One question about "${groundLabel}"`,
      html: this.layout(
        `<p>Now that <strong>${escapeHtml(groundLabel)}</strong> has closed: did the process help you reach an outcome that felt fair and grounded in what was actually said?</p>
         <p>Your answer takes 20 seconds and helps us make every future check-in better.</p>
         <p><a href="${feedbackUrl}">Share your view</a></p>`,
      ),
    }, undefined, 'sendFeedbackRequest');
  }

  // --- Billing ---

  /**
   * Payment request. Sent to the org admin when nothing covers the organisation any more (its free trial and the four
   * weeks after it are over, or its team started on a plan) and somebody needs a check-in.
   */
  async sendPaymentRequestEmail(adminEmail: string, orgName: string, groundId: string): Promise<void> {
    const billingUrl = `${this.frontendUrl}/billing?groundId=${groundId}`;
    await this.sendEmail({
      to: adminEmail,
      subject: 'Add a card to open more check-ins on Groundwork',
      /* There is no count of free check-ins (22 November 2026): what happened is that nothing covers the organisation. */
      html: this.layout(
        `<p>Your organisation, <strong>${escapeHtml(orgName)}</strong>, has no plan yet, so your team cannot open new check-ins.</p>
         <p>Every record stays yours. Choosing a plan lets your team open more check-ins and add more people.</p>
         <p><a href="${billingUrl}">Add a card</a></p>`,
      ),
    }, undefined, 'sendPaymentRequestEmail');
  }

  /** Nudge to the check-in lead when a participant is blocked by billing. */
  /**
   * The person who tried to check in is named, never shown by their address (decision 115): `who` is their name, or null for "Somebody you invited".
   */
  async sendParticipantBlockedNudge(adminEmail: string, groundLabel: string, who: string | null, groundUrl: string): Promise<void> {
    const name = who?.trim() || 'Somebody you invited';
    await this.sendEmail({
      to: adminEmail,
      subject: `${name} tried to check in and could not`,
      html: this.layout(
        `<p><strong>${escapeHtml(name)}</strong> tried to check in on <strong>${escapeHtml(groundLabel)}</strong> but your organisation has no plan yet.</p>
         <p>Resubscribe or apply an access code to unblock them. Nothing they have said is lost.</p>
         <p><a href="${groundUrl}">Go to the check-in</a></p>`,
      ),
    }, undefined, 'sendParticipantBlockedNudge');
  }

  /** Payment failed notice sent to the org admin. */
  async sendPaymentFailed(adminEmail: string, orgName: string): Promise<void> {
    await this.sendEmail({
      to: adminEmail,
      subject: `Action required: payment could not be processed for ${orgName}`,
      html: this.layout(
        `<p>We were unable to charge the card on file. Please update your payment method within 7 days to keep your team's access active. Your records are safe regardless of payment status.</p>
         <p><a href="${this.frontendUrl}/billing">Update payment method</a></p>`,
      ),
    }, undefined, 'sendPaymentFailed');
  }

  /** Billing change notification. Sent when the plan changes. */
  async sendBillingChangeNotification(to: string, name: string, changeDescription: string): Promise<void> {
    await this.sendEmail({
      to,
      subject: 'Your Groundwork plan has changed',
      html: this.layout(
        `<p>${greeting(name)}</p>
         <p>${changeDescription}</p>
         <p>Your records are unaffected by billing changes. If you have questions about your plan, visit the billing page in your workspace settings.</p>
         <p><a href="${this.frontendUrl}/billing">View billing</a></p>`,
      ),
    }, undefined, 'sendBillingChangeNotification');
  }

  /** Record-portability notice sent when an org account is cancelled. Sent to the individual user. */
  async sendRecordPortabilityNotice(userEmail: string, firstName: string, downloadUrl: string): Promise<void> {
    await this.sendEmail({
      to: userEmail,
      subject: 'What you shared on Groundwork is yours to keep',
      html: this.layout(
        `<p>${greeting(firstName)} Your organisation's Groundwork subscription has been cancelled.</p>
         <p>Your record does not disappear. It belongs to you. Sign in and download it from your settings: <a href="${downloadUrl}">what Groundwork holds about you</a>.</p>`,
      ),
    }, undefined, 'sendRecordPortabilityNotice');
  }

  /** Sent when an org successfully subscribes to a plan. */
  async sendSubscriptionConfirmed(email: string, plan: string, renewalDate: Date): Promise<void> {
    const planLabel = plan.replace('_', ' ').toLowerCase();
    /* ISO order, because the recipient's zone is not known on a billing mail and "March 5" is a different day on two continents. */
    const renewal = onTheDay(renewalDate);
    await this.sendEmail({
      to: email,
      subject: 'Your Groundwork organisation subscription is active',
      html: this.layout(
        `<p>Thank you for supporting Groundwork.</p>
         <p>Your organisation is now on the <strong>${planLabel}</strong> plan. Unlimited check-ins and unlimited check-ins are active for your team.</p>
         <p>Your next billing date is ${renewal}. You can pause or cancel your subscription at any time from your billing page.</p>
         <p>Your payment helps us continue building a product that helps teams align, make better decisions, and solve problems together.</p>
         <p><a href="${this.frontendUrl}/billing">View your subscription</a></p>`,
      ),
    }, undefined, 'sendSubscriptionConfirmed');
  }

  /** Sent when an org cancels their subscription. */
  async sendSubscriptionCancelled(email: string, plan: string): Promise<void> {
    const planLabel = plan.replace('_', ' ').toLowerCase();
    /* The light prototype's words. There is no free plan to go back to: the only free plan is the free trial (22 November 2026). */
    const after = 'Check-ins pause until you subscribe again. Nothing is deleted, and every record stays readable.';
    await this.sendEmail({
      to: email,
      subject: 'Your Groundwork subscription has been cancelled',
      html: this.layout(
        `<p>Your <strong>${planLabel}</strong> subscription has been cancelled.</p>
         <p>${after}</p>
         <p>If you want to carry on as a team, you can subscribe again at any time.</p>
         <p><a href="${this.frontendUrl}/billing">Go to billing</a></p>`,
      ),
    }, undefined, 'sendSubscriptionCancelled');
  }

  /** Sent when a subscription payment fails. */
  async sendSubscriptionPaymentFailed(email: string, plan: string, portalUrl: string): Promise<void> {
    const planLabel = plan.replace('_', ' ').toLowerCase();
    await this.sendEmail({
      to: email,
      subject: 'Action required: payment failed for your Groundwork subscription',
      html: this.layout(
        `<p>We were unable to charge the card on file for your <strong>${planLabel}</strong> subscription.</p>
         <p>Your subscription will be paused if payment is not resolved. Please update your payment method to keep your organisation's access active.</p>
         <p>Your records are safe regardless of payment status.</p>
         <p><a href="${portalUrl}">Update payment method</a></p>`,
      ),
    }, undefined, 'sendSubscriptionPaymentFailed');
  }

  /** Sent when a subscription renews successfully. */
  async sendSubscriptionRenewal(email: string, plan: string, amountCents: number, nextRenewal: Date | null, lines: string[] = []): Promise<void> {
    const planLabel = plan.replace('_', ' ').toLowerCase();
    const amount = inDollars(amountCents);
    const next = nextRenewal ? onTheDay(nextRenewal) : 'your next billing date';
    /* Fix list item 6: what the payment was for, one sentence a line, from the invoice ("3 extra seats, 15.00 USD."). */
    const what = lines.length ? `<p>This payment was for:</p><ul>${lines.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul>` : '';
    await this.sendEmail({
      to: email,
      subject: `Groundwork subscription renewed: ${amount}`,
      html: this.layout(
        `<p>Your <strong>${planLabel}</strong> subscription has renewed. ${amount} has been charged to the card on file.</p>
         ${what}
         <p>Your next renewal is ${next}. You can pause or cancel at any time from your billing page.</p>
         <p><a href="${this.frontendUrl}/billing">View billing</a></p>`,
      ),
    }, undefined, 'sendSubscriptionRenewal');
  }

  /** Sent when a check-in's session balance reaches 1. */
  async sendApproachingSessionLimit(email: string, groundLabel: string, groundUrl: string): Promise<void> {
    await this.sendEmail({
      to: email,
      subject: `One check-in left on ${groundLabel}`,
      html: this.layout(
        `<p>Your check-in <strong>${escapeHtml(groundLabel)}</strong> has one more check-in to run.</p>
         <p>Subscribe before your team's next check-in to keep this check-in running.</p>
         <p><a href="${groundUrl}">Go to your check-in</a></p>`,
      ),
    }, undefined, 'sendApproachingSessionLimit');
  }

  /** Sent when an org hits its plan member cap on invite. */
  async sendMemberCapWarning(email: string, plan: string, currentCount: number, capCount: number): Promise<void> {
    const planLabel = plan.replace('_', ' ').toLowerCase();
    await this.sendEmail({
      to: email,
      subject: 'Your Groundwork plan has reached its member limit',
      html: this.layout(
        `<p>Your <strong>${planLabel}</strong> plan supports up to ${capCount} members. You currently have ${currentCount} members.</p>
         <p>To add more members, upgrade your organisation plan.</p>
         <p><a href="${this.frontendUrl}/billing">Upgrade your organisation</a></p>`,
      ),
    }, undefined, 'sendMemberCapWarning');
  }

  /** Absence reminder. Sent when a participant has consecutively missed multiple check-ins. */
  async sendAbsenceReminder(
    to: string,
    name: string,
    groundName: string,
    /* Still taken, still true, and deliberately not said to them any more - see the note on the
       body below. Kept in the signature because the caller counts it and the log line wants it. */
    missedCount: number,
    /**
     * A WAY BACK IN, WHICH THIS EMAIL DID NOT HAVE.
     *
     * It said "sign in to Groundwork to add your version" and carried no link at all — sent
     * to the one person in the product least likely to find their own way back, after three
     * missed rounds. Every other reminder carries the check-in; this one asked them to go
     * and look for it.
     */
    checkInUrl: string,
    context?: DeliveryContext,
  ): Promise<void> {
    await this.sendEmail({
      to,
      subject: `Still time to say how ${groundName} is going`,
      html: this.layout(
        /*
        * THIS ONE GOES TO THE PERSON LEAST LIKELY TO WANT IT.
        *
        * It counted their misses to them - "you have missed 2 check-ins in a row", "your record is
        * incomplete" - which is an attendance register, and the one mail where being told off
        * guarantees no reply. The count is still true and still useful to us; it is not what this
        * person needs to read. What they need is that it is not too late and nobody has seen
        * anything yet.
        */
       `<p>${greeting(name)}</p>
         <p>We have not heard from you on <strong>${groundName}</strong> in a while.</p>
         <p>There is still time. The shared picture cannot show what you are seeing until you say it.</p>
         <p><a href="${checkInUrl}">Say how it is going</a></p>`,
      ),
    }, undefined, 'sendAbsenceReminder');
  }

  /**
   * The ending's own sentence, from the one list every screen reads (resolution/end-states.ts, decision
   * 75 item 48). This file used to keep its own copy of the labels by value alone, which had drifted
   * ("Part ways" where the panel said "Let them go"). Null where the value is not one of this kind's.
   */
  private endStateLabel(value: string, scenario?: string | null, who?: TheEndingIsAbout | null): string | null {
    return theEndingSaid(scenario ?? null, value, who);
  }

  async sendCodeExpiryReminder(
    email: string,
    firstName: string,
    code: string,
    daysRemaining: number,
    groundsCreated: number,
  ): Promise<void> {
    const isCreateNudge = groundsCreated === 1 && daysRemaining === 14;
    const subject = isCreateNudge
      ? `Your access code expires in ${daysRemaining} days - create another check-in`
      : `Your access code expires in ${daysRemaining} day${daysRemaining !== 1 ? 's' : ''}`;

    const urgencyNote =
      daysRemaining <= 3
        ? `<p style="color:#791F1F;font-weight:700;">Your code expires in ${daysRemaining} day${daysRemaining !== 1 ? 's' : ''}. Act now to avoid losing access.</p>`
        : `<p>Your code expires in <strong>${daysRemaining} day${daysRemaining !== 1 ? 's' : ''}</strong>.</p>`;

    const bodyHtml = isCreateNudge
      ? `<p>${greeting(firstName)}</p>
         ${urgencyNote}
         <p>You have used your contributor code (<strong>${code}</strong>) to create one check-in so far. You still have time to create another check-in with it before it expires.</p>
         <p>Every check-in you create is a record that belongs to the people involved - start another before the code runs out.</p>
         <p><a href="${this.buildNewCheckInUrl()}">Create another check-in</a></p>`
      : `<p>${greeting(firstName)}</p>
         ${urgencyNote}
         <p>Your contributor code <strong>${code}</strong> has been used on ${groundsCreated} check-in${groundsCreated !== 1 ? 's' : ''} so far.</p>
         <p>Once it expires, the code can no longer be redeemed. Any check-ins already created with it are unaffected - their records remain intact.</p>
         <p><a href="${this.frontendUrl}/billing">View your codes</a></p>`;

    await this.sendEmail({ to: email, subject, html: this.layout(bodyHtml) }, undefined, 'sendCodeExpiryReminder');
  }

  /** Care fee confirmation. Sent when an org activates a Groundwork subscription. */
  async sendCareFeeConfirmation(to: string, name: string, orgName: string): Promise<void> {
    await this.sendEmail({
      to,
      subject: 'Your Groundwork subscription is active',
      html: this.layout(
        `<p>${greeting(name)}</p>
         <p>Your Groundwork subscription for <strong>${escapeHtml(orgName)}</strong> is now active.</p>
         <p>Your team can open check-ins and add people as your plan allows. Nobody is ever charged per check-in, and participants are never charged at all.</p>
         <p>Your records are always yours, regardless of plan status.</p>`,
      ),
    }, undefined, 'sendCareFeeConfirmation');
  }

  /**
   * A ROUND DIGEST, WHOSE BODY IS BUILT SOMEWHERE ELSE ON PURPOSE.
   *
   * Every other mail here composes its own HTML. This one takes the text already built by
   * `digestBody`, because that function is what §13D.2 is enforced in - a headline, counts and a
   * link, with nowhere to put a quote or a finding. Composing it here would put the shape back in a
   * template, and a template is edited by whoever needs one more field in it.
   */
  /**
   * "SEND ME THAT" FROM THE ASSISTANT (decision 109). The person asked for this email, so it is not a routine message: it is never counted toward
   * the day's one, never held back for it, and never stopped by the opt-out for what we decide to send. Same shape as the digest.
   */
  /** What they asked for in Ask, to them alone. It goes now, in quiet hours too, because they have just asked and are waiting; what became of it is returned, so Ask says what happened. */
  async sendMeThat(email: string, subject: string, text: string): Promise<'sent' | 'held' | 'suppressed'> {
    const html = text
      .split('\n')
      .map((line) => (line.trim() ? `<p>${escapeHtml(line)}</p>` : ''))
      .join('');
    const context: DeliveryContext = { kind: 'OTHER', answeringNow: true };
    await this.sendEmail({ to: email, subject, html }, context, 'sendMeThat');
    return context.outcome ?? 'sent';
  }

  async sendRoundDigest(email: string, subject: string, text: string, context?: DeliveryContext): Promise<void> {
    await this.sendEmail({ to: email, subject, html: theDigestsHtml(text) }, context, 'sendRoundDigest');
  }

}

/** The digest's lines as paragraphs, the one way it is put in a mail, when it is first written and when it is written again. */
export function theDigestsHtml(text: string): string {
  return text.split('\n').map((line) => (line.trim() ? `<p>${escapeHtml(line)}</p>` : '')).join('');
}

/**
 * The digest carries a ground label somebody typed, and it is going into HTML. Escaping it is not
 * about an attacker - it is about a team whose project is called "Q3 <finance & ops>" getting a mail
 * that renders as half a sentence.
 */
/** The date alone, in ISO order, so nobody reads it in the wrong month or the wrong zone. */
function onTheDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Money says its currency. Every amount here is USD cents. */
/**
 * WHAT ONE LINE OF A PAID INVOICE WAS FOR, IN A SENTENCE (fix list item 6): the plan, the extra seats as a count, WhatsApp as
 * the number of people who used it. Read from the Stripe Price's own `kind`, set when the price was made.
 */
export function aReceiptLine(line: { amount?: number | null; quantity?: number | null; price?: { metadata?: Record<string, string> | null } | null }, planLabel: string): string {
  const kind = line.price?.metadata?.kind;
  const q = line.quantity ?? 0;
  const amount = inDollars(line.amount ?? 0);
  if (kind === 'extra-seat') return `${q} extra ${q === 1 ? 'seat' : 'seats'}, ${amount}.`;
  if (kind === 'whatsapp-per-person') return `WhatsApp for ${q} ${q === 1 ? 'person' : 'people'}, ${amount}.`;
  if (kind === 'whatsapp-add-on') return `WhatsApp, ${amount}.`;
  return `The ${planLabel} plan, ${amount}.`;
}

function inDollars(cents: number): string {
  return `${(cents / 100).toFixed(2)} USD`;
}

/** The plain-text part, from the HTML every sender already composes: links kept as their address. */
/**
 * THE TEXT PART OF EVERY MAIL, MADE FROM ITS HTML IN ONE PLACE (deliverNow). The same words, in the
 * same order: each paragraph is followed by a blank line, a link reads "its words (its address)",
 * and no tag, style block or entity is left for somebody whose mail program shows only text.
 */
export function plainTextOf(html: string): string {
  const withoutTags = (t: string) => t.replace(/<[^>]+>/g, '');
  return decodeEntities(
    html
      .replace(/<(style|script|head|title)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
      .replace(/<a\b[^>]*?href=(["'])([^"']+)\1[^>]*>([\s\S]*?)<\/a>/gi, (_m, _q, href: string, label: string) => {
        const words = withoutTags(label).replace(/\s+/g, ' ').trim();
        return !words || words === href ? href : `${words} (${href})`;
      })
      .replace(/<\/(p|div|h[1-6]|ul|ol|table|blockquote)>/gi, '\n\n')
      .replace(/<\/(li|tr)>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      /* The indentation of a template literal is not part of the words. */
      .replace(/\r/g, '')
      .split('\n').map((line) => line.replace(/[ \t]+/g, ' ').trim()).join('\n'),
  )
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function decodeEntities(t: string): string {
  const named: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', mdash: '\u2014', ndash: '\u2013', hellip: '…', rarr: '→', middot: '·' };
  return t
    .replace(/&#(\d+);/g, (_m, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_m, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n: string) => named[n.toLowerCase()] ?? m);
}

/** Appended to every mail we decided to send. The link works with no sign-in (round-digest.service.ts#unsubscribe). */
export const UNSUBSCRIBE_FOOTER = (url: string) =>
  `<p style="font-size:13px;color:#4E4236;margin-top:28px;">If you would rather not get emails like this one, you can <a href="${url}" style="color:#4E4236;">stop them here</a>.</p>`;

/** Takes out `<!-- ... -->` comments. A conditional comment for a mail client (`<!--[if`) is left alone. */
export function withoutDeveloperComments(html: string): string {
  return html.replace(/<!--(?!\[if)[\s\S]*?-->/g, '');
}

/**
 * WORDS AS AN EMAIL'S PARAGRAPHS, the one way a mail written as text is drawn: a blank line starts a paragraph, a line break stays one, and a
 * paragraph whose every line is a row between bars ("| Item | How many |", a-reply-reads-as-a-text-message.ts aTableAsLines) is drawn as a
 * table, its first row the headings (the 20 December demo re-record, F5.I3: the stock list sent back was plain lines).
 */
export function inParagraphs(text: string): string {
  return String(text ?? '').split(/\r?\n\s*\r?\n/).map((p) => p.trim()).filter(Boolean).map((p) => {
    const lines = p.split(/\r?\n/).map((l) => l.trim());
    if (!lines.every((l) => l.length > 1 && l.startsWith('|') && l.endsWith('|'))) return `<p>${escapeHtml(p).replace(/\r?\n/g, '<br>')}</p>`;
    const [heads, ...rows] = lines.map((l) => l.slice(1, -1).split('|').map((c) => escapeHtml(c.trim())));
    return `<table style="border-collapse:collapse;margin:0 0 14px"><thead><tr>${heads.map((h) => `<th style="${MAIL_TH}">${h}</th>`).join('')}</tr></thead>`
      + `<tbody>${rows.map((r) => `<tr>${r.map((c) => `<td style="${MAIL_TD}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  }).join('');
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* Who invited them, for the middle of a sentence: "Someone", the word for a person with no name, reads "somebody on your team" there. */
/*
 * HOW THEY CAME TO BE WAITING, TRUE FOR THIS READER (messages test, 19 October, finding 7). Amos joined Sales team, Q4 through its join link
 * and Grace read "Amos Kiprono was invited to check in on Sales team, Q4 by Grace Achieng": nobody invited him, and the reader was Grace.
 */
function theyCameHow(named: string, checkInLabel: string | null, by: string, known: { cameThroughTheLink?: boolean; cameThroughTheOrganisationsLink?: boolean; theReaderInvitedThem?: boolean }): string {
  const who = `<strong>${escapeHtml(named)}</strong>`;
  if (known.cameThroughTheOrganisationsLink) return known.theReaderInvitedThem ? `${who} asked to join through the invite link you shared` : `${who} asked to join through the invite link ${escapeHtml(by)} shared`;
  const onIt = checkInLabel ? ` on <strong>${escapeHtml(checkInLabel)}</strong>` : '';
  if (known.cameThroughTheLink) return checkInLabel ? `${who} asked to join <strong>${escapeHtml(checkInLabel)}</strong> through its join link` : `${who} asked to join through a check-in's join link`;
  if (known.theReaderInvitedThem) return `You invited ${who} to check in${onIt}`;
  return `${who} was invited to check in${onIt} by ${escapeHtml(by)}`;
}

function theInviter(addedBy: string | null | undefined): string {
  const by = (addedBy ?? '').trim();
  return !by || by === 'Someone' || by.includes('@') ? 'somebody on your team' : by;
}
