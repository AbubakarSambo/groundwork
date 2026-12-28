import { everyoneElseHasAnswered } from './the-last-one-we-are-waiting-for';
import { Injectable, ForbiddenException, NotFoundException, Logger } from '@nestjs/common';
import { inThisRunsOrganisation, runEachJobAtEachOrganisationsHour } from '../../common/at-each-organisations-own-hour';
import { awayUntilOn, fallsInLeave, leaveOfThePeopleOn, theirApprovedLeave, whoOnACheckInIsAway } from '../suites/who-is-away';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import { CheckInStatus } from '@prisma/client';
import { A_GROUND_NO_MESSAGE_IS_ABOUT } from '../grounds/a-ground-that-has-ended';
import { isAWorkingDay } from '../grounds/which-days-this-team-works';
import { theNamesOfReadersCheckIns } from '../grounds/the-names-of-a-readers-check-ins';
import { NOT_LEFT_TO_THEIR_CHOICE } from '../grounds/the-lead-checks-in-when-they-choose';
import { worthNudging, whatToSendThem } from './who-is-worth-nudging';
import { nameToCall } from '../engagement/a-name-to-call-them';
import { whenItWas } from '../../common/a-date-reads-the-same-everywhere';
import { theEngagementMoment } from '../engagement/the-engagement-release-moment';
import { hasBeenToldOnce, nowToldOnce, isAlreadyHeld } from '../engagement/a-message-sent-once';
import { nobodyElseIsIn, theLeadsFirstWords } from '../engagement/the-leads-own-first-check-in';
import { theNudgeLineFor } from '../engagement/a-follow-up-from-their-own-record';
import { theSameWordsAgain, rememberTheWords, writeDownTheSkip } from '../engagement/never-the-same-words-twice';
import { WorkspaceNotifierService } from '../workspace/workspace-notifier.service';
import { isNotLetInYet, withWhoIsNotLetInMarked } from '../grounds/who-an-admin-did-not-let-in';
import {
  whatToDoToday,
  theOneEmailForTheLead,
  ChasingPolicy,
} from './chasing-belongs-to-the-lead';

/*
 * The schedule is the GROUND'S, not this file's. See
 * `chasing-belongs-to-the-lead.ts`: a week-long handover and a quarter-long
 * delivery were chased on the same three days because the days lived here.
 */

@Injectable()
export class RemindService {
  private readonly logger = new Logger(RemindService.name);

  constructor(
    private prisma: PrismaService,
    private email: EmailService,
    /* The channel, where one is connected. Four kinds of notice were defined and one was ever
       sent; "people have a check-in waiting" is the second. */
    private workspace: WorkspaceNotifierService,
  ) {}

