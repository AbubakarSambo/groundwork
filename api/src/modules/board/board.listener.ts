import { aReportWaitsForThis } from '../conversation/a-person-never-waits-behind-a-report';
import { theCoachingIsWordedWith } from './the-coaching-in-our-own-words';
import { keepOnTheItem } from './one-thing-kept-on-an-item';
import { withTheirSources, withoutTheSourcesOf, theSourceOfALine, theSourcesTogether, DETAILS_FROM, whatOtherLinesGave, type WhereADetailCameFrom } from '../account/a-detail-keeps-its-source';
import { linkTheWaitsToTheirItems } from '../conversation/a-wait-is-about-its-item';
import { theOrganisationsZone, theDayZone } from '../../common/the-organisations-own-day';
import { theDayOf } from './the-collections-board';
import { mayReadTheLine, EVERYBODY, THE_LEAD, theLinesThisReaderMayRead, wasTakenBack } from '../conversation/who-may-read-a-line';
import { peersAreNamedOn } from '../reports/peers-are-named';
import { fileProofThatWasFiledOnNothing } from '../documents/proof-filed-on-its-item';
import { Injectable, Logger, Optional } from '@nestjs/common';
import { eachMilestoneHasItsInvoice } from './release-5-projects';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';
import { cleanText } from '../reports/what-the-record-actually-holds';
import { inTheOrderSaid } from '../conversation/the-order-things-were-said';
import { AnthropicService } from '../conversation/anthropic.service';
import { GroundworkEvents, type RoundCompletedEvent, type CheckInCompletedEvent, type KindOfWorkReadEvent, type AssessmentReadyEvent } from '../../common/events';
import { theReleaseOneSalesBoardIsOn } from './release-one-sales-board';
import { theBuyingDateTheySaid, BUYING_DATE } from './a-deals-value-and-buying-date';
import { withTheCriteriaSaid, thePriceRangeAnswer, theLeadsRangeAnswerIn, THE_RANGE_QUESTION } from './a-deals-four-criteria';
import { theAnswerAsALine } from './what-needs-you-and-what-to-do';
import { theBackingDocuments, theDocumentBehind } from './a-deals-proof-is-about-that-deal';
import { withTheOrganisationsStages } from './the-organisations-stage-names';
import { THE_DEAL_STAGES, oneOfTheKinds, isASalesKind, theRecordsPrompt, THE_RECORDS_SCHEMA, onlyRecordsTheLinesSay, isLost, WHY_IT_WAS_LOST, theSameName, type AnOfferedRecord, type APersonALineMayName , KINDS_THAT_ARE_NOT_WORK, theDetailsOf, whatTheCheckInIsFor } from './the-kind-of-work';
import { theRoomsLabelFor } from './the-room-is-stored-with-labels';
import { fileTheBillsSaid, COLLECTIONS_ITEM_KINDS } from './the-collections-record';
import { theRiskWriterReadsWith, withoutTheRiskKept } from './the-risk-writer';
import { theRecordChanged } from '../account/the-record-changed';
import { theAccountOf } from '../account/the-account';
import { endTheWait } from '../conversation/a-wait-is-over-from-what-it-means';
import { whatWasPassedOnInTheCheckIn } from '../conversation/what-was-sent-through-groundwork';
import { theItemsAFileListsAreReadBy, type AFileOnACheckIn } from './the-items-a-file-lists';
import { fileTheFeeNotesDueOnAnEvent } from './a-fee-note-due-on-an-event';
import { aSaleWonIsAnInvoiceToRaise } from './raising-invoices-on-time';
import { withAClaim } from './a-claim-on-a-record-is-checked-first';
import { withTheStageKept, theStagesToKeep, theStagesKept, withoutTheStagesItsLinesPut, whereItStands, STAGES_KEPT } from './a-deals-stages-are-kept';
import { theFilingsOnItems, itIsAPayment, itIsASignedOrder, itShowsSomething, howTheLineWasProved, HOW_IT_WAS_PROVED_IN_WORDS, WHAT_PROOF_READS } from './the-proof-on-each-item';
import { aDealTheLeadNamedBecomesTheReps } from './one-deal-per-customer';
import { aDealNamedAsAPerson, theDealThePersonIsAt, thePersonsDetailsOnTheDeal, theQuestionBefore, theMessageALineIsIn } from './a-deals-contact-is-never-a-deal';
import { theAimsCountedNow } from './an-aim-is-counted-now';
import { WHAT_WAS_SAID_OF_A_PROMISE_PROMPT, WHAT_WAS_SAID_OF_A_PROMISE_SCHEMA, theQuestionAboutWhatWasSaid, onlyALineSaidSince } from './what-was-said-of-a-promise';
import { WHICH_ITEMS_AN_AIM_COUNTS_PROMPT, WHICH_ITEMS_AN_AIM_COUNTS_SCHEMA, theQuestionAboutWhichItems, onlyWhatIsOnRecord, theAimOnAnItem, AIM_KEPT, aTargetItemsCanCount } from './an-aim-counted-from-its-items';
import { whatTheOwnerSaidOfEachDeal } from './what-the-owner-said-of-each-deal';
import { aReadIsUnderWay } from '../conversation/the-read-is-owed';
import { DUE_FOR } from './what-is-due-on-a-due-date';
import { thePlanIsOnTheItems } from './the-plan-on-the-items';
import { whatTheLeadSet, whatNoReadingChanges, wasPlanned, aMilestoneOfTheContract, whatPlannedItIs, overWhatTheLeadSet, THE_LEAD_SET } from './what-the-lead-set-stays-set';
import {
  WHAT_THE_RECORD_SAYS_PROMPT,
  WHAT_THE_RECORD_SAYS_SCHEMA,
  theQuestion,
  onlyWhatIsWorthOffering,
  oneNumberLandsOnce,
  type AReadNumber,
  whatToDoWithTheRead,
  theLineWasSaid,
  theNumberItProves,
  theLinesItRestsOn,
  howMuchIsProven,
} from './what-the-record-says-a-number-is';
import {
  WHAT_THE_ROOM_IS_ABOUT_PROMPT,
  WHAT_THE_ROOM_IS_ABOUT_SCHEMA,
  theLines,
  onlyWhatHolds,
  type WhatTheRoomIsAbout,
} from './what-the-room-is-about';

/**
 * WHEN A ROUND CLOSES, READ WHAT THE RECORD SAYS THE NUMBERS ARE AT.
 *
 * ONCE PER ROUND, AND NOT ON A BOARD READ. The board is opened many times a round by everybody on
 * it; a model call there would be paid for on every one of them, and slowly. A round closes once,
 * with both the targets and the round's lines in hand, which is the only moment this needs.
 *
 * BEST EFFORT, ALWAYS. A round closing is the record of what people said; a suggestion beside a
 * number is a convenience. If this throws, the round is still closed and the board still shows the
 * lead's own number - which is what it showed before this existed.
 */
/** A detail read from somebody's own words with no one line behind it: whose word it is and when, so a later reading keeps it (whatOtherLinesGave). */
const theirWord = (by: string | null, on: Date): WhereADetailCameFrom => ({ kind: 'a line', entryId: null, by, on: on.toISOString() });

@Injectable()
export class BoardListener {
  private readonly logger = new Logger(BoardListener.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly anthropic: AnthropicService,
    /* Optional so that a listener built by hand still works. */
    @Optional() private readonly events?: EventEmitter2,
  ) {
    /* The risk writer reads with the same engine when a change comes from a part that has none (the history). */
    theRiskWriterReadsWith(this.anthropic as any);
    theCoachingIsWordedWith(this.anthropic as any);
    theItemsAFileListsAreReadBy((file) => this.keepTheItemsAFileLists(file));
  }

  /**
   * THE THINGS A FILE SENT TO A CHECK-IN LISTS GO ON RECORD AS ITS ITEMS (the 19 December demo recording, issue 6; the-items-a-file-lists.ts). Read
   * by the same reading as the check-in's lines, the file as one line of its sender's. Only what is not on record yet is kept: a file that
   * shows an item moved is filed on it as proof (proof-filed-on-its-item.ts), which owns that move. Whoever read the file says the record
   * changed once that read is done; waited for here, inside it, the follower waited on the read and neither ended (demo run, F2.8).
   */
  async keepTheItemsAFileLists(file: AFileOnACheckIn): Promise<string[] | null> {
    const line = { id: file.id, text: `[sent a file, ${file.fileName}, which reads] ${file.words.slice(0, 8000)}`, participantId: file.participantId, createdAt: file.at, anchoredDocumentId: null };
    return this.keepTheRecordsFrom({ groundId: file.groundId, checkInId: null }, [line]);
  }

  /**
   * THE RECORDS THE KIND OF WORK NEEDS, READ FROM WHAT SOMEBODY JUST SAID (request 76).
   *
   * Once per check-in, when it completes, over that check-in's own lines only: a sales rep's deals,
   * an engineer's releases, a lawyer's deadlines. The model offers records; `onlyRecordsTheLinesSay`
   * keeps a record only when its name is in the words of the line it points at, so nothing is
   * invented. A record already on the board under the same name is moved on (its stage, date and
   * details), never written twice. Best effort: if this fails the check-in is still complete.
   *
   * WHEN THE CONVERSATION'S ASSESSMENT IS READY, NOT WHEN IT COMPLETES (one source, 1 November 2026). The assessment is written
   * after the record, on every path that ends a conversation, so the board never reads a check-in before its lines are there.
   * Setup's commit announced the lead's first check-in before her record was taken out of it, and this read an empty record:
   * her team's deals never reached the board. A decline, which announced nothing, now reaches it too.
   */
  /**
   * THE ITEMS ARE READ FROM THE RECORD AS PART OF THE READ, BEFORE THE ASSESSMENT IS READY (the 21 December demo run, F2.3). Awaited by
   * theAssessmentIsReady (conversation/assess-the-conversation.ts), so a read is over only once the item a person spoke of has moved, and
   * whatever reads on ASSESSMENT_READY (below, the report, the patterns) reads the items as they now stand. The same event is then
   * announced as ready, and its records are not read a second time.
   */
  /*
   * ONLY THE ITEMS, NOT WHAT IS READ FROM THEM (the 21 December demo run, sixth recording, F2.8). The whole of readTheRecordsFrom ran here at
   * first, so the risks, the proof and the promises read after the items (model calls of minutes each, behind the reports) held the read open
   * for over half an hour, and every Ask answer waited its full five minutes for it. Moving the items is the read's; what is read from them
   * runs once the read is ready, as it always did.
   */
  private readonly itemsMovedBeforeItWasReady = new WeakMap<object, string[] | null>();
  @OnEvent(GroundworkEvents.RECORD_WRITTEN)
  async onTheRecordWritten(e: AssessmentReadyEvent | { groundId: string; checkInId: null }) {
    const moved = await this.keepTheRecordsFrom(e);
    /* A line said outside a check-in (Chat, Ask, a correction) has no assessment to follow it: what follows from its records, the promises
       first, is read here, before the record-changed run that writes the story (retest 29, D-03-R29-01: Moses said in Chat he had left the
       spare tap, and What to do still asked to confirm it, as the promise was read only when a check-in ended). Handed back, not awaited: the
       reply waits for the items alone, and the record-changed run for this (aCorrectionChecked; D-03-R30-02, replies 14 to 18 minutes late). */
    if (!e.checkInId) return { follows: this.readWhatFollowsFromTheRecords(e, moved).catch(() => undefined) };
    this.itemsMovedBeforeItWasReady.set(e, moved);
  }

  @OnEvent(GroundworkEvents.ASSESSMENT_READY)
  async onCheckInCompleted(e: CheckInCompletedEvent | AssessmentReadyEvent) {
    try {
      /* The report is written once these are in, so they go before the reads it does not need. */
      await aReportWaitsForThis(() => this.readWhatACheckInChanges(e));
    } finally {
      /* Said even when a read failed: the report is still written, from the record as it stands. */
      this.events?.emit(GroundworkEvents.READ_ONTO_THE_BOARD, e);
    }
    /*
     * WHAT NEEDS YOU IS READ AGAIN WHENEVER THE RECORD CHANGES, last, once the records, the proof and the figures are in (D-02-R4-01). It
     * was read again only where an item came on record or proof was filed, and before the figures landed, so Achieng's "she had the
     * electrician replace the socket on Tuesday" and her 2 hours left "Nothing on the record shows the plug point has been repaired"
     * beside "Reefer downtime reached 5 hours". A check-in's lines are a change to the record, whatever they put on the items.
     */
    await theRecordChanged(e.groundId, null, { derived: true });
  }

