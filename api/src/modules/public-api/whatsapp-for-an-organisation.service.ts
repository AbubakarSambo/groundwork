import { whatIsOpenFor } from '../conversation/the-one-thing-today';
import type { WhereTheyStand, WhatTheyMeanAtTheDoor } from '../assistant/what-a-message-means-at-the-door';
import { THE_TIME_IT_OPENS } from '../grounds/the-check-ins-own-schedule';
import { keepWhatTheySaid } from '../conversation/words-that-come-with-a-file';
import { StockService } from '../suites/the-stock.service';
import { ownAskTurns, whatWasSaidJustBefore } from '../assistant/a-persons-own-ask-turns';
import { theRestOfWhatWentAtOnce } from '../assistant/a-message-is-carried';
import { theQuietHoursNow } from '../../common/the-clock';
import { keepTheFile } from '../documents/a-file-as-it-came';
import { theOrganisationsZone, inTheOrganisationsOwnDay } from '../../common/the-organisations-own-day';
import { thisOrganisationIsPaused, CHECK_INS_ARE_PAUSED } from '../billing/the-trial-grace';
import { aPersonWhoWasRemoved, REMOVED_FROM_THE_CHECK_IN } from '../participants/held-for-a-seat';
import { asItReadsOnWhatsApp } from '../conversation/the-opening-line';
import { InTheOrderTheyCame, type TheLine } from '../../common/in-the-order-they-came';
import { theReleaseOneSalesBoardIsOn } from '../board/release-one-sales-board';
import { isHeldForTheNight } from '../whatsapp/quiet-hours-are-the-organisations';
import { theMissedNoticeOnWhatsApp, rememberTheMissedNoticeTold } from '../engagement/missed-check-ins-told-first';
import { openTheLeadsCheckIn } from '../grounds/check-in-yourself';
import { theirSessionsNow, theSessionForADay, theSessionTakesIt, NOT_IN_A_RUNNING_CHECK_IN } from '../grounds/the-session-for-a-day';
import { saidWithNoCheckInRunning, whereTheyStandWithNothingRunning } from '../assistant/said-with-no-check-in-running';
import { theClientsOf } from '../assistant/a-contract-in-the-set-up';
import { whatWaitsForTheirAnswer } from '../assistant/a-check-in-set-up-by-talking';
import { ParticipantsService } from '../participants/participants.service';
import { theirOwnRosterEntry } from '../ask/their-own-roster-entry';
import { A_GROUND_IS_OVER, A_GROUND_HAS_STOPPED, A_GROUND_IS_HELD, A_GROUND_NO_MESSAGE_IS_ABOUT } from '../grounds/a-ground-that-has-ended';
import { thePhonesOwnZone } from '../whatsapp/the-persons-own-time-zone';
import { aLocationPinSaidBack } from '../documents/a-location-pin';
import { STAGE_DONE } from '../board/an-offices-open-items';
import { createHash } from 'crypto';
import { askNameOf } from '../assistant/ask-name';
import { WHAT_DID_YOU_MEAN, itIsForACheckIn, itMayBeTheAnswer, type TheReading } from '../assistant/who-a-message-is-for';
import { endingWithoutTheFinishLine, alreadyFinished } from '../conversation/the-close-says-what-comes-next';
import { Inject, Injectable, Optional, Logger, ServiceUnavailableException } from '@nestjs/common';
import { TRANSCRIBER, GeminiTranscriber, theNamesThisOrganisationUses, theTranscriptKept, COULD_NOT_FETCH_THE_VOICE_NOTE, COULD_NOT_HEAR_THE_VOICE_NOTE, THE_VOICE_NOTE_IS_READ_LATER, type Transcriber } from '../voice/the-transcriber';
import { isAGuestIn } from '../participants/a-guest-is-never-somebody-on-the-hosts-list';
import { OnEvent } from '@nestjs/event-emitter';
import { CheckInStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ExecutiveOnboardingService } from '../executive-onboarding/executive-onboarding.service';
import { ReportsOnRequestService } from '../reports-on-request/reports-on-request.service';
import { inParts } from '../reports-on-request/the-report-on-request';
import { WhatsAppService } from '../whatsapp/whatsapp.service';
import { ConversationService } from '../conversation/conversation.service';
import { AnthropicService } from '../conversation/anthropic.service';
import { AssistantService } from '../assistant/assistant.service';
import { onWhatsApp } from '../assistant/a-check-in-kept-in-the-app-is-not-read-on-whatsapp';
import { aHoldingLine } from '../assistant/the-holding-line';
import { DocumentsService } from '../documents/documents.service';
import { ReportsService } from '../reports/reports.service';
import { GroundworkEvents, CheckInCompletedEvent } from '../../common';
import { AMessageIntoACheckInDto, A_MESSAGE_IS_TOO_LONG } from '../../common/dto';
import { validateSync } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { ACheckInACustomerCanRunService } from './a-check-in-a-customer-can-run.service';
import { asATextMessage } from './a-reply-reads-as-a-text-message';
import { aDecisionIn } from '../suites/a-request-in-words';
import { aQuestionAskedAboutARequest } from '../suites/an-approver-asks-by-saying-so';
import { BACK_TO_THE_CHECK_IN, YES_OR_NO_TO_AN_ANSWER, isThisYourAnswer, type AQuestionWaiting } from '../suites/a-question-about-a-request';
import { theLanguageTheyWroteIn, inTheirLanguage } from './the-language-they-write-in';
import { namesTheyCanTellApart } from '../../common/check-ins-you-can-tell-apart';
import { closingSoonestFirst, theNextOne, theNextQuestion } from './several-check-ins-open';
import { whenItIsDue } from '../whatsapp/what-goes-to-a-phone';
import { formsOfTheSameNumber } from '../whatsapp/a-number-whatsapp-can-reach';
import { theCheckInIsCompleteSaying } from '../grounds/what-is-sent-in-simpler-words';
import { WHAT_WOULD_YOU_LIKE_TO_ADD } from '../conversation/add-something';
import { THE_OPENER_IS_SLOW } from '../conversation/a-failed-open-says-the-right-thing-to-each-reader';
import { AnOpenCheckIn, whatTheFileIsCalled, sessionHeader, whichOne, pickedOne, pickedFromText, whatArrived, reportAsText, nothingToReadYet, THANKS_YOUR_ANSWER_IS_IN, reportAsTemplateBlanks, LANGUAGES_WE_CONVERSE_IN, A_FINISH_WORD, A_GREETING_ALONE, A_NOT_NOW, NOT_NOW_SAYING,
  isAnAskWord, A_BACK_WORD, isAGreetingOrARequestToStart, A_SWITCH_WORD, A_YES, A_NO, NOW_ASKING, ASKING_NEEDS_A_ROSTER_ENTRY,
  ONLY_ONE_OPEN, NONE_OPEN, BACK_IN, BACK_TO_NOTHING, ASKING, isAsking, wasIn, namedCheckIn, aReportWorthItsTemplate, THANKS_ONLY, pickWasAsked } from './a-whatsapp-message-is-routed';
import { theQuestionItAsks } from '../conversation/the-same-question-never-twice-in-a-row';
import { whenItWas } from '../../common/a-date-reads-the-same-everywhere';
import { A_STOP_WORD, A_START_WORD, STOPPED_SAYING, RESUMED_SAYING, UNKNOWN_NUMBER_SAYING } from '../whatsapp/a-message-outside-the-window';
import { theFirstTimeThisIsSaidTo, toldTheNumberIsNotLinkedOn } from '../whatsapp/said-once-to-a-number';
import { keptOffThePhone, answerItInTheApp } from '../whatsapp/a-check-in-kept-off-the-phone';
import { acceptTheInvitationsWaiting, theInvitationsWaitingFor } from '../people/who-this-is';
import { WhichNumber, anInboundKey } from '../whatsapp/one-number-per-conversation';
import { withTheReadingOf } from '../assistant/the-reading-of-this-message';
import { WHO_IS_WRITING, thePersonsKey, theNamesOnThePhone, whoIsWritingAsText, whoTheySaidTheyAre, THANK_YOU_FOR_SAYING, asHeld, fromHeld, heldWithTheNext } from '../whatsapp/a-phone-several-people-share';
import {
  aStrangerHearsNothing, NOT_ONE_OF_YOURS, type WhatCameBack, type WhoHoldsTheNumber,
} from './their-number-stays-theirs';

/** WhatsAppThread.requestKind while words they sent wait for them to say which check-in they are for (D-145). */
const HELD_UNTIL_THEY_PICK = 'which';
/** What a session is read with to be listed to a person: open now, or their session for this period. */
const THE_LISTED_SELECT = { id: true, groundId: true, participantId: true, status: true, sessionNumber: true, availableFrom: true, createdAt: true, ground: { select: { label: true, createdAt: true, startsAt: true, cadenceAnchorDay: true, ...THE_TIME_IT_OPENS, workingDays: true, organizationId: true, initiator: { select: { firstName: true } }, overWhatsApp: true, cadence: true, cadenceDays: true, simplerWords: true } } } as const;

/**
 * WHAT HAPPENS TO A WHATSAPP MESSAGE SENT TO AN ORGANISATION'S NUMBER.
 *
 * The sender is matched to a person on the roster by phone, then to their account. With one check-in
 * open to them, the message is their answer in it. With two or more, they are asked which, as a list
 * they can tap or a number they can type, and the pick is remembered. A photo or a document goes onto
 * the check-in as a document, the same pipeline the app uses. "finish" completes the session and the
 * short report comes back here. With nothing open, the message goes to the assistant. The person's
 * language is read from their first message and the conversation happens in it; the record stays in
 * English.
 */
/** What a person reads when a file they sent could not be read (B-104): a sentence of ours, never the library's ("Invalid PDF structure."). */
export const THAT_FILE_COULD_NOT_BE_READ = 'I could not read that file. It may be damaged, or not the kind of file its name says. Send it again, or upload it in Groundwork. A PDF, an image or a text document works.';
/** What a person reads when a file they sent is kept but nothing in it could be opened: we never say we read or saw it. */
/** Said on a phone when the first question could not be written after several minutes: there is no button to press, and their message was not kept (D-03-R2-01). */
export const THE_FIRST_QUESTION_NEVER_CAME = 'Your first question is taking much longer than usual to write, so I could not take in your message. Please send it again in a few minutes.';

export const I_COULD_NOT_OPEN_THAT_FILE = 'I could not open that file. Could you tell me what it shows?';
/**
 * SAID ONCE, THE FIRST TIME A PERSON EVER SENDS A PHOTO, A DOCUMENT OR A LOCATION PIN DURING A WHATSAPP
 * CHECK-IN (Hafsah, 11 October 2026, her words, the same sentence for all three): sending it in reply
 * is choosing to share it, so it is added to the check-in where whoever sees their other proof sees it.
 */
export const PHOTOS_YOU_SEND_HERE_ARE_PROOF = 'Photos you send here are added to your check-in as proof, so your lead can see them.';
/** The note that it was said, kept on the number so it is never said again. */
export const TOLD_PROOF_IS_SHARED = 'told:proof-is-shared';
/** The note that a check-in was said to be still open, with its id and the day (sayOnceADayThatItIsStillOpen). */
export const TOLD_IT_IS_STILL_OPEN = 'told:still-open';
export function aFileProblemInWords(err: any): string {
  const said = typeof err?.message === 'string' ? err.message.trim() : '';
  /* One of our own refusals is already a sentence a person can use: a capital, a full stop, several words, and no library words. */
  const ours = !!err?.getStatus && /^[A-Z][^]{25,}[.!?]$/.test(said) && !/\b(pdf structure|invalid|parse|unexpected|stack|undefined|null|ENOENT)\b/i.test(said);
  return ours ? said : THAT_FILE_COULD_NOT_BE_READ;
}

export function isHeldByTheAddOn(error?: string | null): boolean {
  return /this check-in stays in the app/i.test(error ?? '');
}

/** How long after their answer a photo is still part of it, and how close two of their turns are when they are one answer split between two check-ins. */
const AN_ANSWER_IS_RECENT_MS = 60 * 60_000;
const ONE_ANSWER_MS = 2 * 60_000;

type Arrived = ReturnType<typeof whatArrived>;
type AnAnswerOwed = { current: AnOpenCheckIn; userId: string; text: string; open: AnOpenCheckIn[]; before: string };

/** The words they type to move about, each heard on its own and never read as part of another message. */
const isAMovingWord = (t: string, ask: string): boolean =>
  isAnAskWord(t, ask) || /^\s*\d{1,2}\s*$/.test(t) || [A_BACK_WORD, A_SWITCH_WORD, A_FINISH_WORD, A_START_WORD, A_NOT_NOW].some((w) => w.test(t));

/** How a message came in, for the one reading of it. */
type HowItCame = { channel: 'whatsapp' | 'email' | 'web'; fromAVoiceNote?: { unsure: string[] } | null; repliesTo?: string | null; from?: string | null; recent?: { from: 'them' | 'groundwork'; said: string }[]; noFileCame?: boolean; before?: Date };

@Injectable()
export class WhatsAppForAnOrganisationService {
  private readonly logger = new Logger(WhatsAppForAnOrganisationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly whatsapp: WhatsAppService,
    private readonly conversation: ConversationService,
    private readonly assistant: AssistantService,
    private readonly checkIns: ACheckInACustomerCanRunService,
    private readonly documents: DocumentsService,
    private readonly reports: ReportsService,
    private readonly anthropic: AnthropicService,
    /* Accepting an invitation from the number the organisation added (D2). Optional, so a copy built without it answers as before. */
    @Optional() private readonly participants?: ParticipantsService,
    /* Where a voice note becomes words. Swappable, so a test or the local recorder can stand in for Gemini. */
    @Optional() @Inject(TRANSCRIBER) transcriber?: Transcriber,
    /* A senior person's WhatsApp messages and the replies of the people she named (executive-onboarding). Last and optional, so what builds this positionally still compiles. */
    @Optional() private readonly executive?: ExecutiveOnboardingService,
    /* A report they asked for: a document sent here is kept for it, and their words take it a step on (reports-on-request, S8). Last and optional. */
    @Optional() private readonly reportsOnRequest?: ReportsOnRequestService,
  ) {
    this.transcriber = transcriber ?? new GeminiTranscriber(anthropic);
  }
  private readonly transcriber: Transcriber;

  /**
   * `via` is the number the message came in on: `theirs` (the organisation's own, the default) or
   * `ours` (Groundwork's). Every reply goes back on that same number (survey item 8).
   */
  async handle(organizationId: string, body: any, via: WhichNumber = 'theirs'): Promise<void> {
    const message = body?.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
    if (!message) return;
    const from: string = message.from;
    if (!from) return;
    const cameAt = new Date();
    /* A redelivery is not a second answer. The id is claimed before anything else happens, with the
       number it came in on, which is how the last number this person wrote to is known. */
    if (message.id && !(await this.firstTimeWeSeeThis(organizationId, anInboundKey(via, WhatsAppService.normalize(from), String(message.id))))) return;
    /* The same words twice within a few seconds, under two message ids (a double tap, a phone that sent it again), are one answer and get one reply (B-105). */
    if (message.type === 'text' && typeof message.text?.body === 'string' && !(await this.notTheSameWordsJustNow(organizationId, WhatsAppService.normalize(from), message.text.body))) return;
    if (via === 'theirs') await this.prisma.whatsAppConnection.update({ where: { organizationId }, data: { lastInboundAt: new Date() } }).catch(() => undefined);
    /* A message from the stock list's keeper is marked until it is read, so an answer about the stock reads the list after it (F5.I5). */
    const read = await new StockService(this.prisma as any).aKeepersMessageCameIn({ id: organizationId }, from).catch(() => () => undefined);
    try {
      await this.routeAMessage(organizationId, from, message, via, cameAt);
    } finally {
      read();
    }
  }

  private async routeAMessage(organizationId: string, from: string, message: any, via: WhichNumber, cameAt = new Date()): Promise<void> {
    await this.inTheirLine(organizationId, from, whatArrived(message), cameAt, {
      /* Blue ticks and "typing…", on the number this arrived on. AFTER the two guards above, so a
         redelivery or a double tap raises nothing, and once the number is known to be somebody's, so a
         number nobody has linked is sent nothing back but the one reply (Hafsah, 3 November 2026). Before
         the model is asked, which is the wait it exists to cover. Never throws; a receipt that did not go
         does not cost the reply. Optional (15 October): a sender without it still leaves the reply to go. */
      reading: async () => { if (message.id && typeof this.whatsapp.weAreReadingThis === 'function') await this.whatsapp.weAreReadingThis(String(message.id), organizationId, via).catch(() => undefined); },
      /* A reply quoting one of our messages, or a template's button, carries that message's id (decision 106 item 1). */
      repliesTo: typeof message.context?.id === 'string' ? message.context.id : null,
      who: 'we do',
      say: (text, about) => this.whatsapp.sendOn(via, organizationId, from, text, { ...(about ? { checkInId: about } : {}), ...(message.id ? { answering: String(message.id) } : {}) }),
      list: (prompt, rows, asText) => this.whatsapp.sendListOn(via, organizationId, from, prompt, rows, asText, message.id ? { answering: String(message.id) } : {}),
      fetchMedia: (mediaId) => this.whatsapp.fetchMediaOn(via, organizationId, mediaId),
    });
  }

  /**
   * ONE MESSAGE, HANDED TO US BY THE SYSTEM THAT HOLDS THE NUMBER.
   *
   * Their WhatsApp Business number stays theirs and stays pointed at their own customer system.
   * When the sender is one of their team, that system hands us the message and sends our reply back
   * from their number - so their customers never touch us, because they never hand us one.
   *
   * A sender who is not on their roster comes back as "not ours" with nothing said and nothing
   * stored. See their-number-stays-theirs.
   */
  async relay(
    organizationId: string,
    from: string,
    arrived: ReturnType<typeof whatArrived>,
    messageId?: string | null,
  ): Promise<WhatCameBack> {
    if (!from) return NOT_ONE_OF_YOURS;
    const cameAt = new Date();
    /*
     * WHO THIS IS, BEFORE ANYTHING IS WRITTEN DOWN. On our own number the inbound stamp goes on
     * first, because somebody wrote to us. Here the first question is whether they are ours to
     * answer at all, and a stranger must leave no trace of having been asked about.
     */
    const who = await this.whatsapp.whoIsWritingTo(organizationId, from).catch(() => ({ personId: null, userId: null } as any));
    if (!who.personId && !who.userId && !who.onThePhone) return NOT_ONE_OF_YOURS;
    if (messageId && !(await this.firstTimeWeSeeThis(organizationId, anInboundKey('theirs', WhatsAppService.normalize(from), String(messageId))))) return { mine: true };
    await this.prisma.whatsAppConnection
      .update({ where: { organizationId }, data: { lastInboundAt: new Date() } })
      .catch(() => undefined);

    const said: string[] = [];
    await this.inTheirLine(organizationId, from, arrived, cameAt, {
      who: 'they do',
      say: async (text) => { if (text?.trim()) said.push(text.trim()); },
      /* No tappable list through a relay: their system sends our text from their own number, so the
         numbered version - which already exists as the fallback for a plain SMS - is what goes. */
      list: async (_prompt, _rows, asText) => { if (asText?.trim()) said.push(asText.trim()); },
      fetchMedia: async () => arrived.kind === 'media' && (arrived as any).buffer
        ? { buffer: (arrived as any).buffer as Buffer, mimeType: (arrived as any).mimeType as string }
        : null,
    });
    return { mine: true, reply: said.join('\n\n') || undefined };
  }