  /**
   * Send a nudge email to every participant on the ground who has NOT yet
   * completed a check-in for the current session. Only the requesting user -
   * who must themselves be a party to this ground - may trigger a reminder.
   *
   * The check-in id is used as the lookup key because the front-end typically
   * knows the check-in id, not the ground id.
   *
   * #34: If the other party has already completed their check-in, the nudge
   * email includes a note that their version is the only thing missing.
   */
  async sendReminder(checkInId: string, requestingUserId: string): Promise<{ sent: boolean; count: number; reinvited: number }> {
    // Load the check-in to get the ground.
    const checkIn = await this.prisma.checkIn.findUnique({
      where: { id: checkInId },
      select: { groundId: true, sessionNumber: true },
    });
    if (!checkIn) throw new NotFoundException('That check-in could not be found, so go back to your check-ins and open it from the list.');

    const ground = await this.prisma.ground.findUnique({
      where: { id: checkIn.groundId },
      select: { id: true, label: true, startedFrom: true, scenario: true, organizationId: true },
    });
    if (!ground) throw new NotFoundException('That check-in could not be found, so go back to your check-ins and open it from the list.');

    // Verify the requesting user is a party to this ground.
    const requesterLink = await this.prisma.groundParticipant.findFirst({
      where: { groundId: ground.id, userId: requestingUserId },
    });
    if (!requesterLink) {
      throw new ForbiddenException('You are not one of the people in this check-in, so ask whoever runs it to add you.');
    }

    /* Whose name an invitation is sent in, if one is sent below. A re-invitation from "A founder"
       is the mail somebody deletes. */
    const requester = await this.prisma.user.findUnique({
      where: { id: requestingUserId },
      select: { firstName: true },
    });
    const requesterName = requester?.firstName ?? 'A colleague';

    /*
     * EVERY OTHER PARTY, INCLUDING THE ONES WHO NEVER ACCEPTED.
     *
     * This required `userId: { not: null }` — so the person a lead most wants to chase, the one who
     * has not opened their invitation, was the one the button could not reach. Pressing "remind"
     * did nothing for them and said it had reminded nobody; the lead's only move was to add them a
     * second time and hope. They are included now and sent their INVITATION again rather than a
     * nudge, because a nudge links to a check-in they cannot open. See `whatToSendThem`.
     *
     * The requester is still excluded: "remind" chases the other party, never yourself.
     */
    const allParticipants = await this.prisma.groundParticipant.findMany({
      where: {
        groundId: ground.id,
        OR: [{ userId: null }, { userId: { notIn: [requestingUserId] } }],
      },
      select: {
        id: true,
        email: true,
        userId: true,
        lastNudgedAt: true,
        /* Selected, not cast. `(p as any).managingOnly` reads undefined off a row that never
           carried the column, so the exclusion would have been permanently false — the fault this
           is fixing, wearing the fix's clothes. */
        managingOnly: true,
        partyType: true,
        /* Selected for the same reason managingOnly is: a column the row never carried reads
           undefined, and the whole point of this one is to stop a mail. */
        remindersStoppedAt: true,
        /* For the invitation path: the token is the same one their first mail carried. */
        inviteToken: true,
        invitedAt: true,
        user: { select: { firstName: true, emailNotifications: true, isActive: true, deletedAt: true } },
        checkIns: {
          where: { sessionNumber: checkIn.sessionNumber, isSetup: false },
          select: { id: true, status: true, createdAt: true },
        },
      },
    });

    /*
     * "Yours is the last one we are waiting for" is said to each person only when it is true of them: somebody else has finished and
     * nobody else who is still expected is left (the-last-one-we-are-waiting-for.ts). The person who pressed "remind" is one of the
     * people in the round, so they are read too.
     */
    const requesterRow = await this.prisma.groundParticipant.findFirst({
      where: { groundId: ground.id, userId: requestingUserId },
      select: { id: true, managingOnly: true, partyType: true, user: { select: { isActive: true, deletedAt: true } }, checkIns: { where: { sessionNumber: checkIn.sessionNumber, isSetup: false }, select: { status: true, createdAt: true } } },
    });
    /* Who is not let in yet, marked by the one reader at the door (group C third review): never chased by a lead's press (decision 77),
       and never counted as somebody the round still waits on. */
    const theWholeRound = await withWhoIsNotLetInMarked(this.prisma, [...allParticipants, ...(requesterRow ? [requesterRow as any] : [])] as any[], ground.organizationId);
    const notLetInHere = new Set(theWholeRound.filter(isNotLetInYet).map((p: any) => p.id));

    /*
     * NOT SIMPLY "NOT COMPLETED". See who-is-worth-nudging.ts — that test also said yes to
     * somebody who declined, to a managing-only lead who has no check-in by design, and to
     * anybody with no check-in for this session, whose reminder link was then built out of an
     * empty string and pointed at nothing.
     */
    const considered = allParticipants.filter((p) => !notLetInHere.has(p.id)).map((p) => ({
      ...p,
      session: p.checkIns[0] ? { id: p.checkIns[0].id, status: p.checkIns[0].status as any, createdAt: (p.checkIns[0] as any).createdAt ?? null } : null,
      managingOnly: p.managingOnly,
      partyType: p.partyType,
      hasAccepted: p.userId !== null,
      /* A leaver's address may now belong to somebody else. Undefined for an invitee with no
         account yet, which is not the same as deactivated. */
      stillHere: p.user ? p.user.isActive && !p.user.deletedAt : undefined,
      emailNotifications: p.user?.emailNotifications ?? null,
      hoursSinceLastNudge: p.lastNudgedAt
        ? (Date.now() - p.lastNudgedAt.getTime()) / (1000 * 60 * 60)
        : null,
    }));
    /* Somebody on approved leave today is not chased (week 23). */
    const awayToday = await whoOnACheckInIsAway(this.prisma as any, ground.id);
    const incomplete = worthNudging(considered, allParticipants as any[]).filter((p: any) => !awayToday.has(p.id));

    let count = 0;
    let reinvited = 0;
    const frontendUrl = (this.email as any).frontendUrl ?? 'http://localhost:5173';

    for (const participant of incomplete) {
      /* The switch and the once-a-day throttle are both decided by whyNotNudge above, so they are
         not re-tested here — two copies of the same rule is how they come apart. */

      /* THROUGH THE HELPER, BECAUSE THIS FILE GOT THE PATH WRONG.
         It hand-built `/check-ins/:id` and the client route is `/checkin/:id`, so every
         reminder this service has ever sent landed on the not-found page. The helper is
         the one place that knows, and reaching past it into `frontendUrl` is what let the
         two drift. */
      const specificThing = `session ${checkIn.sessionNumber} on "${ground.label}"`;

      if (whatToSendThem(participant).send === 'their invitation again') {
        /*
         * THEIR INVITATION, NOT A NUDGE. They have no account, so a link to their own check-in
         * opens a sign-in page they have no password for. The token is the one their first mail
         * carried — see the note in grounds.service on why re-minting kills the live link.
         */
        if (!participant.inviteToken) {
          this.logger.warn(`Cannot re-invite participant ${participant.id}: no invite token on the row.`);
          continue;
        }
        await this.email.sendParticipantInvite(
          participant.email,
          requesterName,
          ground.label,
          participant.inviteToken,
          undefined,
          { kind: 'PARTICIPANT_INVITE', participantId: participant.id, groundId: ground.id },
        );
        await this.prisma.groundParticipant.update({
          where: { id: participant.id },
          data: { lastNudgedAt: new Date(), notifiedAt: new Date() },
        });
        reinvited++;
        count++;
        continue;
      }

      /* `session.id` is guaranteed present by whyNotNudge for anybody who has accepted, which
         refuses a party without one rather than building a link out of an empty string. */
      const checkInUrl = this.email.buildCheckInUrl(participant.session!.id);

      // #34: Pass otherPartyCompleted so the email includes the appropriate note.
      /* Their own last open promise, to them only, on an anchor check-in (piece 30). */
      const theAnchorLine = await theNudgeLineFor(this.prisma, ground as any, (participant.session as any)?.createdAt, participant.id);
      await this.email.sendNudgeFromAPress(participant.email, specificThing, checkInUrl, undefined, everyoneElseHasAnswered(participant.id, theWholeRound as any), theAnchorLine, participant.id);

      await this.prisma.groundParticipant.update({
        where: { id: participant.id },
        data: { lastNudgedAt: new Date() },
      });

      count++;
    }

    /*
     * `reinvited` is reported so the client can say which of the two happened. "Reminded 2 people"
     * where one of them was actually re-invited is a small lie that matters: the lead is deciding
     * whether to chase somebody another way.
     */
    return { sent: true, count, reinvited };
  }