  private async readWhatACheckInChanges(e: CheckInCompletedEvent | AssessmentReadyEvent) {
    const closed = typeof e.sessionNumber === 'number' && (await this.theRoundIsClosed(e.groundId, e.sessionNumber));
    /*
     * A FIGURE SAID REACHES ITS TARGET AT ONCE, BESIDE THE READ OF THE RECORDS, NOT BEHIND IT (D-360W), IN A ROUND OPEN OR CLOSED. It waited
     * behind five slow reads (the records, the promises, the proof, the risks, which items each aim counts), one model call after
     * another: on the bed Achieng's "Overtime this week is 640 dollars" was read 25 minutes after her check-in, and every page said
     * nothing was reported in between. It needs only her lines and the targets; an aim the items or deals count is left to them, here
     * and again below once the records are in.
     *
     * AND IT IS THE READ THAT IS UNDER WAY, AND ONLY IT (20-day run, retest 11, D-08-R11-01). Until her figures are read against the
     * targets, every reader says what she said is still being read (the one pending state, the-read-is-owed.ts). That state was held for
     * the whole of this listener, so when Nia's check-in closed R9-08's round it stood through the records, the round's read and the
     * items, eighteen minutes: her row, both targets and Ask said "being read" long after her lines were on the record. It is held now
     * while her figures are read, and ends when they are. The records of a read were read before it was ready (onTheRecordWritten).
     */
    const theNumbers = typeof e.sessionNumber === 'number' ? this.readTheFiguresSaid(e) : Promise.resolve();
    if (this.itemsMovedBeforeItWasReady.has(e)) await this.readWhatFollowsFromTheRecords(e, this.itemsMovedBeforeItWasReady.get(e) ?? null);
    else await this.readTheRecordsFrom(e);
    /*
     * A ROUND THAT CLOSED BEFORE THIS CHECK-IN'S LINES WERE THERE IS READ AGAIN (one source, part 2). A check-in's lines are
     * written from its assessment, after the close, so the round its close completed was read (what the room is about, the
     * numbers on the record against each aim) without them. Read again now, from the whole round, once the figures above have landed.
     */
    if (closed) {
      await theNumbers;
      await this.onRoundCompleted({ groundId: e.groundId, sessionNumber: e.sessionNumber as number });
    }
    /*
     * ON A MATTER CHECK-IN WITH RELEASE 2 ON, A FEE NOTE WAITING FOR AN EVENT THIS CHECK-IN REPORTS FALLS DUE THAT DAY
     * (a-fee-note-due-on-an-event). No model; never a guess: a line that only comes close is kept for the lead to confirm.
     * Anywhere else this returns null at once and writes nothing.
     */
    await fileTheFeeNotesDueOnAnEvent({ prisma: this.prisma, logger: this.logger }, e).catch(() => null);
    /* What the owner said of each deal, read from their own turns with no model (what-the-owner-said-of-each-deal). */
    await this.fileWhatTheOwnerSaid(e.groundId, e.checkInId, typeof e.sessionNumber === 'number' ? e.sessionNumber : null);
    /* The lead's answer on a price range, said in her own check-in, is kept as her Yes or No on the board is (Drop Access run 1, A6). */
    await this.fileTheLeadsRangeAnswer(e.groundId);
    /* The figures said have landed first, so an aim the items or deals now count is counted from them last: they own it. */
    await theNumbers;
    /* The deals may have moved, so the aims they count are counted again (a-sales-aim-is-counted-from-the-deals). */
    await this.countTheAimsFromTheDeals(e.groundId, null);
    /* Release 3: where the organisation invoices after a sale, a deal won becomes an invoice to raise (raising-invoices-on-time). Off, this writes nothing. */
    await aSaleWonIsAnInvoiceToRaise(this.prisma, e.groundId).catch(() => 0);
    /* Release 5: each milestone a project is paid for has its invoice, waiting for it (release-5-projects). Off, nothing. */
    await eachMilestoneHasItsInvoice(this.prisma, e.groundId).catch(() => 0);
  }

  /** What this check-in's person said against each target, and what they said they had done, while that read is said to be under way. */
  private async readTheFiguresSaid(e: CheckInCompletedEvent | AssessmentReadyEvent): Promise<void> {
    const read = aReadIsUnderWay({ groundId: e.groundId, participantId: e.participantId ?? null, checkInId: e.checkInId ?? null });
    try {
      await this.readTheNumbersOffTheRecord({ groundId: e.groundId, sessionNumber: e.sessionNumber as number }, await this.theAimsCountedFromTheRecords(e.groundId));
    } finally {
      read();
    }
  }


  private async theRoundIsClosed(groundId: string, sessionNumber: number): Promise<boolean> {
    const row = await Promise.resolve((this.prisma as any).roundCompletion?.findFirst?.({ where: { groundId, sessionNumber }, select: { id: true } })).catch(() => null);
    return !!row;
  }

  /**
   * THE KIND OF WORK ARRIVED AFTER THE SESSION (local test of staging, 15 October). Hafsah set up Drop Access's "Sales
   * check-in" from /start: her first session finished as the check-in was made, while the kind of work was still being
   * read, so the reading above found no kind and kept nothing. Kevin's Kilimani deal for 12 cartons, which she named,
   * never reached "Every deal, day by day". Once the kind is read, each finished session is read for its records, the same
   * way; a record already on the board is moved on, never written twice.
   */
  @OnEvent(GroundworkEvents.KIND_OF_WORK_READ)
  async onKindOfWorkRead(e: KindOfWorkReadEvent) {
    /* Every check-in with lines on record, the ones still open included: a re-read that took only the finished ones never reached S3-12,
       whose two check-ins are open, so the items kept what an older reading wrote (D-12-R3-02). */
    const done = await Promise.resolve((this.prisma as any).checkIn?.findMany?.({
      where: { groundId: e.groundId, recordEntries: { some: { disputedAt: null } } },
      select: { id: true },
      orderBy: { createdAt: 'asc' },
    })).catch(() => []);
    for (const c of (done ?? []) as any[]) {
      await this.readTheRecordsFrom({ groundId: e.groundId, checkInId: c.id });
      await this.fileWhatTheOwnerSaid(e.groundId, c.id, null);
    }
    if ((done ?? []).length) await this.countTheAimsFromTheDeals(e.groundId, null);
    if ((done ?? []).length) await theRecordChanged(e.groundId, null, { derived: true });
  }

  private async readTheRecordsFrom(e: { groundId: string; checkInId: string; sessionNumber?: number | null }) {
    await this.readWhatFollowsFromTheRecords(e, await this.keepTheRecordsFrom(e));
  }

  /** What is read once a check-in's items are on the board: the promises, the proof filed on its items, and the risks on them. */
  private async readWhatFollowsFromTheRecords(e: { groundId: string; checkInId: string | null; sessionNumber?: number | null }, cameOnRecord: string[] | null) {
    /* What was said since of each promise still open, its maker's own update included (what-was-said-of-a-promise.ts, U7). */
    await this.readWhatWasSaidOfThePromises(e.groundId);
    /*
     * THEN THE DOCUMENTS SENT IN THIS CHECK-IN ARE FILED ON THEIR ITEMS (Msingi round 7, R7-2), now that every item its words put on
     * record is there, whether they came before the document or after it; and proof sent before its item was on record is filed on it
     * (polish round 1). Filed as each came in, Kito's temperature log went on "Nakuru", 9 milliseconds before his words put the cold
     * room on the record (proof-filed-on-its-item.ts).
     */
    const checkIn: any = e.checkInId ? await Promise.resolve((this.prisma as any).checkIn?.findUnique?.({ where: { id: e.checkInId }, select: { participantId: true, startedAt: true, createdAt: true } })).catch(() => null) : null;
    const since = checkIn?.startedAt ?? checkIn?.createdAt;
    await fileProofThatWasFiledOnNothing(this.prisma, this.anthropic, e.groundId, cameOnRecord ?? [], checkIn?.participantId && since ? { participantId: checkIn.participantId, since: new Date(since) } : null).catch(() => 0);
    /* The risks are read again by whoever called this, once everything the check-in changes is in (onCheckInCompleted, onKindOfWorkRead). */
  }

