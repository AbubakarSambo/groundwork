import { aReportWaitsForThis } from '../conversation/a-person-never-waits-behind-a-report';
import { THE_FIELDS_A_SESSION_IS_TOLD_BY } from '../grounds/the-sessions-done';
import { leaveOutTheDifferencesTheRecordMovedPast } from './a-difference-the-record-moved-past';
import { CLOSED_BY_THE_CLOCK } from '../../common/closed-by-the-clock';
import { theFactsOnRecord } from '../conversation/the-facts-on-record';
import { nameToCall } from '../engagement/a-name-to-call-them';
import { isNotLetInYet, withWhoIsNotLetInMarked } from '../grounds/who-an-admin-did-not-let-in';
import { whoIsLeftToCheckIn } from '../email/who-has-not-checked-in-yet';
import { Injectable, Logger, Optional } from '@nestjs/common';
import { OnEvent, EventEmitter2 } from '@nestjs/event-emitter';
import { afterTheRecordChanged } from '../board/the-risk-writer';
import { theRecordChangedIsToldBy } from '../account/the-record-changed';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { GroundsService } from '../grounds';
import { ReportsService } from './reports.service';
import { TheWeeklyReportService } from './the-weekly-report.service';
import { EmailService } from '../email/email.service';
import { GroundworkEvents, CheckInCompletedEvent, GroundActivatedEvent, AssessmentReadyEvent, type RecordChangedEvent } from '../../common';
import { GroundStatus, PartyType, ReportActivationStatus, CheckInStatus } from '@prisma/client';
import { hasEnded, isHeld, hasStalled, isShut } from '../grounds/a-ground-that-has-ended';
import { theTimeItSharesItself } from './a-report-shares-itself';
import { isThisSessionReleased, theSessionTheReportHolds } from './each-sessions-picture-is-released-on-its-own';

/**
 * Bridges domain events to report generation. Lives in the reports module so
 * the emitters (conversation, grounds) never import reports - no cycle.
 *
 * Flow:
 *   checkin.completed  -> tell the admin and the other party; a repair writes the report at once.
 *   read onto the board -> when ALL parties finish any session:
 *                           synthesize the report and move the ground to ACTIVE.
 *                           No payment gate between sessions.
 *   ground.activated   -> synthesize if needed, then release report.
 */
@Injectable()
export class ReportsListener {
  private readonly logger = new Logger(ReportsListener.name);
  private readonly findingsKeptFrom = new WeakSet<object>();

  constructor(
    private prisma: PrismaService,
    private grounds: GroundsService,
    private reports: ReportsService,
    private email: EmailService,
    private config: ConfigService,
    @Optional() private weekly?: TheWeeklyReportService,
    @Optional() events?: EventEmitter2,
  ) {
    theRecordChangedIsToldBy(events as any);
  }

  /**
   * FOUND IN THE ANCHOR WALK (8 October). A lead who set the anchor up in the entry chat has her set-up saved as finished, and her words are hers
   * alone, so nothing of them is on the record. The finish still announced a session, the report was written from no account at all, and the
   * model made one up: two "differences" about bank statements and a credit committee, with a person called "Participant", which reached the
   * lead's board until the first real answers came in. A set-up with nothing on the record yet has nothing to write a report from, so none is written.
   */
  private async thereIsNothingToWriteAReportFrom(event: CheckInCompletedEvent): Promise<boolean> {
    try {
      const row = await this.prisma.checkIn.findUnique({ where: { id: event.checkInId }, select: { ...THE_FIELDS_A_SESSION_IS_TOLD_BY } });
      if (!row?.isSetup) return false;
      /* Nothing on the record is no line and nothing in anybody's assessment (the one reader, 1 November 2026). */
      if ((await this.prisma.recordEntry.count({ where: { participant: { groundId: event.groundId } } })) > 0) return false;
      return (await theFactsOnRecord(this.prisma, { groundId: event.groundId, reader: { kind: 'everybody in the check-in' } })).length === 0;
    } catch {
      return false;
    }
  }