  /**
   * #71 - Scheduled nudges at Day 3, Day 7, and Day 14 after a check-in is
   * opened with NOT_STARTED status. Runs daily at 8 AM. For each NOT_STARTED
   * check-in, calculates days elapsed since createdAt and sends the nudge if
   * the elapsed days exactly match one of the thresholds and the participant
   * has not been nudged in the past 24 hours.
   *
   * #72 - Consecutive absence tracking: after sending a Day-14 nudge (third
   * threshold), checks whether this participant has missed 3 or more consecutive
   * check-ins (NOT_STARTED sessions whose period has ended). If so, sends an
   * absence reminder naming the ground and the missed count.
   *
   * #34 - If the other party on the same ground/session has already completed
   * their check-in, includes "The other party has already submitted their
   * version. Your record is the only thing missing." in the nudge body.
   */
  /* At nine where each organisation is, not at eight UTC (Msingi round 7, R7-a): the one way a morning job runs, once a day for each
     organisation across every copy of the API (common/at-each-organisations-own-hour.ts). */
  @Cron('*/5 * * * *', { timeZone: 'UTC' })
  async sendScheduledNudgesAtEachOrganisationsHour(now: Date = new Date()): Promise<void> {
    await runEachJobAtEachOrganisationsHour(this.prisma, [{ name: 'send-scheduled-nudges', at: '09:00', run: () => this.sendScheduledNudgesHere() }], now)
      .catch((err: any) => this.logger.warn(`The scheduled nudges could not be run: ${err?.message ?? err}`));
  }