  /** The records a check-in's lines say, kept on the board. The ids of the items that came on record, or null where nothing was kept. */
  private async keepTheRecordsFrom(
    e: { groundId: string; checkInId: string | null; sessionNumber?: number | null },
    /* A file's words read as a line of its sender's (keepTheItemsAFileLists): only new items are kept from it. */
    aFile: { id: string; text: string; participantId: string; createdAt: Date; anchoredDocumentId: null }[] | null = null,
  ): Promise<string[] | null> {
    /*
     * ON A "COLLECT WHAT'S OWED" CHECK-IN WITH RELEASE 2 ON, EACH BILL SAID IS ONE ROW (the-collections-record). Its own reading, in
     * place of the kind of work's: a fee notes check-in read as "a law firm matter" keeps fee notes, never deadlines. Null means it is
     * not one, and the reading below runs exactly as before.
     */
    if (!aFile && e.checkInId && (await fileTheBillsSaid({ prisma: this.prisma, anthropic: this.anthropic as any, logger: this.logger }, { ...e, checkInId: e.checkInId }, THE_RECORDS_SCHEMA).catch(() => null)) !== null) return null;
    try {
      const checkInOf = await this.prisma.ground.findUnique({
        where: { id: e.groundId },
        select: {
          kindOfWork: true, workStages: true, organizationId: true,
          /* What the check-in is for, in the lead's words; never her questions, which the reader filled as labels (D-03-R12-01). */
          brief: true,
          /* Who is in the check-in, so a record the speaker says is somebody else's is theirs (item 21). */
          participants: { select: { id: true, userId: true, leftAt: true, nameGiven: true, partyType: true, createdAt: true, managingOnly: true, user: { select: { firstName: true, lastName: true } } } },
          /* Whether the people in it may read each other's records, so two people's items are folded only where they may (theyMayReadEachOther). */
          scenario: true, peersVisibleToEachOther: true,
        },
      }) as any;
      const ground = await withTheOrganisationsStages(this.prisma, checkInOf);
      /* THE KIND SHAPES THE BOARD, IT NEVER DECIDES WHETHER ITEMS ARE KEPT (Halden round 3, group 6; M9). A check-in with no kind of work kept
         nothing at all; its open items are read as an office's open items, the most general kind, until a kind is read or chosen. */
      const kind = oneOfTheKinds(ground?.kindOfWork) ?? "an office's open items";
      /* The plan, so a line about planned work moves that work (the-plan-on-the-items.ts). */
      const plannedDays = await thePlanIsOnTheItems(this.prisma as any, e.groundId, kind).catch((err: any) => { this.logger.warn(`The plan of ${e.groundId} could not be put on its items: ${err?.message}`); return new Map<string, Date | null>(); });
      /* Only each person's current word: a line replaced by their own later word is never read as now (fix plan 17, W1: D-02-R17-07). */
      /* A line said on no check-in (what somebody told Ask about their work, aLineOfNewsWritten) is read the same way, with the others said
         on none: it owns no item, and moves the items it is about (fix round 25, D-03-R25-01: Moses's "five still to go" never reached his tanks). */
      const said = aFile ?? await this.prisma.recordEntry.findMany({
        where: { ...(e.checkInId ? { checkInId: e.checkInId } : { checkInId: null, participant: { groundId: e.groundId } }), disputedAt: null, replacedAt: null },
        /* In the order they were said, so a line can go on from the one before it (onlyRecordsTheLinesSay). */
        orderBy: { createdAt: 'asc' },
        select: { id: true, text: true, summary: true, participantId: true, createdAt: true, type: true, ...WHAT_PROOF_READS },
      });
      const lines = said.map((l: any) => ({ id: l.id, text: cleanText(l.text), meant: cleanText(l.summary ?? ''), participantId: l.participantId, createdAt: l.createdAt ? new Date(l.createdAt) : new Date(), type: l.type ?? null, anchoredDocumentId: l.anchoredDocumentId ?? null, standing: l.standing ?? null, confirmedAt: l.confirmedAt ?? null })).filter((l: any) => l.text);
      /*
       * EVERY LINE ABOUT A THING IS READ BEFORE ITS STAGE IS GIVEN (D-12-R3-02). The reader was given only this check-in's lines, so Peter's
       * "the committee has not opened the bank account", read on its own, put the bank account back at waiting, beside Mercy's line in her own
       * check-in that the bank's letter proves it opened. The other check-ins' lines are read with it, each with how it stands on the record;
       * records are still given only for this check-in's lines (onlyRecordsTheLinesSay).
       */
      /* And the lines a person's later word replaced, apart: the reader says which details on record rest only on them, so an item never keeps
         what is no longer said (fix plan 18, X3: D2U2's reefer incident kept "6 hours" after every 6-hour line was replaced; D-02-R18-02). */
      /* And the lines their own speaker took back, by the one owner of which lines are taken back (wasTakenBack), with the replaced ones (retest
         24, D-12-R24-06): Mercy took back her stamped bank letter on 18 January, and S3-12's account item still kept "as shown by
         account-letter-stamped.txt", because a withdrawn line was read neither as said nor as no longer true, so its detail stayed. */
      /* In one read: the other check-ins' lines, and every line its speaker withdrew, this check-in's too. */
      const everyOtherLine = ((await Promise.resolve((this.prisma as any).recordEntry.findMany({
        where: { checkIn: { groundId: e.groundId }, OR: [{ checkInId: { not: e.checkInId }, disputedAt: null }, { disputedAt: { not: null }, aboutParticipantId: null }] },
        orderBy: { createdAt: 'asc' },
        select: { text: true, participantId: true, createdAt: true, replacedAt: true, disputedAt: true, aboutParticipantId: true, ...WHAT_PROOF_READS },
      })).catch(() => [])) ?? []) as any[];
      const elsewhere = everyOtherLine.filter((l) => !wasTakenBack(l));
      const replacedLines = everyOtherLine.filter((l) => wasTakenBack(l));
      /* How it was proved, as the one owner of proof says it (the-proof-on-each-item.ts): "a document" only where a document proved it. */
      const howItStands = (l: { standing?: string | null; anchoredDocumentId?: string | null; confirmedAt?: Date | string | null }) => {
        const proved = howTheLineWasProved(l);
        return proved ? ` (proved, ${HOW_IT_WAS_PROVED_IN_WORDS[proved]})` : l.standing === 'cannot be true' ? ' (the record shows it cannot be true as said)' : '';
      };
      /* The document each line was added with, as words, so the model reads what it shows beside what was said (release test, 21 November 2026). */
      const docsHere = await theBackingDocuments(this.prisma, lines).catch(() => new Map());
      const withItsDocument = (l: any) => {
        const words = theDocumentBehind(l.anchoredDocumentId, docsHere as any).documentWords;
        return words ? ` (added with a document that reads: ${words.replace(/\s+/g, ' ').slice(0, 400)})` : '';
      };
      /* What people in this check-in sent each other through Groundwork is something its sender said (whatWasPassedOnInTheCheckIn), read here
         only for the waits on its items, which this reading alone ends: it gives no record (onlyRecordsTheLinesSay keeps only a line's). A
         message carried reads the items on no check-in, with no line (a-message-is-carried.ts). */
      const passedOn = aFile ? [] : await whatWasPassedOnInTheCheckIn(this.prisma, ground ?? {}).catch(() => []);
      if (!lines.length && (e.checkInId || !passedOn.length)) return null;
      /*
       * EACH LINE WITH THE QUESTION IT ANSWERED (the 19 December demo run, F5.E3). "₦40,000,000." was Tunde's answer to "What is the boiler
       * parts application worth in naira?", and read alone it names nothing, so the boiler parts application was never kept on the web or
       * WhatsApp, and the lead was told it had no amount. Every line is read with the question just before it, on every channel.
       */
      const turnsHere: { role: string; content: string | null }[] = !aFile && e.checkInId
        ? (((await (this.prisma as any).conversationTurn?.findMany?.({ where: { checkInId: e.checkInId }, orderBy: { createdAt: 'asc' }, select: { role: true, content: true } })?.catch?.(() => [])) ?? []) as any[])
        : [];
      /*
       * AND WITH WHAT GROUNDWORK READ IT TO MEAN (the 21 December demo run, F2.5). Thursday's question to Tunde named two items, the
       * packaging machinery reply and the containers, and he answered "Done.". The assessment read it with the whole conversation as the
       * packaging machinery reply and kept that reading on the line (its summary, D-238), but this reader had only the words and the
       * two-item question, named no item, and the packaging machinery stayed waiting and overdue. The line's one reading is handed here,
       * as the waits' reader is handed it (a-wait-is-over-from-what-it-means.ts), so the item and the wait are settled by the same read.
       */
      /*
       * AND WITH THE WHOLE MESSAGE IT WAS CUT FROM (the 21 December demo run, F). Tunde said "There is also a shipment waiting. The two 40-foot
       * containers of sugar refinery spare parts arrived at Apapa Port ...": cut into two lines, the first named a bare "shipment" item of
       * its own, and the containers' details went to the spare parts IDEC. Read with the message, the shipment is those containers.
       */
      const answering = (l: any) => {
        const q = theQuestionBefore(turnsHere, String(l.text ?? ''));
        const whole = theMessageALineIsIn(turnsHere, String(l.text ?? ''));
        const meant = l.meant && l.meant !== l.text ? ` (as Groundwork read it: ${String(l.meant).replace(/\s+/g, ' ').trim().slice(0, 300)})` : '';
        return `${q ? ` (answering: "${q.replace(/\s+/g, ' ').trim().slice(0, 300)}")` : ''}${whole ? ` (said in one message: "${whole.replace(/\s+/g, ' ').slice(0, 800)}")` : ''}${meant}`;
      };
      const people: APersonALineMayName[] = ((ground?.participants ?? []) as any[]).map((p) => ({
        id: p.id, firstName: p.user?.firstName ?? null, lastName: p.user?.lastName ?? null, nameGiven: p.nameGiven ?? null,
      }));
      const nameOf = (pid: string) => {
        const p = people.find((x) => x.id === pid);
        return (p ? [p.firstName, p.lastName].filter(Boolean).join(' ').trim() || (p.nameGiven ?? '').trim() : '') || 'Somebody';
      };
      const everybody = people.map((p) => nameOf(p.id)).filter((n) => n !== 'Somebody');
      /* The deals on record with the person each is dealt with through, so a line naming only "Rose" is about her deal (point 6). */
      const dealsOnRecord = isASalesKind(kind)
        ? ((await (this.prisma as any).workItem.findMany({ where: { groundId: e.groundId, kind: 'deal' }, select: { name: true, fields: true, ownerParticipantId: true } }).catch(() => [])) as any[])
        : [];
      /* Every item on record, by id, so the model says which one a line is about, however it is named (one owner, one source; 29 October). */
      const onRecord = ((await (this.prisma as any).workItem.findMany({ where: { groundId: e.groundId, kind: { notIn: KINDS_THAT_ARE_NOT_WORK } }, select: { id: true, kind: true, name: true, stage: true, dueAt: true, fields: true, ownerParticipantId: true, sourceEntryId: true } }).catch(() => [])) ?? []) as any[];
      /* Each item as it stood before this check-in's lines were read: the stages they put are this reading's to give again (withoutTheStagesItsLinesPut). */
      const thisCheckInsMoments = new Set<string>(lines.map((l: any) => l.createdAt.toISOString()));
      /* A step a document filed on an item shows is the document's, never this check-in's to take back (kept before 19 December without its own entry). */
      const filed = await theFilingsOnItems(this.prisma, e.groundId);
      const shownByADocument = new Set<string>(filed.filter(itShowsSomething).map((x) => x.workItemId));
      const aDocumentIsFiledOn = new Set<string>(filed.map((x) => String(x.workItemId)));
      /*
       * EACH READING OF A CHECK-IN OWNS THE ITEMS ITS LINES MADE (P3: D-08-R12-04, D-03-R10-03, D-03-R12-01). An item was only ever added to:
       * a later reading merged its details over the old ones, kept the old due day where it gave none, and left every item it no longer
       * read, so R9-08 kept "sunset photos" and "both pages" beside the pages, R9-03 kept a visit's day as "Kasiina is due", and R4-03 kept
       * counts nobody gave. An item whose own line is one of this check-in's (a disputed one included) is read whole again: its details,
       * its due day and the stages these lines put are this reading's to give, and one this reading no longer gives is not kept.
       */
      /*
       * AND THE ITEMS MADE FROM THIS PERSON'S LINES THAT THEIR LATER WORD REPLACED (fix plan 17, W1: D-02-R17-07). D2U2 kept "Overtime, 815
       * dollars" after Achieng's 815 line was replaced by her later "So far it is 730 dollars": the item was made from that line and nothing
       * read it again. The reading of the check-in whose lines replaced it (theirs, later) reads it whole again from the current lines, or
       * does not keep it.
       */
      const whose: string | null = !e.checkInId ? null : ((await Promise.resolve((this.prisma as any).checkIn?.findUnique?.({ where: { id: e.checkInId }, select: { participantId: true } })).catch(() => null)) as any)?.participantId ?? null;
      /* A file read on its own (keepTheItemsAFileLists) has no check-in, so it owns no item: it only adds. */
      /* Those of them said in this check-in, which this reading reads again; what a line said elsewhere gave stays (whatOtherLinesGave). */
      const readAgain = new Set<string>();
      const thisCheckInsEntries = new Set<string>(!e.checkInId ? [] : (((await Promise.resolve((this.prisma as any).recordEntry.findMany({
        where: whose ? { OR: [{ checkInId: e.checkInId }, { participantId: whose, replacedAt: { not: null }, checkIn: { groundId: e.groundId } }] } : { checkInId: e.checkInId },
        select: { id: true, checkInId: true },
      })).catch(() => [])) ?? []) as any[]).map((x) => { if (!x.checkInId || x.checkInId === e.checkInId) readAgain.add(String(x.id)); return String(x.id); }));
      const itsOwn = (d: any) => !!d.sourceEntryId && thisCheckInsEntries.has(String(d.sourceEntryId)) && !aDocumentIsFiledOn.has(String(d.id));
      const onlyWhatIsKept = (fields: unknown) => whatOtherLinesGave((fields && typeof fields === 'object' ? fields : {}) as Record<string, unknown>, readAgain);
      const putHere = onRecord.filter((d) => !shownByADocument.has(String(d.id))).map((d) => {
        const was = withoutTheStagesItsLinesPut(d.fields, thisCheckInsMoments);
        if (!itsOwn(d)) return { d, was };
        /* What the lead set on the board is hers, never the reading's to give again (what-the-lead-set-stays-set). */
        const hers = whatNoReadingChanges(d.fields);
        return { d, was: { stage: was ? was.stage : (d.stage ?? null), fields: overWhatTheLeadSet(d.fields, onlyWhatIsKept(was ? was.fields : d.fields)), ...(hers.due ? {} : { dueAt: null }) } };
      }).filter((x) => x.was) as { d: any; was: { stage: string | null; fields: Record<string, unknown>; dueAt?: null } }[];
      const asItStood = new Map(putHere.map(({ d, was }) => [d.id, { ...d, ...was }]));
      /* The open waits on the items, read with their items in this one reading, which alone ends them (endTheWait). A file's reading moves no item, so it ends no wait. */
      const waitsOnItems = aFile ? [] : ((await theAccountOf(this.prisma, e.groundId).catch(() => null))?.waits ?? []).filter((w) => w.open && w.workItemId);
      const theWaitsOn = (id: string) => waitsOnItems.filter((w) => w.workItemId === String(id))
        .map((w) => `; wait [${w.id}]: ${nameOf(w.fromParticipantId)} is waiting on ${w.onParticipantId ? nameOf(w.onParticipantId) : String(w.onLabel ?? '').trim() || 'somebody outside the team'} for ${w.what}`).join('');
      if (!lines.length && !waitsOnItems.length) return null;
      const theMessages = waitsOnItems.length ? passedOn : [];
      /* The items this reading gives; any of this check-in's own it does not is not kept (above). */
      const readNow = new Set<string>();
      const theOnesNoLongerRead = async () => {
        /* One the lead set anything on is hers too, and so is a milestone of the contract: she has said it is there. */
        /* And one that still holds what lines said elsewhere gave it is still on record. */
        const stillHolds = (x: any) => Object.keys(((asItStood.get(x.id) ?? x).fields ?? {}) as object).some((k) => !k.startsWith('_'));
        for (const d of onRecord.filter((x) => itsOwn(x) && !stillHolds(x) && !readNow.has(String(x.id)) && !(x.fields as any)?.[THE_LEAD_SET] && !wasPlanned(x.fields))) {
          await Promise.resolve((this.prisma as any).workItem.delete({ where: { id: d.id } })).catch(() => undefined);
          this.logger.log(`"${d.name}" is no longer read from check-in ${e.checkInId}, so it is not kept.`);
        }
      };
      const itIsFor = whatTheCheckInIsFor(ground);
      /* The day each line was said, in the organisation's own zone (a UTC day put Imani's evening words on the next day). */
      const zone = (ground?.organizationId ? await theOrganisationsZone(this.prisma as any, ground.organizationId).catch(() => null) : null) ?? theDayZone();
      /*
       * A READ THAT FAILS IS NEVER TAKEN AS A READING (fix plan 10, left from M1). A read that came back with no answer (no tool call on either
       * of the model's own tries, or a timeout) was taken as "no records", so the items silently kept what an older reading wrote. It is asked
       * once more, and where it fails again the failure is logged and nothing is changed.
       */
      type TheReading = { records?: AnOfferedRecord[]; alreadyPlanned?: { id?: string; plannedId?: string }[]; noLongerSaid?: { id?: string; labels?: string[]; stageToo?: boolean }[]; waitsOver?: { waitId?: string; lineId?: string }[] };
      const askTheReader = (): Promise<TheReading | null> => this.anthropic.extract<TheReading>(
        theRecordsPrompt(kind, ground?.workStages),
        [{
          role: 'user',
          content: [
            ...(everybody.length ? [`People in this check-in: ${everybody.join(', ')}.`, ''] : []),
            ...(itIsFor ? [`What the check-in is for, in the lead's own words: ${itIsFor}`, ''] : []),
            ...(onRecord.length ? ['Items on record:', ...onRecord.map((x) => asItStood.get(x.id) ?? x).map((d) => `[${d.id}] ${d.kind}: ${d.name}${d.ownerParticipantId ? `, ${nameOf(d.ownerParticipantId)}'s` : ''}${d.stage ? `, ${d.stage}` : ''}${plannedDays.has(String(d.id)) ? ', planned' : ''}${(d.dueAt ?? plannedDays.get(String(d.id))) ? `, due ${new Date(d.dueAt ?? plannedDays.get(String(d.id))).toISOString().slice(0, 10)}` : ''}${theDetailsOf(d.fields)}${theWaitsOn(d.id)}`), ''] : []),
            ...(elsewhere.length ? ['Lines said in the other check-ins, to read only (give no record for them):', ...elsewhere.filter((l) => cleanText(l.text)).map((l) => `On ${theDayOf(l.createdAt ? new Date(l.createdAt) : new Date(), zone)}, ${nameOf(l.participantId)} said: ${cleanText(l.text)}${howItStands(l)}`), ''] : []),
            ...(replacedLines.length && onRecord.length ? ['Lines the same person later took back, or replaced with a newer word, so what they took back or changed is no longer true and a document sent with them shows nothing (give no record for them, and use them only for noLongerSaid):', ...replacedLines.filter((l) => cleanText(l.text)).map((l) => `On ${theDayOf(l.createdAt ? new Date(l.createdAt) : new Date(), zone)}, ${nameOf(l.participantId)} had said: ${cleanText(l.text)}`), ''] : []),
            ...(theMessages.length ? ['Messages people in this check-in sent each other through Groundwork, read only for the waits on the items (give no record and no detail from them):', ...theMessages.map((m) => `[${m.id}] On ${theDayOf(m.on, zone)}, ${nameOf(m.byParticipantId)} sent ${nameOf(m.toParticipantId)}: ${m.words}`), ''] : []),
            ...(elsewhere.length || theMessages.length || (replacedLines.length && onRecord.length) ? ['The lines of this check-in:'] : []),
            ...lines.map((l: any) => `[${l.id}] On ${theDayOf(l.createdAt, zone)}, ${nameOf(l.participantId)} said: ${l.text}${answering(l)}${howItStands(l)}${withItsDocument(l)}`),
          ].join('\n'),
        }],
        THE_RECORDS_SCHEMA,
        /* Part of the read, which an answer waits for, so it goes to the model at once, as the assessment does (a-person-never-waits-behind-a-report.ts). Once moving the
           items became the read's (9df934f95), this call queued behind the reports' judgements and pattern reads: in the sixth recording of
           the 21 December demo run it took 160 seconds, the read of Tunde's "Done." landed thirteen minutes after he said it, and Hajiya
           Fatima's two answers by email each waited their full five minutes for it (F5.E5, F5.E6). */
        { theRecord: true },
      );
      const answer = (await askTheReader().catch(() => null)) ?? (await askTheReader().catch(() => null));
      if (!answer) throw new Error('the reader gave no answer on two tries, so the items are kept as they were and nothing was read');
      /* Only once the reading came back, so a failed call never takes a stage off. */
      for (const { d, was } of putHere) await (this.prisma as any).workItem.update({ where: { id: d.id }, data: { stage: was.stage, fields: was.fields, ...(was.dueAt === null ? { dueAt: null } : {}) } });
      /* A detail on record that rests only on lines their own later word replaced is no longer said, so it goes (D-02-R18-02). What the lead set stays hers. */
      for (const gone of answer?.noLongerSaid ?? []) {
        const d = onRecord.find((x) => String(x.id) === String(gone?.id));
        const labels = (gone?.labels ?? []).filter((l) => typeof l === 'string' && l && !l.startsWith('_'));
        if (!d || !labels.length) continue;
        const before = ((asItStood.get(d.id) ?? d).fields ?? {}) as Record<string, unknown>;
        const kept = overWhatTheLeadSet(before, Object.fromEntries(Object.entries(withoutTheSourcesOf(before, { labels })).filter(([k]) => !labels.includes(k))));
        if (Object.keys(kept).length === Object.keys(before).length) continue;
        /* The risk written from it goes too, and is written again from what is left: read back to its own writer, it kept 4,200,000 at stake after Halima took it back. */
        const after = withoutTheRiskKept(kept);
        await (this.prisma as any).workItem.update({ where: { id: d.id }, data: { fields: after } });
        d.fields = after;
        asItStood.set(d.id, { ...(asItStood.get(d.id) ?? d), fields: after });
        this.logger.log(`"${d.name}" no longer keeps ${labels.join(', ')}: only replaced lines said it.`);
      }
      const kept = onlyRecordsTheLinesSay(kind, answer?.records ?? [], lines, ground?.workStages, people, dealsOnRecord.map((d) => ({ name: String(d.name), fields: d.fields as any, ownerParticipantId: d.ownerParticipantId ?? null })), onRecord.map((d) => ({ id: String(d.id), kind: String(d.kind), name: String(d.name) })))
        /* A file's reading of an item already on record adds what it gives, and never its stage or whose it is: the document's filing owns
           the step it shows (proof-filed-on-its-item.ts), and a file names nobody (the 21 December demo run, F4.E1). */
        .map((r) => (aFile && r.sameAs ? { ...r, stage: null, ownerParticipantId: '', ownerNamed: false, merges: [] } : r));
      /* What was offered beside what was kept, so a reading that gave nothing and one whose records were all refused are not the same silence. */
      this.logger.log(`Kept ${kept.length} of the ${answer.records?.length ?? 0} record(s) of ${kind} offered from check-in ${e.checkInId}.`);
      const speakerOf = new Map(lines.map((l: any) => [l.id, l.participantId]));
      /*
       * WHICH CHECK-IN SAID EACH OF A DEAL'S FOUR CRITERIA (Hafsah's answer to Needs Hafsah 7; a-deals-four-criteria): the need,
       * the budget the customer stated, the decision maker and the buying date are kept on the deal's details, and beside them,
       * never served, the check-in and session that said each one.
       */
      const saidIn = { checkInId: e.checkInId, sessionNumber: typeof e.sessionNumber === 'number' ? e.sessionNumber : null, on: new Date() };
      const stamped = (r: { kind: string }, before: unknown, after: Record<string, unknown>) => {
        if (!isASalesKind(kind) || r.kind !== 'deal') return after;
        const now = withTheCriteriaSaid(before as any, after, saidIn) as Record<string, unknown>;
        /* A deal opened again keeps no reason it was lost for. */
        if (!isLost(whereItStands(now))) delete now[WHY_IT_WAS_LOST];
        return now;
      };
      /*
       * THE WAITS END WITH THE READING THAT MOVES THEIR ITEM (recording 18, F4.E5), on the day of the line that shows it, once the items are
       * written. A wait on an item that stands done is over already, by the one rule of whether a wait is open (a-wait-is-open.ts).
       */
      const endTheWaitsThisReadingEnds = async () => {
        for (const o of answer?.waitsOver ?? []) {
          const w = waitsOnItems.find((x) => x.id === String(o?.waitId));
          const line = [...lines, ...theMessages.map((m) => ({ id: m.id, createdAt: m.on, participantId: m.byParticipantId }))].find((l: any) => String(l.id) === String(o?.lineId));
          if (!w || !line) continue;
          const over = { id: w.id, clearedAt: new Date(Math.max(new Date(w.createdAt).getTime(), new Date(line.createdAt).getTime())), witnessId: String(line.id), saidBy: line.participantId ?? null };
          if (await endTheWait(this.prisma, over)) this.logger.log(`The wait ${w.id} ended with the reading of its item, on line ${line.id}.`);
        }
      };
      const already = await (this.prisma as any).workItem.findMany({ where: { groundId: e.groundId, kind: { notIn: KINDS_THAT_ARE_NOT_WORK } }, select: { id: true, kind: true, name: true, fields: true, ownerParticipantId: true, stage: true, sourceEntryId: true, createdAt: true, dueAt: true } });
      /* An item kept beside the planned one it is becomes that one, whoever's lines are read now. */
      const joined = new Map<string, string>();
      for (const j of aFile ? [] : answer?.alreadyPlanned ?? []) {
        const planned = (already as any[]).find((x) => x.id === j?.plannedId && whatPlannedItIs(x.fields));
        if (!planned || !(await this.foldInto(planned, String(j?.id), already as any[], ground))) continue;
        joined.set(String(j.id), planned.id);
        readNow.add(String(j.id));
      }
      if (!kept.length) {
        await theOnesNoLongerRead();
        await endTheWaitsThisReadingEnds();
        if (isASalesKind(kind)) await this.fileTheBuyingDatesSaid(e.groundId, lines, saidIn);
        return null;
      }
      const leadIds = new Set<string>(((ground?.participants ?? []) as any[]).filter((p) => p.partyType === 'INITIATOR').map((p) => p.id));
      /*
       * EACH STAGE A DEAL IS PUT AT IS KEPT, WITH ITS DAY (a-deals-stages-are-kept). A deal kept before its stages were is
       * kept first at the stage it stood at, as of the day of the line that stage came from, so the move from it counts.
       */
      const earlierIds = (already as any[]).map((a) => a.sourceEntryId).filter(Boolean);
      const saidOn = new Map<string, Date>(earlierIds.length
        ? (((await (this.prisma as any).recordEntry?.findMany?.({ where: { id: { in: earlierIds } }, select: { id: true, createdAt: true } })?.catch?.(() => [])) ?? []) as any[]).map((l) => [l.id, new Date(l.createdAt)])
        : []);
      /* Each item and each stage it is put at is dated by the line it came from, the moment the person said it (the record's own
         createdAt, whenItWasSaid), never by when this pass ran: the Nakuru cold room Kito raised on 11 November read "logged on 12
         November", the night the clock closed his check-in (Msingi round 6, R5-8). */
      const keptAt = new Date();
      const saidAt = (r: { sourceEntryId?: string | null }): Date => lines.find((l: any) => l.id === r.sourceEntryId)?.createdAt ?? keptAt;
      /* Where each detail a reading gives came from: its line, and the file the line was read from (a-detail-keeps-its-source.ts). */
      const sourceOf = (r: { sourceEntryId?: string | null }) => theSourceOfALine(lines.find((l: any) => l.id === r.sourceEntryId));
      /* The items this check-in puts on record, which a document filed on nothing is read against again. */
      const cameOnRecord: string[] = [];
      /* `from`: the line that puts it at the stage, kept with the stage, so the account reads that line as what the stage rests on. */
      const theStageOf = (a: any, stage: string | null | undefined, fields: unknown, at: Date, from?: string | null, tookBack = false) => {
        const kept = withTheStageKept(fields, stage, at, 'check-in', { stage: a.stage ?? null, since: (a.sourceEntryId && saidOn.get(a.sourceEntryId)) || (a.createdAt ? new Date(a.createdAt) : null) }, from, tookBack);
        /* Kept in hand too, so a second line about the same deal in this check-in adds to what the first one wrote. */
        a.fields = kept;
        return kept;
      };
      /*
       * THE BATCH IS READ WHOLE (Halden round 3, group 8; R74, the NCS forum and the ₦90,000 payment each held three times). The reading
       * gives every line about one thing the same `thing`, so the second and third lines of a batch about something new land on the item
       * the first one made, and the item on record it is as `sameAs`. Nothing is matched on its exact name or its kind any more.
       */
      const itemOfThing = new Map<string, string>();
      /* Which item each line went on, so the wait raised in the same message is about that item (a-wait-is-about-its-item.ts). */
      const itemOfLine = new Map<string, string>();
      for (let r of kept) {
        /*
         * A PERSON NAMED AS A DEAL'S CONTACT IS NEVER A DEAL (Drop Access short run, item 8): "Mr Kariuki wants five units", said
         * about Juja Hardware, is Juja Hardware's, with Mr Kariuki as its contact. With no deal it is surely about, none is kept.
         */
        if (isASalesKind(kind) && r.kind === 'deal' && aDealNamedAsAPerson(r as any)) {
          const speaker = speakerOf.get(r.sourceEntryId) ?? r.ownerParticipantId ?? null;
          const lineText = String(lines.find((l: any) => l.id === r.sourceEntryId)?.text ?? '');
          const at = theDealThePersonIsAt(r as any, (already as any[]).filter((a) => a.kind === 'deal' && (a.ownerParticipantId ?? null) === speaker), theQuestionBefore(turnsHere, lineText));
          if (!at) { this.logger.log(`A deal named as a person ("${r.name}") was not kept: no deal it is surely about.`); continue; }
          r = { ...r, name: at.name, saidAs: null, sameAs: (at as any).id ?? r.sameAs, fields: thePersonsDetailsOnTheDeal(at, r as any) as any, ownerParticipantId: at.ownerParticipantId ?? r.ownerParticipantId };
        }
        /* The item on record it is: the one the reading named, however it was said ("Mama Rose's kiosk" is Mama Rose), or the one this batch already made for the same thing. */
        /* A milestone of the contract is itself under its own name, so a reading that gives no id never puts a second one beside it. */
        const sameId = (r.sameAs ? joined.get(r.sameAs) ?? r.sameAs : undefined) ?? (r.thing ? itemOfThing.get(r.thing) : undefined)
          ?? (already as any[]).find((a) => wasPlanned(a.fields) && a.kind === r.kind && theSameName(a.name) === theSameName(r.name))?.id ?? null;
        const same = sameId ? (already as any[]).find((a) => a.id === sameId) : undefined;
        if (same) {
          readNow.add(String(same.id));
          if (r.thing) itemOfThing.set(r.thing, same.id);
          if (r.sourceEntryId) itemOfLine.set(String(r.sourceEntryId), String(same.id));
          /* A line that shows two items on record are one thing folds the others into this one (a correction may merge items). */
          /* A folded item keeps its history (foldInto), so it is never taken for one this reading no longer gives. */
          for (const other of r.merges) { readNow.add(String(other)); await this.foldInto(same, other, already as any[], ground); }
          /* A line that names who will do it, somebody other than its speaker, moves it to them (a correction may re-own an item). */
          /* Only an item that has an owner: one with nobody's name is given one only by the lead's yes to a claim (decision 76, item 3). */
          if (r.ownerNamed && same.ownerParticipantId && r.ownerParticipantId !== same.ownerParticipantId && !whatTheLeadSet(same.fields).owner) {
            await (this.prisma as any).workItem.update({ where: { id: same.id }, data: { ownerParticipantId: r.ownerParticipantId } });
            same.ownerParticipantId = r.ownerParticipantId;
          }
          /*
           * THE DEAL STAYS WITH WHOEVER IT IS. A record is shown as owned by the person who said the line it was
           * written from, so a lead's "Kevin also sold 10 units to Bahari Cafe" moved Kevin's deal under Grace's
           * name. A line by somebody else moves its stage and details on, and the owner's own line stays its source.
           */
          const speaker = speakerOf.get(r.sourceEntryId) ?? null;
          /*
           * A DEAL THE LEAD NAMED IS THE REP'S ONCE THE REP SPEAKS OF IT (Drop Access, 16 October). Grace's setup named the team's
           * deals ("Greenfield Supermarket, 25 units, Mercy"), which made Greenfield a deal under Grace; Mercy's own account of it
           * then only moved its stage, and the board showed Mercy's deal as Grace's. When the record came from the lead's own line
           * and somebody else in the check-in now says it, it becomes theirs, from their line. See aDealTheLeadNamedBecomesTheReps.
           */
          if (!aFile && aDealTheLeadNamedBecomesTheReps(same.ownerParticipantId, speaker, leadIds, r.kind)) {
            const before = same.fields;
            const hers = whatTheLeadSet(same.fields);
            const fields = overWhatTheLeadSet(same.fields, stamped(r, before, theStageOf(same, r.stage, withTheirSources({ ...r.fields, ...theStagesToKeep(same.fields) }, r.fields, sourceOf(r)), saidAt(r), r.sourceEntryId)));
            same.fields = fields;
            await (this.prisma as any).workItem.update({
              where: { id: same.id },
              /* From the rep's own account only: the lead's details about somebody else's deal are not carried over, save what she set on the board. */
              data: { stage: whereItStands(fields) ?? r.stage ?? null, ...(hers.due ? {} : { dueAt: r.dueAt ?? null }), fields, ...(hers.owner ? {} : { ownerParticipantId: speaker }), sourceEntryId: r.sourceEntryId },
            });
            same.ownerParticipantId = speaker;
            same.stage = whereItStands(fields) ?? r.stage ?? null;
            continue;
          }
          /*
           * THE OWNER'S OWN LINE STAYS ITS SOURCE, AND ONLY THAT (D-02-R4-01, 20-day run, retest 8). Achieng said every reefer line about Wairimu's
           * incident; her later "down to 3 hours" moved the figure on while the item kept her earlier "6 hours" as the words beside it, so the board
           * read "The downtime is 3 hours." next to "6 hours". Where the item's line is not its owner's own, the details and the words they came
           * from move together; an item with no line of its own keeps none from somebody else.
           */
          const theSourceSpeaker = !same.sourceEntryId ? null : speakerOf.get(same.sourceEntryId)
            ?? ((await Promise.resolve((this.prisma as any).recordEntry?.findUnique?.({ where: { id: same.sourceEntryId }, select: { participantId: true } })).catch(() => null)) as any)?.participantId ?? null;
          const fromSomebodyElse = !!same.ownerParticipantId && speaker !== same.ownerParticipantId && (!same.sourceEntryId || theSourceSpeaker === same.ownerParticipantId);
          /*
           * A CHECK-IN NEVER MOVES A DEAL BACK A STAGE (the four criteria, Drop Access test bed, 18 October). Juja Hardware was at
           * Pitched; Joseph said the owner "still wants 5 units", which reads as the customer's need, and the deal went back to Need
           * established. On a sales team, a stage earlier than the one on record is not taken from a check-in; the lead can still
           * move it on the board. Whoever's deal it is can take back what they said of it (1 January 2027: Femi said twice that two facilities
           * had not been submitted, and both stayed Won). What the lead set or a file shows is not theirs to take back.
           */
          /* Where it stands is its stages' owner's, the lines and the files together (whereItStands, a-deals-stages-are-kept.ts). */
          /* An invoice or a loan is read by its own reader (fileTheBillsSaid), which alone says what it is and where it stands. A bank slip for MDT-001, read
             here, made the invoice an office's item; its own reader no longer found it, and put a second MDT-001 on the board as the one paid (27 December
             Busara recording, B4.5). Its details are still taken. */
          const readElsewhere = (COLLECTIONS_ITEM_KINDS as readonly string[]).includes(String(same.kind)) && r.kind !== same.kind;
          const tookBack = !!r.stage && speaker === same.ownerParticipantId && (answer?.noLongerSaid ?? []).some((g) => g?.stageToo === true && String(g.id) === String(same.id))
            && (theStagesKept(same.fields).slice(-1)[0]?.by ?? 'check-in') === 'check-in'
            && !filed.some((f) => f.workItemId === String(same.id) && (itIsAPayment(f) || itIsASignedOrder(f)));
          const stageSaid = r.stage && !readElsewhere && !(!tookBack && isASalesKind(kind) && r.kind === 'deal' && anEarlierStage(r.stage, same.stage, ground?.workStages)) ? r.stage : null;
          const before = same.fields;
          const fields = overWhatTheLeadSet(same.fields, stamped(r, before, theStageOf(same, stageSaid, !same.ownerParticipantId && r.ownerParticipantId && r.ownerParticipantId === speakerOf.get(r.sourceEntryId)
            ? withAClaim(withTheirSources({ ...((same.fields as any) ?? {}), ...r.fields }, r.fields, sourceOf(r)), r.ownerParticipantId, r.sourceEntryId ?? null, new Date())
            : withTheirSources({ ...((same.fields as any) ?? {}), ...r.fields }, r.fields, sourceOf(r)), saidAt(r), r.sourceEntryId, tookBack)));
          same.fields = fields;
          const stage = whereItStands(fields) ?? stageSaid;
          /* What it is follows the latest reading too (D-03-R7-02): Ruth's Kigulya fridge was read as an office's item before the check-in
             was read as distribution operations, and every reading after it named the same item, so it never became an incident and "Every
             incident" stayed empty. */
          const itsKind = r.kind && r.kind !== same.kind && !readElsewhere && !wasPlanned(before) ? r.kind : null;
          /*
           * AN ITEM'S DUE DATE AND ITS WORDS COME FROM THE SAME LINE (20-day run, retest 17, D-08-R17-04). "Map is due on Tuesday 26 January"
           * stood over Zawadi's "done by next Wednesday": the day came from Otieno's line and the words from hers. A line becomes the item's
           * words only with the day it gives; a line that gives no day leaves a day somebody else's line gave with that line, and a line from
           * somebody else (fromSomebodyElse) moves neither.
           */
          /* A milestone's own day is moved by the lead alone, on the board or in her own words ('It will be done on 26 November'); a day anybody else
             gives, or one for a step such as sending it, is what they said about it. */
          const theLeadMovesTheContractsDay = aMilestoneOfTheContract(before) && !whatTheLeadSet(before).due && !aFile && leadIds.has(String(speaker)) && !(r.fields as any)[DUE_FOR];
          const leadSetTheDay = !!whatNoReadingChanges(before).due && !theLeadMovesTheContractsDay;
          const theLineMoves = !fromSomebodyElse && (!!r.dueAt || !same.dueAt || leadSetTheDay);
          const itsDayMoves = !!r.dueAt && (theLeadMovesTheContractsDay || (theLineMoves && !leadSetTheDay));
          /*
           * AND ITS NAME, WHERE THIS READING OWNS THE ITEM (retest 19, D-08-R19-01). An item this check-in's lines made is read whole again
           * (itsOwn, P3), but its name was kept from the first reading: Salim's printer quote stayed "38,000", the figure of the line his own
           * "The quote is 36,500 shillings, not 38,000." replaced, and Money in and out showed 38,000 over the 36,500 beside it.
           */
          /* Only by the item's owner: what a thing is called is said by whoever has it. Baraka's "By Thursday at the latest, low tide is
             Friday morning." was read as about the guesthouse, which Amani keeps, and renamed it "Thursday" (retest 21, D-08-R21-03). Never from a later line while its own still stands (F2.3). */
          const itsName = itsOwn(same) && !wasPlanned(before) && !lines.some((l: any) => String(l.id) === String(same.sourceEntryId)) && theLineMoves && speaker === same.ownerParticipantId && r.saidAs && r.saidAs !== same.name ? r.saidAs : null;
          await (this.prisma as any).workItem.update({
            where: { id: same.id },
            data: {
              ...(itsKind ? { kind: itsKind } : {}),
              ...(itsName ? { name: itsName } : {}),
              ...(stage ? { stage } : {}),
              ...(itsDayMoves ? { dueAt: r.dueAt } : {}),
              /*
               * A record added on the board with nobody's name on it does not become the deal of whoever then
               * says it is theirs ("I have signed Tuskys Westgate already"). That is a claim, and a claim is
               * checked first: it is put to the lead, and only her yes sets the owner (decision 76, item 3,
               * a-claim-on-a-record-is-checked-first). One with a name keeps it.
               */
              /* Only the speaker's own claim. A record somebody says is a colleague's is not that colleague's claim. */
              fields,
              /* A file is not a line: the item keeps the words it came from. */
              ...(theLineMoves && !aFile ? { sourceEntryId: r.sourceEntryId } : {}),
            },
          });
          if (itsDayMoves) same.dueAt = r.dueAt;
          if (theLineMoves && !aFile) same.sourceEntryId = r.sourceEntryId;
          if (stage) same.stage = stage;
          if (itsKind) same.kind = itsKind;
          if (itsName) same.name = itsName;
        } else {
          const fields = stamped(r, null, withTheirSources(r.stage ? withTheStageKept(r.fields, r.stage, saidAt(r), 'check-in') : r.fields, r.fields, sourceOf(r)));
          const made = await (this.prisma as any).workItem.create({ data: { groundId: e.groundId, kind: r.kind, name: r.name, stage: r.stage, dueAt: r.dueAt, sourceEntryId: r.sourceEntryId, ownerParticipantId: r.ownerParticipantId, fields, createdAt: saidAt(r) } });
          if (made?.id) cameOnRecord.push(String(made.id));
          if (made?.id && r.thing) itemOfThing.set(r.thing, String(made.id));
          if (made?.id && r.sourceEntryId) itemOfLine.set(String(r.sourceEntryId), String(made.id));
          (already as any[]).push({ id: made?.id, kind: r.kind, name: r.name, fields, ownerParticipantId: r.ownerParticipantId ?? null, stage: r.stage ?? null, sourceEntryId: r.sourceEntryId ?? null, createdAt: saidAt(r) });
        }
      }
      await theOnesNoLongerRead();
      await endTheWaitsThisReadingEnds();
      await linkTheWaitsToTheirItems(this.prisma, e.groundId, { itemOfLine });
      if (isASalesKind(kind)) await this.fileTheBuyingDatesSaid(e.groundId, lines, saidIn);
      return cameOnRecord;
    } catch (err: any) {
      this.logger.warn(`Reading the records for check-in ${e.checkInId} failed: ${err?.message}`);
      return null;
    }
  }

  /**
   * TWO ITEMS ON RECORD THAT ARE ONE THING BECOME ONE (Halden round 3, group 8; R74: "HB 1423 solid minerals bill" and "Levy bill" on one
   * board). The proof filed on the other is filed on this one, the details this one lacks are taken from it, and the stages both were at
   * are kept on this one, in the order they were said.
   *
   * NOTHING IS DELETED (review of group 8). The other item is kept, with its own name, stages and risk, and marked as folded into this one
   * (`mergedIntoId`), so every list of items leaves it out (prisma/a-folded-item-is-on-no-list.ts) and its history is still there to read.
   * Its stages (`_stages`) are carried across into this one's, in the order they were said, and its risk (`_risk`) where this one has
   * none, until the risk writer reads the item again after the batch. Only two items of the same kind are folded: a bill is never folded
   * into a deal. Each fold stands on its own: one that fails is logged, both items stay as they were, and the rest of the batch goes on.
   * Returns whether it was folded.
   *
   * TWO PEOPLE'S ITEMS ARE FOLDED ONLY WHERE EACH MAY READ THE OTHER'S RECORDS (fix plan before round 8, the fold guard). A fold puts
   * both items' details, stages and proof on one item, which each owner then reads as theirs. On a check-in where people are not named
   * to each other (an evaluation, a cohort, or the lead's switch), that would hand one person the other's record, so the two stay apart.
   * This only ever narrows what is folded; it never shows anybody more.
   */
  private async foldInto(kept: any, otherId: string, already: any[], ground?: any): Promise<boolean> {
    const other = already.find((a) => a.id === otherId);
    if (!other || other.id === kept.id) return false;
    if (wasPlanned(other.fields)) {
      this.logger.log(`Item ${other.id} was not folded into ${kept.id}: it is a milestone of the contract.`);
      return false;
    }
    if (String(other.kind ?? '') !== String(kept.kind ?? '')) {
      this.logger.log(`Item ${other.id} was not folded into ${kept.id}: one is a ${other.kind} and the other a ${kept.kind}.`);
      return false;
    }
    if (!theyMayReadEachOther(ground, kept.ownerParticipantId ?? null, other.ownerParticipantId ?? null)) {
      this.logger.log(`Item ${other.id} was not folded into ${kept.id}: their owners may not read each other's records.`);
      return false;
    }
    const db = this.prisma as any;
    try {
      const stages = [...theStagesKept(other.fields), ...theStagesKept(kept.fields)]
        .sort((a, b) => new Date(a.on).getTime() - new Date(b.on).getTime())
        .filter((s, i, all) => i === 0 || String(s.stage).trim().toLowerCase() !== String(all[i - 1].stage).trim().toLowerCase());
      /* This item's own fields stand, its risk among them; otherwise the other's come across as they are. The risk writer, the one writer of
         a risk, reads the folded item again after the batch (one-source audit, R5). */
      const fields: Record<string, unknown> = overWhatTheLeadSet(kept.fields, { ...((other.fields as any) ?? {}), ...((kept.fields as any) ?? {}) });
      if (stages.length) fields[STAGES_KEPT] = stages;
      fields[DETAILS_FROM] = theSourcesTogether(other.fields, kept.fields);
      /* Where nothing was said of the kept one yet, it stands where the other stood, on the words the other came from. */
      const taken = { ...(!kept.stage && other.stage ? { stage: other.stage } : {}), ...(!kept.sourceEntryId && other.sourceEntryId ? { sourceEntryId: other.sourceEntryId } : {}) };
      /* The three writes go together where the client can, so a fold is whole or not done at all. */
      const writes = [
        db.workItem.update({ where: { id: kept.id }, data: { fields, ...taken, ...(!kept.ownerParticipantId && other.ownerParticipantId ? { ownerParticipantId: other.ownerParticipantId } : {}) } }),
        db.workItem.update({ where: { id: other.id }, data: { mergedIntoId: kept.id } }),
        ...(db.itemEvidence?.updateMany ? [db.itemEvidence.updateMany({ where: { workItemId: other.id }, data: { workItemId: kept.id } })] : []),
      ];
      if (typeof db.$transaction === 'function') await db.$transaction(writes);
      else for (const w of writes) await w;
      Object.assign(kept, taken, { fields });
      if (!kept.ownerParticipantId && other.ownerParticipantId) kept.ownerParticipantId = other.ownerParticipantId;
      already.splice(already.indexOf(other), 1);
      this.logger.log(`Item ${other.id} was folded into ${kept.id}: the reading showed they are one thing.`);
      return true;
    } catch (err: any) {
      this.logger.warn(`Folding item ${other.id} into ${kept.id} failed, and both are kept as they were: ${err?.message}`);
      return false;
    }
  }

  /**
   * WHAT A DEAL'S OWNER SAID OF IT, FILED ON THE DEAL (Hafsah's quality pass, 18 October; what-the-owner-said-of-each-deal). After
   * the model's read of a sales check-in, the owner's own turns are read in order, with no model, and what they plainly say of each
   * of their deals is kept: a quote and its amount (and the stage Quoted, never a stage back), the units wanted, the customer's yes
   * to a quote, who decides, the person at the customer, the day a deposit is paid. Also run over the check-ins already on record
   * by scripts/what-the-owner-said-of-each-deal.ts. Returns how many deals it changed.
   */
  async fileWhatTheOwnerSaid(groundId: string, checkInId: string, sessionNumber: number | null, keptAt: Date = new Date()): Promise<number> {
    try {
      const ground = await this.prisma.ground.findUnique({
        where: { id: groundId },
        select: { kindOfWork: true, workStages: true, participants: { select: { id: true, user: { select: { firstName: true } } } } } as any,
      }) as any;
      if (!isASalesKind(oneOfTheKinds(ground?.kindOfWork))) return 0;
      const checkIn = await (this.prisma as any).checkIn.findUnique({ where: { id: checkInId }, select: { participantId: true } });
      if (!checkIn?.participantId) return 0;
      const deals = ((await (this.prisma as any).workItem.findMany({ where: { groundId, kind: 'deal', ownerParticipantId: checkIn.participantId }, select: { id: true, name: true, stage: true, fields: true } })) ?? []) as any[];
      if (!deals.length) return 0;
      const turns = ((await (this.prisma as any).conversationTurn.findMany({ where: { checkInId }, orderBy: { createdAt: 'asc' }, select: { role: true, content: true, createdAt: true } })) ?? []) as any[];
      const ourNames = ((ground?.participants ?? []) as any[]).map((p) => String(p.user?.firstName ?? '')).filter(Boolean);
      const said = whatTheOwnerSaidOfEachDeal(deals.map((d) => ({ id: d.id, name: d.name, stage: d.stage ?? null, fields: d.fields ?? null })), turns, ourNames);
      const saidIn = { checkInId, sessionNumber, on: keptAt };
      for (const [id, w] of said) {
        const d = deals.find((x) => x.id === id);
        /* What the reading put at Lost stays there: these words move only a deal that is open. */
        const moved = w.stage && !isLost(d.stage) && !anEarlierStage(w.stage, d.stage, ground?.workStages) ? w.stage : null;
        /* The customer's no, said of it without its name, is kept on it unseen, for the board's lost deals (a-deal-that-was-dropped). */
        const dropped = w.dropped && !(d.fields as any)?._dropped ? { _dropped: w.dropped } : {};
        const after = withTheStageKept(withTheirSources({ ...((d.fields as any) ?? {}), ...w.set, ...dropped }, w.set, theirWord(checkIn.participantId, keptAt)), moved, keptAt, 'check-in', { stage: d.stage ?? null, since: null });
        await (this.prisma as any).workItem.update({ where: { id }, data: { ...(moved ? { stage: whereItStands(after) ?? moved } : {}), fields: withTheCriteriaSaid(d.fields as any, after, saidIn) } });
      }
      return said.size;
    } catch (err: any) {
      this.logger.warn(`Filing what the owner said of each deal for check-in ${checkInId} failed: ${err?.message}`);
      return 0;
    }
  }

  /**
   * A CUSTOMER'S BUYING DATE IS FILED ON THEIR DEAL (Hafsah's point 6, 17 October). "Rose said she will buy the two units at the
   * end of the month, on October 30th." names no customer, only Rose, the Mama Mboga Mart deal's contact. Each line by a deal's
   * owner that is about the deal (its name or its contact) and says when the customer will buy files that day on the deal as its
   * "Buying date": the customer's, never the rep's own commitment. The latest said wins. Nothing else on the deal changes. Also
   * run over a check-in's lines already on record by scripts/the-buying-dates-said.ts.
   */
  async fileTheBuyingDatesSaid(groundId: string, lines: { text: string; participantId: string | null; createdAt: Date | string }[], saidIn?: { checkInId: string | null; sessionNumber: number | null; on: Date }): Promise<number> {
    try {
      const deals = (await (this.prisma as any).workItem.findMany({ where: { groundId, kind: 'deal' }, select: { id: true, name: true, fields: true, ownerParticipantId: true } })) as any[];
      let filed = 0;
      for (const d of deals) {
        const day = theBuyingDateTheySaid({ name: d.name, ownerParticipantId: d.ownerParticipantId, fields: d.fields as any }, lines);
        if (!day || (d.fields as any)?.[BUYING_DATE] === day) continue;
        const after = withTheirSources({ ...((d.fields as any) ?? {}), [BUYING_DATE]: day }, { [BUYING_DATE]: day }, theirWord(d.ownerParticipantId, saidIn?.on ?? new Date()));
        await (this.prisma as any).workItem.update({ where: { id: d.id }, data: { fields: saidIn ? withTheCriteriaSaid(d.fields as any, after, saidIn) : after } });
        filed += 1;
      }
      return filed;
    } catch (err: any) {
      this.logger.warn(`Filing the buying dates said on ${groundId} failed: ${err?.message}`);
      return 0;
    }
  }

  /**
   * THE LEAD'S ANSWER ON A PRICE RANGE, FROM HER OWN CHECK-IN (Drop Access run 1, A6; a-deals-four-criteria, theRangeAnswerSaid).
   * Grace said on day 10 "I decided that Tuskys Westgate's budget range counts, so Mercy's quote is fine." Kept exactly as her Yes
   * or No on the board keeps it (BoardService.answerThePriceRange): one line in how we work, read by everybody, in the same words,
   * written once. Only her own lines are read, only on a sales check-in, and never where an answer is on record already. Also run
   * over the lines already on record by scripts/the-leads-range-answer-said.ts. Returns whether it wrote the line.
   */
  async fileTheLeadsRangeAnswer(groundId: string): Promise<boolean> {
    try {
      const ground = await this.prisma.ground.findUnique({
        where: { id: groundId },
        select: { kindOfWork: true, initiatorId: true, organizationId: true, participants: { select: { id: true, userId: true, partyType: true } } } as any,
      }) as any;
      if (!isASalesKind(oneOfTheKinds(ground?.kindOfWork)) || !ground?.initiatorId) return false;
      /* A line everybody reads in how we work, so only with Release 1's sales board on, where the question itself is asked. */
      if (!(await theReleaseOneSalesBoardIsOn(this.prisma, ground.organizationId))) return false;
      if (await thePriceRangeAnswer(this.prisma, groundId)) return false;
      const leads = ((ground.participants ?? []) as any[]).filter((p) => p.userId === ground.initiatorId || p.partyType === 'INITIATOR').map((p) => p.id);
      if (!leads.length) return false;
      const theirs = (await this.prisma.recordEntry.findMany({
        where: { participantId: { in: leads }, disputedAt: null },
        select: { text: true, createdAt: true },
      })) as any[];
      const answer = theLeadsRangeAnswerIn(theirs.map((l) => ({ text: cleanText(String(l.text ?? '')), createdAt: l.createdAt })));
      if (!answer) return false;
      await (this.prisma as any).groundContextItem.create({
        data: { groundId, kind: 'WAY_OF_WORKING', text: theAnswerAsALine(THE_RANGE_QUESTION, answer === 'yes'), audience: 'EVERYONE', source: 'CHECK_IN', authorUserId: ground.initiatorId },
      });
      this.logger.log(`Kept the lead's answer on a price range from her check-in on ${groundId}.`);
      return true;
    } catch (err: any) {
      this.logger.warn(`Keeping the lead's answer on a price range for ${groundId} failed: ${err?.message}`);
      return false;
    }
  }

  /**
   * A SALES AIM IS COUNTED FROM THE DEALS ON RECORD (Hafsah's answers of 17 October; a-sales-aim-is-counted-from-the-deals).
   * The deals, bills or items are counted when a target is read (theTargetsNow), so nothing is copied onto the target here: a copy
   * was a second figure, and it stayed behind when a target stopped being counted from its items (D2U2's overtime read 0 beside the
   * 730 people gave, fix plan 15, U1). When a round has closed, that round's snapshot, which was taken before, is brought up to them.
   * Returns the ids it counted, so the read of numbers from what was said leaves them alone.
   */
  async countTheAimsFromTheDeals(groundId: string, sessionNumber: number | null, now: Date = new Date()): Promise<Set<string>> {
    const counted = new Set<string>();
    /* Which items each aim counts, read before they are counted (an-aim-counted-from-its-items.ts, U5 and U6). */
    await this.readWhichItemsEachAimCounts(groundId);
    try {
      const { objectives, counts } = await this.theAimsCountedNowOn(groundId, now);
      for (const o of objectives) {
        const c = counts.get(o.id);
        if (!c) continue;
        counted.add(o.id);
        if (sessionNumber != null && (c as any).counts !== 'items') {
          await (this.prisma as any).groundObjectiveSnapshot?.updateMany?.({
            where: { groundId, objectiveId: o.id, sessionNumber },
            data: { count: Math.round(c.count) },
          })?.catch?.(() => undefined);
        }
      }
      /*
       * A ROUND'S COUNT COMES FROM THE SAME READING AS TODAY'S (fix plan 10, M2: D-03-R10-01). R9-03's round 1 kept a snapshot of 8, copied
       * while its four finished blocks were read twice; the re-read set the count to 0 and left the 8, and the card said "0 now, down from 8",
       * which nobody said. Every closed round of an aim its items count is counted again, from the items as they stood when it closed.
       */
      const fromTheItems = objectives.filter((o) => (counts.get(o.id) as any)?.counts === 'items');
      const rounds = fromTheItems.length ? (((await Promise.resolve((this.prisma as any).roundCompletion?.findMany?.({ where: { groundId }, select: { sessionNumber: true, completedAt: true } })).catch(() => [])) ?? []) as any[]) : [];
      for (const r of rounds) {
        const then = (await this.theAimsCountedNowOn(groundId, new Date(r.completedAt), true)).counts;
        for (const o of fromTheItems) {
          await (this.prisma as any).groundObjectiveSnapshot?.updateMany?.({
            where: { groundId, objectiveId: o.id, sessionNumber: r.sessionNumber },
            data: { count: Math.round(then.get(o.id)?.count ?? 0) },
          })?.catch?.(() => undefined);
        }
      }
    } catch (err: any) {
      this.logger.warn(`Counting the aims from the deals for ${groundId} failed: ${err?.message}`);
    }
    return counted;
  }

  /** The aims and what the items, bills or deals on record count for each now: the one counter every page reads (an-aim-is-counted-now.ts). No model. */
  private async theAimsCountedNowOn(groundId: string, now: Date = new Date(), asOf = false): Promise<{ objectives: any[]; counts: Map<string, { count: number }> }> {
    const ground = await this.prisma.ground.findUnique({
      where: { id: groundId },
      select: { kindOfWork: true, workStages: true, organizationId: true, objectives: { select: { id: true, name: true, ownerParticipantId: true, target: true, direction: true, unit: true } } } as any,
    }) as any;
    const objectives = (ground?.objectives ?? []) as any[];
    if (!objectives.length) return { objectives, counts: new Map() };
    const counts = await theAimsCountedNow(this.prisma as any, { id: groundId, organizationId: ground.organizationId, kindOfWork: ground.kindOfWork, workStages: ground.workStages }, objectives, now, { asOf });
    return { objectives, counts };
  }

  /** The ids of the aims the records count, read as they stand, so a figure said is never landed on one of them (D-360W). */
  private async theAimsCountedFromTheRecords(groundId: string): Promise<Set<string>> {
    return new Set((await this.theAimsCountedNowOn(groundId).catch(() => ({ counts: new Map() }))).counts.keys());
  }

  /**
   * WHAT WAS SAID OF EACH PROMISE STILL OPEN, SINCE IT WAS MADE (what-was-said-of-a-promise.ts; Msingi U7). Read by the model over the
   * check-in's lines said after the earliest open promise, by anybody; the latest line that says where each stands is kept on the promise
   * (`saidSinceEntryId`). It settles nothing. Asks no model where nothing is open or nothing was said since. Best effort.
   */
  async readWhatWasSaidOfThePromises(groundId: string): Promise<number> {
    try {
      const db = this.prisma as any;
      if (!db.groundCommitment?.findMany) return 0;
      const promises = ((await db.groundCommitment.findMany({ where: { groundId, status: 'UNKNOWN', participantId: { not: null } }, select: { id: true, participantId: true, text: true, action: true, createdAt: true, saidSinceEntryId: true }, orderBy: { createdAt: 'asc' }, take: 30 }).catch(() => [])) ?? []) as any[];
      if (!promises.length) return 0;
      const since = new Date(promises[0].createdAt);
      /* The lines that stand (a replaced or taken-back line is not what anybody says now), the newest, and every line already kept on a
         promise, so the reading judges each kept line again and a line about something else never stays because it fell outside what it was
         shown (retest 23, D-02-R22-05: Musa's insurance line stayed on Achieng's promise to attach Powerline's explanation). */
      const kept = promises.map((p) => p.saidSinceEntryId).filter(Boolean) as string[];
      const read = { select: { id: true, participantId: true, text: true, createdAt: true, standing: true, summary: true, checkInId: true } };
      const [newest, keptRows] = await Promise.all([
        db.recordEntry.findMany({ where: { disputedAt: null, ...theLinesThisReaderMayRead(THE_LEAD), participant: { groundId }, createdAt: { gt: since } }, ...read, orderBy: { createdAt: 'desc' }, take: 60 }).catch(() => []),
        kept.length ? db.recordEntry.findMany({ where: { id: { in: kept }, disputedAt: null, ...theLinesThisReaderMayRead(THE_LEAD), participant: { groundId } }, ...read }).catch(() => []) : [],
      ]);
      const rows = [...((newest ?? []) as any[]), ...((keptRows ?? []) as any[]).filter((k) => !((newest ?? []) as any[]).some((n) => n.id === k.id))]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      /* Each with the question it answered and its one reading, as the items' reader is given it (2 January 2027): Mei's "The calendar page opens
         in two seconds now" answered "Did you get to load one month at a time?", and read bare it was about no promise of hers. */
      const turns: any[] = rows.length ? (((await db.conversationTurn?.findMany?.({ where: { checkInId: { in: [...new Set(rows.map((l) => l.checkInId).filter(Boolean))] } }, orderBy: { createdAt: 'asc' }, select: { checkInId: true, role: true, content: true } })?.catch?.(() => [])) ?? []) as any[]) : [];
      const short = (t: unknown) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(-300);
      const lines = rows.filter((l) => l.standing !== 'cannot be true').map((l) => ({
        id: String(l.id), participantId: l.participantId ?? null, text: cleanText(l.text), createdAt: l.createdAt,
        answers: short(theQuestionBefore(turns.filter((t) => t.checkInId === l.checkInId), String(l.text ?? ''))) || null, means: short(cleanText(l.summary ?? '')) || null,
      })).filter((l) => l.text).reverse();
      if (!lines.length) return 0;
      const people = ((await db.groundParticipant?.findMany?.({ where: { groundId }, select: { id: true, nameGiven: true, user: { select: { firstName: true, lastName: true } } } }).catch(() => [])) ?? []) as any[];
      const nameOf = (pid: string | null) => { const p = people.find((x) => x.id === pid); return [p?.user?.firstName, p?.user?.lastName].filter(Boolean).join(' ').trim() || String(p?.nameGiven ?? '').trim() || 'Somebody'; };
      const asked = promises.map((p) => ({ id: String(p.id), participantId: p.participantId, text: cleanText(p.text), createdAt: p.createdAt, means: p.action ?? null }));
      const answer = await this.anthropic.extract<any>(WHAT_WAS_SAID_OF_A_PROMISE_PROMPT, [{ role: 'user', content: theQuestionAboutWhatWasSaid(asked, lines, nameOf) }], WHAT_WAS_SAID_OF_A_PROMISE_SCHEMA);
      /* A read that gave no answer changes nothing. */
      if (!Array.isArray(answer?.said)) return 0;
      let changed = 0;
      const said = onlyALineSaidSince(answer, asked, lines);
      for (const p of promises) {
        /* The reading owns the line kept on a promise: it was shown every kept line, so one it no longer reads as about this promise comes off
           (retest 22, D-02-R22-05: Musa's insurance line was kept on Achieng's "I'll attach it on Monday", Powerline's explanation). */
        const lineId = said.get(String(p.id)) ?? null;
        if ((p.saidSinceEntryId ?? null) === lineId) continue;
        await db.groundCommitment.update({ where: { id: p.id }, data: { saidSinceEntryId: lineId } }).catch(() => undefined);
        changed += 1;
      }
      if (changed) this.logger.log(`Read what was said since of ${changed} promise(s), for ground ${groundId}.`);
      return changed;
    } catch (err: any) {
      this.logger.warn(`Reading what was said of the promises for ${groundId} failed: ${err?.message}`);
      return 0;
    }
  }

  /**
   * WHICH ITEMS ON RECORD EACH AIM COUNTS, AND WHO THE LEAD GAVE EACH ONE TO AT SETUP (an-aim-counted-from-its-items.ts; Msingi U5 and
   * U6). Read by the model, only on a check-in that is not a sales or a collections one, only where it has a numbered aim, and only for
   * items not yet read against today's aims, so an item is read once. What it reads is kept on the item (`_aim`); the count is made
   * from the items' own stages and proof every time it is asked for, so an item that moves moves the aim. Best effort.
   */
  async readWhichItemsEachAimCounts(groundId: string): Promise<number> {
    try {
      const db = this.prisma as any;
      const ground = await db.ground.findUnique({
        where: { id: groundId },
        select: {
          kindOfWork: true,
          objectives: { where: { isADecisionAboutAPerson: false }, select: { id: true, name: true, target: true, ownerParticipantId: true, direction: true, unit: true } },
          participants: { where: { leftAt: null }, select: { id: true, partyType: true, nameGiven: true, roleAsDescribed: true, remitAsGiven: true, user: { select: { firstName: true, lastName: true } } } },
        },
      });
      if (!ground || isASalesKind(ground.kindOfWork)) return 0;
      const targets = ((ground.objectives ?? []) as any[]).filter(aTargetItemsCanCount).map((t) => ({ id: String(t.id), name: String(t.name ?? ''), target: t.target as number, ownerParticipantId: t.ownerParticipantId ?? null, unit: t.unit ?? null }));
      if (!targets.length) return 0;
      /* A planned item is its own goal, so it is counted toward no other. */
      const items = (((await db.workItem.findMany({ where: { groundId, kind: { notIn: KINDS_THAT_ARE_NOT_WORK } }, select: { id: true, name: true, stage: true, fields: true, ownerParticipantId: true } }).catch(() => [])) ?? []) as any[]).filter((i) => !whatPlannedItIs(i.fields));
      const ids = targets.map((t) => t.id).sort();
      /* Read against today's targets, and, where it counts toward one, with the name the lead's setup gives it (read again once where it has none). */
      const readAgainstToday = (i: any) => { const a = theAimOnAnItem(i.fields) as any; return !!a && Array.isArray(a.of) && ids.every((x) => a.of.includes(x)) && (!a.objectiveId || 'called' in a); };
      if (!items.length || items.every(readAgainstToday)) return 0;
      const people = ((ground.participants ?? []) as any[]).filter((p) => p.partyType !== 'INITIATOR').map((p) => ({
        id: String(p.id),
        name: [p.user?.firstName, p.user?.lastName].filter(Boolean).join(' ').trim() || String(p.nameGiven ?? '').trim() || 'Somebody',
        work: [p.roleAsDescribed, p.remitAsGiven].map((x) => String(x ?? '').trim()).filter(Boolean).join('. ') || null,
      }));
      const asked = items.map((i) => ({ id: String(i.id), name: String(i.name ?? ''), stage: i.stage ?? null }));
      const answer = await this.anthropic.extract<any>(WHICH_ITEMS_AN_AIM_COUNTS_PROMPT, [{ role: 'user', content: theQuestionAboutWhichItems(targets, asked, people) }], WHICH_ITEMS_AN_AIM_COUNTS_SCHEMA);
      const read = onlyWhatIsOnRecord(answer, targets, asked, people);
      let kept = 0;
      for (const i of items) {
        const a = read.get(String(i.id));
        if (!a) continue;
        await keepOnTheItem(db, i.id, AIM_KEPT, { ...a, of: ids }, i.fields).catch(() => undefined);
        kept += 1;
      }
      if (kept) this.logger.log(`Read which aim ${kept} item(s) count toward, for ground ${groundId}.`);
      return kept;
    } catch (err: any) {
      this.logger.warn(`Reading which items each aim counts for ${groundId} failed: ${err?.message}`);
      return 0;
    }
  }

  @OnEvent(GroundworkEvents.ROUND_COMPLETED)
  async onRoundCompleted(e: Pick<RoundCompletedEvent, 'groundId' | 'sessionNumber'>) {
    await this.readWhatTheRoomIsAbout(e);
    /* An aim the deals count is counted from them, never read off what was said (Hafsah's answer of 17 October). */
    const fromTheDeals = await this.countTheAimsFromTheDeals(e.groundId, e.sessionNumber);
    await this.readTheNumbersOffTheRecord(e, fromTheDeals);
  }

  /**
   * THE NUMBERS ON THE RECORD AGAINST EACH TARGET, read when a round closes and when a check-in's lines are written in a round still open
   * (D-360W). Achieng said "About 1,150 dollars" in her own second check-in on D2U2 Kitengela yard; it was on the record, but this was read only
   * when a round closed, and her people had not answered, so "Yard overtime a week" stayed at 0 and the headline said nothing was reported.
   */
  private async readTheNumbersOffTheRecord(e: Pick<RoundCompletedEvent, 'groundId' | 'sessionNumber'>, fromTheDeals: Set<string>) {
    try {
      const onRecord = (await this.prisma.groundObjective.findMany({
        where: { groundId: e.groundId },
        select: { id: true, name: true, target: true, count: true, prevCount: true, ownerParticipantId: true, suggestedCount: true, suggestedSaid: true, suggestedAtSession: true, updatedAt: true },
      })).filter((t) => !fromTheDeals.has(t.id));
      if (!onRecord.length) return;

      /*
       * WHAT PEOPLE HAVE SAID SO FAR, oldest first, and only the kinds that can carry a number somebody reached. A count is where
       * things stand now, so it is read from the whole record to this round, never this round alone (Msingi round 3, U17: three
       * depots said live, one a week, and the board read "0 of 4" because no one round held a 3).
       * PROGRESS is the type this read wanted and did not have until today - a thing that happened,
       * which is what a count is. COMMITMENT stays because a commitment reported as done landed
       * there for as long as there was nowhere else for it to go.
       */
      const said = await this.prisma.recordEntry.findMany({
        where: {
          disputedAt: null,
          participant: { groundId: e.groundId },
          /* The whole record as it stands now, whichever round is being read: read only to this round, a check-in read again later (a data
             step re-reading Achieng's check-in 4) landed her 1,080 dollars of that day over the 730 she gave after it (fix plan 16, V1). */
          /* Each person's current word: a line a later word of theirs replaced is never where a target stands (fix plan 15, U1). */
          ...theLinesThisReaderMayRead(THE_LEAD),
          /* And WORRY and TENSION: "arrears are at 14%, it's the market" is a worry, and it is also where the
             number is (run 11, 22 Sep 2026, a board reading "0 so far" beside it). The prompt's own rule -
             only where a line reports the value - is what keeps a worry with no figure out. */
          type: { in: ['PROGRESS', 'COMMITMENT', 'SUCCESS_DEFINITION', 'WORRY', 'TENSION'] as any },
        },
        orderBy: { createdAt: 'asc' },
        select: { text: true, type: true, createdAt: true, checkInId: true, participantId: true, checkIn: { select: { sessionNumber: true } }, participant: { select: { partyType: true, nameGiven: true, user: { select: { firstName: true, lastName: true } } } }, recallBased: true, anchoredDocumentId: true, anchoredOrigin: true, anchoredPassage: true, aboutParticipantId: true, standing: true },
      }).then((rows: any[]) => inTheOrderSaid(this.prisma, rows.filter((r) => r.standing !== 'cannot be true')));
      if (!said.length) return;

      /*
       * THE MARKERS COME OFF BEFORE ANYBODY READS THIS - the model, and then the lead.
       *
       * Extraction stores its verifiability marker inside the text column, so every line here
       * arrives as "[VERIFIABILITY:HIGH] All forty migrated by Friday." Fed to the model it is
       * noise in front of every sentence; carried into `suggestedSaid` it is our internal marker
       * printed on the board under "The record shows 40 for this". Caught on a gate run, and it is
       * the fifth time this session that something internal has reached a page by riding inside a
       * text column. `cleanText` is the one that knows how to take it off.
       */
      /* With the kind of line, so a line saying what success looks like is never read as where things stand (request 109 a). */
      const lines = said.map((s: any) => ({ text: cleanText(s.text), who: s.participantId ?? null, saidByTheLead: s.participant?.partyType === 'INITIATOR', kind: s.type ?? null, proven: howMuchIsProven(s), at: s.saidAt }));
      /*
       * WHEN EACH COUNT WAS SET (fix plan 15, U1). A count read off the record (it carries the round it was read at) was set when its line
       * was said, and the latest line about a target is where it stands; a count the lead typed was set when she typed it. The row's
       * updatedAt moved with every write, so once a re-read landed Achieng's first word (6 hours of reefer downtime, 14 January) at 14:32 on
       * 17 January, her 4 hours of 16 January was older than the row and never landed. A read count whose line is not kept beside it (she
       * said it about Wairimu) or no longer stands holds back no later line.
       */
      const targets = onRecord.map((t) => ({
        ...t,
        setAt: t.suggestedAtSession != null ? ((t.suggestedSaid ? theLineWasSaid(t.suggestedSaid, lines)?.at : null) ?? new Date(0)) : t.updatedAt,
      }));
      const names = new Map<string, string | null>(said.map((s: any) => [String(s.participantId), [s.participant?.user?.firstName, s.participant?.user?.lastName].filter(Boolean).join(' ').trim() || s.participant?.nameGiven || null]));
      const answer = await this.anthropic.extract<{ numbers: AReadNumber[] }>(
        WHAT_THE_RECORD_SAYS_PROMPT,
        [{ role: 'user', content: theQuestion(targets, lines, (id) => names.get(id) ?? null) }],
        WHAT_THE_RECORD_SAYS_SCHEMA,
      );

      /* Oldest line first, so where two reads land on one target the newest word is the one that stays (D-02-R1-05). */
      const when = (n: AReadNumber) => new Date(theLineWasSaid(n.said, lines)?.at ?? 0).getTime();
      const worth = oneNumberLandsOnce(onlyWhatIsWorthOffering(answer?.numbers ?? [], targets, lines), targets).sort((a, b) => when(a) - when(b));
      /*
       * WHAT EACH PERSON SAID THEY HAD REACHED, FROM THE SAME READ (fix round 27, AA: D-03-R27-01). The read says which target a line is about
       * and the figure in it; a person's own word is offered, not counted (Hafsah, 12 October), and is kept, one per person per target, as the
       * tie the account reads beside the target. Oldest first, so the latest word stays. A second model read of its own kept a stale figure.
       */
      const bySpeaker = new Map<string, AReadNumber[]>();
      for (const n of answer?.numbers ?? []) {
        const l = theLineWasSaid(n.said, lines);
        if (l?.who && !l.saidByTheLead) bySpeaker.set(l.who, [...(bySpeaker.get(l.who) ?? []), n]);
      }
      for (const [who, theirs] of bySpeaker) {
        for (const n of onlyWhatIsWorthOffering(theirs, targets, lines).sort((a, b) => when(a) - when(b))) {
          const line = theLineWasSaid(n.said, lines);
          await (this.prisma as any).groundObjectiveSaid?.upsert?.({
            where: { objectiveId_participantId: { objectiveId: n.objectiveId, participantId: who } },
            create: { groundId: e.groundId, objectiveId: n.objectiveId, participantId: who, count: n.count, said: line?.text ?? cleanText(n.said), sessionNumber: e.sessionNumber },
            update: { count: n.count, said: line?.text ?? cleanText(n.said), sessionNumber: e.sessionNumber },
          })?.catch?.(() => undefined);
        }
      }
      let landed = 0;
      for (const n of worth) {
        const target = targets.find((t) => t.id === n.objectiveId)!;
        if (whatToDoWithTheRead(n, target, lines) === 'land') {
          landed += 1;
          /* A count proof backs lands as the number the proof holds (three codes, three sales). */
          const proves = theNumberItProves(n, theLinesItRestsOn(n, lines));
          if (proves !== null) n.count = proves;
          /* The words it came from are kept beside the figure, unless the lead said them about somebody: those stay hers and theirs. */
          const from = said.find((l: any) => cleanText(l.text) === cleanText(n.said));
          await this.prisma.groundObjective.update({
            where: { id: n.objectiveId },
            data: { count: n.count, suggestedCount: null, suggestedSaid: from?.aboutParticipantId ? null : cleanText(n.said), suggestedAtSession: e.sessionNumber },
          }).catch(() => undefined);
          /*
           * AND THE ROUND'S OWN SNAPSHOT, which was taken when the round closed, before this number was
           * read off it. Left as it was, session 2 of re-d (sales) had a snapshot of 0 beside a count of
           * 31 million naira, and the Movement tile said "No target moved this session." while Since the
           * last round said it had. The number said in this round is where this round closed.
           */
          if (from?.checkIn?.sessionNumber === e.sessionNumber) await (this.prisma as any).groundObjectiveSnapshot?.updateMany?.({
            where: { groundId: e.groundId, objectiveId: n.objectiveId, sessionNumber: e.sessionNumber },
            data: { count: n.count },
          })?.catch?.(() => undefined);
        }
        /* Nothing else is kept: the model's own suggested count is not a source of a figure (batch 2, group 2; staging S1). A figure is
           what a person gave for themselves, or the lead gave for them, landed above with the session it was said in. */
      }
      if (worth.length) {
        this.logger.log(`Read ${worth.length} number(s) off the record for ground ${e.groundId} round ${e.sessionNumber}; ${landed} landed as the lead's own count.`);
      }
      /* The report and Today were written from the counts before these landed: the record changed (D-02-R4-01). */
      if (landed) void theRecordChanged(e.groundId, null, { derived: true });
    } catch (err: any) {
      this.logger.warn(`Reading the numbers off the record for ${e.groundId} failed: ${err?.message}`);
    }
  }

  /**
   * WHAT THE ROOM IS ABOUT, READ ONCE A ROUND.
   *
   * Everything anybody has said they are trying to do, everywhere they said they are doing it, and
   * everything they said it about. Read across the WHOLE ground, not one round: an aim somebody
   * stated in round one is still their aim in round four, and a board that dropped it every week
   * would tell a convener the room had changed its mind when nobody had.
   *
   * BEST EFFORT. If this fails the board shows the rest of itself and says this part has not been
   * read yet.
   */
  private async readWhatTheRoomIsAbout(e: Pick<RoundCompletedEvent, 'groundId' | 'sessionNumber'>) {
    try {
      const said = await this.prisma.recordEntry.findMany({
        where: {
          disputedAt: null,
          participant: { groundId: e.groundId },
          type: { in: ['SUCCESS_DEFINITION', 'INTENT', 'WORRY', 'ASK'] as any },
        },
        select: {
          text: true,
          aboutParticipantId: true, standing: true, replacedAt: true,
          participant: { select: { id: true } },
        },
      });
      /* What the room is about is the team's picture: no line the lead said about one of them (who-may-read-a-line.ts). */
      const lines = said
        .filter((s: any) => mayReadTheLine(s, EVERYBODY))
        .map((s: any) => ({
          text: cleanText(s.text),
          /* A LABEL, NEVER THEIR NAME AND NEVER THE LEAD'S DESCRIPTION OF THEM (decision 110, P9; request 36): an opaque one made from the person's
             row id, so it does not move when somebody's role or name is changed. A model answer keyed on anything else cannot be matched back,
             and `onlyWhatHolds` drops every row it cannot match. */
          who: s.participant?.id ? theRoomsLabelFor(s.participant.id) : '',
        }))
        .filter((s: { text: string; who: string }) => s.text && s.who);
      if (lines.length < 2) return;

      const answer = await this.anthropic.extract<Partial<WhatTheRoomIsAbout>>(
        WHAT_THE_ROOM_IS_ABOUT_PROMPT,
        [{ role: 'user', content: theLines(lines) }],
        WHAT_THE_ROOM_IS_ABOUT_SCHEMA,
      );
      const held = onlyWhatHolds(answer ?? null, new Set(lines.map((l: { who: string }) => l.who)));
      if (!held.aims.length && !held.places.length && !held.things.length) return;

      await this.prisma.ground.update({
        where: { id: e.groundId },
        data: { whatTheRoomIsAbout: held as any, whatTheRoomIsAboutSession: e.sessionNumber },
      }).catch(() => undefined);
      this.logger.log(
        `Read ${held.aims.length} aim(s), ${held.places.length} place(s) and ${held.things.length} thing(s) for ground ${e.groundId}.`,
      );
    } catch (err: any) {
      this.logger.warn(`Reading what the room is about for ${e.groundId} failed: ${err?.message}`);
    }
  }
}

/**
 * WHETHER TWO OWNERS MAY EACH READ THE OTHER'S RECORDS (the fold guard). Nobody's item, or one person's two items, always may. Two
 * people may only where the check-in names each of them to the other (peersAreNamedOn, the one rule). Without the check-in to ask, no.
 */
export function theyMayReadEachOther(ground: any, a: string | null, b: string | null): boolean {
  if (!a || !b || a === b) return true;
  if (!ground) return false;
  return peersAreNamedOn(ground, { participantId: a }) && peersAreNamedOn(ground, { participantId: b });
}

/** Whether `next` comes before `now` in the check-in's stages (the lead's own, or THE_DEAL_STAGES). */
function anEarlierStage(next: string | null | undefined, now: string | null | undefined, leadsStages: unknown): boolean {
  const own = Array.isArray(leadsStages) ? (leadsStages as unknown[]).filter((x): x is string => typeof x === 'string' && !!x.trim()) : [];
  const order = own.length ? own : [...THE_DEAL_STAGES];
  const at = (s: string | null | undefined) => order.findIndex((x) => x.trim().toLowerCase() === String(s ?? '').trim().toLowerCase());
  const a = at(next);
  const b = at(now);
  return a >= 0 && b >= 0 && a < b;
}