  @OnEvent(GroundworkEvents.CHECK_IN_COMPLETED)
  async onCheckInCompleted(event: CheckInCompletedEvent) {
    // Notify the admin when any participant checks in (best-effort, never blocks report flow)
    /* A repair is not news to the admin: the backstop re-emitting a lost event must not re-send "X has checked in". */
    if (event.source !== 'repair') this.notifyAdminOnCheckIn(event).catch((err: any) =>
      this.logger.warn(`Admin check-in notification failed for ground ${event.groundId}: ${err.message}`),
    );

    // Notify the other party if this was a self-correction session started
    // after sign-off, landing after they had already activated the shared
    // report (best-effort, never blocks report flow).
    this.notifyOnLateCorrection(event).catch((err: any) =>
      this.logger.warn(`Late-correction notification failed for ground ${event.groundId}: ${err.message}`),
    );

    /*
     * THE REPORT WAITS FOR THE CONVERSATION'S ASSESSMENT (one source, 1 November 2026). The promises and waits a check-in adds are
     * read from its assessment, after the completion, so a report written now would miss them. It is written when the assessment
     * and what was read from it are ready (onceItIsReadOntoTheBoard, below). A repair is the backstop re-sending a completion whose
     * assessment was written long ago, so it is written at once, as it always was.
     */
    if (event.source === 'repair') await this.writeAndRelease(event);
  }

  /**
   * WRITTEN ONCE, AFTER WHAT THE CHECK-IN CHANGES IS READ (27 December 2026). It was written when the assessment was ready, beside the board's
   * reads of the items, promises and figures; each that moved the record had it written again, at about four minutes a time, and a check-in's
   * report was shared nine to eleven minutes after its last answer. A decline is not an account: it never wrote a report, and still does not.
   */
  @OnEvent(GroundworkEvents.READ_ONTO_THE_BOARD)
  async onceItIsReadOntoTheBoard(event: AssessmentReadyEvent) {
    if (event.howItEnded === 'declined') return;
    /* A round read while it is still open feeds the record, the board and Ask; the report is written when the session ends, as before. */
    if (event.howItEnded === 'still open') return;
    await this.writeAndRelease({ checkInId: event.checkInId, groundId: event.groundId, participantId: event.participantId, sessionNumber: event.sessionNumber });
  }

  /**
   * THE RECORD CHANGED (one-source plan, step 3), or promises were settled after a check-in: its one follower writes again what moved. The
   * story is the report and the week, which reads the figures as they are now (fix plan 15, U1); the week never waits behind the report's
   * rewrite, which can take minutes and fail (fix plan 16, V1).
   */
  @OnEvent(GroundworkEvents.RECORD_CHANGED)
  @OnEvent(GroundworkEvents.COMMITMENTS_SETTLED)
  async onTheRecordChanged(e: RecordChangedEvent) {
    /* A difference the record has moved past is left out first, so the week and every reader read the stored report without it (retest 28, D-02-R28-03). */
    const weeks = (groundId: string) => leaveOutTheDifferencesTheRecordMovedPast(this.prisma, groundId).then(() => this.weekly?.buildEveryWeek(groundId)).catch((err: any) => this.logger.warn(`The weekly reports for ${groundId} could not be built after the record changed: ${err?.message}`));
    await afterTheRecordChanged({
      prisma: this.prisma, anthropic: null,
      /* The weeks are code only: built first, and again once the waits and risks are read, every week kept (fix round 26, K). */
      first: weeks,
      /* The story is started, never waited for (fix round 26, K: D-02-R25-05, D-03-R25-01). A report's write takes up to half an hour, and
         the next change waited behind it: after Moses's correction his risk and morning said seven tanks for twenty minutes, and the D2U2
         report written 28 minutes after Achieng's correction was the write that had started before it. */
      /* And the board's fit is read again with the record as it is now, whichever lane changed it (fix round 30, DJ: D-10-R26-01, S3-10 kept
         "engineering release" because nothing read its board again). A kind the lead chose is never touched (readTheKindOfWork). */
      story: (groundId, whateverMoved) => { this.writeTheStory(groundId, !e.derived, whateverMoved); void Promise.resolve().then(() => this.grounds.readTheKindOfWork(groundId)).catch(() => undefined); return weeks(groundId); },
    }, e.groundId, e.heard ?? null, !!e.everything, !!e.everything && !e.derived);
  }