  /** The sweep for every organisation at once, as the journeys call it. */
  async sendScheduledNudges(): Promise<void> {
    await this.sendScheduledNudgesHere();
  }

  private async sendScheduledNudgesHere(): Promise<void> {
    const now = new Date();
    const frontendUrl = (this.email as any).frontendUrl ?? 'http://localhost:5173';
    /* Two check-ins of the same name are told apart in what each person reads. */
    const nameFor = theNamesOfReadersCheckIns(this.prisma);

    // Load all NOT_STARTED check-ins with participant and ground context.
    const notStarted = await this.prisma.checkIn.findMany({
      /* Never about a check-in that stalled, ended, is held or is waiting to be let in. */
      /* Decision 133: never a lead's own check-in, which is optional (CheckIn.optional): the lead gets
         no participant reminders, only the daily nudge. */
      where: { status: CheckInStatus.NOT_STARTED, optional: false, ...NOT_LEFT_TO_THEIR_CHOICE, ground: { status: { notIn: A_GROUND_NO_MESSAGE_IS_ABOUT }, ...inThisRunsOrganisation() } },
      select: {
        id: true,
        createdAt: true,
        sessionNumber: true,
        availableFrom: true,
        participantId: true,
        groundId: true,
        leadToldAt: true,
        ground: {
          select: {
            label: true,
            /* Whether it is an anchor check-in, for the anchor's nudge (piece 30). */
            startedFrom: true,
            scenario: true,
            /* The lead set the check-in to use simpler words: the reminder email says it in the plainer form. */
            simplerWords: true,
            /* For the channel notice: `tell` is scoped to an organisation. */
            organizationId: true,
            initiatorId: true,
            createdAt: true,
            brief: true,
            chaseAfterDays: true,
            chasingStopped: true,
            tellTheLead: true,
            workingDays: true,
            initiator: { select: { email: true, firstName: true } },
          },
        },
        participant: {
          select: {
            id: true,
            email: true,
            userId: true,
            lastNudgedAt: true,
            nameGiven: true,
            inviteToken: true,
            user: { select: { firstName: true, lastName: true, emailNotifications: true, isActive: true, deletedAt: true } },
          },
        },
      },
    });

    /* Who each lead should hear about, gathered as we go and sent as ONE email per LEAD, not per ground or per person: a lead with four check-ins that ran out
       of reminders on one morning was sent four mails (8 October). Each ground keeps its own part inside it. */
    type APart = {
      label: string; chasedOn: number[];
      who: string[]; whoEmails: string[]; whoNudgedAt: (Date | null)[]; checkInIds: string[]; leadIsOpenToo: boolean;
      /* For the channel notice: `tell` is scoped to an organisation, not to a ground. */
      organizationId: string;
    };
    const forTheLead = new Map<string, { to: string; leadName: string | null; parts: Map<string, APart> }>();

    /* Approved leave, for every person in the sweep, in one read (week 23). */
    const leave = await leaveOfThePeopleOn(this.prisma as any, [...new Set(notStarted.map((c) => c.groundId))]);

    for (const checkIn of notStarted) {
      // Skip if not yet available.
      if (checkIn.availableFrom && checkIn.availableFrom > now) continue;
      /* A team that said which days it works is not chased on the others (B-020). A team that said nothing is chased as before. */
      if (!isAWorkingDay(now, (checkIn.ground as any).workingDays)) continue;
      /* Nobody on approved leave today is nudged, or counted among the people the lead is told have
         not started. The round does not wait for them. */
      if (checkIn.participantId && awayUntilOn(leave.get(checkIn.participantId), now)) continue;

      /* DAYS OPEN COUNT FROM WHEN THE SESSION OPENED. A later session's row is made when the one before it is answered, a week or more before it opens, so counting from
         the row's date chased people on the day it opened as if it had been waiting a week, and told the lead the chasing was over a week after that, not two (found on
         the test bed). The WhatsApp reminders already count from when it opened. */
      const daysElapsed = Math.floor((now.getTime() - (checkIn.availableFrom ?? checkIn.createdAt).getTime()) / (1000 * 60 * 60 * 24));

      const participant = checkIn.participant;
      if (!participant) continue;

      const policy: ChasingPolicy = {
        days: checkIn.ground.chaseAfterDays,
        stopped: checkIn.ground.chasingStopped,
        tellTheLead: checkIn.ground.tellTheLead,
      };
      const decided = whatToDoToday({
        policy,
        daysOpen: daysElapsed,
        hoursSinceLastNudge: participant.lastNudgedAt
          ? (now.getTime() - participant.lastNudgedAt.getTime()) / (1000 * 60 * 60)
          : null,
        leadAlreadyTold: checkIn.leadToldAt !== null,
      });

      if (decided.do === 'tell the lead') {
        const lead = checkIn.ground.initiator;
        if (lead?.email) {
          /* Keyed by the GROUND, not the session. A ground with three sessions
             open sent the lead three emails in one morning, all about the same
             people — which is the chase this was supposed to end, addressed to
             the lead instead. */
          const lead_ = forTheLead.get(lead.email.trim().toLowerCase()) ?? { to: lead.email, leadName: lead.firstName ?? null, parts: new Map<string, APart>() };
          forTheLead.set(lead.email.trim().toLowerCase(), lead_);
          const entry = lead_.parts.get(checkIn.groundId) ?? {
            label: await nameFor({ userId: (checkIn.ground as any).initiatorId, email: lead.email }, checkIn.groundId, checkIn.ground.label),
            chasedOn: policy.days,
            who: [],
            whoEmails: [],
            whoNudgedAt: [],
            leadIsOpenToo: false,
            checkInIds: [],
            organizationId: checkIn.ground.organizationId,
          };
          lead_.parts.set(checkIn.groundId, entry);
          /* THE LEAD IS NEVER ONE OF THE PEOPLE THE LEAD IS TOLD HAVE NOT STARTED (decision 109 review). Her own open check-in is her own line below. */
          if (participant.userId && participant.userId === (checkIn.ground as any).initiatorId) {
            entry.leadIsOpenToo = true;
          } else {
            const named = nameToCall({ user: participant.user as any, nameGiven: (participant as any).nameGiven });
            if (!entry.whoEmails.includes(participant.email)) { entry.who.push(named); entry.whoEmails.push(participant.email); entry.whoNudgedAt.push(participant.lastNudgedAt ?? null); }
          }
          entry.checkInIds.push(checkIn.id);
        }
        continue;
      }

      if (decided.do !== 'nudge them') continue;

      /* The person's own switch still wins over the lead's schedule. A lead can
         decide WHETHER this ground chases; they cannot decide that somebody who
         turned email off receives one. */
      if (participant.user?.emailNotifications === false) continue;
      /* And not to somebody who has left. The scheduled sweep runs for weeks after a round opens,
         which is exactly the window in which people leave. */
      if (participant.user && (!participant.user.isActive || participant.user.deletedAt)) {
        this.logger.log(`Not nudging participant ${participant.id}: their account has been deactivated.`);
        continue;
      }

      /* "Yours is the last one we are waiting for" only when it is true of this person (the-last-one-we-are-waiting-for.ts). */
      /* Marked by the one reader at the door, so nobody not let in yet is waited on or counted (group C third review). */
      const theRound = await withWhoIsNotLetInMarked(this.prisma, await this.prisma.groundParticipant.findMany({
        where: { groundId: checkIn.groundId },
        select: { id: true, userId: true, managingOnly: true, partyType: true, user: { select: { isActive: true, deletedAt: true } }, checkIns: { where: { sessionNumber: checkIn.sessionNumber, isSetup: false }, select: { status: true, createdAt: true } } },
      }) as any[]);
      const otherPartyCompleted = everyoneElseHasAnswered(participant.id, theRound as any);

      /* SOMEBODY WHO HAS NOT OPENED THEIR INVITATION GETS ITS LINK AGAIN (Rhea, 25 November 2026: two people "Not joined yet" a week on). The check-in's own
         address needs a sign-in they do not have yet, so the reminder sent them to a sign-in page with nothing to sign in to. The invitation link is the one door
         that lets them in; once they have joined, the check-in's own address. */
      const checkInUrl = !participant.userId && (participant as any).inviteToken
        ? this.email.buildInviteUrl((participant as any).inviteToken)
        : this.email.buildCheckInUrl(checkIn.id);

      /* THE LEAD WHO MADE IT AND ADDED NOBODY is not chased as if somebody had invited her (decision 109, journey 1). */
      const isTheLead = !!participant.userId && participant.userId === (checkIn.ground as any).initiatorId;
      if (isTheLead && nobodyElseIsIn(theRound as any, participant.userId) && (await this.theLeadsFirstMessageIsFor((checkIn.ground as any).createdAt))) {
        const once = `lead-first:${checkIn.groundId}`;
        if (await hasBeenToldOnce(this.prisma, once) || await isAlreadyHeld(this.prisma, 'sendLeadFirstCheckIn', participant.email)) continue;
        try {
          const w = theLeadsFirstWords(participant.user?.firstName, checkIn.ground.label, (checkIn.ground as any).brief);
          const went = await this.email.sendLeadFirstCheckIn(participant.email, w.subject, w.lines, w.linkLabel, `${frontendUrl}/grounds/${checkIn.groundId}`, participant.id);
          await nowToldOnce(this.prisma, once, went, { sender: 'sendLeadFirstCheckIn', to: participant.email });
          if (went !== 'suppressed') await this.prisma.groundParticipant.update({ where: { id: participant.id }, data: { lastNudgedAt: now } });
        } catch (err: any) {
          this.logger.error(`The lead's first-check-in message failed for check-in ${checkIn.id}: ${err.message}`);
        }
        continue;
      }

      try {
        const theName = await nameFor({ userId: participant.userId, email: participant.email }, checkIn.groundId, checkIn.ground.label);
        /* After two missed days, never the same words twice in a row (engagement/never-the-same-words-twice.ts; direct morning only). */
        const theLine = await theNudgeLineFor(this.prisma, { ...(checkIn.ground as any), id: checkIn.groundId }, (checkIn as any).createdAt, participant.id);
        const words = [`A reminder about your check-in for ${theName}.`, theLine ?? ''].join(' ').trim();
        if (await theSameWordsAgain(this.prisma, { groundId: checkIn.groundId, participantId: participant.id, words, now })) {
          await writeDownTheSkip(this.prisma, { channel: 'email', to: participant.email, sender: 'sendNudge', organizationId: (checkIn.ground as any).organizationId });
          continue;
        }
        const went = await this.email.sendNudge(
          participant.email,
          theName,
          checkInUrl,
          undefined,
          otherPartyCompleted,
          /* Their own last open promise, to them only, on an anchor check-in (piece 30). */
          theLine,
          /* So the reminder carries its own way out. */
          participant.id,
          (checkIn.ground as any).simplerWords,
        );

        /* A reminder the one-a-day rule or the person's own choice refused did not go, so it does not use up their chase: it is tried again, and the
           lead is never told somebody was "reminded" when they were not (decision 109 review). */
        if ((went as unknown) === 'suppressed') continue;
        await rememberTheWords(this.prisma, checkIn.groundId, participant.id, words, now);
        await this.prisma.groundParticipant.update({
          where: { id: participant.id },
          data: { lastNudgedAt: now },
        });

        this.logger.log(
          `Scheduled Day-${daysElapsed} nudge sent to participant ${participant.id} for check-in ${checkIn.id}`,
        );
      } catch (err: any) {
        this.logger.error(`Scheduled nudge failed for check-in ${checkIn.id}: ${err.message}`);
        continue;
      }

      /*
       * #72 — at or past the last chase day, check for three consecutive missed check-ins.
       *
       * This was `daysElapsed === 14`: one pass, on one hardcoded day, on a schedule the lead can
       * change. A ground chasing on [2, 5] never reached this at all, and a ground chasing on
       * [3, 7, 14] reached it only if the cron ran that morning. The guard below is what stops it
       * repeating — it looks at the reminders already sent — so the window can be open.
       */
      const lastChaseDay = policy.days.length ? Math.max(...policy.days) : 14;
      if (daysElapsed >= lastChaseDay) {
        try {
          await this.checkAndSendConsecutiveAbsenceReminder(
            checkInUrl,
            participant.id,
            participant.email,
            nameToCall(participant),
            checkIn.ground.label,
          );
        } catch (err: any) {
          this.logger.error(`Consecutive absence check failed for participant ${participant.id}: ${err.message}`);
        }
      }
    }

    /*
     * AND THEN THE LEAD HEARS, ONCE, BY NAME.
     *
     * Marked told only after the send succeeds — a failed email that stamped the
     * column would mean the lead never hears about those people at all, and
     * nothing would ever say so.
     */
    for (const [, one] of forTheLead) {
      /* WHAT WAS REALLY SENT, ABOUT THIS CHECK-IN TO THIS PERSON. The participant row is one person in one check-in, and its `lastNudgedAt` is set only
         when a reminder went (decision 109 review): the notification record has an address but no check-in, so it could say "reminded" about another one.
         When she is the only one who has not started a check-in there is nothing to tell her about other people there (decision 109 review). */
      const parts = [...one.parts.values()].filter((p) => p.who.length > 0);
      const composed = theOneEmailForTheLead({
        leadName: one.leadName,
        grounds: parts.map((p) => {
          const stamps = p.whoNudgedAt.filter((d): d is Date => !!d).map((d) => new Date(d).getTime());
          return {
            groundLabel: p.label,
            whoHasNotStarted: p.who,
            chasedOn: p.chasedOn,
            remindedNames: p.who.filter((_, i) => !!p.whoNudgedAt[i]),
            lastRemindedOn: stamps.length ? whenItWas(new Date(Math.max(...stamps)), 'day') : null,
            leadIsOpenToo: p.leadIsOpenToo,
          };
        }),
        link: `${frontendUrl}/grounds`,
      });
      if (!composed) continue;

      try {
        const went = await this.email.sendWhoHasNotStarted(one.to, composed.subject, composed.text);
        /* The lead's one routine message of the day may already have gone (the what-is-new letter, say). Then she is told tomorrow, and nothing is marked told. */
        if ((went as unknown) === 'suppressed') continue;
        await this.prisma.checkIn.updateMany({
          where: { id: { in: [...one.parts.values()].flatMap((p) => p.checkInIds) } },
          data: { leadToldAt: now },
        });

        /*
         * AND THE CHANNEL, IF THERE IS ONE.
         *
         * `what-a-channel-may-be-told.ts` defines four kinds of notice and exactly one of them was
         * ever sent, so an admin who connected Slack saw the test post and then near-silence for
         * weeks. This is the second: people have a check-in waiting. A COUNT and the check-in's own
         * label, never the names — the whole point of that file is that a channel is read by more
         * people than a check-in, and it is why `Notice` has nowhere to put a name.
         *
         * Outside the failure path on purpose: a lead is told by email whether or not a customer's
         * channel is reachable.
         */
        for (const p of parts) {
          await this.workspace
            .tell(p.organizationId, {
              what: 'a check-in is waiting',
              about: p.label,
              howMany: p.who.length,
              link: `${frontendUrl}/grounds`,
            })
            .catch((err) => this.logger.warn(`Workspace notice failed for "${p.label}": ${err?.message}`));
        }
      } catch (err: any) {
        this.logger.error(`Telling ${one.to} about the people who have not started failed: ${err.message}`);
      }
    }
  }