  /**
   * EACH NUMBER'S MESSAGES, IN THE ORDER THEY CAME (common/in-the-order-they-came.ts), whoever holds the number. STOP is heard at once. An answer in a
   * check-in that gave way to the next message is owed a reply until that conversation is answered: usually the next message is answered with it,
   * and where the next went somewhere else, such as a question to Ask, it is answered here, once nothing more of theirs waits.
   */
  private readonly theirMessages = new InTheOrderTheyCame<Arrived>();
  private readonly owed = new Map<string, AnAnswerOwed>();

  private async inTheirLine(organizationId: string, from: string, arrived: Arrived, cameAt: Date, out: Parameters<WhatsAppForAnOrganisationService['routeIt']>[3]): Promise<void> {
    if (arrived.kind === 'text' && A_STOP_WORD.test(arrived.text)) return this.route(organizationId, from, arrived, out);
    const key = `${organizationId}:${WhatsAppService.normalize(from)}`;
    await this.theirMessages.inTurn(key, arrived, async (line) => {
      const earlier = this.owed.get(key);
      const before = earlier?.before ?? '';
      if (earlier) earlier.before = '';
      await this.route(organizationId, from, arrived, { ...out, cameAt, line, before, owes: (o) => this.owed.set(key, o) });
      const o = this.owed.get(key);
      if (!o || line.waits()) return;
      this.owed.delete(key);
      const last: any = await Promise.resolve(this.prisma.conversationTurn.findFirst?.({ where: { checkInId: o.current.id }, orderBy: { createdAt: 'desc' }, select: { role: true, checkIn: { select: { status: true } } } })).catch(() => null);
      if (last?.role !== 'PERSON' || (last.checkIn?.status === 'COMPLETED' && o.current.status !== 'COMPLETED')) return;
      const r = await this.theirWordsGoIn(o.current, o.userId, o.text, null, o.open, { door: 'whatsapp', line, theirTurnLeftWithoutAReply: true });
      if (r.gaveWay) this.owed.set(key, o);
      else if (r.said) await out.say(asItReadsOnWhatsApp([o.before, r.said].filter(Boolean).join('\n\n')), r.ended ? r.next : o.current.id);
    }, cameAt);
  }

  /*
   * "GIVE ME A MOMENT." WHEN THE ANSWER IS NOT READY IN A FEW SECONDS, ON EVERY ROAD (channels month, run 7, R7-1). It was Ask's alone, on a
   * ten-second clock that started after the message had been read, and once a day. Now one clock runs for each message that comes in on
   * our number, from when the person is known until the first thing is said back, whatever answers it. Through a system that holds the
   * number (relay) our words go back as one reply, so nothing is said meanwhile.
   */
  private async route(
    organizationId: string,
    from: string,
    arrived: ReturnType<typeof whatArrived>,
    out: Parameters<WhatsAppForAnOrganisationService['routeIt']>[3],
    heldUntilTheySaid = false,
  ): Promise<void> {
    /* In the organisation's own day, as a signed-in request is: a WhatsApp message has no sign-in, so every day it said was the product's own zone's
       (20-day run, retest 6, D-12-R6-02: a letter sent at midnight in Nairobi was dated the day before). */
    const routeIt = (o: typeof out) => inTheOrganisationsOwnDay(this.prisma as any, organizationId, () => this.routeIt(organizationId, from, arrived, o, heldUntilTheySaid));
    if (heldUntilTheySaid || out.who !== 'we do') return routeIt(out);
    const line = aHoldingLine();
    try {
      return await routeIt({
        ...out,
        say: async (text, about) => { await line.answerGoes(); return out.say(text, about); },
        list: async (prompt, rows, asText) => { await line.answerGoes(); return out.list(prompt, rows, asText); },
        /* Said with their own sender, not the one above, which waits for this line. */
        meanwhile: (inTheirWords) => line.start(async (said) => out.say(await inTheirWords(said))),
      });
    } finally {
      await line.answerGoes();
    }
  }