  /** The story is written from the record as it is now: a write under way for an older record stops and the newest runs (writeTheStoryAgain). */
  private writeTheStory(groundId: string, peopleChangedIt: boolean, whateverMoved: boolean): void {
    void Promise.resolve().then(() => this.reports.writeTheStoryAgain(groundId, { peopleChangedIt, whateverMoved })).catch((err: any) => this.logger.warn(`The report for ${groundId} could not be written again after the record changed: ${err?.message}`));
  }

  /** The report built, and released once everybody is through: exactly what the completion did, moved here unchanged. */
  private writeAndRelease(event: CheckInCompletedEvent) {
    /* People wait for this report. One written again because the record moved takes its turn with the rest (writeTheStoryAgain). */
    return aReportWaitsForThis(() => this.writeItAndReleaseIt(event));
  }

  private async writeItAndReleaseIt(event: CheckInCompletedEvent) {
    /* A set-up conversation alone is no account: with nothing on the record from anyone, a report would be written from nothing. */
    if (await this.thereIsNothingToWriteAReportFrom(event)) return;

    try {
      const sessionNumber = event.sessionNumber;

      /*
       * WHETHER EVERYBODY IS THROUGH IS ASKED FIRST, AND A REPORT THAT SHARES NOW IS NOT WRITTEN HERE FIRST (Halden Abuja recording, 26 December
       * 2026). Session 2 of both check-ins shared a day late: every finish waited for a whole report write of its own, queued behind the write
       * already running, before it even asked whether the session was ready, and the share then waited on it. The share writes the report again
       * itself where the record moved since it was written, waiting no longer than a model call (ReportsService.release), and holds until the
       * report has every answer of the session. So a report that shares now is written once, by the share; the forming picture, and one the
       * lead reads before its set time, are written here as before.
       */
      const allDone = await this.grounds.isSessionReadyForReport(event.groundId, sessionNumber);
      const g = allDone ? await this.prisma.ground.findUnique({ where: { id: event.groundId }, select: { organizationId: true, status: true, cadence: true, cadenceDays: true, reportSharesAt: true } as any }) as any : null;
      const sharesNow = !!g && !theTimeItSharesItself(g);
      /* A share needs a report to share: where none is written yet, this finish writes it first, as before. */
      const theShareWritesIt = sharesNow && !!(await this.prisma.report.findUnique({ where: { groundId: event.groundId }, select: { groundId: true } as any }));

      // Build/update the picture as soon as ANYONE checks in - it forms
      // progressively rather than waiting for every party. The synthesis
      // rules already forbid attributing positions to parties who haven't
      // contributed yet (rule 3), so a partial picture never fabricates
      // agreement that isn't there - it just shows what's known so far.
      if (!theShareWritesIt) await this.reports.synthesize(event.groundId, sessionNumber);

      /* THE WEEKLY REPORT AGAIN, NOW THAT THE SESSION'S REPORT IS IN, so what it keeps (what only the lead
         can settle, where people said different things) reads the newest report. Never on opening. The week is the check-in's own (D-070). */
      await this.weekly?.buildTheWeekOf(event.groundId, event.checkInId).catch((err: any) =>
        this.logger.warn(`The weekly report for ${event.groundId} could not be built after the report: ${err?.message}`),
      );

      /*
       * WORD THE READS NOW, NOT WHEN SOMEBODY OPENS THE PAGE. The session report and the shared
       * report hand their drafts to the model for wording, and the worded lines are kept by their
       * hash. Reading them here, for everybody who will read them, means the first open after a
       * check-in costs a lookup rather than ten seconds. Best effort and off the critical path: a
       * warm-up that fails leaves the page exactly as slow as it was, never broken.
       *
       * AFTER THE RELEASE, NOT BEFORE IT (decision 44). Warming here and then releasing warmed the
       * same report twice, once as it stood and once released, both asking the model at once. Now
       * it is asked for once the release has happened or been ruled out, and a release's own
       * warm-up and this one are the same run (ReportsService.wordTheReadsFor).
       */
      const warm = () => this.warmTheReads(event.groundId, sessionNumber).catch((err: any) =>
        this.logger.warn(`Warming the reads for ${event.groundId} failed: ${err?.message}`),
      );

      /*
       * SOMEBODY WHO ANSWERS AFTER THE REPORT HAS RELEASED STILL GETS THEIR LINK. An open link releases
       * at the first answers that make a round; the forty-eight who answer afterwards were told nothing.
       * The report they were promised exists, so it goes to them now. See tellThemTheReportIsReady.
       */
      /*
       * ONLY WHEN THIS SESSION HAS BEEN SHARED (Msingi round 9, R9-11). This read the report's first release, so from session 2 on,
       * whoever finished first was told session 2's report was ready before it was shared, from what the first few had said: Kito and
       * Tobi read "found nothing that people see differently", and Baraka, Imani and Lerato, told at the share, read "found one difference
       * still open". Somebody finishing after the session was shared is still told.
       */
      if (!allDone) {
        warm();
        const rep = await this.prisma.report.findUnique({ where: { groundId: event.groundId }, select: { releasedAt: true, releasedSessions: true } as any });
        if (isThisSessionReleased(rep as any, sessionNumber) && event.participantId) {
          await this.reports.tellThemTheReportIsReady(event.groundId, sessionNumber, event.participantId).catch((err: any) =>
            this.logger.warn(`Telling a late answerer on ${event.groundId} failed: ${err?.message}`),
          );
        }
        return;
      }

      // Once everyone is through, this is the real moment: mutual reveal,
      // billing activation, "your report is ready" notifications.
      this.logger.log(`All parties through session ${sessionNumber}. Releasing report and activating ground ${event.groundId}.`);
      if (g) {
        /*
         * A REPORT SHARES ITSELF AT ITS SET TIME, NOT THE MOMENT EVERYONE IS IN (Hafsah's answers 1 and 5, 16 October 2026).
         * A check-in that repeats waits for its set time (or the lead's own "Share now"), so the lead can read it first and
         * hold it; the job that shares it is ReportsService.shareTheReportsWhoseTimeHasCome. A one-time check-in has no set
         * time and shares now, as it always did.
         */
        /* This session's share, through the one job a press uses (shareItself): it shares once the report holds every answer of the
           session, and tells each person then, never before (recording 15). */
        if (sharesNow) await this.reports.shareItself(event.groundId, sessionNumber);
        /*
         * THE REPORT OF THE LAST SESSION MUST NOT REOPEN THE GROUND. Releasing normally means the
         * ground is live, and for the closing session it is the opposite: the report lands after
         * the decision. Watched live - a CLOSED ground was set back to ACTIVE here, seconds after
         * the lead ended it. See a-ground-that-has-ended.ts.
         *
         * NOR MAY IT LIFT A HOLD. A paused ground whose last participant finishes is still paused;
         * the report is released and the hold stands until somebody resumes it on purpose.
         */
        /* And a stalled one, for the same reason as a held one: releasing a report used to set a
           ground ACTIVE, and doing that to a check-in that ran out of time would revive it without
           anybody deciding to - which is the fault this whole change is about, in reverse. */
        if (isShut(g.status)) {
          this.logger.log(
            `Ground ${event.groundId} is ${g.status} (${hasEnded(g.status) ? 'ended' : hasStalled(g.status) ? 'out of time' : 'held'}); report released and the status left as it is.`,
          );
        } else {
          await this.prisma.ground.update({ where: { id: event.groundId }, data: { status: GroundStatus.ACTIVE } });
        }
      }
      warm();
    } catch (err: any) {
      this.logger.error(`Report handling on checkin.completed failed for ground ${event.groundId}: ${err.message}`);
    }
  }

