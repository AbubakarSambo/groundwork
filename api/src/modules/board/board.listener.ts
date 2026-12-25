import { theOrganisationsZone, theDayZone } from '../../common/the-organisations-own-day';
import { theDayOf } from './the-collections-board';
import { mayReadTheLine, EVERYBODY } from '../conversation/who-may-read-a-line';
import { peersAreNamedOn } from '../reports/peers-are-named';
import { fileProofThatWasFiledOnNothing } from '../documents/proof-filed-on-its-item';
import { Injectable, Logger } from '@nestjs/common';
import { aMilestoneAcceptedIsAnInvoiceToRaise } from './release-5-projects';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';
import { cleanText } from '../reports/what-the-record-actually-holds';
import { AnthropicService } from '../conversation/anthropic.service';
import { GroundworkEvents, type RoundCompletedEvent, type CheckInCompletedEvent, type KindOfWorkReadEvent, type AssessmentReadyEvent } from '../../common/events';
import { theReleaseOneSalesBoardIsOn } from './release-one-sales-board';
import { theBuyingDateTheySaid, BUYING_DATE } from './a-deals-value-and-buying-date';
import { withTheCriteriaSaid, thePriceRangeAnswer, theLeadsRangeAnswerIn, THE_RANGE_QUESTION } from './a-deals-four-criteria';
import { theAnswerAsALine } from './what-needs-you-and-what-to-do';
import { theBackingDocuments, theDocumentBehind } from './a-deals-proof-is-about-that-deal';
import { oneOfTheKinds, isASalesKind, theRecordsPrompt, THE_RECORDS_SCHEMA, onlyRecordsTheLinesSay, type AnOfferedRecord, type APersonALineMayName , KINDS_THAT_ARE_NOT_WORK, theDetailsOf, theLeadsOwnListFor } from './the-kind-of-work';
import { theRoomsLabelFor } from './the-room-is-stored-with-labels';
import { fileTheBillsSaid } from './the-collections-record';
import { readThePatternsInAnOfficesItems } from './the-patterns-in-an-offices-items';
import { afterTheRecordChanged, theRiskWriterReadsWith, RISK_KEPT } from './the-risk-writer';
import { fileTheFeeNotesDueOnAnEvent } from './a-fee-note-due-on-an-event';
import { aSaleWonIsAnInvoiceToRaise } from './raising-invoices-on-time';
import { withAClaim } from './a-claim-on-a-record-is-checked-first';
import { withTheStageKept, theStagesToKeep, theStagesKept, STAGES_KEPT } from './a-deals-stages-are-kept';
import { STAGE_DONE } from './an-offices-open-items';
import { aDealTheLeadNamedBecomesTheReps } from './one-deal-per-customer';
import { aDealNamedAsAPerson, theDealThePersonIsAt, thePersonsDetailsOnTheDeal, theQuestionBefore } from './a-deals-contact-is-never-a-deal';
import { theAimsCountedNow } from './an-aim-is-counted-now';
import { WHAT_WAS_SAID_OF_A_PROMISE_PROMPT, WHAT_WAS_SAID_OF_A_PROMISE_SCHEMA, theQuestionAboutWhatWasSaid, onlyALineSaidSince } from './what-was-said-of-a-promise';
import { WHICH_ITEMS_AN_AIM_COUNTS_PROMPT, WHICH_ITEMS_AN_AIM_COUNTS_SCHEMA, theQuestionAboutWhichItems, onlyWhatIsOnRecord, theAimOnAnItem, AIM_KEPT } from './an-aim-counted-from-its-items';
import { WHAT_PEOPLE_SAID_PROMPT, WHAT_PEOPLE_SAID_SCHEMA, theQuestionAboutWhatPeopleSaid, onlyWhatAPersonReallySaid } from './what-people-said-against-a-target';
import { whatTheOwnerSaidOfEachDeal } from './what-the-owner-said-of-each-deal';
import {
  WHAT_THE_RECORD_SAYS_PROMPT,
  WHAT_THE_RECORD_SAYS_SCHEMA,
  theQuestion,
  onlyWhatIsWorthOffering,
  oneNumberLandsOnce,
  type AReadNumber,
  whatToDoWithTheRead,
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
@Injectable()
export class BoardListener {
  private readonly logger = new Logger(BoardListener.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly anthropic: AnthropicService,
  ) {
    /* The risk writer reads with the same engine when a change comes from a part that has none (the history). */
    theRiskWriterReadsWith(this.anthropic as any);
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
  @OnEvent(GroundworkEvents.ASSESSMENT_READY)
  async onCheckInCompleted(e: CheckInCompletedEvent | AssessmentReadyEvent) {
    await this.readTheRecordsFrom(e);
    /*
     * A ROUND THAT CLOSED BEFORE THIS CHECK-IN'S LINES WERE THERE IS READ AGAIN (one source, part 2). A check-in's lines are
     * written from its assessment, after the close, so the round its close completed was read (what the room is about, the
     * numbers on the record against each aim) without them. Read again now, from the whole round.
     */
    if (typeof e.sessionNumber === 'number' && (await this.theRoundIsClosed(e.groundId, e.sessionNumber))) {
      await this.onRoundCompleted({ groundId: e.groundId, sessionNumber: e.sessionNumber });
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
    /* The deals may have moved, so the aims they count are counted again (a-sales-aim-is-counted-from-the-deals). */
    await this.countTheAimsFromTheDeals(e.groundId, null);
    /* Release 3: where the organisation invoices after a sale, a deal won becomes an invoice to raise (raising-invoices-on-time). Off, this writes nothing. */
    await aSaleWonIsAnInvoiceToRaise(this.prisma, e.groundId).catch(() => 0);
    /* Release 5: a project's milestone accepted is an invoice to raise (release-5-projects). Off, nothing. */
    await aMilestoneAcceptedIsAnInvoiceToRaise(this.prisma, e.groundId).catch(() => 0);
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
    const done = await Promise.resolve((this.prisma as any).checkIn?.findMany?.({
      where: { groundId: e.groundId, status: 'COMPLETED' },
      select: { id: true },
      orderBy: { createdAt: 'asc' },
    })).catch(() => []);
    for (const c of (done ?? []) as any[]) {
      await this.readTheRecordsFrom({ groundId: e.groundId, checkInId: c.id });
      await this.fileWhatTheOwnerSaid(e.groundId, c.id, null);
    }
    if ((done ?? []).length) await this.countTheAimsFromTheDeals(e.groundId, null);
  }

  private async readTheRecordsFrom(e: { groundId: string; checkInId: string; sessionNumber?: number | null }) {
    const cameOnRecord = await this.keepTheRecordsFrom(e);
    /* What was said since of each promise still open, its maker's own update included (what-was-said-of-a-promise.ts, U7). */
    await this.readWhatWasSaidOfThePromises(e.groundId);
    /*
     * THEN THE DOCUMENTS SENT IN THIS CHECK-IN ARE FILED ON THEIR ITEMS (Msingi round 7, R7-2), now that every item its words put on
     * record is there, whether they came before the document or after it; and proof sent before its item was on record is filed on it
     * (polish round 1). Filed as each came in, Kito's temperature log went on "Nakuru", 9 milliseconds before his words put the cold
     * room on the record (proof-filed-on-its-item.ts).
     */
    const checkIn: any = await Promise.resolve((this.prisma as any).checkIn?.findUnique?.({ where: { id: e.checkInId }, select: { participantId: true, startedAt: true, createdAt: true } })).catch(() => null);
    const since = checkIn?.startedAt ?? checkIn?.createdAt;
    const filed = await fileProofThatWasFiledOnNothing(this.prisma, this.anthropic, e.groundId, cameOnRecord ?? [], checkIn?.participantId && since ? { participantId: checkIn.participantId, since: new Date(since) } : null).catch(() => 0);
    /* The items changed, so the risks on them are read again against today (the-risk-writer.ts; Halden round 3, group 11). */
    if (cameOnRecord || filed) await afterTheRecordChanged({ prisma: this.prisma, anthropic: this.anthropic as any }, e.groundId);
  }

  /** The records a check-in's lines say, kept on the board. The ids of the items that came on record, or null where nothing was kept. */
  private async keepTheRecordsFrom(e: { groundId: string; checkInId: string; sessionNumber?: number | null }): Promise<string[] | null> {
    /*
     * ON A "COLLECT WHAT'S OWED" CHECK-IN WITH RELEASE 2 ON, EACH BILL SAID IS ONE ROW (the-collections-record). Its own reading, in
     * place of the kind of work's: a fee notes check-in read as "a law firm matter" keeps fee notes, never deadlines. Null means it is
     * not one, and the reading below runs exactly as before.
     */
    if ((await fileTheBillsSaid({ prisma: this.prisma, anthropic: this.anthropic as any, logger: this.logger }, e, THE_RECORDS_SCHEMA).catch(() => null)) !== null) return null;
    try {
      const ground = await this.prisma.ground.findUnique({
        where: { id: e.groundId },
        select: {
          kindOfWork: true, workStages: true, organizationId: true,
          /* What the lead said she wants to know about each record, in her own words (Halden quarter test, R50). */
          brief: true, whatACompleteAnswerHolds: true,
          /* Who is in the check-in, so a record the speaker says is somebody else's is theirs (item 21). */
          participants: { select: { id: true, nameGiven: true, partyType: true, createdAt: true, managingOnly: true, user: { select: { firstName: true, lastName: true } } } },
          /* Whether the people in it may read each other's records, so two people's items are folded only where they may (theyMayReadEachOther). */
          scenario: true, peersVisibleToEachOther: true,
        },
      }) as any;
      /* THE KIND SHAPES THE BOARD, IT NEVER DECIDES WHETHER ITEMS ARE KEPT (Halden round 3, group 6; M9). A check-in with no kind of work kept
         nothing at all; its open items are read as an office's open items, the most general kind, until a kind is read or chosen. */
      const kind = oneOfTheKinds(ground?.kindOfWork) ?? "an office's open items";
      const said = await this.prisma.recordEntry.findMany({
        where: { checkInId: e.checkInId, disputedAt: null },
        /* In the order they were said, so a line can go on from the one before it (onlyRecordsTheLinesSay). */
        orderBy: { createdAt: 'asc' },
        select: { id: true, text: true, participantId: true, createdAt: true, anchoredDocumentId: true },
      });
      const lines = said.map((l: any) => ({ id: l.id, text: cleanText(l.text), participantId: l.participantId, createdAt: l.createdAt ? new Date(l.createdAt) : new Date(), anchoredDocumentId: l.anchoredDocumentId ?? null })).filter((l: any) => l.text);
      /* The document each line was added with, as words, so the model reads what it shows beside what was said (release test, 21 November 2026). */
      const docsHere = await theBackingDocuments(this.prisma, lines).catch(() => new Map());
      const withItsDocument = (l: any) => {
        const words = theDocumentBehind(l.anchoredDocumentId, docsHere as any).documentWords;
        return words ? ` (added with a document that reads: ${words.replace(/\s+/g, ' ').slice(0, 400)})` : '';
      };
      if (!lines.length) return null;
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
      const onRecord = ((await (this.prisma as any).workItem.findMany({ where: { groundId: e.groundId, kind: { notIn: KINDS_THAT_ARE_NOT_WORK } }, select: { id: true, kind: true, name: true, stage: true, dueAt: true, fields: true, ownerParticipantId: true } }).catch(() => [])) ?? []) as any[];
      const theLeadAsks = theLeadsOwnListFor(ground);
      /* The day each line was said, in the organisation's own zone (a UTC day put Imani's evening words on the next day). */
      const zone = (ground?.organizationId ? await theOrganisationsZone(this.prisma as any, ground.organizationId).catch(() => null) : null) ?? theDayZone();
      const answer = await this.anthropic.extract<{ records?: AnOfferedRecord[] }>(
        theRecordsPrompt(kind),
        [{
          role: 'user',
          content: [
            ...(everybody.length ? [`People in this check-in: ${everybody.join(', ')}.`, ''] : []),
            ...(theLeadAsks ? [`What the lead wants to know about each record, in her own words: ${theLeadAsks}`, ''] : []),
            ...(onRecord.length ? ['Items on record:', ...onRecord.map((d) => `[${d.id}] ${d.kind}: ${d.name}${d.ownerParticipantId ? `, ${nameOf(d.ownerParticipantId)}'s` : ''}${d.stage ? `, ${d.stage}` : ''}${d.dueAt ? `, due ${new Date(d.dueAt).toISOString().slice(0, 10)}` : ''}${theDetailsOf(d.fields)}`), ''] : []),
            ...lines.map((l: any) => `[${l.id}] On ${theDayOf(l.createdAt, zone)}, ${nameOf(l.participantId)} said: ${l.text}${withItsDocument(l)}`),
          ].join('\n'),
        }],
        THE_RECORDS_SCHEMA,
      );
      const kept = onlyRecordsTheLinesSay(kind, answer?.records ?? [], lines, ground?.workStages, people, dealsOnRecord.map((d) => ({ name: String(d.name), fields: d.fields as any, ownerParticipantId: d.ownerParticipantId ?? null })), onRecord.map((d) => ({ id: String(d.id), kind: String(d.kind), name: String(d.name) })));
      const speakerOf = new Map(lines.map((l: any) => [l.id, l.participantId]));
      /*
       * WHICH CHECK-IN SAID EACH OF A DEAL'S FOUR CRITERIA (Hafsah's answer to Needs Hafsah 7; a-deals-four-criteria): the need,
       * the budget the customer stated, the decision maker and the buying date are kept on the deal's details, and beside them,
       * never served, the check-in and session that said each one.
       */
      const saidIn = { checkInId: e.checkInId, sessionNumber: typeof e.sessionNumber === 'number' ? e.sessionNumber : null, on: new Date() };
      const stamped = (r: { kind: string }, before: unknown, after: Record<string, unknown>) => (isASalesKind(kind) && r.kind === 'deal' ? withTheCriteriaSaid(before as any, after, saidIn) : after);
      if (!kept.length) {
        if (isASalesKind(kind)) await this.fileTheBuyingDatesSaid(e.groundId, lines, saidIn);
        return null;
      }
      const leadIds = new Set<string>(((ground?.participants ?? []) as any[]).filter((p) => p.partyType === 'INITIATOR').map((p) => p.id));
      const already = await (this.prisma as any).workItem.findMany({ where: { groundId: e.groundId, kind: { notIn: KINDS_THAT_ARE_NOT_WORK } }, select: { id: true, kind: true, name: true, fields: true, ownerParticipantId: true, stage: true, sourceEntryId: true, createdAt: true } });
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
      /* The items a document filed on them shows done (proof-filed-on-its-item.ts). */
      const shownDoneIds = new Set<string>(kind === "an office's open items"
        ? (((await Promise.resolve((this.prisma as any).itemEvidence?.findMany?.({ where: { groundId: e.groundId, countsAs: STAGE_DONE, workItemId: { not: null } }, select: { workItemId: true } })).catch(() => [])) ?? []) as any[]).map((x) => String(x.workItemId))
        : []);
      /* The items this check-in puts on record, which a document filed on nothing is read against again. */
      const cameOnRecord: string[] = [];
      const theStageOf = (a: any, stage: string | null | undefined, fields: unknown, at: Date) => {
        const kept = withTheStageKept(fields, stage, at, 'check-in', { stage: a.stage ?? null, since: (a.sourceEntryId && saidOn.get(a.sourceEntryId)) || (a.createdAt ? new Date(a.createdAt) : null) });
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
      /* This check-in's turns, read once, only where a deal is named as a person (a-deals-contact-is-never-a-deal). */
      let turnsHere: { role: string; content: string | null }[] | null = null;
      for (let r of kept) {
        /*
         * A PERSON NAMED AS A DEAL'S CONTACT IS NEVER A DEAL (Drop Access short run, item 8): "Mr Kariuki wants five units", said
         * about Juja Hardware, is Juja Hardware's, with Mr Kariuki as its contact. With no deal it is surely about, none is kept.
         */
        if (isASalesKind(kind) && r.kind === 'deal' && aDealNamedAsAPerson(r as any)) {
          const speaker = speakerOf.get(r.sourceEntryId) ?? r.ownerParticipantId ?? null;
          if (turnsHere === null) {
            turnsHere = ((await (this.prisma as any).conversationTurn?.findMany?.({ where: { checkInId: e.checkInId }, orderBy: { createdAt: 'asc' }, select: { role: true, content: true } })?.catch?.(() => [])) ?? []) as any[];
          }
          const lineText = String(lines.find((l: any) => l.id === r.sourceEntryId)?.text ?? '');
          const at = theDealThePersonIsAt(r as any, (already as any[]).filter((a) => a.kind === 'deal' && (a.ownerParticipantId ?? null) === speaker), theQuestionBefore(turnsHere ?? [], lineText));
          if (!at) { this.logger.log(`A deal named as a person ("${r.name}") was not kept: no deal it is surely about.`); continue; }
          r = { ...r, name: at.name, sameAs: (at as any).id ?? r.sameAs, fields: thePersonsDetailsOnTheDeal(at, r as any) as any, ownerParticipantId: at.ownerParticipantId ?? r.ownerParticipantId };
        }
        /* The item on record it is: the one the reading named, however it was said ("Mama Rose's kiosk" is Mama Rose), or the one this batch already made for the same thing. */
        const sameId = r.sameAs ?? (r.thing ? itemOfThing.get(r.thing) : undefined) ?? null;
        const same = sameId ? (already as any[]).find((a) => a.id === sameId) : undefined;
        if (same) {
          if (r.thing) itemOfThing.set(r.thing, same.id);
          /* A line that shows two items on record are one thing folds the others into this one (a correction may merge items). */
          for (const other of r.merges) await this.foldInto(same, other, already as any[], ground);
          /* A line that names who will do it, somebody other than its speaker, moves it to them (a correction may re-own an item). */
          /* Only an item that has an owner: one with nobody's name is given one only by the lead's yes to a claim (decision 76, item 3). */
          if (r.ownerNamed && same.ownerParticipantId && r.ownerParticipantId !== same.ownerParticipantId) {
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
          if (aDealTheLeadNamedBecomesTheReps(same.ownerParticipantId, speaker, leadIds, r.kind)) {
            const before = same.fields;
            const fields = stamped(r, before, theStageOf(same, r.stage, { ...r.fields, ...theStagesToKeep(same.fields) }, saidAt(r)));
            same.fields = fields;
            await (this.prisma as any).workItem.update({
              where: { id: same.id },
              /* From the rep's own account only: the lead's details about somebody else's deal are not carried over. */
              data: { stage: r.stage ?? null, dueAt: r.dueAt ?? null, fields, ownerParticipantId: speaker, sourceEntryId: r.sourceEntryId },
            });
            same.ownerParticipantId = speaker;
            if (r.stage) same.stage = r.stage;
            continue;
          }
          const fromSomebodyElse = !!same.ownerParticipantId && speaker !== same.ownerParticipantId;
          /*
           * A CHECK-IN NEVER MOVES A DEAL BACK A STAGE (the four criteria, Drop Access test bed, 18 October). Juja Hardware was at
           * Pitched; Joseph said the owner "still wants 5 units", which reads as the customer's need, and the deal went back to Need
           * established. On a sales team, a stage earlier than the one on record is not taken from a check-in; the lead can still
           * move it on the board.
           */
          /*
           * A DONE A DOCUMENT SHOWS IS NOT UNDONE BY WORDS ALONE (fix-plan-round-2, change D). The girth gear's certificate came on 30
           * October; Musa's "Tunde is waiting for the final invoice from shipping line" on 2 November put it back at waiting. The
           * document is what shows the item's stage there; a later document moves it, a line alone does not (rule 3).
           */
          const shownDone = same.stage === STAGE_DONE && shownDoneIds.has(same.id);
          const stage = r.stage && !shownDone && !(isASalesKind(kind) && r.kind === 'deal' && anEarlierStage(r.stage, same.stage, ground?.workStages)) ? r.stage : null;
          const before = same.fields;
          const fields = stamped(r, before, theStageOf(same, stage, !same.ownerParticipantId && r.ownerParticipantId && r.ownerParticipantId === speakerOf.get(r.sourceEntryId)
            ? withAClaim({ ...((same.fields as any) ?? {}), ...r.fields }, r.ownerParticipantId, r.sourceEntryId ?? null, new Date())
            : { ...((same.fields as any) ?? {}), ...r.fields }, saidAt(r)));
          same.fields = fields;
          await (this.prisma as any).workItem.update({
            where: { id: same.id },
            data: {
              ...(stage ? { stage } : {}),
              ...(r.dueAt ? { dueAt: r.dueAt } : {}),
              /*
               * A record added on the board with nobody's name on it does not become the deal of whoever then
               * says it is theirs ("I have signed Tuskys Westgate already"). That is a claim, and a claim is
               * checked first: it is put to the lead, and only her yes sets the owner (decision 76, item 3,
               * a-claim-on-a-record-is-checked-first). One with a name keeps it.
               */
              /* Only the speaker's own claim. A record somebody says is a colleague's is not that colleague's claim. */
              fields,
              ...(fromSomebodyElse ? {} : { sourceEntryId: r.sourceEntryId }),
            },
          });
          if (stage) same.stage = stage;
        } else {
          const fields = stamped(r, null, r.stage ? withTheStageKept(r.fields, r.stage, saidAt(r), 'check-in') : r.fields);
          const made = await (this.prisma as any).workItem.create({ data: { groundId: e.groundId, kind: r.kind, name: r.name, stage: r.stage, dueAt: r.dueAt, sourceEntryId: r.sourceEntryId, ownerParticipantId: r.ownerParticipantId, fields, createdAt: saidAt(r) } });
          if (made?.id) cameOnRecord.push(String(made.id));
          if (made?.id && r.thing) itemOfThing.set(r.thing, String(made.id));
          (already as any[]).push({ id: made?.id, kind: r.kind, name: r.name, fields, ownerParticipantId: r.ownerParticipantId ?? null, stage: r.stage ?? null, sourceEntryId: r.sourceEntryId ?? null, createdAt: saidAt(r) });
        }
      }
      this.logger.log(`Kept ${kept.length} record(s) of ${kind} from check-in ${e.checkInId}.`);
      /* The items changed, so the patterns across them are read again and kept on them; the board only reads what is kept. */
      if (kind === "an office's open items") await readThePatternsInAnOfficesItems({ prisma: this.prisma, anthropic: this.anthropic as any, logger: this.logger }, e.groundId);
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
      const fields: Record<string, unknown> = { ...((other.fields as any) ?? {}), ...((kept.fields as any) ?? {}) };
      if (stages.length) fields[STAGES_KEPT] = stages;
      /* This item's own risk, where it has one, stands; otherwise the other's comes across. The writer reads both again after the batch. */
      const risk = (kept.fields as any)?.[RISK_KEPT] ?? (other.fields as any)?.[RISK_KEPT];
      if (risk) fields[RISK_KEPT] = risk;
      /* The three writes go together where the client can, so a fold is whole or not done at all. */
      const writes = [
        db.workItem.update({ where: { id: kept.id }, data: { fields, ...(!kept.ownerParticipantId && other.ownerParticipantId ? { ownerParticipantId: other.ownerParticipantId } : {}) } }),
        db.workItem.update({ where: { id: other.id }, data: { mergedIntoId: kept.id } }),
        ...(db.itemEvidence?.updateMany ? [db.itemEvidence.updateMany({ where: { workItemId: other.id }, data: { workItemId: kept.id } })] : []),
      ];
      if (typeof db.$transaction === 'function') await db.$transaction(writes);
      else for (const w of writes) await w;
      kept.fields = fields;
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
        const moved = w.stage && !anEarlierStage(w.stage, d.stage, ground?.workStages) ? w.stage : null;
        /* The customer's no, said of it without its name, is kept on it unseen, for the board's lost deals (a-deal-that-was-dropped). */
        const dropped = w.dropped && !(d.fields as any)?._dropped ? { _dropped: w.dropped } : {};
        const after = withTheStageKept({ ...((d.fields as any) ?? {}), ...w.set, ...dropped }, moved, keptAt, 'check-in', { stage: d.stage ?? null, since: null });
        await (this.prisma as any).workItem.update({ where: { id }, data: { ...(moved ? { stage: moved } : {}), fields: withTheCriteriaSaid(d.fields as any, after, saidIn) } });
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
        const after = { ...((d.fields as any) ?? {}), [BUYING_DATE]: day };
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
   * When something new comes in, the count kept on each aim the deals count is brought up to the deals, and, when a round
   * has closed, so is that round's snapshot, which was taken before. Returns the ids it counted, so the read of numbers
   * from what was said leaves them alone. Best effort: if this fails, the board still counts from the deals when it is read.
   */
  async countTheAimsFromTheDeals(groundId: string, sessionNumber: number | null, now: Date = new Date()): Promise<Set<string>> {
    const counted = new Set<string>();
    /* Which items each aim counts, read before they are counted (an-aim-counted-from-its-items.ts, U5 and U6). */
    await this.readWhichItemsEachAimCounts(groundId);
    try {
      const ground = await this.prisma.ground.findUnique({
        where: { id: groundId },
        select: { kindOfWork: true, workStages: true, organizationId: true, objectives: { select: { id: true, name: true, ownerParticipantId: true, count: true, target: true } } } as any,
      }) as any;
      if (!(ground?.objectives ?? []).length) return counted;
      /* The one counter every page reads (an-aim-is-counted-now.ts): sales kinds, with Release 1's sales board on, else nothing. */
      const counts = await theAimsCountedNow(this.prisma as any, { id: groundId, organizationId: ground.organizationId, kindOfWork: ground.kindOfWork, workStages: ground.workStages }, ground.objectives, now);
      for (const o of ground.objectives as any[]) {
        const c = counts.get(o.id);
        if (!c) continue;
        counted.add(o.id);
        if (o.count !== c.count) {
          await this.prisma.groundObjective.update({ where: { id: o.id }, data: { count: Math.round(c.count) } }).catch(() => undefined);
        }
        if (sessionNumber != null) {
          await (this.prisma as any).groundObjectiveSnapshot?.updateMany?.({
            where: { groundId, objectiveId: o.id, sessionNumber },
            data: { count: Math.round(c.count) },
          })?.catch?.(() => undefined);
        }
      }
    } catch (err: any) {
      this.logger.warn(`Counting the aims from the deals for ${groundId} failed: ${err?.message}`);
    }
    return counted;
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
      const promises = ((await db.groundCommitment.findMany({ where: { groundId, status: 'UNKNOWN', participantId: { not: null } }, select: { id: true, participantId: true, text: true, createdAt: true, saidSinceEntryId: true }, orderBy: { createdAt: 'asc' }, take: 30 }).catch(() => [])) ?? []) as any[];
      if (!promises.length) return 0;
      const since = new Date(promises[0].createdAt);
      const rows = ((await db.recordEntry.findMany({
        where: { disputedAt: null, participant: { groundId }, createdAt: { gt: since } },
        select: { id: true, participantId: true, text: true, createdAt: true, standing: true },
        orderBy: { createdAt: 'desc' },
        take: 60,
      }).catch(() => [])) ?? []) as any[];
      const lines = rows.filter((l) => l.standing !== 'cannot be true').map((l) => ({ id: String(l.id), participantId: l.participantId ?? null, text: cleanText(l.text), createdAt: l.createdAt })).filter((l) => l.text).reverse();
      if (!lines.length) return 0;
      const people = ((await db.groundParticipant?.findMany?.({ where: { groundId }, select: { id: true, nameGiven: true, user: { select: { firstName: true, lastName: true } } } }).catch(() => [])) ?? []) as any[];
      const nameOf = (pid: string | null) => { const p = people.find((x) => x.id === pid); return [p?.user?.firstName, p?.user?.lastName].filter(Boolean).join(' ').trim() || String(p?.nameGiven ?? '').trim() || 'Somebody'; };
      const asked = promises.map((p) => ({ id: String(p.id), participantId: p.participantId, text: cleanText(p.text), createdAt: p.createdAt }));
      const answer = await this.anthropic.extract<any>(WHAT_WAS_SAID_OF_A_PROMISE_PROMPT, [{ role: 'user', content: theQuestionAboutWhatWasSaid(asked, lines, nameOf) }], WHAT_WAS_SAID_OF_A_PROMISE_SCHEMA);
      let kept = 0;
      for (const [id, lineId] of onlyALineSaidSince(answer, asked, lines)) {
        if (promises.find((p) => p.id === id)?.saidSinceEntryId === lineId) continue;
        await db.groundCommitment.update({ where: { id }, data: { saidSinceEntryId: lineId } }).catch(() => undefined);
        kept += 1;
      }
      if (kept) this.logger.log(`Read what was said since of ${kept} promise(s), for ground ${groundId}.`);
      return kept;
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
          objectives: { where: { isADecisionAboutAPerson: false }, select: { id: true, name: true, target: true, ownerParticipantId: true } },
          participants: { where: { leftAt: null }, select: { id: true, partyType: true, nameGiven: true, roleAsDescribed: true, remitAsGiven: true, user: { select: { firstName: true, lastName: true } } } },
        },
      });
      if (!ground || isASalesKind(ground.kindOfWork)) return 0;
      const targets = ((ground.objectives ?? []) as any[]).filter((t) => typeof t.target === 'number' && t.target > 0).map((t) => ({ id: String(t.id), name: String(t.name ?? ''), target: t.target as number, ownerParticipantId: t.ownerParticipantId ?? null }));
      if (!targets.length) return 0;
      const items = ((await db.workItem.findMany({ where: { groundId, kind: { notIn: KINDS_THAT_ARE_NOT_WORK } }, select: { id: true, name: true, stage: true, fields: true, ownerParticipantId: true } }).catch(() => [])) ?? []) as any[];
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
        await db.workItem.update({ where: { id: i.id }, data: { fields: { ...((i.fields as any) ?? {}), [AIM_KEPT]: { ...a, of: ids } } } }).catch(() => undefined);
        kept += 1;
      }
      if (kept) this.logger.log(`Read which aim ${kept} item(s) count toward, for ground ${groundId}.`);
      return kept;
    } catch (err: any) {
      this.logger.warn(`Reading which items each aim counts for ${groundId} failed: ${err?.message}`);
      return 0;
    }
  }

  /**
   * WHAT EACH PERSON SAID THEY HAD DONE, KEPT BESIDE THE TARGET THEY SAID IT AGAINST (what-people-said-against-a-target). Read once a
   * round from what the people who are not the lead said, for every target, the ones the deals count included, because that is where
   * a weekly "I sold 24" goes. Said, never proven: no count changes and no aim is made. Best effort.
   */
  async keepWhatPeopleSaid(groundId: string, sessionNumber: number): Promise<number> {
    try {
      const db = this.prisma as any;
      if (!db.groundObjectiveSaid?.upsert) return 0;
      const targets = ((await this.prisma.groundObjective.findMany({
        where: { groundId, isADecisionAboutAPerson: false },
        select: { id: true, name: true, target: true, ownerParticipantId: true },
      })) as any[]).filter((t) => t.target != null);
      if (!targets.length) return 0;
      const rows = await this.prisma.recordEntry.findMany({
        where: {
          disputedAt: null,
          participant: { groundId, leftAt: null, partyType: { not: 'INITIATOR' as any } },
          checkIn: { sessionNumber },
          type: { in: ['PROGRESS', 'COMMITMENT', 'WORRY', 'TENSION', 'SUCCESS_DEFINITION'] as any },
        },
        orderBy: { createdAt: 'asc' },
        select: { text: true, type: true, participantId: true, standing: true, aboutParticipantId: true },
      }) as any[];
      const lines = rows
        .filter((r) => r.participantId && r.standing !== 'cannot be true' && !r.aboutParticipantId)
        .map((r) => ({ text: cleanText(r.text), who: r.participantId as string, saidByTheLead: false, kind: r.type ?? null }))
        .filter((l) => l.text);
      if (!lines.length) return 0;
      const answer = await this.anthropic.extract<{ said: { objectiveId: string; participantId: string; count: number; said: string }[] }>(
        WHAT_PEOPLE_SAID_PROMPT,
        [{ role: 'user', content: theQuestionAboutWhatPeopleSaid(targets, lines) }],
        WHAT_PEOPLE_SAID_SCHEMA,
      );
      const kept = onlyWhatAPersonReallySaid(answer?.said ?? [], targets, lines);
      for (const k of kept) {
        await db.groundObjectiveSaid.upsert({
          where: { objectiveId_participantId: { objectiveId: k.objectiveId, participantId: k.participantId } },
          create: { groundId, objectiveId: k.objectiveId, participantId: k.participantId, count: k.count, said: k.said, sessionNumber },
          update: { count: k.count, said: k.said, sessionNumber },
        }).catch(() => undefined);
      }
      if (kept.length) this.logger.log(`Kept ${kept.length} number(s) people said they had done, for ground ${groundId} round ${sessionNumber}.`);
      return kept.length;
    } catch (err: any) {
      this.logger.warn(`Reading what people said they had done for ${groundId} failed: ${err?.message}`);
      return 0;
    }
  }

  @OnEvent(GroundworkEvents.ROUND_COMPLETED)
  async onRoundCompleted(e: Pick<RoundCompletedEvent, 'groundId' | 'sessionNumber'>) {
    await this.readWhatTheRoomIsAbout(e);
    /* An aim the deals count is counted from them, never read off what was said (Hafsah's answer of 17 October). */
    const fromTheDeals = await this.countTheAimsFromTheDeals(e.groundId, e.sessionNumber);
    await this.keepWhatPeopleSaid(e.groundId, e.sessionNumber);
    try {
      const targets = (await this.prisma.groundObjective.findMany({
        where: { groundId: e.groundId },
        select: { id: true, name: true, target: true, count: true, prevCount: true, ownerParticipantId: true, suggestedCount: true, suggestedSaid: true },
      })).filter((t) => !fromTheDeals.has(t.id));
      if (!targets.length) return;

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
          checkIn: { sessionNumber: { lte: e.sessionNumber } },
          /* And WORRY and TENSION: "arrears are at 14%, it's the market" is a worry, and it is also where the
             number is (run 11, 22 Sep 2026, a board reading "0 so far" beside it). The prompt's own rule -
             only where a line reports the value - is what keeps a worry with no figure out. */
          type: { in: ['PROGRESS', 'COMMITMENT', 'SUCCESS_DEFINITION', 'WORRY', 'TENSION'] as any },
        },
        orderBy: { createdAt: 'asc' },
        select: { text: true, type: true, participantId: true, participant: { select: { partyType: true } }, recallBased: true, anchoredDocumentId: true, anchoredOrigin: true, anchoredPassage: true, aboutParticipantId: true, standing: true },
      }).then((rows: any[]) => rows.filter((r) => r.standing !== 'cannot be true'));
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
      const lines = said.map((s: any) => ({ text: cleanText(s.text), who: s.participantId ?? null, saidByTheLead: s.participant?.partyType === 'INITIATOR', kind: s.type ?? null, proven: howMuchIsProven(s) }));
      const answer = await this.anthropic.extract<{ numbers: AReadNumber[] }>(
        WHAT_THE_RECORD_SAYS_PROMPT,
        [{ role: 'user', content: theQuestion(targets, lines) }],
        WHAT_THE_RECORD_SAYS_SCHEMA,
      );

      const worth = oneNumberLandsOnce(onlyWhatIsWorthOffering(answer?.numbers ?? [], targets, lines), targets);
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
          await (this.prisma as any).groundObjectiveSnapshot?.updateMany?.({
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
          aboutParticipantId: true, standing: true,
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

/** Whether `next` comes before `now` in the check-in's stages (the lead's own, or the kit's six). */
function anEarlierStage(next: string | null | undefined, now: string | null | undefined, leadsStages: unknown): boolean {
  const own = Array.isArray(leadsStages) ? (leadsStages as unknown[]).filter((x): x is string => typeof x === 'string' && !!x.trim()) : [];
  const order = own.length ? own : ['Contacted', 'Need established', 'Pitched', 'Qualified', 'Quoted', 'Won'];
  const at = (s: string | null | undefined) => order.findIndex((x) => x.trim().toLowerCase() === String(s ?? '').trim().toLowerCase());
  const a = at(next);
  const b = at(now);
  return a >= 0 && b >= 0 && a < b;
}