  private async routeIt(
    organizationId: string,
    from: string,
    arrived: ReturnType<typeof whatArrived>,
    out: {
      repliesTo?: string | null;
      who: WhoHoldsTheNumber;
      /** `about`: the check-in this message is about, so a reply to it goes there (a reply belongs to what it answers, 29 October). */
      say: (text: string, about?: string | null) => Promise<unknown>;
      list: (prompt: string, rows: any[], asText: string) => Promise<unknown>;
      fetchMedia: (mediaId: string) => Promise<{ buffer: Buffer; mimeType: string } | null>;
      /** Tells the sender their message is being read; only once they are known. */
      reading?: () => Promise<unknown>;
      /** Arms the holding line, with the way to put it in their language (route). */
      meanwhile?: (inTheirWords: (line: string) => Promise<string>) => void;
      /** When it came, this person's line, and what to keep when an answer gave way to the next message (inTheirLine). */
      cameAt?: Date;
      line?: TheLine<Arrived>;
      owes?: (o: AnAnswerOwed) => void;
      /** What was to be said first with an answer that gave way, such as which session this is: said before the next thing said. */
      before?: string;
    },
    /** A message held while a shared phone was asked who is writing, handled now they have said: a held "switch" is theirs, not a new question. */
    heldUntilTheySaid = false,
  ): Promise<void> {
    /* Everything below is the same routing whoever holds the number - the only difference is where
       the words go, and the one sentence a stranger must never be sent from their business. */
    /* Said once, before the next thing said: "You have two check-ins open: ... Let's start with ..." (decision 106 item 1). */
    let intro = out.before ?? '';
    /* The check-in what is said now is about; set once routing has decided, so the person's next reply comes back to it. */
    let about: string | null = null;
    /* What the message is, read once by the model (below, readIt), with the language it is written in. */
    let reading: TheReading | null = null;
    /*
     * EVERYTHING SAID HERE IS IN THE LANGUAGE OF THEIR LATEST MESSAGE (run 6, R6-27), the rule the conversation's own reply already follows
     * (the-language-they-write-in.ts). Rehema wrote in Swahili; the model's question came back in Swahili, and every fixed line around it
     * (which session, the words that switch, "you are not in any check-in") in English. The language comes with the one reading of the
     * message, so no call is added to find it; English is sent as it is. A message never read (STOP, "switch", "back", a pick) is one of the
     * words they type, and is answered as it was.
     */
    const theirLanguage = () => (reading as TheReading | null)?.language;
    const inTheirWords = (t: string) => inTheirLanguage(this.anthropic?.respond?.bind(this.anthropic), t, theirLanguage());
    const arrivedAt = out.cameAt ?? new Date();
    const phone = WhatsAppService.normalize(from);
    /* What Ask answered of a message whose other words go into the check-in: said with the check-in's reply, so one message gets one answer. */
    let first = '';
    const withWhatAskSaid = (text: string) => { const all = first ? `${first}\n\n${text}` : text; first = ''; return all; };
    const say = async (said: string) => {
      const text = withWhatAskSaid(said);
      if (aStrangerHearsNothing(text, out.who)) return;
      const t = intro ? `${intro}\n\n${text}` : text;
      intro = '';
      /* On the phone the opening line is its own (the-opening-line.ts). */
      await out.say(await inTheirWords(asItReadsOnWhatsApp(t)), about);
    };
    const list = async (prompt: string, rows: any[], asText: string) => { const before = withWhatAskSaid('').trim(); const all = (t: string) => (before ? `${before}\n\n${t}` : t); await out.list(await inTheirWords(all(prompt)), rows, await inTheirWords(all(asText))); };

    /* WHO IT IS COMES FIRST: a number nobody has linked gets the one reply of the day, and nothing else is read, written or sent back. */
    const who = await this.whatsapp.whoIsWritingTo(organizationId, from);
    if (!who.personId && !who.userId && !who.onThePhone) {
      if (await theFirstTimeThisIsSaidTo(this.prisma, from, toldTheNumberIsNotLinkedOn(), organizationId)) await say(UNKNOWN_NUMBER_SAYING);
      return;
    }
    await out.reading?.();
    out.meanwhile?.((line) => inTheirWords(asItReadsOnWhatsApp(line)));

    if (arrived.kind === 'other') { await say('I can read text, voice notes, photos, documents and location pins here. Say it in words, or send the file.'); return; }
    /* The same checks as every other door, on the one field this door plucks off a raw request. */
    if (arrived.kind === 'text') {
      if (this.isTooLong(arrived.text)) {
        if (arrived.text.trim()) await say(A_MESSAGE_IS_TOO_LONG);
        return;
      }
    }

    /* START said to begin the check-in, not to resume after STOP. */
    let beginning = false;
    /* The 24-hour window is measured from this, per person; and STOP means stop. */
    if (who.personId) await this.prisma.person.update({ where: { id: who.personId }, data: { whatsappLastInboundAt: new Date() } }).catch(() => undefined);
    /* SOMEBODY WHO WAS REMOVED IS ANSWERED WITH THE PLAIN REMOVAL MESSAGE AND NOTHING ELSE, not as herself (run 7: her number still reached Ask, and Ask read her own aim back). The one owner of that is asked right after the window is opened by her message, or the plain answer could not go. */
    if (await aPersonWhoWasRemoved(this.prisma as any, { phone: from })) { await say(REMOVED_FROM_THE_CHECK_IN); return; }
    /*
     * STOP STOPS EVERYTHING TO THIS NUMBER (decision 106 item 2), whether the number is on the roster or
     * only on a sign-in: the roster entry is stamped where there is one, and the word itself is kept in the
     * send record for every number, which is what the sender reads.
     */
    if (arrived.kind === 'text' && A_STOP_WORD.test(arrived.text)) {
      if (who.personId) await this.prisma.person.update({ where: { id: who.personId }, data: { whatsappStoppedAt: new Date() } }).catch(() => undefined);
      await this.whatsapp.stopOrResume(organizationId, from, 'stopped');
      await say(STOPPED_SAYING);
      return;
    }
    /*
     * START: after STOP it resumes; otherwise it is the "Reply START to begin" of checkin_open
     * (decision 83), and begins the check-in like a greeting rather than becoming an answer.
     */
    if (arrived.kind === 'text' && A_START_WORD.test(arrived.text)) {
      const me = who.personId ? await this.prisma.person.findUnique({ where: { id: who.personId }, select: { whatsappStoppedAt: true } }).catch(() => null) : null;
      const stoppedHere = await this.whatsapp.hasSaidStop(from).catch(() => false);
      if (me?.whatsappStoppedAt || stoppedHere) {
        if (who.personId) await this.prisma.person.update({ where: { id: who.personId }, data: { whatsappStoppedAt: null, whatsappConsentAt: new Date() } }).catch(() => undefined);
        await this.whatsapp.stopOrResume(organizationId, from, 'resumed');
        await say(RESUMED_SAYING);
        return;
      }
      beginning = !!who.personId || !!who.userId;
    }
    /* "Not now" always works (decision 83): nothing more is written first to this person today. Except where the last thing said to them was
       Ask's own question, such as a check-in it suggested: then it answers that question, and Ask keeps it (D-183). */
    if (arrived.kind === 'text' && A_NOT_NOW.test(arrived.text) && !(await this.askSpokeLast(organizationId, who).catch(() => false))) {
      await this.whatsapp.notNow(organizationId, from);
      await say(NOT_NOW_SAYING);
      return;
    }
    /* While Groundwork is paused for the organisation nothing is open and nothing is taken in, so every message a person writes is answered with the one line, whatever it is and however many they send (run 10: a second and third message in a pause heard nothing). */
    if (await thisOrganisationIsPaused(this.prisma, organizationId)) { await say(CHECK_INS_ARE_PAUSED); return; }
    /*
     * A PHONE SEVERAL PEOPLE SHARE (Kestrel, 3 December 2026; a-phone-several-people-share.ts). When nobody has said who is writing, or
     * they write "switch", Groundwork asks, and holds the message on the thread. Their answer, the number next to their name or their
     * name, is kept for six hours from the phone's last message, and the held message is then handled as theirs.
     */
    if (who.onThePhone) {
      const phone = WhatsAppService.normalize(from);
      const asked: any = await this.prisma.whatsAppThread.findUnique({ where: { organizationId_phone: { organizationId, phone } } }).catch(() => null);
      const held = asked?.requestKind === WHO_IS_WRITING ? fromHeld(asked.requestWords) : null;
      const said = held && arrived.kind === 'text' ? whoTheySaidTheyAre(arrived.text, who.onThePhone) : null;
      if (said) {
        await this.theyHaveSaidWhoIsWriting(organizationId, phone, thePersonsKey(said)!, asked?.writerId ?? null);
        await say(THANK_YOU_FOR_SAYING(theNamesOnThePhone(who.onThePhone)[who.onThePhone.indexOf(said)]));
        return this.route(organizationId, from, held, out, true);
      }
      if ((!who.personId && !who.userId) || (!heldUntilTheySaid && arrived.kind === 'text' && A_SWITCH_WORD.test(arrived.text))) {
        const holding = { requestKind: WHO_IS_WRITING, requestWords: asHeld(heldWithTheNext(held, arrived)), requestAskedAt: new Date(), writerSeenAt: null };
        await this.prisma.whatsAppThread.upsert({ where: { organizationId_phone: { organizationId, phone } }, create: { organizationId, phone, ...holding }, update: holding }).catch(() => undefined);
        await say(whoIsWritingAsText(who.onThePhone));
        return;
      }
      await this.prisma.whatsAppThread.updateMany({ where: { organizationId, phone }, data: { writerSeenAt: new Date() } }).catch(() => undefined);
    }
    let userId = who.userId;
    /* A number on somebody's sign-in reaches Ask as their own roster entry, made or claimed as the app does (problem 8). */
    if (!who.personId && userId) {
      const entry = await theirOwnRosterEntry(this.prisma, organizationId, userId).catch(() => null);
      if (entry) { who.personId = entry.id; who.externalId = entry.externalId; }
    }
    /*
     * A SENIOR PERSON, THE PERSON WHO ACTS FOR HER, AND THE PEOPLE SHE NAMED (executive-onboarding). Her "slow down" and her yes, what she forwards
     * with no check-in to put it in, a voice note, and a colleague's reply to the note she asked Groundwork to send them, are handled there and
     * answered once for the batch. Plain words that are not about her setup go on as they always did, and a person with a check-in open is
     * answered by the check-in.
     */
    if (this.executive && (arrived.kind === 'text' || arrived.kind === 'media')) {
      const handled = await this.executive.onWhatsApp({ organizationId, from, userId, personId: who.personId, hasOpenCheckIn: async () => !!userId && (await this.openCheckInsFor(organizationId, userId).catch(() => [])).length > 0, arrived, fetchMedia: out.fetchMedia }).catch(() => null);
      /* A long reply (the people she will be written to, one by one) goes in parts a phone can take, as a report does. */
      if (handled) { if (handled.reply) for (const part of inParts(handled.reply)) await say(part); return; }
    }
    if (!userId && who.personId) {
      /* On the roster, not connected to a sign-in: a different fact from "nothing open", and one the
         person can act on. It used to fall through to "You have no check-in open right now". */
      userId = await this.theirCheckInAccount(organizationId, who.personId);
      /*
       * INVITED, WITH THE NUMBER THE COMPANY ADDED (Hafsah, 13 October 2026, evening, D2: "First contact can be on WhatsApp
       * if your company adds your number; it can be on both at the same time"). Brian did what the email said, sent Hi,
       * and was told nothing was open, because he had not opened the email. The number on the roster is the company's
       * word for who he is, so writing from it accepts his invitation, as opening the email would.
       */
      if (userId && arrived.kind === 'text' && isAGreetingOrARequestToStart(arrived.text)) beginning = true;
      if (!userId) {
        /* Somebody who was removed is told so, not that her number is waiting to be linked (run 5, 19 November). */
        const onTheRoster: any = await this.prisma.person.findUnique({ where: { id: who.personId }, select: { email: true } }).catch(() => null);
        if (onTheRoster?.email && (await aPersonWhoWasRemoved(this.prisma as any, String(onTheRoster.email)))) {
          await say(REMOVED_FROM_THE_CHECK_IN);
          return;
        }
        /*
         * ON THE ROSTER WITH NO SIGN-IN: ANSWERED, NOT REFUSED (channels week 1, run 3). Juma, on the roster by his number, wrote an update
         * and was told to ask his admin to link it, twice. Nobody needs a sign-in to take part, so he goes on as himself, with no check-in
         * open, and what he said is read like anybody's.
         */
      }
    }

    /*
     * A VOICE NOTE IS THE PERSON'S OWN WORDS, SAID ALOUD. Turned into words here, once, and from here on it is read exactly as if they had typed
     * it, by the one reading below. Where the transcriber was unsure of a phrase, the reading is told so and reads it for what it most likely
     * means; nothing is held back for a yes (Halden quarter test, round 2: three voice notes were held behind "I think you said" and dropped).
     * A note that cannot be heard is said so plainly and asked for again, never dropped. In the check-in it answers, its words are
     * their answer, and the reply is what was heard said back to check, by the reader every file has (conversation.service sendMessage, `heard`,
     * and aFilesOwnReply; the 21 December demo run, F1.10). Read as a question, an instruction or news for Ask, it goes there as typed words do.
     */
    let fromAVoiceNote: { unsure: string[] } | null = null;
    if (arrived.kind === 'media' && arrived.what === 'recording') {
      const before = this.heardBefore.get(arrived.mediaId);
      this.heardBefore.delete(arrived.mediaId);
      const fetched = before ? null : await out.fetchMedia(arrived.mediaId);
      if (!before && !fetched) { await say(COULD_NOT_FETCH_THE_VOICE_NOTE); return; }
      const heard = before ?? await this.transcriber.transcribe({ buffer: fetched!.buffer, mimeType: fetched!.mimeType || arrived.mimeType, fileName: arrived.fileName, names: await theNamesThisOrganisationUses(this.prisma, organizationId) });
      await this.keepTheVoiceNote(organizationId, who.personId, userId, arrived, theTranscriptKept(heard), heard.ok && heard.unclear.length > 0);
      if (!heard.ok) { await say(heard.notReadYet ? THE_VOICE_NOTE_IS_READ_LATER : COULD_NOT_HEAR_THE_VOICE_NOTE); return; }
      if (this.isTooLong(heard.text)) { await say(A_MESSAGE_IS_TOO_LONG); return; }
      fromAVoiceNote = { unsure: heard.unclear.map((u) => u.heard) };
      arrived = { kind: 'text', text: heard.text };
    }

    const ask = await askNameOf(this.prisma, organizationId);
    /*
     * THE FIRST MESSAGE FROM A NUMBER THE COMPANY ADDED ACCEPTS EVERY INVITATION WAITING FOR IT, whatever it is and whatever else is open
     * (people/who-this-is.ts, the one rule WhatsApp and mail share). An admin added Kevin on People with his number, so he had a sign-in, and his
     * "Hi" was answered "Open the email, accept it..." (reviewer, 14 October, D2). The office's NASS officer sent a hearing notice as his first
     * message and it was refused and lost (27 November 2026). From here on he is the sign-in the check-ins just opened belong to, so his words go
     * into them as his (round 2: Abubakar and Amal read "That check-in is not yours to open").
     */
    if (userId) {
      const joined = await this.acceptTheInvitationsWaiting(organizationId, { personId: who.personId, userId }).catch(() => null);
      if (joined) {
        userId = joined;
        if (arrived.kind === 'text' && isAGreetingOrARequestToStart(arrived.text)) beginning = true;
      }
    }
    const everyOpen = userId ? await this.openCheckInsFor(organizationId, userId) : [];
    /*
     * A CHECK-IN KEPT IN THE APP TAKES NOTHING FROM THE PHONE (survey item 5). The lead said this one
     * stays off WhatsApp, so it is never offered in the list, never remembered as the current one, and
     * a message that would have gone into it is answered with where to answer it instead.
     */
    const open = everyOpen.filter((c) => !c.keptOffThePhone);
    const inTheApp = everyOpen.filter((c) => c.keptOffThePhone);
    const thread = await this.prisma.whatsAppThread.findUnique({ where: { organizationId_phone: { organizationId, phone: WhatsAppService.normalize(from) } } }).catch(() => null);
    let said = arrived.kind === 'text' ? arrived.text : '';

    /*
     * WHAT THE MESSAGE IS, READ ONCE (assistant/who-a-message-is-for.ts; Halden quarter test, round 2, change A). The model reads it beside the
     * check-ins open here, the check-ins they run, the message they replied to and what is waiting for their answer, and says whether it is an
     * answer in a check-in (and which), a question for Ask, an instruction for somebody, a request for a report, or a note for the record. Read
     * only when needed, and once. An instruction, a report or a question goes where it belongs here; an answer or a note is put in a check-in
     * by the code below. A reading that cannot be had is asked about in one line, never put in a check-in.
     */
    /* Words of theirs kept while they choose which check-in they are for (askWhichOne). The reading is told, so "Did you get what I said?" is read
       beside them and never filed as an answer by guess (D-242), and a next message is kept with them. */
    /* A file waits for the pick too, as it came (asHeld), and goes on the check-in they choose: Fatima's hearing invitation was asked "Which is
       this for?", she answered "2", and it was never kept (the 19 December demo recording, F1.9 and F4.D4). */
    const fileHeld = thread?.requestKind === HELD_UNTIL_THEY_PICK && fromHeld(thread.requestWords)?.kind === 'media' ? fromHeld(thread.requestWords) : null;
    const heldForAPick = thread?.requestKind === HELD_UNTIL_THEY_PICK && !fileHeld && pickWasAsked(thread?.pickPendingAt) ? thread.requestWords : null;
    const recent = heldForAPick ? [{ from: 'groundwork' as const, said: `It asked which of their open check-ins their words "${heldForAPick}" are for, and keeps those words until they choose.` }] : [];
    /* AN OFFER WAITING HEARS THEIR REPLY FIRST, whatever state their check-in is in (fix plan 15, U6: D-12-R15-01), as on every door. */
    const toTheOffer = said && userId && this.executive ? await this.executive.theReplyToTheOfferWaiting({ organizationId, userId, message: said, door: 'whatsapp' }).catch(() => null) : null;
    if (toTheOffer) { await this.whatWasDoneWithTheirMessage({ organizationId, personId: who.personId, userId, text: said, say, from }, toTheOffer); return; }
    const howItCame: HowItCame = { channel: 'whatsapp', fromAVoiceNote, repliesTo: out.repliesTo, from, recent, before: arrivedAt };
    const readAs = (words: string) => this.whatAMessageIs(organizationId, who.personId, userId, words, open, howItCame);
    /* Words that came while this was being read, unless they are one of the words they type to move about. */
    const moreWords = (): string | null => {
      const next = out.line?.next();
      return next?.kind === 'text' && !isAMovingWord(next.text, ask) && !this.isTooLong(next.text) ? next.text : null;
    };
    const readIt = async (): Promise<TheReading> => {
      reading ??= await readAs(said);
      /* For Ask, what came meanwhile is read with it, before anything is done. In a check-in each stays a turn of its own, answered together there. */
      for (let more = moreWords(); more !== null && !itIsForACheckIn(reading); more = moreWords()) {
        out.line!.take();
        said = `${said}\n${more}`;
        arrived = { kind: 'text', text: said };
        reading = await readAs(said);
      }
      return reading;
    };
    /* Words Ask hands back as for their check-in (Reply.forTheCheckIn, D-145) become the message that goes into it below. */
    const keep = (words: string, said: string) => { arrived = { kind: 'text', text: words }; first = said; };
    const elsewhere = (r: TheReading) => this.whereItGoesIfNotACheckIn(r, { organizationId, personId: who.personId, userId, text: said, say, from, keep });

    /*
     * "ASK" REACHES ASK GROUNDWORK, AND "BACK" RETURNS (survey item 2). Ask Groundwork was blocked
     * while any check-in was open, so a question became an answer in the check-in. Now "ask" (or "Ask
     * Groundwork") moves this conversation to Ask Groundwork and every message after it goes there,
     * until "back", or the check-in's name or number from the list, returns them.
     */
    if (arrived.kind === 'text' && isAnAskWord(said, ask)) {
      if (!who.personId) { await say(ASKING_NEEDS_A_ROSTER_ENTRY(ask)); return; }
      const goBackTo = isAsking(thread?.checkInId)
        ? wasIn(thread?.checkInId)
        : (open.find((c) => c.id === thread?.checkInId) ?? (open.length === 1 ? open[0] : null))?.id ?? null;
      await this.rememberAsking(organizationId, from, goBackTo);
      /* Not a member here (no membership, or a guest's): offered only their own check-ins. */
      const look = (this.prisma as any).organizationMembership?.findFirst;
      const fromOutside = typeof look === 'function' && !!userId
        ? await Promise.resolve(look.call((this.prisma as any).organizationMembership, { where: { organizationId, userId }, select: { role: true } })).then((m: any) => !m || String(m.role) === 'GUEST').catch(() => false)
        : false;
      await say(NOW_ASKING(ask, fromOutside));
      return;
    }
    /* A message right after targets were kept, about them ("Nana Ama has 2 because both refund clients are hers from last year."), goes to the goal
       reader with those targets, never to a "which is this for?" pick (D-340M). */
    if (arrived.kind === 'text' && who.personId && !A_FINISH_WORD.test(said)) {
      const aboutThem = await Promise.resolve().then(() => (this.assistant as any).aboutTheTargetsJustKept?.(organizationId, who.personId, said, { channel: 'whatsapp' }) ?? null).catch(() => null);
      if (aboutThem) { for (const part of inParts(asATextMessage(aboutThem))) await say(part); return; }
    }
    if (isAsking(thread?.checkInId) && who.personId) {
      const named = arrived.kind === 'pick' ? pickedOne(arrived.id, open) : arrived.kind === 'text' ? namedCheckIn(said, open) : null;
      if (named || (arrived.kind === 'text' && (A_BACK_WORD.test(said) || isAGreetingOrARequestToStart(said)))) {
        const target = named ?? open.find((c) => c.id === wasIn(thread?.checkInId)) ?? (open.length === 1 ? open[0] : null);
        if (target) {
          await this.notAsking(organizationId, from);
          about = target.id;
          await say(await this.backIn(target, userId!, ask, organizationId, from));
          return;
        }
        if (open.length > 1) {
          await this.askWhichOne(organizationId, from);
          await list(...whichOne(open));
          return;
        }
        if (inTheApp.length) { await say(answerItInTheApp(inTheApp[0].label)); return; }
        /* Nothing open this minute: they leave Ask, and going back is answered below with their session for this period (grounds/the-session-for-a-day.ts). */
        await this.notAsking(organizationId, from);
      } else if (arrived.kind === 'text') {
        /*
         * ONE ROAD IN ASK TOO (Halden round 3, group 5). Ask had its own routing here: everything but an instruction or a report went to Ask, so an
         * answer typed while in Ask never reached the check-in. The one reading places it like any other message: a question, a request, an
         * instruction or a report goes where those go, and an answer or a note leaves Ask and goes into their check-in, below.
         */
        if (await elsewhere(await readIt())) return;
        await this.notAsking(organizationId, from);
      } else {
        /* A file is never Ask's alone: it leaves Ask and goes where a file sent in the check-in goes. Patience stayed in Ask from her first
           receipt and every cash book after it was refused with "No check-in of yours is open" (Halden quarter test, 27 November 2026). */
        await this.notAsking(organizationId, from);
      }
    }

    /*
     * "SWITCH": the list of open check-ins again (survey item 2). With several open, moving to another and answering the list are read by the
     * model in any words ("switch to Sales", "try 2", "the second one"; Hafsah, 10 December 2026: "It should be model first"), and the one
     * they name is picked below. With no reading, the word "switch" and a bare number still work.
     */
    /* Whichever of their check-ins they name, among all they are in and not only those open this minute: Wairimu's "the Kitengela yard one" got
       the same list again, because its session was finished and the next opened on Friday (31 December 2026). */
    const alsoIn = arrived.kind === 'text' && open.length > 1 && userId ? await this.theCheckInsTheyAreInWithNothingOpen(organizationId, userId, open).catch(() => []) : [];
    if (arrived.kind === 'text' && open.length > 1 && !reading) void this.readAhead(organizationId, who.personId, userId, said, open, howItCame);
    const moving = arrived.kind === 'text' && open.length > 1 ? await this.whatTheyMeanHere(said, open, thread, alsoIn) : null;
    const movesTo = moving?.means === 'switch_check_in' && moving.checkInId
      ? open.find((c) => c.id === moving.checkInId) ?? (userId ? await this.theirSessionOf(organizationId, userId, moving.checkInId) : null) : null;
    if (arrived.kind === 'text' && !movesTo && (moving?.means === 'switch_check_in' || A_SWITCH_WORD.test(said))) {
      if (open.length > 1) {
        await this.askWhichOne(organizationId, from);
        await list(...whichOne(open));
        return;
      }
      /* Nothing open this minute: their sessions for this period, as every other message reads them (grounds/the-session-for-a-day.ts). */
      const choices = open.length || inTheApp.length || !userId ? open : (await this.theirSessionsNow(organizationId, userId)).filter((c) => !c.keptOffThePhone);
      if (choices.length > 1) {
        await this.askWhichOne(organizationId, from);
        await list(...whichOne(choices));
        return;
      }
      await say(choices.length === 1 ? ONLY_ONE_OPEN(choices[0].label, ask) : inTheApp.length ? answerItInTheApp(inTheApp[0].label)
        : await this.withNothingRunning(organizationId, userId, `They wrote "switch" to choose another check-in. None of their check-ins is running, so there is none to choose. They can write "ask" to talk to ${ask}.`, said, NONE_OPEN(ask)));
      return;
    }

    if (!open.length && inTheApp.length) {
      /*
       * A REQUEST, A DECISION OR A QUESTION IS NEVER LOST BEHIND A CHECK-IN KEPT IN THE APP (polish round 1, 25 October). Mercy asked for leave on
       * WhatsApp while a check-in waited in the app, and was told only to answer it in the app. What the reading says is not an answer goes where
       * it belongs; an answer is for the app.
       */
      if (arrived.kind === 'text' && who.personId && (await elsewhere(await readIt()))) return;
      const meant = inTheApp.find((c) => c.id === thread?.checkInId) ?? inTheApp[0];
      await say(answerItInTheApp(meant.label));
      return;
    }

    /*
     * NOTHING OPEN THIS MINUTE: THEIR SESSION FOR THIS PERIOD (Halden round 3, group 4; grounds/the-session-for-a-day.ts). A message or a file at
     * any time goes into the session of the period it is sent in, opened if it has not started, and still taking words if they finished it,
     * and gets the reply any answer or file gets. It never pulls the next session forward, so no period is used up by a message. An invitation
     * waiting, START, a greeting, and a message that is not an answer or a note go where they went before.
     */
    if (!open.length) {
      /* No "accept the email first" here: writing is accepting (people/who-this-is.ts), done above, so a check-in still waiting for an admin's
         approval, or one not started, is simply not open yet, and the message is read like anybody's (D-06-12, D-12-01, D-03-01). */
      const now = userId ? await this.theirSessionsNow(organizationId, userId) : [];
      const onThePhone = now.filter((c) => !c.keptOffThePhone);
      /* "back" goes back to this period's session; with none, there is nothing to go back to, which is not a question for Ask. A greeting or
         START goes back in only where there is a session to go back to: with none it is Ask's, below, which knows the check-ins they lead
         and when theirs opens. Hajiya's first "Hi", leading two open check-ins, was told "there is nothing to go back to" (the 19 December
         demo run, F1.8): she had asked to go back to nothing. */
      if (arrived.kind === 'text' && (A_BACK_WORD.test(said) || (isAGreetingOrARequestToStart(said) && (now.length > 0 || !who.personId)))) {
        if (onThePhone.length > 1) {
          await this.askWhichOne(organizationId, from);
          await list(...whichOne(onThePhone));
          return;
        }
        if (onThePhone.length) about = onThePhone[0].id;
        await say(onThePhone.length ? await this.backIn(onThePhone[0], userId!, ask, organizationId, from) : now.length ? answerItInTheApp(now[0].label)
          : await this.withNothingRunning(organizationId, userId, `They asked to go back to their check-in. None of their check-ins is running, so there is nothing to go back to. ${ask.charAt(0).toUpperCase()}${ask.slice(1)} is still here for them.`, said, BACK_TO_NOTHING(ask)));
        return;
      }
      if (!onThePhone.length && now.length) { await say(answerItInTheApp(now[0].label)); return; }
      /* START or a greeting with nothing open is answered by Ask, which says when their next check-in opens (decision 83). */
      if (who.personId && arrived.kind === 'text' && (beginning || isAGreetingOrARequestToStart(said))) { await say(asATextMessage(await this.assistant.respondOnWhatsApp(organizationId, who.personId, said)) || 'Noted.'); return; }
      if (arrived.kind === 'text' && who.personId) {
        /* The reading reads this period's sessions as the check-ins it could be an answer in, so it can say which. */
        open.push(...onThePhone);
        const r = await readIt();
        /* A finish word is the session's own, never Ask's: "end" after it closed was answered "I cannot answer that one yet" (gap list, 12 December). */
        if (!A_FINISH_WORD.test(said) && (await elsewhere(r))) return;
        /* One they run opens only because they asked to check in themselves (decision 1 of fix-plan-round-2), through the app's Check in yourself. */
        const theirs = r.is === 'answer' && r.checkInId && userId ? (await this.theCheckInsTheyRun(organizationId, userId)).find((g) => g.id === r.checkInId) : null;
        if (theirs && (await openTheLeadsCheckIn(this.prisma, theirs.id, organizationId, userId!).catch(() => null))) {
          open.splice(0, open.length, ...(await this.openCheckInsFor(organizationId, userId!)).filter((c) => !c.keptOffThePhone));
          beginning = true;
          /* The check-in the reading named is the one just opened for her: her words go into its session. */
          const opened = open.find((c) => c.groundId === theirs.id) ?? (open.length === 1 ? open[0] : null);
          if (opened) reading = { ...r, checkInId: opened.id } as TheReading;
        }
        if (!open.length) {
          /* In no check-in that is running: Ask's, which reads the record. A lead's news about a check-in she runs goes there too, so it is
             checked as a confirmation or a reason before anything else (D-04-R2-01, D-02-R2-01: "the lead's news goes to Ask", below). */
          /* The words, or the part of them Ask handed back as for a check-in (keep, D-145). */
          const words = arrived.kind === 'text' ? arrived.text : said;
          const reply = await this.assistant.respondOnWhatsApp(organizationId, who.personId, words, words === said ? r : null);
          await say(asATextMessage(reply) || 'Noted.');
          return;
        }
      } else if (!onThePhone.length) {
        /*
         * A file from somebody in no check-in that is running is Ask's to place, or said plainly. The check-in they are in is still a place it
         * can go when its session has not opened yet: Ngozi's list of the bills she follows, sent before her first morning, went with the
         * office's history and was never asked about (the 19 December demo recording, F4.D4). It goes on that check-in, read with its other documents.
         */
        if (arrived.kind === 'media' && userId) {
          const one = await this.theOneCheckInTheyAreIn(organizationId, userId);
          const decided = await this.aFileHasArrived(organizationId, who.personId, userId, arrived, out.fetchMedia, one, say);
          if (decided.said) return;
          /* In several, the one the file is about, as the decision read it from the file and the work of each (F5.D4). */
          const theirs = one ?? decided.into ?? null;
          if (theirs && decided.fetched) {
            try {
              const doc: any = await this.documents.upload(theirs.groundId, userId, { originalname: arrived.fileName, mimetype: decided.fetched.mimeType, buffer: decided.fetched.buffer, size: decided.fetched.buffer.length } as any, false, arrived.caption?.trim() || undefined, { sharedWithTheCheckIn: true });
              if (doc?.couldNotRead) { await say(I_COULD_NOT_OPEN_THAT_FILE); return; }
              /* What is in it, said back to them to check, by the one reader every file on a check-in has, with no session (the 19 December demo
                 run, F1.10, F4.D4): a lead does not check in, and Hajiya's hearing invitation was only told it would be asked about "when your
                 check-in opens". */
              const mine: any = await Promise.resolve((this.prisma as any).groundParticipant?.findFirst?.({ where: { groundId: theirs.groundId, userId, leftAt: null }, select: { id: true, user: { select: { firstName: true } } } })).catch(() => null);
              const readBack = mine?.id && doc?.id
                ? await Promise.resolve().then(() => (this.conversation as any).aFilesOwnReply?.({ checkInId: null, groundId: theirs.groundId, participantId: mine.id, firstName: mine.user?.firstName ?? null }, doc.id)).then((r: any) => String(r?.said ?? '').trim()).catch(() => '')
                : '';
              await say(`${whatTheFileIsCalled(arrived)} is on your check-in ${theirs.label}${arrived.caption ? `, with your note "${arrived.caption.replace(/[.\s]+$/, '')}"` : ''}.${readBack ? `\n\n${readBack}` : ''}`);
            } catch (err: any) {
              await say(aFileProblemInWords(err));
            }
            return;
          }
        }
        await say(await this.withNothingRunning(organizationId, userId, 'They sent a file. None of their check-ins is running, so it has not been added to one.', arrived.kind === 'media' ? arrived.caption ?? null : said, `${NOT_IN_A_RUNNING_CHECK_IN}, so I have not added that to one.`));
        return;
      } else {
        open.push(...onThePhone);
      }
    }

    /*
     * WHICH ONE: A REPLY BELONGS TO WHAT IT ANSWERS (Hafsah, 29 October 2026). A pick (tapped, or a number typed while the list is fresh)
     * settles it. Words are placed by the one reading, which is told the message they replied to and the last thing Groundwork sent them
     * about a check-in, and reads what they wrote beside each question waiting (change A, round 2: the last message sent no longer decides
     * on its own). A file goes with the message it replied to, or the only one open. Only when nothing ties it to one is the person asked.
     */
    let current: AnOpenCheckIn | null = null;
    /* A typed number is a pick only while the question is fresh (a-whatsapp-message-is-routed.ts). */
    const picked = arrived.kind === 'pick' ? pickedOne(arrived.id, open) : arrived.kind === 'text' && open.length > 1 ? movesTo ?? pickedFromText(arrived.text, open, thread?.pickPendingAt) : null;
    if (picked) {
      current = picked;
      about = current.id;
      await this.notAsking(organizationId, from);
      const held = thread?.requestKind === HELD_UNTIL_THEY_PICK ? thread.requestWords : null;
      if (held) {
        /* What they said or sent before they were asked which check-in goes into the one they picked, as they said or sent it (D-145). */
        await this.prisma.whatsAppThread.update({ where: { organizationId_phone: { organizationId, phone: WhatsAppService.normalize(from) } }, data: { requestKind: null, requestWords: null } }).catch(() => undefined);
        arrived = fileHeld ?? { kind: 'text', text: held };
      } else if (arrived.kind === 'pick' || movesTo || /^\s*\d{1,2}\s*$/.test(arrived.kind === 'text' ? arrived.text : '')) {
        /* The pick itself is not an answer. Open it if it is waiting, and say where they are. */
        const opened = await this.openIfWaiting(current, userId!, from);
        await say(`${sessionHeader(current)}${opened ? `\n\n${opened}` : ' Carry on where you left off.'}`);
        return;
      }
    } else if (arrived.kind === 'text' && who.personId) {
      /*
       * Words: the one reading says what they are and which check-in they answer. A question, an instruction or a report request goes there, and
       * the check-in stays where it was. "finish", and START or a greeting that begins one, are the person's own fixed words (decision 83): the
       * reading only says which check-in they are for. START or "Hi" on its own names none, so there is nothing in it to read, and nothing is
       * waited for (the fourth run, 2 January 2027: 16 to 27 seconds were spent on reading the word "Start", and its answer was not used).
       */
      const namesNone = A_START_WORD.test(said) || A_GREETING_ALONE.test(said);
      const r: TheReading = beginning && namesNone ? { is: 'answer', checkInId: null, stops: false } : await readIt();
      const only = open.length === 1 ? open[0] : null;
      const theirFixedWords = A_FINISH_WORD.test(said) || (beginning && isAGreetingOrARequestToStart(said));
      if (!theirFixedWords && (await this.whereItGoesIfNotACheckIn(r, { organizationId, personId: who.personId, userId, text: said, say, from, keep, after: only ? (answered: string) => this.sayOnceADayThatItIsStillOpen(only, organizationId, from, userId, answered, r.is === 'request') : undefined }))) return;
      /*
       * A MESSAGE GOES INTO THE CHECK-IN IT NAMES, NEVER INTO WHICHEVER IS OPEN (20-day run, sweep 1, fix B2). The reading names the check-in a
       * message is about, among those open to them and those they run. Kwabena's reason for D2U2, a check-in he runs, went in as an answer in
       * D2W2 because D2W2 was the only one open (D-377M); Grace's "add something to the water points check-in" went into Patrick's (D-03-08);
       * Harriet's confirmation of Pieter's two lines went in as her own answer (D-04-01). Named, and not one open to them, it is not an answer
       * here: news for the record goes on the check-in they run, and anything else is Ask's, which reads the record and checks a correction.
       */
      /* A check-in named by its own id, or by the check-in whose session is open (one they run and are checking in to themselves). */
      /* Where the words name none, none is guessed: it goes with the last message sent to them, or they are asked which. */
      const named = (namesNone ? null : open.find((c) => c.groundId && c.groundId === (r as any).checkInId)?.id ?? (r as any).checkInId) as string | null | undefined;
      const theirsNamed = !theirFixedWords && named && userId && !open.some((c) => c.id === named) ? await this.theirSessionOf(organizationId, userId, named) : null;
      if (theirsNamed) open.push(theirsNamed);
      /*
       * NOT AN ANSWER IN ANY SESSION OPEN TO THEM: news for the record goes on the check-in they run, and anything else is Ask's. That is a check-in
       * named that is not open to them, and a lead's note that names none: what somebody who runs a check-in says about their team is a note, not
       * an answer (the reading's own rule), so it never falls into the only session open to her (retest 1, D-04-01: Harriet's "For the borehole
       * check-in: Daniel's yield sheet ... did reach me" went into her own D2T Field plan session). Somebody who runs nothing keeps their news in
       * the session of their period, as before. Words kept while they were asked "which is this for?" go with it, so "None of them. It is
       * the reason for the targets on D2U3" carries the reason it was about (D-02-R1-02), and the question no longer waits.
       */
      const theyRun = !theirFixedWords && userId ? await this.theCheckInsTheyRun(organizationId, userId) : [];
      const notAnAnswerHere = !theirFixedWords && ((named && !theirsNamed && !open.some((c) => c.id === named)) || (r.is === 'note' && !named && theyRun.length > 0));
      if (notAnAnswerHere) {
        const words = [heldForAPick, said].filter((w) => String(w ?? '').trim()).join('\n\n');
        if (heldForAPick) await this.prisma.whatsAppThread.updateMany({ where: { organizationId, phone: WhatsAppService.normalize(from), requestKind: HELD_UNTIL_THEY_PICK }, data: { pickPendingAt: null, requestKind: null, requestWords: null, requestAskedAt: null } }).catch(() => undefined);
        /*
         * THE LEAD'S NEWS GOES TO ASK, NEVER TO A NOTE BY RULE (20-day run, retest 2, D-04-R2-01 and D-02-R2-01). Harriet's "Daniel emailed me
         * the yield sheet on 12 January, I have it" was offered as a note, so Daniel's line was never confirmed, though Ask confirms it at once
         * (assistant/a-correction-is-checked-like-a-claim.ts). Bashir's reason for Blessing's and Tolu's targets was offered as a note everybody
         * would read, and never kept with the targets. Ask's one road tries, in order, the targets just kept, a claim she confirms or settles,
         * a reason for a target, and then answers from the record, keeping a note when she asks for one (B3). The door no longer decides.
         */
        const reply = await this.assistant.respondOnWhatsApp(organizationId, who.personId, words, words === said ? r : null);
        if ((reply as any)?.notReached) return;
        for (const part of inParts(asATextMessage(reply) || 'Noted.')) await say(part);
        return;
      }
      current = theirsNamed ?? open.find((c) => c.id === named) ?? (await this.theCheckInARepliedMessageWasAbout(out.repliesTo, open))
        ?? (namesNone ? await this.theLastMessageWeSentAbout(from, open, arrivedAt) : null) ?? only;
    } else {
      /* A file or a pin: the message they replied to, the only one open, or the conversation it was sent in the middle of. */
      current = (await this.theCheckInARepliedMessageWasAbout(out.repliesTo, open)) ?? (open.length === 1 ? open[0] : null)
        ?? (userId ? await this.theConversationItWasSentIn({ organizationId, personId: who.personId, userId, from, before: arrivedAt }, arrived.kind === 'media' ? arrived.caption : '', open) : null);
    }
    /*
     * WHAT A FILE IS FOR IS DECIDED ONCE, BEFORE ANYBODY IS ASKED WHICH CHECK-IN IT GOES ON (Busara demo, B5.1 and B5.3). "I need 420 dollars for
     * transport", sent with a photo of the quote while two check-ins were open, was answered "Which is it for?", and no request was made. The
     * person is asked only where the decision is a check-in and it cannot tell which.
     */
    const file = arrived.kind === 'media'
      ? who.personId ? await this.aFileHasArrived(organizationId, who.personId, userId!, arrived, out.fetchMedia, current, say, open.length > 1) : { said: false, fetched: await out.fetchMedia(arrived.mediaId) }
      : null;
    /* When Ask said it back for a yes, the yes reaches Ask because the reading is told Ask is waiting for this person's answer, not because the
       thread was put in Ask: Patience's next twelve weeks of cash-book answers went to Ask after one receipt (Halden quarter test, R46). */
    if (file?.said) return;
    const into = (file as { into?: { groundId: string } } | null)?.into?.groundId;
    current ??= open.find((c) => !!into && c.groundId === into) ?? null;
    if (!current) {
      /* Their words wait for the pick, with any kept before, and go into the check-in they choose (D-145). They are said back, so she knows
         they were kept and what the question is about: after a reply about something else, "Which is this for?" alone was no answer to her (D-242). */
      const words = arrived.kind === 'text' ? [heldForAPick, arrived.text].filter((w) => String(w ?? '').trim()).join('\n\n') : null;
      await this.askWhichOne(organizationId, from, arrived.kind === 'media' ? asHeld(arrived) : words);
      /* Said back only when it is not simply the message she just sent: words kept from before, or the part of it Ask handed on. A file is
         said to be kept, so she knows it is not lost while she chooses. */
      const kept = arrived.kind === 'media' ? `I have kept ${whatTheFileIsCalled(arrived).toLowerCase()}, and it goes on the check-in you choose. `
        : words && words.trim() !== said.trim() ? `I have kept what you said, "${words.trim()}", and it goes into the check-in you choose. ` : '';
      await list(...whichOne(open, kept));
      return;
    }
    about = current.id;

    /* A photo or a document for this check-in. */
    if (arrived.kind === 'media') {
      const fetched = file?.fetched;
      if (!fetched) { await say('I could not fetch that file from WhatsApp. Send it again, or upload it in Groundwork.'); return; }
      /* A file opens a check-in that is waiting, as words do, and a finished one takes it for the rest of its period: the one rule mail
         follows too (grounds/the-session-for-a-day.ts, theSessionTakesIt). Patience's cash book went on a check-in that never opened, so the
         receipt she sent next had nowhere to go (Halden quarter test, 27 November 2026). */
      this.today(current, { checkInId: await theSessionTakesIt(this.prisma, { open: (id, u, written) => this.theFirstQuestion(id, u, phone, written) }, current, userId!) });
      const ground = await this.prisma.checkIn.findUnique({ where: { id: current.id }, select: { groundId: true } });
      try {
        /* What they wrote with it is what they said in the check-in, as a typed message is. Musa sent his tracker with a note every Thursday,
           nothing recorded him saying anything, and Ebele was told "Musa hasn't checked in the last 2 times, so call Musa" (Halden quarter test, 27 November 2026).
           Said first, and the file kept with the same words as its note, so the record holds which message the file came with (release review,
           round 4: the photo was stored before its caption and read as sent with the message before). */
        /* What they wrote about it straight after sending it came with it, as a caption does, where the reading takes it as words for this check-in. */
        const after = userId ? moreWords() : null;
        const aboutIt = after !== null ? await readAs(after).catch(() => null) : null;
        if (aboutIt?.is === 'answer' && (!aboutIt.checkInId || aboutIt.checkInId === current.id) && moreWords() === after) {
          out.line!.take();
          arrived = { ...arrived, caption: [arrived.caption?.trim(), after].filter(Boolean).join('\n') };
        }
        const caption = arrived.caption?.trim() || undefined;
        if (caption) await keepWhatTheySaid(this.prisma as any, this.conversation as any, current.id, caption, 'whatsapp', out.cameAt);
        /* Sent in reply during a check-in, so shared with it (Hafsah, 11 October 2026). */
        const doc: any = await this.documents.upload(ground!.groundId, userId!, { originalname: arrived.fileName, mimetype: fetched.mimeType, buffer: fetched.buffer, size: fetched.buffer.length } as any, false, caption, { sharedWithTheCheckIn: true });
        /* Where the file went, and nothing about who can see it or how it is read. Who can see it is unchanged. */
        if (doc?.couldNotRead) { await say(I_COULD_NOT_OPEN_THAT_FILE); return; }
        /* The same file again is the copy already kept, said once, and not read back as new (documents.service, `alreadyHad`). */
        if (doc?.alreadyHad) { await say(`You sent ${whatTheFileIsCalled(arrived)} already, on ${new Date(doc.firstSentAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'Africa/Lagos' })}, so I kept the first copy and did not count it twice.`); return; }
        /* What is in it, said back, as in the check-in on the web (Hafsah, 26 October 2026). Said instead of only "it is on your check-in". */
        /* A read-back the model could not give is said plainly, after the receipt; the receipt alone read as the whole answer to her note
           (Patience, w03-fin-03, R80). Her note is already on the record above. */
        /* This file's own reply, read with the files sent with it (Halden round 3, group 8): the one just kept, by its id. */
        const readBack: string = await Promise.resolve().then(() => (this.conversation as any).documentReceived?.(current.id, userId!, doc?.id ?? null)).then((r: any) => String(r?.reply ?? '').trim())
          .catch((e: any) => (e instanceof ServiceUnavailableException ? e.message : ''));
        await say(`${whatTheFileIsCalled(arrived)} is on your check-in${arrived.caption ? `, with your note "${arrived.caption.replace(/[.\s]+$/, '')}"` : ''}.${readBack ? `\n\n${readBack}` : ''}`);
      } catch (err: any) {
        await say(aFileProblemInWords(err));
      }
      return;
    }

    /* A location pin, kept with the check-in as proof of where they were when they sent it. */
    if (arrived.kind === 'location') {
      const ground = await this.prisma.checkIn.findUnique({ where: { id: current.id }, select: { groundId: true } });
      const sentAt = arrived.sentAt ?? new Date();
      const zone = thePhonesOwnZone(from) ?? undefined;
      try {
        const doc: any = await this.documents.keepALocationPin(ground!.groundId, userId!, arrived, sentAt, zone, { sharedWithTheCheckIn: true });
        await say(`${aLocationPinSaidBack(arrived, sentAt, zone)}${await this.sayOnceThatProofIsShared(doc, organizationId, from)}`);
      } catch (err: any) {
        await say(aFileProblemInWords(err));
      }
      return;
    }

    if (arrived.kind !== 'text') return;
    const text = arrived.text;

    /*
     * FINISH, MATCHED BEFORE THE STATUS IS LOOKED AT. "finish" on a session not yet opened used to be
     * discarded by the twelve-character guard below; with that guard gone it would have been written
     * into the record as the first answer. Neither is right. Say what is true.
     */
    if (A_FINISH_WORD.test(text) && current.status === 'NOT_STARTED') {
      await say('There is nothing to finish yet - this check-in has not started. Say something and I will open it.');
      return;
    }
    /* Already finished: said plainly, and this check-in is the one START or their next words go to (gap list, 12 December: START opened another). */
    if (A_FINISH_WORD.test(text) && current.status === 'COMPLETED') {
      about = current.id;
      await say(alreadyFinished(current.label));
      return;
    }
    if (A_FINISH_WORD.test(text) && current.status === 'IN_PROGRESS') {
      try {
        const understood = await Promise.resolve().then(() => this.conversation.whatWasUnderstood?.(current!.id, 'whatsapp')).catch(() => '');
        /* Not waiting for the end card: Meta's webhook will not hold a reply for fifty seconds. */
        await this.conversation.complete(current.id, userId!, { waitForTheCard: false, theyAskedToFinish: true });
        /* When it finishes, the conversation goes on to their next one this week, and what they write next goes to it (decision 106 item 1; one conversation a week). */
        const next = await this.goingOnWithTheNext(current.id, userId!, open);
        about = next?.id ?? null;
        /* The report comes from the completion listener below, off this request: four polls at four
           seconds each and a translation held Meta's webhook past its patience, and the redelivery
           was another answer. Acknowledge, and let the listener send. */
        await say(`${understood ? `${understood}\n\n` : ''}${theCheckInIsCompleteSaying(current.simplerWords)}${next ? `\n\n${next.says}` : ''}`);
      } catch (e: any) {
        /* "Not enough yet" asks for something the person can give, so it is said in the words of this door ("finish"), not the app's ("complete", "the record is still thin"). */
        await say(e?.response?.message ?? e?.message ?? 'That could not be completed yet.');
      }
      return;
    }

    /*
     * OPEN IF WAITING, THEN THE ANSWER - AND WHATEVER REFUSES, THE PERSON HEARS IT. The finish branch
     * above was wrapped; this was not. A spent balance, the answer ceiling, a paused or closed ground
     * and an already-complete check-in all throw with a carefully written sentence, and every one of
     * them went to the controller's log-only catch. The person got silence, which on a phone reads as
     * the product being dead. One try, and say() the sentence. The highest-harm line in the slice.
     */
    /* This message went to THIS check-in over WhatsApp. It is what "doing this session on WhatsApp" means for the halfway messages (whatsapp/a-check-in-left-halfway.ts): a note, never a message sent. */
    await (this.prisma as any).whatsAppSend?.create?.({ data: { organizationId, phone: from, kind: 'answered-here', checkInId: current.id, sentAt: null, failedAt: null, status: null, error: null } })?.catch?.(() => undefined);
    /*
     * A GREETING IS NEVER AN ANSWER TO A QUESTION THEY HAVE NOT SEEN (reviewer, 14 October). Somebody who accepted in the app had
     * their first question written there; their first "Hi" on WhatsApp was taken as the answer to it ("Understood. For those
     * deals..."). The question waiting is sent here first, and the next message is the answer.
     */
    if (current.status === 'IN_PROGRESS' && arrived.kind === 'text' && (beginning || isAGreetingOrARequestToStart(text))) {
      const waiting = await this.theQuestionStillWaiting(current.id, userId!, true);
      if (waiting) { await say(`${sessionHeader(current)}\n\n${waiting}`); return; }
    }
    if (beginning && current.status !== 'NOT_STARTED') { await say(`${sessionHeader(current)} Carry on where you left off.`); return; }
    try {
      let reply = '';
      if (current.status === 'NOT_STARTED') {
        /*
         * THEIR MESSAGE IS THE FIRST ANSWER, SO ONE QUESTION COMES BACK (WhatsApp test, 20 November 2026, C34). Neema's "busy today, met 3 shops
         * in westlands, 2 want samples" opened her check-in, and she got the opening ("This takes about ten minutes... What is the one thing you
         * are trying to achieve this period?") and the reply to her message in one message: two questions and the help text. A message that is
         * an answer, sent before any question reached them, opens the check-in the way Add something does ("What would you like to add?", kept
         * on the record and not sent), and only the reply to what they wrote is sent. An opening they were already sent, free or as a template,
         * and answered, stays the opening: the conversation decides that for every door (add-something.ts, theOpeningWasToldThem).
         */
        const anAnswer = !beginning && !isAGreetingOrARequestToStart(text);
        const first = await this.theFirstQuestion(current.id, userId!, phone, anAnswer ? WHAT_WOULD_YOU_LIKE_TO_ADD : undefined, (reading as TheReading | null)?.means?.kind === 'agreement');
        const theyAnsweredTheOpening = anAnswer && !!(first as any)?.personalOpening;
        /* The missed-check-ins notice, first, before the first question, for somebody on WhatsApp (Hafsah, 14 October). */
        /* Today's session, where the one asked for had a round that had closed (see today, below). */
        const missed = await this.theMissedNoticeFor(this.today(current, first), userId!);
        reply = anAnswer && !theyAnsweredTheOpening && !(first as any)?.agreedToBegin
          ? `${sessionHeader(current)}${missed ? `\n\n${missed.text}` : ''}`
          : `${sessionHeader(current)}\n\n${missed ? `${missed.text}\n\n` : ''}${first.reply}`;
        /*
         * THE DIRECT MORNING'S OWN OPENING IS THE FIRST THING THEY READ (part 3; Hafsah, 20 October 2026; conversation/the-one-thing-today).
         * With the switch on and an opening from the record, it comes first, then the missed notice; the session's number is not said. Where that opening already reached them as the free message inside the 24 hours and
         * they answered it, it is not said again: their message is the answer to it, and the missed notice goes on its own, first.
         */
        if ((first as any)?.personalOpening) {
          reply = theyAnsweredTheOpening ? missed?.text ?? '' : [first.reply, missed?.text ?? ''].filter(Boolean).join('\n\n');
        }
        if (missed) await rememberTheMissedNoticeTold(this.prisma, missed.key, 'sent').catch(() => undefined);
        /* A short first answer is still an answer. "Not much yet", "It's blocked", "Behind again" are
           twelve characters or fewer and were thrown away. Only a greeting and nothing else is not
           handed in - matched by a list, not by a length. */
        if (isAGreetingOrARequestToStart(text) || beginning) reply = await this.withTheCourtesyOfAFirstMessage(text, reply);
        if ((first as any)?.agreedToBegin) { await say(reply); return; }
        if (isAGreetingOrARequestToStart(text) || beginning) { await say(reply); return; }
      }
      const r = await this.theirWordsGoIn(current, userId!, text, reading, open, { door: 'whatsapp', ...(fromAVoiceNote ? { heard: true } : {}), ...(out.line ? { cameAt: out.cameAt, line: out.line } : {}) });
      if (r.gaveWay) { out.owes?.({ current, userId: userId!, text, open, before: [intro, reply].filter(Boolean).join('\n\n') }); return; }
      if (r.ended) about = r.next;
      reply = [reply, r.said].filter(Boolean).join('\n\n');
      await say(reply);
    } catch (e: any) {
      const said = e?.response?.message ?? e?.message ?? 'That could not be answered just now. Try again in a moment.';
      await say(Array.isArray(said) ? said.join(' ') : String(said));
    }
  }