  private async warmTheReads(groundId: string, sessionNumber: number) {
    /* Every reader's report and session report, worded now with the model allowed. Opening them
       later asks no model (decision 7): see ReportsService.wordTheReadsFor. */
    const read = await this.reports.wordTheReadsFor(groundId, sessionNumber);
    /* Several triggers share one warm-up and are handed the same result: its finding is kept once. */
    if (this.findingsKeptFrom.has(read)) return;
    this.findingsKeptFrom.add(read);
    let kept = false;
    for (const { sessionReport: said } of read) {
      /*
       * AND THE ROUND KEEPS WHAT IT FOUND, once, while it is in hand.
       *
       * The finding is picked from the round's own drafts and was then thrown away, so the only
       * place it existed was a page somebody had open. The check-in list showed each ground's brief
       * instead - the sentence it was set up with - and four goal check-ins read identically.
       *
       * Here rather than on a read, because a read must not write, and rather than in synthesis,
       * because synthesis does not build the drafts the finding is picked from. This loop already
       * computes the report for every reader; the first one that produces a finding is the round's.
       */
      if (!kept && (said as any)?.finding?.text) {
        kept = true;
        await this.prisma.reportRound.updateMany({
          where: { groundId, sessionNumber },
          data: { finding: String((said as any).finding.text) },
        }).catch((err: any) => this.logger.warn(`Keeping the finding for ${groundId} failed: ${err?.message}`));
      }
    }
  }