  /** Whether a check-in was made after the engagement messages began: an existing check-in keeps the chase it always had (decision 109 item 2). Unreadable means no. */
  private async theLeadsFirstMessageIsFor(madeAt: Date | null | undefined): Promise<boolean> {
    if (!madeAt) return false;
    try { return new Date(madeAt).getTime() >= (await theEngagementMoment(this.prisma)).getTime(); } catch { return false; }
  }

  /**
   * #72 - Checks whether the given participant has 3 or more consecutive
   * NOT_STARTED check-ins whose period has ended (i.e. they were never started
   * and there is a newer check-in for the same ground or the ground has moved on).
   * A check-in is treated as "missed" if it is still NOT_STARTED and was created
   * more than 14 days ago (beyond the last scheduled nudge window).
   * If missedCount >= 3, sends a sendAbsenceReminder email.
   */
  private async checkAndSendConsecutiveAbsenceReminder(
    checkInUrl: string,
    participantId: string,
    email: string,
    name: string,
    groundName: string,
  ): Promise<void> {
    const MISSED_THRESHOLD_DAYS = 14;
    const cutoff = new Date(Date.now() - MISSED_THRESHOLD_DAYS * 24 * 60 * 60 * 1000);

    // Count NOT_STARTED check-ins for this participant that are past the nudge window.
    const allUnstarted = await this.prisma.checkIn.findMany({
      where: {
        participantId,
        status: CheckInStatus.NOT_STARTED,
        createdAt: { lt: cutoff },
      },
      orderBy: { sessionNumber: 'desc' },
      select: { id: true, sessionNumber: true, createdAt: true, availableFrom: true },
    });
    /* A check-in that opened while the person was on approved leave is not a missed one (week 23). */
    const who = await this.prisma.groundParticipant.findUnique({
      where: { id: participantId },
      select: { userId: true, ground: { select: { organizationId: true } } },
    });
    const theirLeave = who?.userId ? await theirApprovedLeave(this.prisma as any, who.userId, who.ground?.organizationId ?? null) : [];
    const missedCheckIns = allUnstarted.filter((c) => !fallsInLeave((c as any).availableFrom ?? c.createdAt, theirLeave) && !fallsInLeave(c.createdAt, theirLeave));

    // Walk back from the most recent session counting consecutive misses.
    let consecutiveMissed = 0;
    let prevSession: number | null = null;

    for (const ci of missedCheckIns) {
      if (prevSession === null || prevSession === ci.sessionNumber + 1) {
        consecutiveMissed++;
        prevSession = ci.sessionNumber;
      } else {
        // Gap in sessions - streak broken.
        break;
      }
    }

    if (consecutiveMissed >= 3) {
      /*
       * ONCE. The window this runs in is now open rather than one exact day, so without a record
       * of having sent it the same person would be told every morning that they have missed three
       * rounds — which is the chase this whole file exists to keep proportionate.
       *
       * Stamped only after the send succeeds: a failed email that stamped the column would mean
       * nobody is ever told, and nothing would say so.
       */
      const already = await this.prisma.groundParticipant.findUnique({
        where: { id: participantId },
        select: { absenceToldAt: true },
      });
      if (already?.absenceToldAt) return;

      await this.email.sendAbsenceReminder(email, name, groundName, consecutiveMissed, checkInUrl, { kind: 'REMINDER', participantId });
      await this.prisma.groundParticipant.update({
        where: { id: participantId },
        data: { absenceToldAt: new Date() },
      });
      this.logger.warn(
        `Absence reminder sent to participant ${participantId}: ${consecutiveMissed} consecutive missed check-in(s) on "${groundName}"`,
      );
    }
  }
}