  /* --- the report, on the phone, when a session closes anywhere --- */

  /**
   * THE REPORT REACHES THE CHANNEL THE PERSON WAS ACTUALLY USING. This returned early whenever ANY
   * thread row existed for the check-in, reasoning that the finish handler had sent it - but a thread
   * row is written on any WhatsApp interaction and deleted only in the WhatsApp finish branch, so
   * somebody who sent one message here and then finished in the app never got their report here. It
   * also required the organisation's own connection to be enabled, though sendFor falls back to the
   * platform number. The one fact that matters is whether a report send for this check-in already
   * went, and the send record says so. And it is not awaited into the request that completed the
   * session: the synthesis is polled, and that must not hold anybody's webhook or button.
   */
  @OnEvent(GroundworkEvents.CHECK_IN_COMPLETED)
  async onCheckInCompleted(e: CheckInCompletedEvent) {
    try {
      const c = await this.prisma.checkIn.findUnique({
        where: { id: e.checkInId },
        select: { id: true, sessionNumber: true, status: true, ground: { select: { id: true, organizationId: true, label: true, overWhatsApp: true, simplerWords: true } }, participant: { select: { userId: true, email: true } } },
      });
      if (!c?.participant.userId) return;
      /* Kept in the app by the lead: the report stays in the app too (survey item 5). */
      if (keptOffThePhone(c.ground)) return;
      /* A guest's report never goes to the phone of an entry on the host's list that shares their address. See a-guest-is-never-somebody-on-the-hosts-list. */
      if (await isAGuestIn(this.prisma, c.ground.organizationId, c.participant)) return;
      const person = c.participant.email ? await this.prisma.person.findFirst({ where: { organizationId: c.ground.organizationId, email: c.participant.email }, select: { phone: true } }) : null;
      /*
       * THE NUMBER ON THEIR SIGN-IN COUNTS TOO (pilots, 13 October 2026, E11). Brian finished on WhatsApp, read "Your report
       * follows in a moment." and no report came: his number was on his sign-in (saved on People), not on the roster, and
       * this read the roster alone. The roster's number first, then the one on their sign-in.
       */
      const onTheirSignIn = person?.phone ? null : await this.prisma.user.findUnique({ where: { id: c.participant.userId }, select: { phoneNumber: true } }).catch(() => null);
      const phone = person?.phone ?? onTheirSignIn?.phoneNumber ?? null;
      if (!phone) return;
      const alreadySent = await this.prisma.whatsAppSend.findFirst({ where: { checkInId: c.id, kind: { in: ['report', 'report:template'] }, sentAt: { not: null } }, select: { id: true } }).catch(() => null);
      if (alreadySent) return;
      /*
       * ONE THANK-YOU FOR ONE ANSWER (messages test after the fixes, 19 October, finding 10). Brian answered "Litigation team daily" on
       * Tuesday 13 October and was thanked. On Thursday and Friday at 07:30 he read again "Thank you, your answer for Litigation team
       * daily is in.", though he had not answered: the morning backstop re-emits a round's completion as a repair, and each repair
       * thanked him again. A repair is never somebody answering, and an answer already thanked is not thanked twice. The report itself
       * still goes, once, when there is something in it to read.
       */
      /* Nor a session the clock closed with no answer in it (fix plan, pattern 6; quarter test): "Thank you, your answer is in" went for sessions nobody answered. */
      const theirLastWords: { door?: string | null } | null = await Promise.resolve((this.prisma as any).conversationTurn?.findFirst?.({ where: { checkInId: c.id, role: 'PERSON' }, orderBy: { createdAt: 'desc' }, select: { id: true, door: true } }) ?? { id: 'unknown' }).catch(() => ({ id: 'unknown' }));
      /* Nor its report: it asks nothing of somebody who said nothing, so it stays on the page (the burden test). */
      if (!theirLastWords) return;
      /*
       * THANKED WHERE THEY ANSWERED (channels month, run 6, R6-8). Halima answered by email on Wednesday and was told by email that her answer was
       * in her check-in. The clock closed it that night, and the next morning her phone read "Thank you, your answer for Updates on what each
       * department achieved ... is in.", a channel she had not used for it, which she read beside her next email question. Whoever last wrote by
       * email, in the app or through the API was already told there; the phone only follows with a report that has something in it.
       */
      /* What was put in this check-in from another one's answer was said back in that reply (one conversation a week), so the close says so. */
      const toldWhereTheyAnswered = e.told === true || (!!theirLastWords?.door && theirLastWords.door !== 'whatsapp');
      /*
       * NOTHING ARRIVES AFTER A CLOSE THEY SAW ON THE PHONE (WhatsApp test, 20 November 2026, C28 and C29). Chidi read "Your check-in is
       * complete and on record.", wrote "finish" again, and three seconds later got "Thank you, your answer for Sales team, Q4 is in."; Neema,
       * on two organisations' rosters, got it wrapped as a first message ("This is Ask Msingi Foods. ... Not you? Reply
       * STOP."). Somebody who answered this check-in here was told at the close, in this conversation, so that close is their thank-you. Only a
       * report with something in it still follows.
       */
      const answeredHere = !!(await Promise.resolve((this.prisma.whatsAppSend as any).findFirst({ where: { checkInId: c.id, kind: 'answered-here' }, select: { id: true } })).catch(() => null));
      const thankedAlready = e.source === 'repair' || answeredHere || toldWhereTheyAnswered || !!(await this.prisma.whatsAppSend.findFirst({ where: { checkInId: c.id, kind: THANKS_ONLY, sentAt: { not: null } }, select: { id: true } }).catch(() => null));
      void this.sendTheReport(c.ground.organizationId, { id: c.id, status: c.status, sessionNumber: c.sessionNumber, label: c.ground.label, simplerWords: c.ground.simplerWords }, c.participant.userId, phone, { thankedAlready })
        .catch((err: any) => this.logger.warn(`WhatsApp report after completion failed for ${e.checkInId}: ${err?.message}`));
    } catch (err: any) {
      this.logger.warn(`WhatsApp report after completion failed for ${e.checkInId}: ${err?.message}`);
    }
  }