  @OnEvent(GroundworkEvents.GROUND_ACTIVATED)
  async onGroundActivated(event: GroundActivatedEvent) {
    try {
      this.logger.log(`Ground ${event.groundId} activated - synthesizing (if needed) and releasing report`);
      const g = await this.prisma.ground.findUnique({ where: { id: event.groundId }, select: { organizationId: true } });
      if (!g) return;
      // For session 2+, the report hasn't been synthesized yet - do it now on activation.
      const existing = await this.prisma.report.findUnique({ where: { groundId: event.groundId } });
      if (!existing || !existing.releasedAt) {
        await this.reports.synthesize(event.groundId);
      }
      await this.reports.shareItself(event.groundId, await theSessionTheReportHolds(this.prisma, event.groundId));
    } catch (err: any) {
      this.logger.error(`Report release on ground.activated failed for ground ${event.groundId}: ${err.message}`);
    }

    /*
     * ONE REPORT, ONE MESSAGE (NL-005). release() above mails every participant that the shared record
     * is ready, with the report link. This then mailed every participant a second time, seconds later,
     * saying the same thing and pointing at the check-in instead, and neither said which to open. The
     * second mail and its sender are gone; the report mail is the one.
     */
  }

  private async notifyAdminOnCheckIn(event: CheckInCompletedEvent): Promise<void> {
    /*
     * BY NAME, AND WITH THE TRUE COUNT. The lead read "adamu@r1789...adversarial.test has checked in",
     * twenty-four times, each one ending "Everyone has now checked in. The shared report is ready to
     * go out" - because the person's name was never fetched and the pending count was never passed
     * (21 Sep 2026). The name is the one the roster shows; the count is who has no completed check-in
     * for this session yet, leaving out anybody who only manages.
     */
    const ground = await this.prisma.ground.findUnique({
      where: { id: event.groundId },
      select: {
        label: true, organizationId: true,
        initiator: { select: { email: true } },
        participants: {
          select: {
            id: true, managingOnly: true, partyType: true, userId: true,
            user: { select: { email: true, firstName: true, lastName: true, isActive: true, deletedAt: true } },
            /* Somebody the clock closed, who never said anything, has not checked in (B-132). */
            checkIns: { where: { sessionNumber: event.sessionNumber, status: CheckInStatus.COMPLETED, turns: { some: { role: 'PERSON' as any } } }, select: { id: true } },
          },
        },
      },
    });
    if (!ground?.initiator?.email) return;
    if (!ground.participants.find((p) => p.id === event.participantId)?.checkIns.length) return;
    /* Who is not let in yet, marked by the one reader at the door (group C third review), so the count and the "last one" line leave them out. */
    (ground as any).participants = await withWhoIsNotLetInMarked(this.prisma, ground.participants as any[], (ground as any).organizationId);
    /*
     * A CHECK-IN THE CLOCK CLOSED IS NOT "<NAME> HAS CHECKED IN" (Drop Access run 1, item 12). Joseph's day 5 check-in was closed by the
     * clock at 23:30 after he had said only "I do not know", and Grace was emailed "Joseph Kariuki has checked in ... Everyone has now
     * checked in." He had not finished. What he said is kept and read in the report; the lead is not told he checked in.
     */
    const closed: any = await Promise.resolve((this.prisma as any).checkIn?.findUnique?.({ where: { id: event.checkInId }, select: { closedReason: true } })).catch(() => null);
    if (closed?.closedReason === CLOSED_BY_THE_CLOCK) return;

    const who = ground.participants.find((p) => p.id === event.participantId);
    const participantEmail = who?.user?.email;
    if (!participantEmail || participantEmail === ground.initiator.email) return;
    /* Never the address in place of a name (Hafsah, 6 October). */
    const participantName = [who?.user?.firstName, who?.user?.lastName].filter((x) => x?.trim() && !x.includes('@')).join(' ').trim() || nameToCall({ user: who?.user as any });
    /* Counted now, and without the person who just checked in, the lead reading this, and anybody not expected (who-has-not-checked-in-yet.ts). */
    const stillPending = whoIsLeftToCheckIn(ground.participants as any, { justCheckedIn: event.participantId, readerEmail: ground.initiator.email });

    const frontendUrl = this.config.get<string>('resend.frontendUrl') || 'http://localhost:5173';
    const groundUrl = `${frontendUrl}/grounds/${event.groundId}`;
    /* WHO IS IN, for the lead's honest read of a partial picture (decision 109, journey 4): first names of the people who can answer and have, and how many can. */
    const counted = ground.participants.filter((p) => !p.managingOnly && !isNotLetInYet(p as any) && p.user?.isActive !== false && !p.user?.deletedAt);
    /* The lead is "you", first, as she is everywhere she reads herself. */
    const nameOf = (p: (typeof counted)[number]) => (p.user?.email === ground.initiator.email ? 'you' : nameToCall({ user: p.user as any }));
    const answered = counted.filter((p) => p.checkIns.length > 0).map(nameOf).filter((x) => !!x).sort((a, b) => (a === 'you' ? -1 : b === 'you' ? 1 : 0));
    const youAreStillToAnswer = counted.some((p) => nameOf(p) === 'you') && !answered.includes('you');
    await this.email.sendParticipantCheckedIn(ground.initiator.email, participantName, ground.label, groundUrl, stillPending, { answered, ofHowMany: counted.length, youAreStillToAnswer }, { groundId: event.groundId, participantId: event.participantId, checkInId: event.checkInId });
  }