  /** Claims the message id. False on a redelivery, which is then not handled a second time. */
  /**
   * WHETHER THESE WORDS FROM THIS NUMBER HAVE NOT JUST COME. Claimed the way a message id is, in five-second steps, and the step before
   * is looked at too, so two copies on either side of a step edge are still one. Words sent again a moment later than that are a new answer.
   */
  private async notTheSameWordsJustNow(organizationId: string, phone: string, words: string): Promise<boolean> {
    /*
     * A yes or a no is an answer to whatever was just asked, and two questions in a row can both be answered "yes" (polish round 2:
     * Peter's "yes" to "Shall I treat this as a leave request?" and his "yes" to "Shall I send it?" came seconds apart, and the second
     * was dropped, so his leave was never sent). A redelivery of one is still caught by its message id.
     */
    if (/^\s*(?:yes|no|y|n|ok|okay|yeah|yep|nope|sure)\s*[.!]?\s*$/i.test(words)) return true;
    const said = createHash('sha1').update(words.trim().replace(/\s+/g, ' ').toLowerCase()).digest('hex').slice(0, 20);
    const step = Math.floor(Date.now() / 5000);
    const key = (n: number) => `same:${phone}:${said}:${n}`;
    try {
      if (await this.prisma.whatsAppInboundMessage.findFirst({ where: { organizationId, messageId: key(step - 1) }, select: { messageId: true } })) return false;
      await this.prisma.whatsAppInboundMessage.create({ data: { organizationId, messageId: key(step) } });
      return true;
    } catch (err: any) {
      if (err?.code === 'P2002') return false;
      /* Not being able to tell must never make a person's words vanish. */
      return true;
    }
  }

  private async firstTimeWeSeeThis(organizationId: string, messageId: string): Promise<boolean> {
    try {
      await this.prisma.whatsAppInboundMessage.create({ data: { organizationId, messageId } });
      return true;
    } catch (err: any) {
      if (err?.code === 'P2002') return false;
      /* The table being unreachable must not make every message a redelivery. */
      this.logger.warn(`Could not record inbound WhatsApp message ${messageId}: ${err?.message}`);
      return true;
    }
  }

  /**
   * A FILE SENT HERE, AND WHAT IT IS FOR (WhatsApp test, 20 November 2026, C2, C3 and C4; assistant/what-a-file-is-for.ts). Fetched and read
   * once, then decided once by Ask: with the spending request waiting for a receipt, the report that asked for material, the Desk, or the
   * check-in it was sent in. `said` is false only when it belongs on that check-in, which the caller puts it on with the file fetched here.
   */
  private async aFileHasArrived(
    organizationId: string,
    personId: string | null,
    userId: string,
    arrived: { mediaId: string; mimeType: string; fileName: string; caption: string; named?: boolean; what?: string },
    fetchMedia: (mediaId: string) => Promise<{ buffer: Buffer; mimeType: string } | null>,
    current: AnOpenCheckIn | { groundId: string; label: string; about: string | null } | null,
    say: (text: string) => Promise<void>,
    /** Several check-ins are open here, so where the file's place is not clear the caller asks which, with the file kept for the answer. */
    asksWhich = false,
  ): Promise<{ said: boolean; fetched: { buffer: Buffer; mimeType: string } | null; into?: { groundId: string; label: string } }> {
    const fetched = await fetchMedia(arrived.mediaId).catch(() => null);
    if (!personId || typeof (this.assistant as any).aFileArrived !== 'function') return { said: false, fetched };
    if (!fetched) { await say('I could not fetch that file from WhatsApp. Send it again, or upload it in Groundwork.'); return { said: true, fetched }; }
    const words = await this.documents.textOutOf({ originalname: arrived.fileName, mimetype: fetched.mimeType, buffer: fetched.buffer, size: fetched.buffer.length } as any).catch(() => '');
    /* Answered as on WhatsApp, as their words are (respondOnWhatsApp), so what it offers waits here for their yes. */
    const decided = await onWhatsApp(async () => this.assistant.aFileArrived(organizationId, personId, userId, { ...arrived, mimeType: fetched.mimeType, buffer: fetched.buffer, words }, { checkIn: current ? { label: current.label, about: 'about' in current ? current.about : (await this.whatItIsAbout(current.id).catch(() => ({} as { about?: string | null }))).about ?? null } : null, asksWhich })).catch(() => null);
    if (!decided?.reply) return { said: false, fetched, ...(decided?.into ? { into: decided.into } : {}) };
    await this.keepWhatTheySentHere(organizationId, personId, userId, arrived, fetched, words);
    await say(asATextMessage(decided.reply as any) || 'Noted.');
    return { said: true, fetched };
  }

  /**
   * A FILE SENT ON WHATSAPP WITH NO CHECK-IN TO HOLD IT IS KEPT AS IT CAME (channels month, run 9, R9-31), in the one store, through its one
   * writer (documents/a-file-as-it-came.ts), and written on the one record of what somebody sent with no check-in (InboundForward), so they can
   * ask for it back. `FILE_KEPT` is read only by what sends a person their own files; nothing passes it on again. Never with bank details.
   */
  private async keepWhatTheySentHere(organizationId: string, personId: string, userId: string, arrived: { mediaId: string; fileName: string; caption: string }, fetched: { buffer: Buffer; mimeType: string }, words: string): Promise<void> {
    const keptFileId = await keepTheFile(this.prisma, organizationId, fetched.buffer, fetched.mimeType, words);
    if (!keptFileId) return;
    const me: any = await Promise.resolve(this.prisma.person.findFirst({ where: { id: personId, organizationId }, select: { phone: true } })).catch(() => null);
    await Promise.resolve((this.prisma as any).inboundForward?.create?.({ data: {
      organizationId, personId, userId, fromAddress: me?.phone ?? 'whatsapp', toAddress: 'whatsapp', status: 'FILE_KEPT', subject: null, body: arrived.caption || null,
      attachments: [{ id: arrived.mediaId, fileName: arrived.fileName, mimeType: fetched.mimeType, keptFileId }], receivedAt: theQuietHoursNow(),
    } })).catch((err: any) => this.logger.warn(`Keeping a WhatsApp file failed: ${err?.message}`));
  }

  private async sendTheReport(organizationId: string, c: AnOpenCheckIn, userId: string, phone: string, o: { thankedAlready?: boolean } = {}) {
    const row = await this.prisma.checkIn.findUnique({ where: { id: c.id }, select: { groundId: true } });
    if (!row) return;
    /* The blanks of the two newer templates (docs/whatsapp-templates.md, 2 and 3), used only once each is approved and listed: the person's first name, the check-in, and the link to their own report. With no first name on record, neither is offered. */
    const firstName = String((await Promise.resolve((this.prisma as any).user?.findUnique?.({ where: { id: userId }, select: { firstName: true } })).catch(() => null))?.firstName ?? '').trim();
    const theirReport = `${(process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '')}/checkin/${c.id}/report`;
    const paramsFor: Record<string, string[]> = firstName
      ? { groundwork_checkin_thanks: [firstName, c.label], groundwork_your_report_ready: [firstName, c.label, theirReport] }
      : {};
    /* The read is computed; right after completion it may still be forming, so it is tried a few times. */
    let report: any = null;
    for (let i = 0; i < 4 && !report; i++) {
      report = await this.reports.sessionReport(row.groundId, c.sessionNumber, userId, organizationId).catch(() => null);
      if (!report?.whereThingsStand) { report = null; await new Promise((r) => setTimeout(r, 4000)); }
    }
    /* Already thanked, or a repair: nothing to read yet means nothing to say (finding 10). */
    if (o.thankedAlready && (!report || nothingToReadYet(report))) return;
    let text = nothingToReadYet(report) ? THANKS_YOUR_ANSWER_IS_IN(c.label) : report ? reportAsText(report, c.label) : `Your answers for ${c.label} are in and saved. Your report will be in Groundwork under Report when it is done.`;
    /* The language follows the person's own messages (reviewer, 14 October): Kevin wrote English throughout and his
       thank-you came in Swahili, from one early read of "Kilele Hotel, 40 units, paid today." */
    const theirWords: string[] = await Promise.resolve((this.prisma as any).conversationTurn?.findMany?.({ where: { checkInId: c.id, role: 'PERSON' }, select: { content: true } }) ?? [])
      .then((rows: any[]) => (Array.isArray(rows) ? rows : []).map((r) => r.content ?? '')).catch(() => [] as string[]);
    const theirLanguage = await theLanguageTheyWroteIn((this.anthropic as any)?.extract?.bind(this.anthropic), theirWords);
    text = await inTheirLanguage(this.anthropic?.respond?.bind(this.anthropic), text, theirLanguage);
    /* Outside the 24 hours it goes as groundwork_report_ready: the name and one short line, never a line break. */
    const params = reportAsTemplateBlanks(report, c.label);
    /* Retry the SEND, not the report. The synthesis, four polls and a translation are already paid for; a
       failed send is retried once with the text in hand rather than by running all of that again. */
    /* On the number the person last wrote to, so the report arrives in the same conversation (survey item 8). */
    const via = (await this.whatsapp.lastWroteTo(organizationId, phone).catch(() => null)) ?? 'theirs';
    /* Nothing agreed or open yet: a thank-you inside the 24 hours, and nothing outside them (items 22 and 23), where Release 1's switch is
       on for the organisation (release-one-sales-board); off, the notice goes as before. */
    if (!aReportWorthItsTemplate(report) && (await theReleaseOneSalesBoardIsOn(this.prisma, organizationId).catch(() => false))) {
      if (o.thankedAlready) return;
      const thanks = await this.whatsapp.sendOn(via, organizationId, phone, await inTheirLanguage(this.anthropic?.respond?.bind(this.anthropic), THANKS_YOUR_ANSWER_IS_IN(c.label), theirLanguage), { checkInId: c.id, kind: THANKS_ONLY, paramsFor });
      if (!thanks.sent) this.logger.log(`Check-in ${c.id}: nothing to read in the report yet, and outside the 24 hours there is nothing to send.`);
      return;
    }
    const first = await this.whatsapp.sendOn(via, organizationId, phone, text, { checkInId: c.id, kind: 'report', params, paramsFor });
    /* A message the organisation's own WhatsApp settings hold back is not a failure to log twice and retry (B-119): the report is in the app. */
    if (!first.sent && (isHeldByTheAddOn(first.error) || isHeldForTheNight(first.error))) return;
    if (!first.sent) {
      await new Promise((r) => setTimeout(r, 3000));
      const second = await this.whatsapp.sendOn(via, organizationId, phone, text, { checkInId: c.id, kind: 'report-retry', params, paramsFor });
      if (!second.sent) this.logger.error(`The report for check-in ${c.id} could not be sent to WhatsApp twice: ${second.error ?? 'no detail'}`);
    }
  }

  /* --- helpers --- */

  /**
   * THE ONE READING OF A MESSAGE THAT CAME IN (assistant/who-a-message-is-for.ts), on WhatsApp or by email, given what the channel knows: the check-ins open here with the
   * question waiting in each, the check-ins they run, the message they replied to and the last one sent about a check-in, and an instruction of
   * theirs said back and waiting for their yes. Ask adds what it is waiting on. Never throws: a reading that failed here is "unread", never "unclear" (R7-2). Mail to the assistant reads with it too.
   */
  async whatAMessageIs(organizationId: string, personId: string | null, userId: string | null, said: string, open: AnOpenCheckIn[], o: HowItCame): Promise<TheReading> {
    try {
      const { given, withQuestions, repliedTo, lastAbout } = await this.whatTheReadingIsGiven(organizationId, userId, said, open, o);
      /*
       * The next message of the check-in they are talking in is begun beside this reading (conversation.beginTheNextMessage). A voice note is said back first.
       */
      const started = open.filter((c) => c.status === 'IN_PROGRESS');
      const talkingIn = repliedTo ?? lastAbout ?? (started.length === 1 ? started[0] : null);
      if (talkingIn?.status === 'IN_PROGRESS' && o.channel === 'whatsapp' && !o.fromAVoiceNote) void this.conversation.beginTheNextMessage?.(talkingIn.id, said);
      const read = await this.assistant.whatTheMessageIs(organizationId, personId, given);
      /*
       * WHAT THEY END IS THE CHECK-IN THEY ARE TALKING IN (the Busara run, B3.4): the one the message they replied to, or the last thing said to
       * them, was about. Subira's "That is all for today." after the lab's question was read as said to Ask, which looked for any check-in open
       * to her and named another one. Where the reading names a check-in it is that one, and
       * after Ask spoke last it is the only one they have started: "Okay session done" went to Ask, and nothing was ended (31 December 2026).
       */
      const ends = A_FINISH_WORD.test(said) || (read as any).means?.kind === 'finished';
      if (ends && talkingIn && talkingIn.status !== 'COMPLETED' && !(read.is === 'answer' && read.checkInId) && !read.reminder) return { ...read, is: 'answer', checkInId: talkingIn.id, stops: false } as TheReading;
      /*
       * WHAT ANSWERS THE QUESTION JUST ASKED STAYS IN THE CHECK-IN THAT ASKED IT (production, 31 December 2026). Asked what they do, a tester wrote
       * "I am the team assistant", which was read as a hello to Ask; asked what they would do if nobody replied, "I will escalate to our team lead"
       * was read as a message to pass on. Neither was kept as an answer. So before a message leaves the check-in it was written in, it is read beside
       * the one question it follows, by the reading a reply to Ask's own steps already gets (itAnswersTheQuestion). With no model it goes where it was read.
       */
      const askedIn = repliedTo ?? lastAbout;
      const question = askedIn && !read.reminder && o.channel === 'whatsapp' && itMayBeTheAnswer(read) ? withQuestions.find((c) => c.id === askedIn.id)?.waiting ?? null : null;
      if (question && (await this.assistant.itAnswersWhatACheckInAsked?.(said, question))) return { ...read, is: 'answer', checkInId: askedIn!.id, stops: false, ...(read.is === 'carry' ? { passesOn: true } : {}) } as TheReading;
      return read;
    } catch {
      return { is: 'unread' };
    }
  }

  /** What the channel knows beside a message, for the one reading. Reads only. */
  private async whatTheReadingIsGiven(organizationId: string, userId: string | null, said: string, open: AnOpenCheckIn[], o: HowItCame) {
    const withQuestions = await Promise.all(open.map(async (c) => ({ id: c.id, label: c.label, waiting: userId ? await this.theQuestionStillWaiting(c.id, userId).catch(() => null) : null, ...(await this.whatItIsAbout(c.id).catch(() => ({}))) })));
    const repliedTo = await this.theCheckInARepliedMessageWasAbout(o.repliesTo, open).catch(() => null);
    const lastAbout = o.from ? await this.theLastMessageWeSentAbout(o.from, open, o.before).catch(() => null) : null;
    const recent: { from: 'them' | 'groundwork'; said: string }[] = [...(o.recent ?? [])];
    if (lastAbout) recent.push({ from: 'groundwork', said: `Its last message to them was about the check-in "${lastAbout.label}".` });
    if (repliedTo) recent.push({ from: 'them', said: `They replied to Groundwork's message about the check-in "${repliedTo.label}".` });
    const theyRun = userId ? await this.theCheckInsTheyRun(organizationId, userId) : [];
    const theyAreIn = userId ? await this.theCheckInsTheyAreInWithNothingOpen(organizationId, userId, open).catch(() => []) : [];
    const instruction: any = userId ? await Promise.resolve((this.prisma as any).persistentJob?.findFirst?.({ where: { organizationId, principalUserId: userId, state: 'proposed', kind: { startsWith: 'standing:' } }, orderBy: { createdAt: 'desc' }, select: { details: true, title: true } })).catch(() => null) : null;
    const waiting = instruction ? [{ for: 'instruction' as const, what: `Groundwork said back an instruction and is waiting for their yes: ${String(instruction.details?.question ?? instruction.title ?? '')}` }] : [];
    const given: Parameters<AssistantService['whatTheMessageIs']>[2] = { message: said, channel: o.channel, open: withQuestions, theyAreIn, theyRun, recent, waiting, sentAbout: repliedTo ? { checkInId: repliedTo.id, at: Date.now() } : await this.theLastSentAboutOneOf(o.from, open, o.before), fromAVoiceNote: o.fromAVoiceNote ?? null, ...(o.noFileCame ? { noFileCame: true } : {}) };
    return { given, withQuestions, repliedTo, lastAbout };
  }

  /**
   * THE READING OF WHAT A MESSAGE IS, STARTED WHILE WHERE IT GOES IS STILL BEING READ (31 December 2026; assistant/a-reading-started-ahead.ts), so
   * a person waits for the longer of the two and not for both. It only reads: when they are moving somewhere else it is never used, and
   * nothing was written or sent. Never waited for, and never throws.
   */
  private async readAhead(organizationId: string, personId: string | null, userId: string | null, said: string, open: AnOpenCheckIn[], o: HowItCame): Promise<void> {
    try {
      const { given } = await this.whatTheReadingIsGiven(organizationId, userId, said, open, o);
      await this.assistant.readAhead?.(organizationId, personId, given);
    } catch {
      /* The door reads it itself, as it would have. */
    }
  }

  /** The same, for a door that has not yet said which organisation a message is for: what they wrote, read as if it stays where their messages go now. */
  async readAheadIn(organizationId: string, words: string, by: { channel: 'whatsapp'; from: string; repliesTo: string | null } | { channel: 'web'; personId: string; userId: string }): Promise<void> {
    try {
      if (!words.trim() || this.isTooLong(words)) return;
      const who = by.channel === 'web' ? by : await this.whatsapp.whoIsWritingTo(organizationId, by.from);
      if (!who.personId || !who.userId) return;
      const open = (await this.openCheckInsFor(organizationId, who.userId)).filter((c) => by.channel === 'web' || !c.keptOffThePhone);
      if (!open.length) return;
      await this.readAhead(organizationId, who.personId, who.userId, words, open, by.channel === 'web' ? { channel: 'web' } : { channel: 'whatsapp', from: by.from, repliesTo: by.repliesTo, before: new Date() });
    } catch {
      /* The door reads it itself, as it would have. */
    }
  }

  /**
   * WHAT A CHECK-IN'S WORK IS, FOR THE ONE READING (R64: a finance message went to Federal, read by the check-in's name alone): its brief and its
   * three newest items not done, so a message is placed by the work it is about.
   */
  /** The one check-in they take part in that is still going, whether or not a session of it is open now; null when there are none or several. */
  private async theOneCheckInTheyAreIn(organizationId: string, userId: string): Promise<{ groundId: string; label: string; about: string | null } | null> {
    const rows: any[] = (await Promise.resolve((this.prisma as any).groundParticipant?.findMany?.({
      where: { userId, leftAt: null, ground: { organizationId, status: { notIn: A_GROUND_NO_MESSAGE_IS_ABOUT } } },
      select: { ground: { select: { id: true, label: true, brief: true } } },
    })).catch(() => [])) ?? [];
    const grounds = [...new Map(rows.filter((r) => r?.ground?.id).map((r) => [String(r.ground.id), r.ground])).values()];
    return grounds.length === 1 ? { groundId: String(grounds[0].id), label: String(grounds[0].label ?? 'your check-in'), about: grounds[0].brief ?? null } : null;
  }

  private async whatItIsAbout(checkInId: string): Promise<{ about?: string | null; items?: string[]; runBy?: string | null }> {
    const ci: any = await Promise.resolve(this.prisma.checkIn.findUnique?.({ where: { id: checkInId }, select: { groundId: true, ground: { select: { brief: true, initiator: { select: { firstName: true, lastName: true } } } } } })).catch(() => null);
    if (!ci?.groundId) return {};
    const items: any[] = (await Promise.resolve((this.prisma as any).workItem?.findMany?.({ where: { groundId: ci.groundId, NOT: { stage: STAGE_DONE } }, orderBy: { updatedAt: 'desc' }, take: 3, select: { name: true } })).catch(() => [])) ?? [];
    /* Who runs it, so "Baraka, the compressor failed" from somebody in it is read as news about the work, not a message to pass on (round 8, R8-1). */
    const runBy = [ci.ground?.initiator?.firstName, ci.ground?.initiator?.lastName].filter(Boolean).join(' ').trim() || null;
    return { about: ci.ground?.brief ?? null, items: items.map((i) => String(i.name)), runBy };
  }

  /**
   * WHERE A MESSAGE GOES WHEN THE READING SAYS IT IS NOT FOR A CHECK-IN. A message for a named person is said back and carried on their yes
   * (assistant/a-message-is-carried.ts). An instruction is said back with who will be asked, and sent only on their
   * yes (team-loop, through executive-onboarding); a request for a report starts one (reports-on-request); anything else is Ask's. A message that
   * the model read and could not place is asked about in one line. False for what goes into a check-in (itIsForACheckIn, the one rule): a
   * private note never does, and goes to Ask, which keeps it for them alone. `after` follows Ask's answer, unless a say-back waits.
   */
  /** A message carried, or their answer to one waiting: kept with Ask's turns, and said with what else they asked, in one reply. */
  private async whatWasDoneWithTheirMessage(c: { organizationId: string; personId: string | null; userId: string | null; text: string; say: (t: string) => Promise<void>; from?: string | null }, back: string): Promise<void> {
    /* Words held while they choose a check-in, read beside this message and placed as a message to pass on, are dealt with: the choice
       no longer waits (D-257A: Mercy's complaint about Tomas was passed to Wanjiru and still waited for her to pick a check-in). */
    if (c.from) await this.prisma.whatsAppThread.updateMany({ where: { organizationId: c.organizationId, phone: WhatsAppService.normalize(c.from), requestKind: HELD_UNTIL_THEY_PICK }, data: { pickPendingAt: null, requestKind: null, requestWords: null, requestAskedAt: null } }).catch(() => undefined);
    /* Kept with Ask's own turns, so "Did she get it?" next is read with it (D-300A). */
    if (c.personId) await Promise.resolve().then(() => this.assistant.keepWhatAnotherDoorSaid?.(c.organizationId, c.personId!, c.text, back, 'a_message_carried')).catch(() => undefined);
    /* What else they asked beside a message that went goes to Ask, by its own road, never back to the carry, and its answer goes in the same
       reply as what was sent (D-243M: Kwabena read "I have sent Efua your message" and his question was answered in a second message). */
    const rest = c.personId ? await theRestOfWhatWentAtOnce(this.prisma, c.organizationId, c.userId).catch(() => null) : null;
    const answer = rest && c.personId ? await this.assistant.respondOnWhatsApp(c.organizationId, c.personId, rest).catch(() => null) : null;
    const said = answer && !answer.notReached ? asATextMessage(answer) : '';
    for (const part of inParts(said ? `${back}\n\n${said}` : back)) await c.say(part);
  }

  private async whereItGoesIfNotACheckIn(r: TheReading, c: { organizationId: string; personId: string | null; userId: string | null; text: string; say: (t: string) => Promise<void>; from?: string | null; after?: (answered: string) => Promise<string>; keep?: (words: string, said: string) => void }): Promise<boolean> {
    if (itIsForACheckIn(r)) return false;
    if (r.is === 'unclear') { await c.say(WHAT_DID_YOU_MEAN); return true; }
    /* Several things asked in one message are Ask's to split and answer, each by its own road (eachAskAnswered), so none is lost to the first. */
    const oneThing = !r.means?.asks || !c.personId;
    /* A message for a named person, from anybody, in a check-in or not: said back with what the record holds, and carried the same day on their yes (Halden round 3, group 12). */
    /* An instruction for Groundwork to ask their people something is the same road: offered here, so its yes is heard here, and kept with the conversation. */
    if (oneThing && (r.is === 'carry' || r.is === 'instruction') && this.executive) {
      const asked = { organizationId: c.organizationId, userId: c.userId, message: c.text };
      const back = await onWhatsApp(() => (r.is === 'carry' ? this.executive!.aCarry({ ...asked, checkInId: r.checkInId }) : this.executive!.anInstruction(asked))).catch(() => null);
      if (back) { await this.whatWasDoneWithTheirMessage(c, back); return true; }
    }
    /* A report: the one they have open hears it (reports-on-request, S8), or a new one starts. The reading is told one is open, so a yes to its outline is read as this. */
    if (oneThing && r.is === 'document' && this.reportsOnRequest && c.userId) {
      /* Its lines on WhatsApp later come out in the language this was asked in (run 6, R6-27). */
      const replyTo = c.from ? { phone: c.from, ...(r.language ? { language: r.language } : {}) } : null;
      const started = await this.reportsOnRequest.start({ organizationId: c.organizationId, userId: c.userId, message: c.text, channel: 'whatsapp', replyTo }).catch(() => null);
      if (started?.said) {
        /* Kept with Ask's own turns, as a message carried is, so the outline is the last thing said and her "Yes." is read as the yes to it (the
           21 December demo run, F4.E6: it was read against the Ask answer before, and the report was never written). */
        if (c.personId) await Promise.resolve().then(() => this.assistant.keepWhatAnotherDoorSaid?.(c.organizationId, c.personId!, c.text, started.said, 'report_on_request')).catch(() => undefined);
        for (const part of inParts(started.said)) await c.say(part);
        return true;
      }
    }
    if (!c.personId) return false;
    const answer = await this.assistant.respondOnWhatsApp(c.organizationId, c.personId, c.text, r);
    /* Not answered because of our failure: their question is kept and answered later, so nothing more is said now (NotReachedNow). */
    if (answer.notReached) return true;
    /* Words of theirs for their check-in (D-145): what Ask answered is said, and the words go on into the check-in they mean, below. */
    if (answer.forTheCheckIn && c.keep) {
      c.keep(answer.forTheCheckIn, asATextMessage(answer));
      return false;
    }
    /* One question waits at a time: while something of Ask's waits for their answer, a yes or a question it asked, their check-in is not opened or offered after it, so
       their next words go to what waits (20-day run, D-089; the Busara run, B3.1 and B3.4). Read on this door, where what was asked on it is seen. It opens once that is settled. */
    const me = c.after ? await this.prisma.person.findUnique({ where: { id: c.personId }, select: { externalId: true } }).catch(() => null) : null;
    const waits = me ? await onWhatsApp(() => whatWaitsForTheirAnswer(this.prisma, c.organizationId, me.externalId)).catch(() => null) : null;
    const answered = asATextMessage(answer) || 'Noted.';
    for (const part of inParts(`${answered}${c.after && (!waits || waits.aside) ? await c.after(answered) : ''}`)) await c.say(part);
    return true;
  }