  /**
   * Honest Corrections: if the completed check-in is a self-correction session
   * that was stamped isPostSignOff (started after the correcting participant
   * had already signed off - see GroundsService.signOff /
   * ConversationService.startSelfCorrectionSession), and the OTHER party has
   * already activated the shared report, that party may have already made
   * decisions based on what they saw. Tell them something changed - never
   * what, only that it did (see reports.service.ts's `updates` field and
   * EmailService.sendLateCorrectionNotice).
   */
  private async notifyOnLateCorrection(event: CheckInCompletedEvent): Promise<void> {
    const checkIn = await this.prisma.checkIn.findUnique({
      where: { id: event.checkInId },
      select: { isPostSignOff: true },
    });
    if (!checkIn?.isPostSignOff) return;

    const ground = await this.prisma.ground.findUnique({
      where: { id: event.groundId },
      select: {
        label: true,
        participants: { select: { id: true, user: { select: { email: true } } } },
      },
    });
    if (!ground) return;

    const others = ground.participants.filter((p) => p.id !== event.participantId && p.user?.email);
    if (!others.length) return;

    const activations = await this.prisma.reportActivation.findMany({
      where: { groundId: event.groundId, participantId: { in: others.map((p) => p.id) }, status: ReportActivationStatus.ACTIVATED },
      select: { participantId: true },
    });
    const activatedIds = new Set(activations.map((a) => a.participantId));
    const alreadySaw = others.filter((p) => activatedIds.has(p.id));
    if (!alreadySaw.length) return;

    const frontendUrl = this.config.get<string>('resend.frontendUrl') || 'http://localhost:5173';
    const groundUrl = `${frontendUrl}/grounds/${event.groundId}`;
    await Promise.all(
      alreadySaw.map((p) =>
        this.email
          .sendLateCorrectionNotice(p.user!.email, ground.label, groundUrl)
          .catch((err: any) => this.logger.error(`Failed to notify ${p.user!.email} of late correction: ${err.message}`)),
      ),
    );
  }
}