  /**
   * THE CHECK-INS THEY ARE IN WITH NOTHING OPEN THIS MINUTE (20-day run, sweep 1, D-03-08), by their check-in's id, so the one reading can name
   * one: Grace's "can you add something to the water points check-in" went into Patrick's outreach plan, the only one open, because the reading
   * was never told Water points was hers. Never one they run, never one waiting for approval, ended or held.
   */
  async theCheckInsTheyAreInWithNothingOpen(organizationId: string, userId: string, open: AnOpenCheckIn[]): Promise<{ id: string; label: string; about: string | null }[]> {
    const openGrounds: any[] = open.length ? ((await Promise.resolve(this.prisma.checkIn.findMany({ where: { id: { in: open.map((c) => c.id) } }, select: { groundId: true } })).catch(() => [])) ?? []) : [];
    const rows: any[] = (await Promise.resolve(this.prisma.groundParticipant.findMany({
      where: { userId, leftAt: null, partyType: { not: 'INITIATOR' as any }, ground: { organizationId, status: { notIn: [...A_GROUND_IS_OVER, ...A_GROUND_HAS_STOPPED, ...A_GROUND_IS_HELD, 'AWAITING_APPROVAL'] as any } } },
      select: { groundId: true, ground: { select: { label: true, brief: true } } },
    })).catch(() => [])) ?? [];
    return rows.filter((r) => r?.groundId && !openGrounds.some((o) => o?.groundId === r.groundId)).map((r) => ({ id: r.groundId, label: r.ground?.label ?? 'a check-in', about: r.ground?.brief ?? null }));
  }

  /** Their session for this period of a check-in they are in, named by the reading though nothing of it is open this minute. Null when it has none. */
  async theirSessionOf(organizationId: string, userId: string, groundId: string): Promise<AnOpenCheckIn | null> {
    const p: any = await Promise.resolve(this.prisma.groundParticipant.findFirst({ where: { groundId, userId, leftAt: null, partyType: { not: 'INITIATOR' as any }, ground: { organizationId } }, select: { id: true } })).catch(() => null);
    const session = p?.id ? await theSessionForADay(this.prisma, p.id).catch(() => null) : null;
    if (!session?.id) return null;
    const listed = await this.listedAsOpen(organizationId, await this.prisma.checkIn.findMany({ where: { id: session.id }, select: THE_LISTED_SELECT }));
    return listed.find((c) => !c.keptOffThePhone) ?? null;
  }

  /** The check-ins this person runs and could check in to themselves, by name, with what each is about and the client it is for. */
  async theCheckInsTheyRun(organizationId: string, userId: string): Promise<{ id: string; label: string; about?: string; client?: string }[]> {
    const runs: any[] = (await Promise.resolve((this.prisma as any).ground?.findMany?.({
      where: { organizationId, initiatorId: userId, status: { notIn: [...A_GROUND_IS_OVER, ...A_GROUND_HAS_STOPPED, ...A_GROUND_IS_HELD] } },
      select: { id: true, label: true, brief: true },
    })).catch(() => [])) ?? [];
    const clients = await theClientsOf(this.prisma, runs.map((r) => r.id));
    return runs.map((r) => ({ id: r.id, label: r.label ?? 'a check-in you run', ...(r.brief ? { about: r.brief } : {}), ...(clients.has(r.id) ? { client: clients.get(r.id) } : {}) }));
  }

  /**
   * THEIR SESSION FOR THIS PERIOD IN EACH CHECK-IN THEY ARE IN THAT IS RUNNING (grounds/the-session-for-a-day.ts), listed as the open ones are.
   * Read when nothing is open this minute, so a message or a file at any time has the session of its period to go in, by WhatsApp and by mail
   * alike. Never one they run: the lead checks in when she chooses (decision 133).
   */
  async theirSessionsNow(organizationId: string, userId: string): Promise<AnOpenCheckIn[]> {
    const ids = await theirSessionsNow(this.prisma, organizationId, userId, (s) => this.logger.warn(s));
    if (!ids.length) return [];
    return this.listedAsOpen(organizationId, await this.prisma.checkIn.findMany({ where: { id: { in: ids } }, orderBy: { createdAt: 'asc' }, select: THE_LISTED_SELECT }));
  }

  /** What a message means at the door, by Ask's one reader (assistant/what-a-message-means-at-the-door.ts). Null with no reading. */
  async whatItMeans(message: string, where: WhereTheyStand): Promise<WhatTheyMeanAtTheDoor | null> {
    if (!message?.trim() || typeof (this.assistant as any)?.whatItMeans !== 'function') return null;
    return (this.assistant as any).whatItMeans(message, where).catch(() => null);
  }

  /** The same reading beside the check-ins open for them here and the list just sent: whether they are moving to another. */
  private whatTheyMeanHere(words: string, open: AnOpenCheckIn[], thread: any, alsoIn: { id: string; label: string }[] = []): Promise<WhatTheyMeanAtTheDoor | null> {
    return this.whatItMeans(words, {
      channel: 'whatsapp',
      openCheckIns: open.map((c) => ({ id: c.id, label: c.label })),
      alsoIn: alsoIn.map((c) => ({ id: c.id, label: c.label })),
      listOffered: pickWasAsked(thread?.pickPendingAt) ? 'check_ins' : null,
      talkingToTheAssistant: isAsking(thread?.checkInId),
    });
  }

  /**
   * THE CONVERSATION GOES ON TO THEIR NEXT CHECK-IN THIS WEEK, IN THE SAME MESSAGE (ConversationService.theNextThisWeek): its question, or, where
   * nothing is prepared to ask, the offer it always made. After the last of the week it ends with their hours (theWeeksHours), which are about no check-in. Where the next one cannot be read, the one closing soonest is offered as before.
   */
  private async goingOnWithTheNext(finishedId: string, userId: string, open: AnOpenCheckIn[]): Promise<{ id: string | null; says: string } | null> {
    try {
      const next = await this.conversation.theNextThisWeek(finishedId, userId, 'whatsapp');
      if (next) return { id: next.checkInId, says: next.says ? theNextQuestion(next.label, next.says) : theNextOne(next) };
      const hours = await this.conversation.theWeeksHours(finishedId, userId);
      return hours ? { id: null, says: hours } : null;
    } catch (err: any) {
      this.logger?.warn?.(`The next check-in after ${finishedId} could not be read: ${err?.message ?? err}`);
      const next = closingSoonestFirst(open.filter((c) => c.id !== finishedId))[0];
      return next ? { id: next.id, says: theNextOne(next) } : null;
    }
  }

  /** Public so mail to the assistant asks the same question WhatsApp does, rather than a second copy of it. */
  async openCheckInsFor(organizationId: string, userId: string): Promise<AnOpenCheckIn[]> {
    /* A session Groundwork has closed is COMPLETED from that moment (one state, 29 October), so it is not here. */
    const rows = (await this.prisma.checkIn.findMany({
      where: {
        /* Not a session of a check-in that has ended or is held (two-week check, Peter): his plan ended on 8 January, its last session was
           still open, his replies went to it, and he read "This check-in is closed" twice. */
        participant: { userId, ground: { organizationId, status: { notIn: ['RESOLVED', 'CLOSED', 'STALLED', 'PAUSED'] as any } } },
        status: { in: [CheckInStatus.NOT_STARTED, CheckInStatus.IN_PROGRESS] },
        /* And one already asked about in this week's conversation, before its own day (grounds/one-conversation-a-week.ts). */
        OR: [{ availableFrom: null }, { availableFrom: { lte: new Date() } }, { sessionReadyNotifiedAt: { not: null } }],
      },
      orderBy: { createdAt: 'asc' },
      select: THE_LISTED_SELECT,
    }));
    return this.listedAsOpen(organizationId, rows);
  }

  /** Sessions as a person is shown them: two of the same name told apart, the one closing soonest first. */
  private async listedAsOpen(organizationId: string, rows: any[]): Promise<AnOpenCheckIn[]> {
    /* Two of the same name are told apart by when each started (or who runs it), so "You have two check-ins open" can be answered. */
    const said = namesTheyCanTellApart(rows.map((r) => ({ id: r.id, label: r.ground.label, startedAt: r.ground.createdAt, leadName: r.ground.initiator?.firstName })));
    const zone = await theOrganisationsZone(this.prisma as any, organizationId).catch(() => null);
    /* Joined on a later round with no session of it before this one, it is her first (run 6, R6-27); "session 1" already says so. Unknown reads as not her first. */
    const earlier = await Promise.all(rows.map((r) => (r.participantId && r.sessionNumber > 1
      ? Promise.resolve((this.prisma.checkIn as any).count?.({ where: { participantId: r.participantId, sessionNumber: { lt: r.sessionNumber } } })).catch(() => null)
      : Promise.resolve(null))));
    /* The one closing soonest first (decision 106 item 1), by the same due date the reminders use. */
    return closingSoonestFirst(rows.map((r, i) => ({
      id: r.id, groundId: r.groundId, status: r.status, sessionNumber: r.sessionNumber, label: said.get(r.id) ?? r.ground.label, simplerWords: r.ground.simplerWords, keptOffThePhone: keptOffThePhone(r.ground),
      openedAt: r.availableFrom ?? r.createdAt ?? null,
      dueAt: whenItIsDue(r.availableFrom ?? r.createdAt, r.ground as any, zone),
      ...(earlier[i] === 0 ? { theirFirst: true } : {}),
    })));
  }

  /**
   * THE SIGN-IN A ROSTER ENTRY ACTS AS, whichever door they came in by (WhatsApp, or mail to their assistant): the account linked to them, or
   * else the one their invitation makes when the company's roster is its own word for who they are. Null when there is neither.
   */
  async theirCheckInAccount(organizationId: string, personId: string): Promise<string | null> {
    let userId: string | null = null;
    try { userId = await this.checkIns.actingAs(organizationId, personId); } catch { userId = null; }
    return userId ?? (await this.acceptTheInvitationsWaiting(organizationId, { personId, userId: null }).catch(() => null));
  }

  /** The invitations waiting for whoever wrote, accepted by their writing: the one rule for WhatsApp and mail (people/who-this-is.ts). Their sign-in, or null. */
  async acceptTheInvitationsWaiting(organizationId: string, who: { personId: string | null; userId: string | null; email?: string | null }): Promise<string | null> {
    const participants = this.participants;
    return acceptTheInvitationsWaiting(this.prisma, participants ? (token) => participants.accept(token) : null, organizationId, who, (said) => this.logger?.log?.(said));
  }

  /** What is open for them in one organisation, or waits to be accepted there: the one answer the list of organisations and every reading of where a message goes are given. */
  async whatIsOpenFor(organizationId: string, who: { personId: string | null; userId: string | null }): Promise<{ id: string; label: string; keptOffThePhone?: boolean }[]> {
    const [open, { waiting }] = await Promise.all([who.userId ? this.openCheckInsFor(organizationId, who.userId) : Promise.resolve([] as AnOpenCheckIn[]), theInvitationsWaitingFor(this.prisma, organizationId, who)]);
    return [...open.map((c) => ({ id: c.id, label: c.label, keptOffThePhone: c.keptOffThePhone })), ...waiting.filter((w) => !open.some((c) => c.groundId === w.groundId)).map((w) => ({ id: String(w.groundId), label: String(w.ground?.label ?? 'a check-in') }))];
  }

  /** Their words go into their check-in, and what comes back is its reply, with what is next where it ended: the one road for WhatsApp and Ask on the web. */
  private async theirWordsGoIn(current: AnOpenCheckIn, userId: string, text: string, reading: TheReading | null, open: AnOpenCheckIn[], how: { door: 'whatsapp' | 'web'; heard?: boolean; cameAt?: Date; line?: TheLine; theirTurnLeftWithoutAReply?: boolean }): Promise<{ said: string; ended: boolean; next: string | null; gaveWay?: boolean }> {
    /* With the one reading of it, so the check-in does not read what they mean a second time (R12-21). */
    const r = await withTheReadingOf(text, reading, async () => await this.conversation.sendMessage(current.id, userId, text, how));
    if (!r.sessionComplete) return { said: r.reply, ended: false, next: null, ...(r.gaveWay ? { gaveWay: true } : {}) };
    /* It ended on its own (Hafsah, 26 October 2026): they are told it is done and what comes next, never asked to reply "finish". */
    const next = await this.goingOnWithTheNext(current.id, userId, open);
    return { said: [endingWithoutTheFinishLine(r.reply), theCheckInIsCompleteSaying(current.simplerWords), next?.says].filter(Boolean).join('\n\n'), ended: true, next: next?.id ?? null };
  }

  /** A check-in answered in Ask on the web. With no words, it is opened, or gone back to, and its question is said. */
  async inTheirCheckInFromAsk(current: AnOpenCheckIn, userId: string, text: string | null, reading: TheReading | null, open: AnOpenCheckIn[]): Promise<string> {
    try {
      const begun = current.status !== 'NOT_STARTED';
      const here = begun ? '' : `This is your check-in "${current.label}", and we can do it here.`;
      if (!text) return begun ? (await this.theQuestionStillWaiting(current.id, userId, true)) ?? `We are in your check-in "${current.label}". Carry on where you left off.` : `${here}\n\n${(await this.theFirstQuestion(current.id, userId, `ask:${userId}`)).reply}`;
      if (!begun) {
        const first = await this.theFirstQuestion(current.id, userId, `ask:${userId}`, WHAT_WOULD_YOU_LIKE_TO_ADD, (reading as any)?.means?.kind === 'agreement');
        if (first?.agreedToBegin) return `${here}\n\n${first.reply}`;
      }
      const { said } = await this.theirWordsGoIn(current, userId, text, reading, open, { door: 'web' });
      return [here, said].filter(Boolean).join('\n\n');
    } catch (e: any) {
      const said = e?.response?.message ?? 'That could not be answered just now. Please send it again in a moment.';
      return Array.isArray(said) ? said.join(' ') : String(said);
    }
  }

  /** The words of a voice note, heard before it is known which organisation it is for. Kept only in memory, for the hearing below, so it is heard once. */
  async heardAtTheDoor(message: any, organizationIds: string[]): Promise<string | null> {
    const note = whatArrived(message);
    if (note.kind !== 'media' || note.what !== 'recording') return null;
    const fetched = await this.whatsapp.fetchMediaOn('ours', '', note.mediaId);
    if (!fetched) return null;
    const heard = await this.transcriber.transcribe({ buffer: fetched.buffer, mimeType: fetched.mimeType || note.mimeType, fileName: note.fileName, names: [...new Set((await Promise.all(organizationIds.map((id) => theNamesThisOrganisationUses(this.prisma, id)))).flat())] });
    if (!heard.ok) return null;
    if (this.heardBefore.size > 200) this.heardBefore.clear();
    this.heardBefore.set(note.mediaId, heard);
    return heard.text;
  }
  private readonly heardBefore = new Map<string, Awaited<ReturnType<Transcriber['transcribe']>>>();

  /** The last thing Groundwork said to this number's person in this organisation, in their check-in or in Ask. */
  async whatWasLastSaidTo(organizationId: string, from: string): Promise<string | null> {
    const who = await this.whatsapp.whoIsWritingTo(organizationId, from);
    if (!who.personId && !who.userId) return null;
    const said = await onWhatsApp(() => whatWasSaidJustBefore(this.prisma, organizationId, { personId: who.personId, userId: who.userId }));
    return said.filter((t) => t.from === 'groundwork').pop()?.said ?? null;
  }

  /** What the message a person replied to, or whose button they pressed, was about: the organisation and check-in the send record holds against its id (the reply's context). */
  async whatARepliedMessageWasAbout(messageId: string | null | undefined): Promise<{ organizationId: string | null; checkInId: string | null } | null> {
    if (!messageId) return null;
    return (await (this.prisma.whatsAppSend as any).findFirst?.({ where: { providerMessageId: messageId }, select: { organizationId: true, checkInId: true } })?.catch?.(() => null)) ?? null;
  }

  private async theCheckInARepliedMessageWasAbout(messageId: string | null | undefined, open: AnOpenCheckIn[]): Promise<AnOpenCheckIn | null> {
    const sent = await this.whatARepliedMessageWasAbout(messageId);
    return sent?.checkInId ? open.find((c) => c.id === sent.checkInId) ?? null : null;
  }

  /**
   * The open check-in the last message Groundwork sent this number was about: an opening, a reminder, or its own reply. Only the very last message:
   * after Ask or a lead's own work answered him, the last thing said was not about a check-in, and the reading was told it was, from a reminder
   * sent before (retest 1, D-02-R1-01: Kwabena's "Thanks, that's all from me for now" after work on D2U2 closed D2W2). And only while no other
   * check-in of theirs has opened since: Grace's "Start" on Monday 25 January went to her outreach plan, last written to her on the 14th, though
   * her water points session had opened that morning (31 December 2026).
   */
  private async theLastMessageWeSentAbout(from: string, open: AnOpenCheckIn[], before?: Date): Promise<AnOpenCheckIn | null> {
    /* Before this message came: "Give me a moment", said while it is read, is not what they were answering. */
    const last = await (this.prisma.whatsAppSend as any).findFirst?.({
      where: { phone: { in: formsOfTheSameNumber(from) }, sentAt: { not: null }, ...(before ? { createdAt: { lt: before } } : {}) },
      orderBy: { createdAt: 'desc' },
      select: { checkInId: true, createdAt: true },
    })?.catch?.(() => null);
    if (!last?.checkInId) return null;
    const openedSince = last.createdAt && open.some((c) => c.id !== last.checkInId && c.openedAt && c.openedAt > new Date(last.createdAt) && c.openedAt <= new Date());
    return openedSince ? null : open.find((c) => c.id === last.checkInId) ?? null;
  }

  /** The last message sent to this number about a check-in open to them, and when, whatever was said to them since (who-asked-last.ts). */
  private async theLastSentAboutOneOf(from: string | null | undefined, open: AnOpenCheckIn[], before?: Date): Promise<{ checkInId: string; at: number } | null> {
    if (!from || !open.length) return null;
    const last: any = await Promise.resolve((this.prisma.whatsAppSend as any).findFirst?.({
      where: { phone: { in: formsOfTheSameNumber(from) }, sentAt: { not: null }, checkInId: { in: open.map((c) => c.id) }, ...(before ? { createdAt: { lt: before } } : {}) },
      orderBy: { createdAt: 'desc' }, select: { checkInId: true, createdAt: true },
    })).catch(() => null);
    return last?.checkInId && last.createdAt ? { checkInId: last.checkInId, at: new Date(last.createdAt).getTime() } : null;
  }

  /**
   * A PHOTO SENT STRAIGHT AFTER THEIR ANSWER BELONGS WITH THAT ANSWER (Hafsah, the Busara brief: "Confirm, don't fill in"). Somebody in two
   * check-ins answered one, sent the photo of it, and was asked which of the two it was for. The conversation under way settles it only where
   * nothing points elsewhere: the last thing said to them is about that check-in, and so is the last thing they said, within the hour. An answer
   * that was split between two check-ins settles nothing, and what they wrote with the file is read first, by the one reading, for the check-in it
   * names. Null where it is not settled, and they are asked.
   */
  private async theConversationItWasSentIn(who: { organizationId: string; personId: string | null; userId: string; from: string; before: Date }, caption: string, open: AnOpenCheckIn[]): Promise<AnOpenCheckIn | null> {
    if (open.length < 2) return null;
    if (caption?.trim()) {
      const r = await this.whatAMessageIs(who.organizationId, who.personId, who.userId, caption.trim(), open, { channel: 'whatsapp', from: who.from, before: who.before });
      const named = open.find((c) => c.id === (r as any).checkInId || (c.groundId && c.groundId === (r as any).checkInId));
      if (named || r.is === 'unread' || r.is === 'unclear') return named ?? null;
    }
    const lastSaid = await this.theLastMessageWeSentAbout(who.from, open, who.before);
    if (!lastSaid) return null;
    const theirs: { checkInId: string; createdAt: Date }[] = await Promise.resolve((this.prisma.conversationTurn as any).findMany?.({
      where: { role: 'PERSON', createdAt: { gte: new Date(who.before.getTime() - AN_ANSWER_IS_RECENT_MS), lte: who.before }, checkIn: { participant: { userId: who.userId, ground: { organizationId: who.organizationId } } } },
      orderBy: { createdAt: 'desc' }, take: 20, select: { checkInId: true, createdAt: true },
    })).then((r) => (Array.isArray(r) ? r : []), () => []);
    if (theirs[0]?.checkInId !== lastSaid.id) return null;
    const splitWith = theirs.some((t) => t.checkInId !== lastSaid.id && new Date(theirs[0].createdAt).getTime() - new Date(t.createdAt).getTime() < ONE_ANSWER_MS);
    return splitWith ? null : lastSaid;
  }

  /**
   * The sentence that sending proof here shares it, with a leading space, the first time this number
   * ever sends something that was kept shared; '' every other time. Said only when it is true: a file
   * kept private (adding documents switched off) is not announced as seen by the lead. The note that it
   * was said is written before it is said, so a second message arriving at once does not repeat it.
   */
  private async sayOnceThatProofIsShared(doc: any, organizationId: string, from: string): Promise<string> {
    if (doc?.visibility !== 'OPEN') return '';
    return (await theFirstTimeThisIsSaidTo(this.prisma, from, TOLD_PROOF_IS_SHARED, organizationId)) ? ` ${PHOTOS_YOU_SEND_HERE_ARE_PROOF}` : '';
  }

  /**
   * THAT THE CHECK-IN IS STILL OPEN, SAID ONCE A DAY FOR EACH CHECK-IN (Hafsah, 24 November 2026). It ended every reply Ask gave while a
   * check-in was open: five times in two minutes while she set up another one. The note that it was said is kept in the send log, as the
   * other things said once are (said-once-to-a-number.ts), so it is said again the next day, never on every reply.
   * One that has not begun simply begins, with its first question, so whatever they write next is their answer (run 13, R13-11: "Reply
   * START when you are ready" asked for a command word to start a conversation).
   */
  private async sayOnceADayThatItIsStillOpen(current: AnOpenCheckIn, organizationId: string, from: string, userId: string | null, answered = '', somethingWasDone = false): Promise<string> {
    /* Nothing is added when the answer already names it ("what are my check-ins?" lists it): it would say the same thing twice (W13, 10 December 2026). */
    if (current.label && answered.includes(current.label)) return '';
    /* A session of theirs with nothing on record to ask them waits for its own opening: its usual question is not put into the answer that something
       else was done. A question they asked still begins it, as before (R13-11). */
    if (somethingWasDone && current.status === 'NOT_STARTED') {
      const row = await Promise.resolve((this.prisma.checkIn as any)?.findUnique?.({ where: { id: current.id }, select: { groundId: true, participantId: true, sessionNumber: true } })).catch(() => null);
      const waits = row ? await whatIsOpenFor(this.prisma, row).catch(() => null) : null;
      if (waits?.hadASessionBefore && !waits.things.length) return '';
    }
    const today = new Date().toISOString().slice(0, 10);
    if (!(await theFirstTimeThisIsSaidTo(this.prisma, from, `${TOLD_IT_IS_STILL_OPEN}:${current.id}:${today}`, organizationId))) return '';
    const first = current.status === 'NOT_STARTED' && userId ? await this.openIfWaiting(current, userId, from).catch(() => null) : null;
    /* Named as people call it: "Your Monday check-in", never "Your check-in "Monday check-in"". The question is the check-in's own (conversation.open). */
    if (first) return `\n\n${/\bcheck-?in\b/i.test(current.label) ? `Your ${current.label}` : `Your check-in for ${current.label}`} is open.\n\n${first}`;
    return `\n\nYour check-in for ${current.label} is still open. Reply here to carry on with it.`;
  }

  /** Not talking to Ask Groundwork any more, and no pick waiting. Which check-in a message is for is never kept here: it is what it answers. */
  private async notAsking(organizationId: string, from: string) {
    const phone = WhatsAppService.normalize(from);
    await this.prisma.whatsAppThread.updateMany({ where: { organizationId, phone }, data: { checkInId: null, pickPendingAt: null } }).catch(() => undefined);
  }

  /** Talking to Ask Groundwork now, with the check-in to go back to. */
  private async rememberAsking(organizationId: string, from: string, goBackTo: string | null) {
    const phone = WhatsAppService.normalize(from);
    const checkInId = `${ASKING}${goBackTo ?? ''}`;
    await this.prisma.whatsAppThread.upsert({
      where: { organizationId_phone: { organizationId, phone } },
      create: { organizationId, phone, checkInId },
      update: { checkInId, pickPendingAt: null },
    }).catch(() => undefined);
  }

  private isTooLong(text: string): boolean {
    return validateSync(plainToInstance(AMessageIntoACheckInDto, { message: text })).length > 0;
  }

  /**
   * A VOICE NOTE NOT READ YET IS READ WHEN THE RECORD-CHANGED EVENT COMES (one-source plan, step 3; recording 8, cause B). The event comes
   * with every change and each hour (account/the-record-changed.ts). Each note of the people in the check-in kept with no words yet is
   * fetched and heard again; once it is heard, its words are handled as the message they were, as if typed now, and go where any message
   * goes, so the record says what they said and every reader reads it from there. One still not heard waits for the next event.
   */
  @OnEvent(GroundworkEvents.RECORD_CHANGED)
  async readWhatWasNotReadYet(e: { groundId: string }): Promise<void> {
    const ground: any = await Promise.resolve(this.prisma.ground.findUnique({ where: { id: e.groundId }, select: { organizationId: true, participants: { where: { leftAt: null }, select: { userId: true } } } })).catch(() => null);
    const userIds = ((ground?.participants ?? []) as any[]).map((p) => p.userId).filter(Boolean);
    const notes: any[] = userIds.length ? (await Promise.resolve((this.prisma as any).voiceNote?.findMany?.({ where: { organizationId: ground.organizationId, channel: 'whatsapp', transcript: null, userId: { in: userIds }, personId: { not: null } }, orderBy: { createdAt: 'asc' } })).catch(() => [])) ?? [] : [];
    for (const v of notes) {
      const phone = (await Promise.resolve(this.prisma.person.findUnique({ where: { id: v.personId }, select: { phone: true } })).catch(() => null))?.phone;
      const via = (phone && (await this.whatsapp.lastWroteTo(v.organizationId, phone).catch(() => null))) || 'theirs';
      const fetched = phone ? await this.whatsapp.fetchMediaOn(via, v.organizationId, v.reference).catch(() => null) : null;
      if (!fetched) continue;
      const heard = await this.transcriber.transcribe({ buffer: fetched.buffer, mimeType: fetched.mimeType || v.mimeType, fileName: v.fileName, names: await theNamesThisOrganisationUses(this.prisma, v.organizationId) });
      if (!heard.ok && heard.notReadYet) continue;
      /* Claimed by its words, so two events never read one note twice. */
      const claimed = await Promise.resolve((this.prisma as any).voiceNote.updateMany({ where: { id: v.id, transcript: null }, data: { transcript: theTranscriptKept(heard), wasUnsure: heard.ok && heard.unclear.length > 0 } })).catch(() => ({ count: 0 }));
      if (claimed.count && heard.ok) await this.routeAMessage(v.organizationId, String(phone), { type: 'text', text: { body: heard.text } }, via);
    }
  }

  /** The original is kept as a reference (where it came from and what it was heard as), never as a file anybody else is shown. */
  private async keepTheVoiceNote(organizationId: string, personId: string | null, userId: string | null, arrived: { mediaId: string; mimeType: string; fileName: string }, transcript: string | null, wasUnsure: boolean) {
    await Promise.resolve((this.prisma as any).voiceNote?.create?.({
      data: { organizationId, personId, userId, channel: 'whatsapp', reference: arrived.mediaId, mimeType: arrived.mimeType, fileName: arrived.fileName, transcript, wasUnsure },
    })).catch((err: any) => this.logger.warn(`Keeping a voice note's reference failed: ${err?.message}`));
  }

  /**
   * The person on a shared phone said who they are: kept, with the held message let go (it is handled next, as theirs). When it is
   * somebody else than before, what the thread remembered for the person before them (Ask, a check-in list) is theirs, and is let go too.
   */
  private async theyHaveSaidWhoIsWriting(organizationId: string, phone: string, writerId: string, before: string | null) {
    const now = { writerId, writerSeenAt: new Date(), requestKind: null, requestWords: null, requestAskedAt: null, ...(before === writerId ? {} : { checkInId: null, pickPendingAt: null, questionAskedAbout: null }) };
    await this.prisma.whatsAppThread.upsert({ where: { organizationId_phone: { organizationId, phone } }, create: { organizationId, phone, ...now }, update: now }).catch(() => undefined);
  }

  /** The question was asked now; a typed number is an answer to it only while that is fresh. */
  /** The "which one?" list is fresh from now; the words or the file they sent, when there are any, wait for the pick (HELD_UNTIL_THEY_PICK). */
  private async askWhichOne(organizationId: string, from: string, words: string | null = null) {
    const phone = WhatsAppService.normalize(from);
    const held = { requestKind: words ? HELD_UNTIL_THEY_PICK : null, requestWords: words, requestAskedAt: words ? new Date() : null };
    await this.prisma.whatsAppThread.upsert({
      where: { organizationId_phone: { organizationId, phone } },
      create: { organizationId, phone, pickPendingAt: new Date(), ...held },
      update: { pickPendingAt: new Date(), ...held },
    }).catch(() => undefined);
  }

  /**
   * The last thing asked in this check-in, when it is still waiting for an answer; null otherwise. Her own check-in, read as her. Said to her
   * `again` on a later day, only its question is, with the day it was asked: Grace's "Start" was answered with the whole reply to something she
   * had said eleven days before ("I can only add to this D2S Outreach plan check-in, ..."), as if she had just said it (31 December 2026).
   */
  private async theQuestionStillWaiting(checkInId: string, userId: string, again = false): Promise<string | null> {
    try {
      const t: any = await this.conversation.getTranscript?.(checkInId, userId);
      const turns: { role: string; content: string; createdAt?: Date }[] = Array.isArray(t?.turns) ? t.turns : [];
      const last = turns[turns.length - 1];
      const said = last && last.role === 'AI' && last.content?.trim() ? last.content.trim() : null;
      const asked = said && again && turns[turns.length - 2]?.role === 'PERSON' ? theQuestionItAsks(said) : null;
      const day = asked ? whenItWas(last.createdAt, 'weekdayAndDay') : '';
      return day && day !== whenItWas(new Date(), 'weekdayAndDay') ? `On ${day} I asked you this: ${asked}` : said;
    } catch {
      return null;
    }
  }

  /**
   * A FIRST MESSAGE OF "HI" OR "THANKS, READY" IS ANSWERED BEFORE THE FIRST QUESTION (run 10). It opened the check-in and was never
   * acknowledged, so the question arrived as if nobody had spoken. The model reads the person's words and writes the few words a
   * colleague would answer with, or nothing where they were not a greeting or thanks (no list of words decides which). Where it
   * cannot be reached the question goes alone, as before. Said before the session header, so it is the first thing they read.
   */
  async withTheCourtesyOfAFirstMessage(theirWords: string, reply: string): Promise<string> {
    const read = await Promise.resolve().then(() => this.anthropic.extract<{ reply?: string }>(
      'Somebody has written the first message of a conversation with their work assistant. If it is a greeting, thanks, or both, write the short warm reply a colleague would give: one plain sentence, no question, nothing about check-ins or what comes next. If it is anything else, leave the reply empty.',
      [{ role: 'user', content: theirWords }],
      { name: 'courtesy', description: 'The reply to a greeting or thanks, or empty', input_schema: { type: 'object', properties: { reply: { type: 'string' } }, required: ['reply'] } },
      /* They wait for it, so it never stands in the queue behind reports: a first question was ready in two seconds and sent after four minutes (1 January 2027). */
      { fast: true, thinkingBudget: 128 },
    )).catch(() => null);
    const said = String(read?.reply ?? '').trim();
    return said ? `${said}\n\n${reply}` : reply;
  }

  private async theMissedNoticeFor(checkInId: string, userId: string): Promise<{ key: string; text: string } | null> {
    const row = await (this.prisma as any).checkIn?.findUnique?.({ where: { id: checkInId }, select: { participantId: true } })?.catch?.(() => null);
    return row?.participantId ? theMissedNoticeOnWhatsApp(this.prisma, userId, row.participantId).catch(() => null) : null;
  }

  /**
   * TODAY'S SESSION. A session whose round had closed was closed as missed and today's opened instead (conversation.open, engine test,
   * second run): the check-in being answered becomes today's, so what they say goes there. Returns its id.
   */
  private today(c: AnOpenCheckIn, opened: unknown): string {
    const today = (opened as any)?.checkInId as string | undefined;
    if (today && today !== c.id) Object.assign(c, { id: today, sessionNumber: (c.sessionNumber ?? 0) + 1 });
    return c.id;
  }

  /** Back in a check-in: opened with its first question if it was waiting, else the question still waiting asked again (B-146), not left for them to remember. */
  /** What somebody in no running check-in reads, written by the one writer from where they stand (said-with-no-check-in-running.ts, R12-17). */
  private async withNothingRunning(organizationId: string, userId: string | null | undefined, happened: string, theirWords: string | null, fallback: string): Promise<string> {
    const whereTheyStand = await whereTheyStandWithNothingRunning(this.prisma, organizationId, userId);
    return saidWithNoCheckInRunning(this.anthropic, { happened, whereTheyStand, theirWords, fallback });
  }

  private async backIn(target: AnOpenCheckIn, userId: string, ask: string, organizationId: string, from: string): Promise<string> {
    const opened = await this.openIfWaiting(target, userId, from);
    const waiting = opened || target.status === 'COMPLETED' ? null : await this.theQuestionStillWaiting(target.id, userId, true);
    return opened ? `${sessionHeader(target)}\n\n${opened}` : waiting ? `${BACK_IN(target)}\n\n${waiting}` : BACK_IN(target);
  }

  private async openIfWaiting(c: AnOpenCheckIn, userId: string, from: string): Promise<string | null> {
    if (c.status !== 'NOT_STARTED') return null;
    const first = await this.theFirstQuestion(c.id, userId, WhatsAppService.normalize(from));
    this.today(c, first);
    c.status = 'IN_PROGRESS';
    return first.reply;
  }

  /**
   * THE FIRST QUESTION IS WAITED FOR ON THE PHONE, AND WHAT THEY SEND MEANWHILE WAITS WITH IT (20-day run, retest 2, D-03-R2-01). Ruth's "Hi"
   * opened her check-in while the model was slow. She was told twice to "Press Try again", which WhatsApp has no button for; her full answer,
   * sent meanwhile, was never kept, and her "Yes, carry on" later became the answer to the first question. The open keeps working after its
   * wait (ConversationService.open), so here it is asked again until the question lands, and every message from the same phone waits for it
   * (inTheirLine). The holding line has already told them it is coming. Only when it never comes are they told, in words that fit a phone.
   */
  private async theFirstQuestion(checkInId: string, userId: string, phone: string, alreadyWritten?: string, theyAgreed = false): Promise<any> {
    /*
     * A YES TO "REPLY WHENEVER YOU ARE READY" BEGINS IT (recording 21, F4.D4). Where no opening was told to them, nothing of ours asked a
     * question (the conversation stored nothing in front of their words), so a message the reading takes as agreement agrees to begin:
     * they are sent the opening itself, and what they say next answers it. Tunde and Ngozi wrote "yes" to their invitation and were told
     * "Send them through whenever you are ready", about an opening they never read.
     */
    if (alreadyWritten && theyAgreed) {
      const opened = await this.theFirstQuestion(checkInId, userId, phone, alreadyWritten);
      if (opened?.reply) return opened;
      const { personalOpening: _told, ...theOpening } = (await this.theFirstQuestion(checkInId, userId, phone)) ?? {};
      return { ...theOpening, agreedToBegin: true };
    }
    const writing = (async () => {
      for (let tries = 1; ; tries++) {
        try {
          return await this.conversation.open(checkInId, userId, alreadyWritten);
        } catch (e: any) {
          if (String(e?.message ?? '') !== THE_OPENER_IS_SLOW) throw e;
          if (tries >= 3) throw new ServiceUnavailableException(THE_FIRST_QUESTION_NEVER_CAME);
        }
      }
    })();
    return writing;
  }

  /**
   * Whether the last thing Groundwork said to this person was Ask answering them, after their check-in was last opened: then a "Not now" is
   * their answer to Ask, never the check-in's "Not now" (D-183). Read from the record of what was said, Ask's turns and the check-ins opened.
   */
  private async askSpokeLast(organizationId: string, who: { personId?: string | null; userId?: string | null }): Promise<boolean> {
    if (!who.personId) return false;
    const me = await this.prisma.person.findUnique({ where: { id: who.personId }, select: { externalId: true, linkedUserId: true } });
    if (!me?.externalId) return false;
    const [said] = await ownAskTurns(this.prisma as any, organizationId, me.externalId, { select: { createdAt: true }, take: 1 });
    const lastAsk = (said as any)?.createdAt ? new Date((said as any).createdAt) : null;
    if (!lastAsk) return false;
    const userId = who.userId ?? me.linkedUserId;
    const opened: any = userId ? await (this.prisma as any).checkIn.findFirst({ where: { participant: { userId, ground: { organizationId } } }, orderBy: { createdAt: 'desc' }, select: { createdAt: true } }) : null;
    return !opened?.createdAt || new Date(opened.createdAt) < lastAsk;
  }

}
