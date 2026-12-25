import { theOrganisationsZone } from '../../common/the-organisations-own-day';
import type { WhereTheyStand, WhatTheyMeanAtTheDoor, ItMeans } from '../assistant/what-a-message-means-at-the-door';
import { thisOrganisationIsPaused, CHECK_INS_ARE_PAUSED } from '../billing/the-trial-grace';
import { aPersonWhoWasRemoved, REMOVED_FROM_THE_CHECK_IN } from '../participants/held-for-a-seat';
import { asItReadsOnWhatsApp } from '../conversation/the-opening-line';
import { theReleaseOneSalesBoardIsOn } from '../board/release-one-sales-board';
import { isHeldForTheNight } from '../whatsapp/quiet-hours-are-the-organisations';
import { theMissedNoticeOnWhatsApp, rememberTheMissedNoticeTold } from '../engagement/missed-check-ins-told-first';
import { openTheLeadsCheckIn } from '../grounds/check-in-yourself';
import { theirSessionsNow, aFinishedSessionTakesWords, theSessionTakesIt, NOT_IN_A_RUNNING_CHECK_IN } from '../grounds/the-session-for-a-day';
import { ParticipantsService } from '../participants/participants.service';
import { theirOwnRosterEntry } from '../ask/their-own-roster-entry';
import { A_GROUND_IS_OVER, A_GROUND_HAS_STOPPED, A_GROUND_IS_HELD } from '../grounds/a-ground-that-has-ended';
import { thePhonesOwnZone } from '../whatsapp/the-persons-own-time-zone';
import { aLocationPinSaidBack } from '../documents/a-location-pin';
import { STAGE_DONE } from '../board/an-offices-open-items';
import { createHash } from 'crypto';
import { askNameOf } from '../assistant/ask-name';
import { WHAT_DID_YOU_MEAN, type TheReading } from '../assistant/who-a-message-is-for';
import { endingWithoutTheFinishLine } from '../conversation/the-close-says-what-comes-next';
import { Inject, Injectable, Optional, Logger, ServiceUnavailableException } from '@nestjs/common';
import { TRANSCRIBER, GeminiTranscriber, theNamesThisOrganisationUses, COULD_NOT_FETCH_THE_VOICE_NOTE, COULD_NOT_HEAR_THE_VOICE_NOTE, type Transcriber } from '../voice/the-transcriber';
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
import { theLanguageTheyWroteIn } from './the-language-they-write-in';
import { namesTheyCanTellApart } from '../../common/check-ins-you-can-tell-apart';
import { closingSoonestFirst, theNextOne } from './several-check-ins-open';
import { whenItIsDue } from '../whatsapp/what-goes-to-a-phone';
import { formsOfTheSameNumber } from '../whatsapp/a-number-whatsapp-can-reach';
import { theCheckInIsCompleteSaying } from '../grounds/what-is-sent-in-simpler-words';
import { WHAT_WOULD_YOU_LIKE_TO_ADD } from '../conversation/add-something';
import { AnOpenCheckIn, whatTheFileIsCalled, sessionHeader, whichOneRows, whichOneAsText, pickedOne, pickedFromText, whatArrived, reportAsText, nothingToReadYet, THANKS_YOUR_ANSWER_IS_IN, reportAsTemplateBlanks, LANGUAGES_WE_CONVERSE_IN, A_FINISH_WORD, A_GREETING_ALONE, A_NOT_NOW, NOT_NOW_SAYING,
  isAnAskWord, A_BACK_WORD, A_WISH_TO_CARRY_ON_THE_CHECK_IN, pickWasAsked, isAGreetingOrARequestToStart, A_SWITCH_WORD, A_YES, A_NO, THE_WORDS, NOW_ASKING, ASKING_NEEDS_A_ROSTER_ENTRY,
  ONLY_ONE_OPEN, NONE_OPEN, BACK_IN, BACK_TO_NOTHING, ASKING, isAsking, wasIn, namedCheckIn, aReportWorthItsTemplate, THANKS_ONLY } from './a-whatsapp-message-is-routed';
import { A_STOP_WORD, A_START_WORD, STOPPED_SAYING, RESUMED_SAYING, UNKNOWN_NUMBER_SAYING } from '../whatsapp/a-message-outside-the-window';
import { theFirstTimeThisIsSaidTo, toldTheNumberIsNotLinkedOn } from '../whatsapp/said-once-to-a-number';
import { keptOffThePhone, answerItInTheApp } from '../whatsapp/a-check-in-kept-off-the-phone';
import { acceptTheInvitationsWaiting } from '../people/who-this-is';
import { WhichNumber, anInboundKey } from '../whatsapp/one-number-per-conversation';
import { WHO_IS_WRITING, thePersonsKey, theNamesOnThePhone, whoIsWritingAsText, whoTheySaidTheyAre, THANK_YOU_FOR_SAYING, asHeld, fromHeld, heldWithTheNext } from '../whatsapp/a-phone-several-people-share';
import {
  aStrangerHearsNothing, NOT_ONE_OF_YOURS, type WhatCameBack, type WhoHoldsTheNumber,
} from './their-number-stays-theirs';

/** The note that the words that switch were said on this number (theWordsOnce). */
const THE_WORDS_TOLD = 'the-words-told';
/** What a session is read with to be listed to a person: open now, or their session for this period. */
const THE_LISTED_SELECT = { id: true, status: true, sessionNumber: true, availableFrom: true, createdAt: true, ground: { select: { label: true, createdAt: true, startsAt: true, cadenceAnchorDay: true, workingDays: true, organizationId: true, initiator: { select: { firstName: true } }, overWhatsApp: true, cadence: true, cadenceDays: true, simplerWords: true } } } as const;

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
    /* A redelivery is not a second answer. The id is claimed before anything else happens, with the
       number it came in on, which is how the last number this person wrote to is known. */
    if (message.id && !(await this.firstTimeWeSeeThis(organizationId, anInboundKey(via, WhatsAppService.normalize(from), String(message.id))))) return;
    /* The same words twice within a few seconds, under two message ids (a double tap, a phone that sent it again), are one answer and get one reply (B-105). */
    if (message.type === 'text' && typeof message.text?.body === 'string' && !(await this.notTheSameWordsJustNow(organizationId, WhatsAppService.normalize(from), message.text.body))) return;
    if (via === 'theirs') await this.prisma.whatsAppConnection.update({ where: { organizationId }, data: { lastInboundAt: new Date() } }).catch(() => undefined);
    await this.route(organizationId, from, whatArrived(message), {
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
      list: (prompt, rows, asText) => this.whatsapp.sendListOn(via, organizationId, from, prompt, rows, asText),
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
    await this.route(organizationId, from, arrived, {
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

  private async route(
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
    },
    /** A message held while a shared phone was asked who is writing, handled now they have said: a held "switch" is theirs, not a new question. */
    heldUntilTheySaid = false,
  ): Promise<void> {
    /* Everything below is the same routing whoever holds the number - the only difference is where
       the words go, and the one sentence a stranger must never be sent from their business. */
    /* Said once, before the next thing said: "You have two check-ins open: ... Let's start with ..." (decision 106 item 1). */
    let intro = '';
    /* The check-in what is said now is about; set once routing has decided, so the person's next reply comes back to it. */
    let about: string | null = null;
    const say = async (text: string) => {
      if (aStrangerHearsNothing(text, out.who)) return;
      const t = intro ? `${intro}\n\n${text}` : text;
      intro = '';
      /* On the phone the opening line says "Reply END" (the-opening-line.ts, 26 October). */
      await out.say(asItReadsOnWhatsApp(t), about);
    };

    /* WHO IT IS COMES FIRST: a number nobody has linked gets the one reply of the day, and nothing else is read, written or sent back. */
    const who = await this.whatsapp.whoIsWritingTo(organizationId, from);
    /*
     * MOVING ABOUT, READ BY THE MODEL BEFORE ANY RULE (Hafsah, 10 December 2026: "It should be model first"; what-a-message-means-at-the-door.ts).
     * Not now, start, hello, back, switch, which one and finish, in any words, read once for the words they sent, beside the check-ins open for
     * them and the question waiting. The old word rule decides only where there is no reading. What the message is otherwise (an answer, a
     * question, a request) is the one reading's, below (assistant/who-a-message-is-for.ts). STOP, START after STOP, and the yes or no to
     * something held for leave, money or a message stay fixed, because those must be predictable.
     */
    let theReading: { words: string; read: Promise<WhatTheyMeanAtTheDoor | null> } | null = null;
    const meant = (): Promise<WhatTheyMeanAtTheDoor | null> => {
      const words = arrived.kind === 'text' ? arrived.text : '';
      /* Only where there is a model to read it, and reading changes nothing: no sign-in is made or claimed for it. */
      if (!words.trim() || typeof (this.assistant as any)?.whatItMeans !== 'function') return Promise.resolve(null);
      if (theReading?.words === words) return theReading.read;
      const read = this.whatTheyMeanHere(organizationId, from, who.userId ?? null, words);
      theReading = { words, read };
      return read;
    };
    /** The model's reading says this, or, with no reading, the old rule does. */
    const means = async (kinds: ItMeans[], withNoReading: () => boolean): Promise<boolean> => {
      const r = await meant();
      return r ? kinds.includes(r.means) : withNoReading();
    };
    const greetsOrStarts = (words: string) => means(['greeting', 'start'], () => isAGreetingOrARequestToStart(words));
    if (!who.personId && !who.userId && !who.onThePhone) {
      if (await theFirstTimeThisIsSaidTo(this.prisma, from, toldTheNumberIsNotLinkedOn(), organizationId)) await say(UNKNOWN_NUMBER_SAYING);
      return;
    }
    await out.reading?.();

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
    /* "Not now" always works (decision 83): nothing more is written first to this person today. */
    if (arrived.kind === 'text' && (await means(['not_now'], () => A_NOT_NOW.test((arrived as any).text)))) {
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
      if (userId && arrived.kind === 'text' && (await greetsOrStarts(arrived.text))) beginning = true;
      if (!userId) {
        /* Somebody who was removed is told so, not that her number is waiting to be linked (run 5, 19 November). */
        const onTheRoster: any = await this.prisma.person.findUnique({ where: { id: who.personId }, select: { email: true } }).catch(() => null);
        if (onTheRoster?.email && (await aPersonWhoWasRemoved(this.prisma as any, String(onTheRoster.email)))) {
          await say(REMOVED_FROM_THE_CHECK_IN);
          return;
        }
        await say("This number is on your organisation's roster but is not connected to a Groundwork sign-in yet - ask your admin to link it.");
        return;
      }
    }

    /*
     * A VOICE NOTE IS THE PERSON'S OWN WORDS, SAID ALOUD. Turned into words here, once, and from here on it is read exactly as if they had typed
     * it, by the one reading below. Where the transcriber was unsure of a phrase, the reading is told so and reads it for what it most likely
     * means; nothing is held back for a yes (Halden quarter test, round 2: three voice notes were held behind "I think you said" and dropped).
     * A note that cannot be heard is said so plainly and asked for again, never dropped.
     */
    let fromAVoiceNote: { unsure: string[] } | null = null;
    if (arrived.kind === 'media' && arrived.what === 'recording') {
      const fetched = await out.fetchMedia(arrived.mediaId);
      if (!fetched) { await say(COULD_NOT_FETCH_THE_VOICE_NOTE); return; }
      const heard = await this.transcriber.transcribe({ buffer: fetched.buffer, mimeType: fetched.mimeType || arrived.mimeType, fileName: arrived.fileName, names: await theNamesThisOrganisationUses(this.prisma, organizationId) });
      await this.keepTheVoiceNote(organizationId, who.personId, userId, arrived, heard.ok ? heard.text : null, heard.ok && heard.unclear.length > 0);
      if (!heard.ok) { await say(COULD_NOT_HEAR_THE_VOICE_NOTE); return; }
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
        if (arrived.kind === 'text' && (await greetsOrStarts(arrived.text))) beginning = true;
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
    const said = arrived.kind === 'text' ? arrived.text : '';

    /*
     * WHAT THE MESSAGE IS, READ ONCE (assistant/who-a-message-is-for.ts; Halden quarter test, round 2, change A). The model reads it beside the
     * check-ins open here, the check-ins they run, the message they replied to and what is waiting for their answer, and says whether it is an
     * answer in a check-in (and which), a question for Ask, an instruction for somebody, a request for a report, or a note for the record. Read
     * only when needed, and once. An instruction, a report or a question goes where it belongs here; an answer or a note is put in a check-in
     * by the code below. A reading that cannot be had is asked about in one line, never put in a check-in.
     */
    let reading: TheReading | null = null;
    const readIt = async (): Promise<TheReading> => (reading ??= await this.whatAMessageIs(organizationId, who.personId, userId, said, open, { channel: 'whatsapp', fromAVoiceNote, repliesTo: out.repliesTo, from }));
    const elsewhere = (r: TheReading) => this.whereItGoesIfNotACheckIn(r, { organizationId, personId: who.personId, userId, text: said, say, from });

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
    if (isAsking(thread?.checkInId) && who.personId) {
      const r = arrived.kind === 'text' ? await meant() : null;
      const named = arrived.kind === 'pick' ? pickedOne(arrived.id, open)
        : r ? (['start', 'switch_check_in'].includes(r.means) ? open.find((c) => c.id === r.checkInId) ?? null : null)
          : arrived.kind === 'text' ? namedCheckIn(said, open) : null;
      if (named || (arrived.kind === 'text' && (await means(['start', 'switch_check_in'], () => A_BACK_WORD.test(said) || A_WISH_TO_CARRY_ON_THE_CHECK_IN.test(said))))) {
        const target = named ?? open.find((c) => c.id === wasIn(thread?.checkInId)) ?? (open.length === 1 ? open[0] : null);
        if (target) {
          await this.notAsking(organizationId, from);
          about = target.id;
          await say(await this.backIn(target, userId!, ask, organizationId, from));
          return;
        }
        if (open.length > 1) {
          await this.askWhichOne(organizationId, from);
          await out.list('You have more than one check-in open. Which is this for?', whichOneRows(open), whichOneAsText(open));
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

    /* "SWITCH": the list of open check-ins again (survey item 2). The model reads it in any words; one it names is picked below. */
    const move = arrived.kind === 'text' ? await meant() : null;
    if (arrived.kind === 'text' && (move ? move.means === 'switch_check_in' && !move.checkInId : A_SWITCH_WORD.test(said))) {
      if (open.length > 1) {
        await this.askWhichOne(organizationId, from);
        await out.list('You have more than one check-in open. Which is this for?', whichOneRows(open), whichOneAsText(open));
        return;
      }
      /* Nothing open this minute: their sessions for this period, as every other message reads them (grounds/the-session-for-a-day.ts). */
      const choices = open.length || inTheApp.length || !userId ? open : (await this.theirSessionsNow(organizationId, userId)).filter((c) => !c.keptOffThePhone);
      if (choices.length > 1) {
        await this.askWhichOne(organizationId, from);
        await out.list('You have more than one check-in. Which is this for?', whichOneRows(choices), whichOneAsText(choices));
        return;
      }
      await say(choices.length === 1 ? ONLY_ONE_OPEN(choices[0].label, ask) : inTheApp.length ? answerItInTheApp(inTheApp[0].label) : NONE_OPEN(ask));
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
      const waiting = await this.invitationWaitingFor(organizationId, who.personId);
      if (waiting) { await say(`You are invited to "${waiting}" and the invitation has not been accepted yet. Open the email, accept it, then reply here and your answers go straight in.`); return; }
      const now = userId ? await this.theirSessionsNow(organizationId, userId) : [];
      const onThePhone = now.filter((c) => !c.keptOffThePhone);
      /* "back" goes back to this period's session; with none, there is nothing to go back to, which is not a question for Ask. */
      if (arrived.kind === 'text' && (A_BACK_WORD.test(said) || A_WISH_TO_CARRY_ON_THE_CHECK_IN.test(said) || (move?.means === 'start' && onThePhone.length > 0))) {
        if (onThePhone.length > 1) {
          await this.askWhichOne(organizationId, from);
          await out.list('You have more than one check-in. Which is this for?', whichOneRows(onThePhone), whichOneAsText(onThePhone));
          return;
        }
        if (onThePhone.length) about = onThePhone[0].id;
        await say(onThePhone.length ? await this.backIn(onThePhone[0], userId!, ask, organizationId, from) : now.length ? answerItInTheApp(now[0].label) : BACK_TO_NOTHING(ask));
        return;
      }
      if (!onThePhone.length && now.length) { await say(answerItInTheApp(now[0].label)); return; }
      /* START or a greeting with nothing open is answered by Ask, which says when their next check-in opens (decision 83). */
      if (who.personId && arrived.kind === 'text' && (beginning || move?.means === 'greeting' || isAGreetingOrARequestToStart(said))) { await say(asATextMessage(await this.assistant.respondOnWhatsApp(organizationId, who.personId, said, say)) || 'Noted.'); return; }
      if (arrived.kind === 'text' && who.personId) {
        /* The reading reads this period's sessions as the check-ins it could be an answer in, so it can say which. */
        open.push(...onThePhone);
        const r = await readIt();
        if (await elsewhere(r)) return;
        /* One they run opens only because they asked to check in themselves (decision 1 of fix-plan-round-2), through the app's Check in yourself. */
        const theirs = r.is === 'answer' && r.checkInId && userId ? (await this.theCheckInsTheyRun(organizationId, userId)).find((g) => g.id === r.checkInId) : null;
        if (theirs && (await openTheLeadsCheckIn(this.prisma, theirs.id, organizationId, userId!).catch(() => null))) {
          open.splice(0, open.length, ...(await this.openCheckInsFor(organizationId, userId!)).filter((c) => !c.keptOffThePhone));
          beginning = true;
        }
        if (!open.length) {
          /* In no check-in that is running: a note goes where Ask keeps one, said back first and kept on their yes; the lead's goes on the check-in she runs. */
          const theyRun = userId ? await this.theCheckInsTheyRun(organizationId, userId) : [];
          const reply = theyRun.length ? await this.assistant.aNoteForTheRecord(organizationId, who.personId, said) : await this.assistant.respondOnWhatsApp(organizationId, who.personId, said, say, r);
          await say(asATextMessage(reply) || 'Noted.');
          return;
        }
      } else if (!onThePhone.length) {
        /* A file from somebody in no check-in that is running is Ask's to place, or said plainly. */
        if (arrived.kind === 'media' && userId && (await this.aFileHasArrived(organizationId, who.personId, userId, arrived, out.fetchMedia, null, say)).said) return;
        await say(`${NOT_IN_A_RUNNING_CHECK_IN}, so I have not added that to one.`);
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
    /* The model's reading names the check-in when they asked to move to it or answered the list ("the second one", "Sales"); with no reading, a number while the list is fresh. */
    const movesTo = !!move && (move.means === 'switch_check_in' || (move.means === 'start' && open.length > 1));
    const picked = arrived.kind === 'pick' ? pickedOne(arrived.id, open)
      : move ? (movesTo ? open.find((c) => c.id === move.checkInId) ?? null : null)
        : arrived.kind === 'text' && open.length > 1 ? pickedFromText(arrived.text, open, thread?.pickPendingAt) : null;
    if (picked) {
      current = picked;
      about = current.id;
      await this.notAsking(organizationId, from);
      if (arrived.kind === 'pick' || movesTo || /^\s*\d{1,2}\s*$/.test(arrived.kind === 'text' ? arrived.text : '')) {
        /* The pick itself is not an answer. Open it if it is waiting, and say where they are. */
        const opened = await this.openIfWaiting(current, userId!);
        await say(`${sessionHeader(current)}${opened ? `${await this.theWordsOnce(ask, organizationId, from)}\n\n${opened}` : ' Carry on where you left off.'}`);
        return;
      }
    } else if (arrived.kind === 'text' && who.personId) {
      /*
       * Finishing, hello and starting are the person moving about, already read above; nothing else is asked about them unless several
       * check-ins are open and nothing says which.
       *
       * Words: the one reading says what they are and which check-in they answer. A question, an instruction or a report request goes there, and
       * the check-in stays where it was. "finish", and START or a greeting that begins one, are the person's own fixed words (decision 83): the
       * reading only says which check-in they are for.
       */
      const only = open.length === 1 ? open[0] : null;
      const moving = !!move && ['finish', 'greeting', 'start'].includes(move.means);
      const settled = moving ? open.find((c) => c.id === move!.checkInId) ?? (await this.theCheckInARepliedMessageWasAbout(out.repliesTo, open)) ?? only : null;
      const r: TheReading = settled ? { is: 'answer', checkInId: settled.id, stops: false } : await readIt();
      const theirFixedWords = moving || A_FINISH_WORD.test(said) || (beginning && isAGreetingOrARequestToStart(said));
      if (!theirFixedWords && (await this.whereItGoesIfNotACheckIn(r, { organizationId, personId: who.personId, userId, text: said, say, from, after: only ? (answered) => this.sayOnceADayThatItIsStillOpen(only, organizationId, from, answered) : undefined }))) return;
      current = open.find((c) => c.id === (r as any).checkInId) ?? (await this.theCheckInARepliedMessageWasAbout(out.repliesTo, open)) ?? only;
    } else {
      /* A file or a pin: the message they replied to, or the only one open. */
      current = (await this.theCheckInARepliedMessageWasAbout(out.repliesTo, open)) ?? (open.length === 1 ? open[0] : null);
    }
    if (!current) {
      await this.askWhichOne(organizationId, from);
      await out.list('You have more than one check-in open. Which is this for?', whichOneRows(open), whichOneAsText(open));
      return;
    }
    about = current.id;

    /* A photo or a document: what it is for is decided once (aFileHasArrived); only a file for this check-in goes on it here. */
    if (arrived.kind === 'media') {
      const decided = who.personId ? await this.aFileHasArrived(organizationId, who.personId, userId!, arrived, out.fetchMedia, current, say) : { said: false, fetched: await out.fetchMedia(arrived.mediaId) };
      /* When Ask said it back for a yes, the yes reaches Ask because the reading is told Ask is waiting for this person's answer, not because the
         thread was put in Ask: Patience's next twelve weeks of cash-book answers went to Ask after one receipt (Halden quarter test, R46). */
      if (decided.said) return;
      const fetched = decided.fetched;
      if (!fetched) { await say('I could not fetch that file from WhatsApp. Send it again, or upload it in Groundwork.'); return; }
      /* A file opens a check-in that is waiting, as words do, and a finished one takes it for the rest of its period: the one rule mail
         follows too (grounds/the-session-for-a-day.ts, theSessionTakesIt). Patience's cash book went on a check-in that never opened, so the
         receipt she sent next had nowhere to go (Halden quarter test, 27 November 2026). */
      this.today(current, { checkInId: await theSessionTakesIt(this.prisma, this.conversation, current, userId!) });
      const ground = await this.prisma.checkIn.findUnique({ where: { id: current.id }, select: { groundId: true } });
      try {
        /* Sent in reply during a check-in, so shared with it (Hafsah, 11 October 2026). */
        const doc: any = await this.documents.upload(ground!.groundId, userId!, { originalname: arrived.fileName, mimetype: fetched.mimeType, buffer: fetched.buffer, size: fetched.buffer.length } as any, false, arrived.caption || undefined, { sharedWithTheCheckIn: true });
        /* Where the file went, and nothing about who can see it or how it is read. Who can see it is unchanged. */
        if (doc?.couldNotRead) { await say(I_COULD_NOT_OPEN_THAT_FILE); return; }
        /* The same file again is the copy already kept, said once, and not read back as new (documents.service, `alreadyHad`). */
        if (doc?.alreadyHad) { await say(`You sent ${whatTheFileIsCalled(arrived)} already, on ${new Date(doc.firstSentAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'Africa/Lagos' })}, so I kept the first copy and did not count it twice.`); return; }
        /* What they wrote with it is what they said in the check-in, as a typed message is. Musa sent his tracker with a note every Thursday,
           nothing recorded him saying anything, and Ebele was told "Musa hasn't checked in the last 2 times, so call Musa" (Halden quarter test, 27 November 2026). */
        if (arrived.caption?.trim()) await this.prisma.conversationTurn.create({ data: { checkInId: current.id, role: 'PERSON' as any, content: arrived.caption.trim() } });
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
    /* Finishing, and a greeting or a request to start, as the model reads them; the old words only with no reading. */
    const finishing = await means(['finish'], () => A_FINISH_WORD.test(text));
    const greetsOrStartsHere = await greetsOrStarts(text);

    /*
     * FINISH, MATCHED BEFORE THE STATUS IS LOOKED AT. "finish" on a session not yet opened used to be
     * discarded by the twelve-character guard below; with that guard gone it would have been written
     * into the record as the first answer. Neither is right. Say what is true.
     */
    if (finishing && current.status === 'NOT_STARTED') {
      await say('There is nothing to finish yet - this check-in has not started. Say something and I will open it.');
      return;
    }
    if (finishing && current.status === 'IN_PROGRESS') {
      try {
        /* Not waiting for the end card: Meta's webhook will not hold a reply for fifty seconds. */
        await this.conversation.complete(current.id, userId!, { waitForTheCard: false, theyAskedToFinish: true });
        /* When it finishes, the next one is offered, and remembered, so START or an answer goes to it (decision 106 item 1). */
        const next = closingSoonestFirst(open.filter((c) => c.id !== current!.id))[0] ?? null;
        about = next?.id ?? null;
        /* The report comes from the completion listener below, off this request: four polls at four
           seconds each and a translation held Meta's webhook past its patience, and the redelivery
           was another answer. Acknowledge, and let the listener send. */
        await say(`${theCheckInIsCompleteSaying(current.simplerWords)}${next ? `\n\n${theNextOne(next)}` : ''}`);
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
    /* Their session for this period, finished, still takes words for the rest of its period: finishing ends the conversation, not the period. */
    if (current.status === 'COMPLETED' && !finishing) { await aFinishedSessionTakesWords(this.prisma, current.id); current.status = 'IN_PROGRESS'; }
    /* This message went to THIS check-in over WhatsApp. It is what "doing this session on WhatsApp" means for the halfway messages (whatsapp/a-check-in-left-halfway.ts): a note, never a message sent. */
    await (this.prisma as any).whatsAppSend?.create?.({ data: { organizationId, phone: from, kind: 'answered-here', checkInId: current.id, sentAt: null, failedAt: null, status: null, error: null } })?.catch?.(() => undefined);
    /*
     * A GREETING IS NEVER AN ANSWER TO A QUESTION THEY HAVE NOT SEEN (reviewer, 14 October). Somebody who accepted in the app had
     * their first question written there; their first "Hi" on WhatsApp was taken as the answer to it ("Understood. For those
     * deals..."). The question waiting is sent here first, and the next message is the answer.
     */
    if (current.status === 'IN_PROGRESS' && arrived.kind === 'text' && (beginning || greetsOrStartsHere)) {
      const waiting = await this.theQuestionStillWaiting(current.id, userId!);
      if (waiting) { await say(`${sessionHeader(current)}${await this.theWordsOnce(ask, organizationId, from)}\n\n${waiting}`); return; }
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
         * on the record and not sent), and only the reply to what they wrote is sent. An opening they already read as a message, and answered,
         * stays the opening.
         */
        const anAnswer = !beginning && !greetsOrStartsHere;
        const theyAnsweredTheOpening = anAnswer && await this.thePersonalOpeningWentAsAMessage(current.id);
        const first = await this.conversation.open(current.id, userId!, anAnswer && !theyAnsweredTheOpening ? WHAT_WOULD_YOU_LIKE_TO_ADD : undefined);
        /* The missed-check-ins notice, first, before the first question, for somebody on WhatsApp (Hafsah, 14 October). */
        /* Today's session, where the one asked for had a round that had closed (see today, below). */
        const missed = await this.theMissedNoticeFor(this.today(current, first), userId!);
        /* The words that switch, said once, when the check-in starts on WhatsApp. */
        const theWords = await this.theWordsOnce(ask, organizationId, from);
        reply = anAnswer && !theyAnsweredTheOpening
          ? `${sessionHeader(current)}${theWords}${missed ? `\n\n${missed.text}` : ''}`
          : `${sessionHeader(current)}${theWords}\n\n${missed ? `${missed.text}\n\n` : ''}${first.reply}`;
        /*
         * THE DIRECT MORNING'S OWN OPENING IS THE FIRST THING THEY READ (part 3; Hafsah, 20 October 2026; conversation/the-one-thing-today).
         * With the switch on and an opening from the record, it comes first, then the missed notice, then the words that switch where they
         * are said; the session's number is not said. Where that opening already reached them as the free message inside the 24 hours and
         * they answered it, it is not said again: their message is the answer to it, and the missed notice goes on its own, first.
         */
        if ((first as any)?.personalOpening) {
          reply = theyAnsweredTheOpening ? '' : [first.reply, missed?.text ?? '', theWords.trim()].filter(Boolean).join('\n\n');
          if (theyAnsweredTheOpening && missed) await say(missed.text);
        }
        if (missed) await rememberTheMissedNoticeTold(this.prisma, missed.key, 'sent').catch(() => undefined);
        /* A short first answer is still an answer. "Not much yet", "It's blocked", "Behind again" are
           twelve characters or fewer and were thrown away. Only a greeting and nothing else is not
           handed in - matched by a list, not by a length. */
        if (greetsOrStartsHere || beginning) reply = await this.withTheCourtesyOfAFirstMessage(text, reply);
        if (greetsOrStartsHere || beginning) { await say(reply); return; }
      }
      const r = await this.conversation.sendMessage(current.id, userId!, text, { door: 'whatsapp' });
      /*
       * IT ENDS ON ITS OWN (Hafsah, 26 October 2026). Groundwork closed it, so the server is finishing it already (ConversationService
       * sendMessage): the person is told it is done and what comes next, never asked to reply "finish".
       */
      if (r.sessionComplete) {
        const next = closingSoonestFirst(open.filter((c) => c.id !== current.id))[0] ?? null;
        about = next?.id ?? null;
        const said = endingWithoutTheFinishLine(r.reply);
        await say(`${reply ? `${reply}\n\n` : ''}${said ? `${said}\n\n` : ''}${theCheckInIsCompleteSaying(current.simplerWords)}${next ? `\n\n${theNextOne(next)}` : ''}`);
        return;
      }
      reply = reply ? `${reply}\n\n${r.reply}` : r.reply;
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
      const nobodyAnswered = !(await Promise.resolve((this.prisma as any).conversationTurn?.findFirst?.({ where: { checkInId: c.id, role: 'PERSON' }, select: { id: true } }) ?? { id: 'unknown' }).catch(() => ({ id: 'unknown' })));
      /*
       * NOTHING ARRIVES AFTER A CLOSE THEY SAW ON THE PHONE (WhatsApp test, 20 November 2026, C28 and C29). Chidi read "Your check-in is
       * complete and on record.", wrote "finish" again, and three seconds later got "Thank you, your answer for Sales team, Q4 is in."; Neema,
       * on two organisations' rosters, got it wrapped as a first message ("This is Groundwork, writing for Msingi Foods. ... Not you? Reply
       * STOP."). Somebody who answered this check-in here was told at the close, in this conversation, so that close is their thank-you. Only a
       * report with something in it still follows.
       */
      const answeredHere = !!(await Promise.resolve((this.prisma.whatsAppSend as any).findFirst({ where: { checkInId: c.id, kind: 'answered-here' }, select: { id: true } })).catch(() => null));
      const thankedAlready = e.source === 'repair' || nobodyAnswered || answeredHere || !!(await this.prisma.whatsAppSend.findFirst({ where: { checkInId: c.id, kind: THANKS_ONLY, sentAt: { not: null } }, select: { id: true } }).catch(() => null));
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
    current: AnOpenCheckIn | null,
    say: (text: string) => Promise<void>,
  ): Promise<{ said: boolean; fetched: { buffer: Buffer; mimeType: string } | null }> {
    const fetched = await fetchMedia(arrived.mediaId).catch(() => null);
    if (!personId || typeof (this.assistant as any).aFileArrived !== 'function') return { said: false, fetched };
    if (!fetched) { await say('I could not fetch that file from WhatsApp. Send it again, or upload it in Groundwork.'); return { said: true, fetched }; }
    const words = await this.documents.textOutOf({ originalname: arrived.fileName, mimetype: fetched.mimeType, buffer: fetched.buffer, size: fetched.buffer.length } as any).catch(() => '');
    const decided = await this.assistant.aFileArrived(organizationId, personId, userId, { ...arrived, mimeType: fetched.mimeType, buffer: fetched.buffer, words }, { checkIn: current ? { label: current.label, about: (await this.whatItIsAbout(current.id).catch(() => ({} as { about?: string | null }))).about ?? null } : null }).catch(() => null);
    if (!decided || decided.for === 'check-in') return { said: false, fetched };
    await say(asATextMessage(decided.reply as any) || 'Noted.');
    return { said: true, fetched };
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
    let text = nothingToReadYet(report) ? THANKS_YOUR_ANSWER_IS_IN(c.label) : report ? reportAsText(report, c.label) : `Your check-in on ${c.label} is on record. The report is being written and is in Groundwork under Report.`;
    /* The language follows the person's own messages (reviewer, 14 October): Kevin wrote English throughout and his
       thank-you came in Swahili, from one early read of "Kilele Hotel, 40 units, paid today." */
    const theirWords: string[] = await Promise.resolve((this.prisma as any).conversationTurn?.findMany?.({ where: { checkInId: c.id, role: 'PERSON' }, select: { content: true } }) ?? [])
      .then((rows: any[]) => (Array.isArray(rows) ? rows : []).map((r) => r.content ?? '')).catch(() => [] as string[]);
    const theirLanguage = await theLanguageTheyWroteIn((this.anthropic as any)?.extract?.bind(this.anthropic), theirWords);
    text = await this.inTheirLanguage(text, theirLanguage);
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
      const thanks = await this.whatsapp.sendOn(via, organizationId, phone, await this.inTheirLanguage(THANKS_YOUR_ANSWER_IS_IN(c.label), theirLanguage), { checkInId: c.id, kind: THANKS_ONLY, paramsFor });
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

  /* --- language: read by the model from their own words (the-language-they-write-in.ts); the record stays as they wrote it --- */

  private async inTheirLanguage(text: string, code: string | null | undefined): Promise<string> {
    if (!code || code === 'en' || !LANGUAGES_WE_CONVERSE_IN[code]) return text;
    const name = LANGUAGES_WE_CONVERSE_IN[code];
    const out = await this.anthropic.respond(
      `Translate the message into ${name}, plain everyday words. Keep every name, number, date and place exactly as written. Return only the translation.`,
      [{ role: 'user', content: text }],
    ).catch(() => '');
    return out?.trim() || text;
  }

  /* --- helpers --- */

  /**
   * THE ONE READING OF A MESSAGE THAT CAME IN (assistant/who-a-message-is-for.ts), on WhatsApp or by email, given what the channel knows: the check-ins open here with the
   * question waiting in each, the check-ins they run, the message they replied to and the last one sent about a check-in, and an instruction of
   * theirs said back and waiting for their yes. Ask adds what it is waiting on. Never throws: no reading is "unclear". Mail to the assistant reads with it too.
   */
  async whatAMessageIs(organizationId: string, personId: string | null, userId: string | null, said: string, open: AnOpenCheckIn[], o: { channel: 'whatsapp' | 'email'; fromAVoiceNote?: { unsure: string[] } | null; repliesTo?: string | null; from?: string | null; recent?: { from: 'them' | 'groundwork'; said: string }[]; noFileCame?: boolean }): Promise<TheReading> {
    try {
      const withQuestions = await Promise.all(open.map(async (c) => ({ id: c.id, label: c.label, waiting: userId ? await this.theQuestionStillWaiting(c.id, userId).catch(() => null) : null, ...(await this.whatItIsAbout(c.id).catch(() => ({}))) })));
      const repliedTo = await this.theCheckInARepliedMessageWasAbout(o.repliesTo, open).catch(() => null);
      const lastAbout = o.from ? await this.theLastMessageWeSentAbout(o.from, open).catch(() => null) : null;
      const recent: { from: 'them' | 'groundwork'; said: string }[] = [...(o.recent ?? [])];
      if (lastAbout) recent.push({ from: 'groundwork', said: `Its last message to them was about the check-in "${lastAbout.label}".` });
      if (repliedTo) recent.push({ from: 'them', said: `They replied to Groundwork's message about the check-in "${repliedTo.label}".` });
      const theyRun = userId ? await this.theCheckInsTheyRun(organizationId, userId) : [];
      const instruction: any = userId ? await Promise.resolve((this.prisma as any).persistentJob?.findFirst?.({ where: { organizationId, principalUserId: userId, state: 'proposed', kind: { startsWith: 'standing:' } }, orderBy: { createdAt: 'desc' }, select: { details: true, title: true } })).catch(() => null) : null;
      const waiting = instruction ? [{ for: 'instruction' as const, what: `Groundwork said back an instruction and is waiting for their yes: ${String(instruction.details?.question ?? instruction.title ?? '')}` }] : [];
      return await this.assistant.whatTheMessageIs(organizationId, personId, { message: said, channel: o.channel, open: withQuestions, theyRun, recent, waiting, fromAVoiceNote: o.fromAVoiceNote ?? null, ...(o.noFileCame ? { noFileCame: true } : {}) });
    } catch {
      return { is: 'unclear' };
    }
  }

  /**
   * WHAT A CHECK-IN'S WORK IS, FOR THE ONE READING (R64: a finance message went to Federal, read by the check-in's name alone): its brief and its
   * three newest items not done, so a message is placed by the work it is about.
   */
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
   * could not be read is asked about in one line. False for an answer or a note, which the caller puts in a check-in. `after` follows Ask's answer.
   */
  private async whereItGoesIfNotACheckIn(r: TheReading, c: { organizationId: string; personId: string | null; userId: string | null; text: string; say: (t: string) => Promise<void>; from?: string | null; after?: (answered: string) => Promise<string> }): Promise<boolean> {
    if (r.is === 'answer' || r.is === 'note') return false;
    if (r.is === 'unclear') { await c.say(WHAT_DID_YOU_MEAN); return true; }
    /* A message for a named person, from anybody, in a check-in or not: said back with what the record holds, and carried the same day on their yes (Halden round 3, group 12). */
    if (r.is === 'carry' && this.executive) {
      const back = await this.executive.aCarry({ organizationId: c.organizationId, userId: c.userId, message: c.text, checkInId: r.checkInId }).catch(() => null);
      if (back) { for (const part of inParts(back)) await c.say(part); return true; }
    }
    if (r.is === 'instruction' && this.executive) {
      const back = await this.executive.anInstruction({ organizationId: c.organizationId, userId: c.userId, message: c.text }).catch(() => null);
      if (back) { for (const part of inParts(back)) await c.say(part); return true; }
    }
    /* A report: the one they have open hears it (reports-on-request, S8), or a new one starts. The reading is told one is open, so a yes to its outline is read as this. */
    if (r.is === 'document' && this.reportsOnRequest && c.userId) {
      const replyTo = c.from ? { phone: c.from } : null;
      const heard = await this.reportsOnRequest.hear({ organizationId: c.organizationId, userId: c.userId, message: c.text, channel: 'whatsapp', replyTo }).catch(() => null);
      const started = heard ?? (await this.reportsOnRequest.start({ organizationId: c.organizationId, userId: c.userId, message: c.text, channel: 'whatsapp', replyTo }).catch(() => null));
      if (started?.said) { for (const part of inParts(started.said)) await c.say(part); return true; }
    }
    if (!c.personId) return false;
    const answered = asATextMessage(await this.assistant.respondOnWhatsApp(c.organizationId, c.personId, c.text, c.say, r)) || 'Noted.';
    await c.say(`${answered}${c.after ? await c.after(answered) : ''}`);
    return true;
  }

  /** The model's reading of their words on WhatsApp, beside the check-ins open for them, the question waiting, and whether the list was just sent. Reads only; null with no reading. */
  private async whatTheyMeanHere(organizationId: string, from: string, uid: string | null, words: string): Promise<WhatTheyMeanAtTheDoor | null> {
    try {
      const openNow = uid ? (await this.openCheckInsFor(organizationId, uid).catch(() => [] as AnOpenCheckIn[])).filter((c) => !c.keptOffThePhone) : [];
      const t: any = await this.prisma.whatsAppThread.findUnique({ where: { organizationId_phone: { organizationId, phone: WhatsAppService.normalize(from) } } }).catch(() => null);
      const inIt = openNow.find((c) => c.id === t?.checkInId) ?? (openNow.length === 1 ? openNow[0] : null);
      const lastAsked = inIt && uid ? await this.theQuestionStillWaiting(inIt.id, uid).catch(() => null) : null;
      return await this.whatItMeans(words, {
        channel: 'whatsapp',
        openCheckIns: openNow.map((c) => ({ id: c.id, label: c.label })),
        lastAsked,
        listOffered: t?.pickPendingAt && pickWasAsked(t.pickPendingAt) ? 'check_ins' : null,
        talkingToTheAssistant: isAsking(t?.checkInId),
      });
    } catch {
      return null;
    }
  }

  /** What a message means, read by the model first (what-a-message-means-at-the-door.ts). Null when there is no reading: the old rules decide. */
  async whatItMeans(message: string, where: WhereTheyStand): Promise<WhatTheyMeanAtTheDoor | null> {
    if (!message?.trim() || typeof (this.assistant as any)?.whatItMeans !== 'function') return null;
    return (this.assistant as any).whatItMeans(message, where).catch(() => null);
  }

  /** The check-ins this person runs and could check in to themselves, by name. */
  async theCheckInsTheyRun(organizationId: string, userId: string): Promise<{ id: string; label: string }[]> {
    const runs: any[] = (await Promise.resolve((this.prisma as any).ground?.findMany?.({
      where: { organizationId, initiatorId: userId, status: { notIn: [...A_GROUND_IS_OVER, ...A_GROUND_HAS_STOPPED, ...A_GROUND_IS_HELD] } },
      select: { id: true, label: true },
    })).catch(() => [])) ?? [];
    return runs.map((r) => ({ id: r.id, label: r.label ?? 'a check-in you run' }));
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

  /** Public so mail to the assistant asks the same question WhatsApp does, rather than a second copy of it. */
  async openCheckInsFor(organizationId: string, userId: string): Promise<AnOpenCheckIn[]> {
    /* A session Groundwork has closed is COMPLETED from that moment (one state, 29 October), so it is not here. */
    const rows = (await this.prisma.checkIn.findMany({
      where: {
        /* Not a session of a check-in that has ended or is held (two-week check, Peter): his plan ended on 8 January, its last session was
           still open, his replies went to it, and he read "This check-in is closed" twice. */
        participant: { userId, ground: { organizationId, status: { notIn: ['RESOLVED', 'CLOSED', 'STALLED', 'PAUSED'] as any } } },
        status: { in: [CheckInStatus.NOT_STARTED, CheckInStatus.IN_PROGRESS] },
        OR: [{ availableFrom: null }, { availableFrom: { lte: new Date() } }],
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
    /* The one closing soonest first (decision 106 item 1), by the same due date the reminders use. */
    return closingSoonestFirst(rows.map((r) => ({
      id: r.id, status: r.status, sessionNumber: r.sessionNumber, label: said.get(r.id) ?? r.ground.label, simplerWords: r.ground.simplerWords, keptOffThePhone: keptOffThePhone(r.ground),
      dueAt: whenItIsDue(r.availableFrom ?? r.createdAt, r.ground as any, zone),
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

  private async invitationWaitingFor(organizationId: string, personId: string | null): Promise<string | null> {
    if (!personId) return null;
    const person = await this.prisma.person.findFirst({ where: { id: personId }, select: { email: true } });
    if (!person?.email) return null;
    const waiting = await this.prisma.groundParticipant.findFirst({
      /* Only a check-in that has started: the aide's 2027 weekly check-in, set up in November, took his file in November and told him to accept an
         email for it, and the HB 412 bill he sent was lost (Ebele's office, 23 November 2026). Before it starts there is nothing to accept. */
      where: { email: person.email, userId: null, OR: [{ startsAt: null }, { startsAt: { lte: new Date() } }], ground: { organizationId, status: { notIn: ['RESOLVED', 'STALLED', 'CLOSED'] }, OR: [{ startsAt: null }, { startsAt: { lte: new Date() } }] } },
      select: { ground: { select: { label: true } } },
      orderBy: { createdAt: 'desc' },
    }).catch(() => null);
    return waiting?.ground.label ?? null;
  }

  /** The open check-in a message we sent was about, when the person replied to it (its id is the reply's context). */
  private async theCheckInARepliedMessageWasAbout(messageId: string | null | undefined, open: AnOpenCheckIn[]): Promise<AnOpenCheckIn | null> {
    if (!messageId) return null;
    const sent = await (this.prisma.whatsAppSend as any).findFirst?.({ where: { providerMessageId: messageId }, select: { checkInId: true } })?.catch?.(() => null);
    return sent?.checkInId ? open.find((c) => c.id === sent.checkInId) ?? null : null;
  }

  /** The open check-in the last message Groundwork sent this number was about: an opening, a reminder, or its own reply. */
  private async theLastMessageWeSentAbout(from: string, open: AnOpenCheckIn[]): Promise<AnOpenCheckIn | null> {
    const last = await (this.prisma.whatsAppSend as any).findFirst?.({
      where: { phone: { in: formsOfTheSameNumber(from) }, sentAt: { not: null }, checkInId: { in: open.map((c) => c.id) } },
      orderBy: { createdAt: 'desc' },
      select: { checkInId: true },
    })?.catch?.(() => null);
    return last?.checkInId ? open.find((c) => c.id === last.checkInId) ?? null : null;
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
   */
  private async sayOnceADayThatItIsStillOpen(current: AnOpenCheckIn, organizationId: string, from: string, answered = ''): Promise<string> {
    /* Nothing is added when Ask's answer already names the check-in: it would say the same thing twice (W13, 10 December 2026). */
    if (current.label && answered.includes(current.label)) return '';
    const today = new Date().toISOString().slice(0, 10);
    if (!(await theFirstTimeThisIsSaidTo(this.prisma, from, `${TOLD_IT_IS_STILL_OPEN}:${current.id}:${today}`, organizationId))) return '';
    return current.status === 'IN_PROGRESS'
      ? `\n\nYour check-in for ${current.label} is still open. Reply here to carry on with it.`
      : `\n\nYour check-in for ${current.label} is still open. Reply START when you are ready.`;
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

  /** The original is kept as a reference (where it came from and what it was heard as), never as a file anybody else is shown. */
  private async keepTheVoiceNote(organizationId: string, personId: string | null, userId: string | null, arrived: { mediaId: string; mimeType: string; fileName: string }, transcript: string | null, wasUnsure: boolean) {
    await Promise.resolve((this.prisma as any).voiceNote?.create?.({
      data: { organizationId, personId, userId, channel: 'whatsapp', reference: arrived.mediaId, mimeType: arrived.mimeType, fileName: arrived.fileName, transcript, wasUnsure },
    })).catch((err: any) => this.logger.warn(`Keeping a voice note's reference failed: ${err?.message}`));
  }


  /**
   * THE WORDS THAT SWITCH ("ask", "back", "switch"), WITH THE SPACE BEFORE THEM. Said the first time on this number only, and noted so (a note, never a
   * message sent, as "answered-here" is). Nothing a person can do changes: the words still work whenever they write them.
   */
  private async theWordsOnce(ask: string, organizationId: string | null | undefined, phone: string | null | undefined): Promise<string> {
    const said = ` ${THE_WORDS(ask)}`;
    if (!organizationId || !phone) return said;
    const sends = (this.prisma as any).whatsAppSend;
    const told = await Promise.resolve(sends?.findFirst?.({ where: { organizationId, phone, kind: THE_WORDS_TOLD }, select: { id: true } })).catch(() => null);
    if (told) return '';
    await Promise.resolve(sends?.create?.({ data: { organizationId, phone, kind: THE_WORDS_TOLD, checkInId: null, sentAt: null, failedAt: null, status: null, error: null } })).catch(() => undefined);
    return said;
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
  private async askWhichOne(organizationId: string, from: string) {
    const phone = WhatsAppService.normalize(from);
    await this.prisma.whatsAppThread.upsert({
      where: { organizationId_phone: { organizationId, phone } },
      create: { organizationId, phone, pickPendingAt: new Date() },
      update: { pickPendingAt: new Date() },
    }).catch(() => undefined);
  }

  /** The last thing asked in this check-in, when it is still waiting for an answer; null otherwise. Her own check-in, read as her. */
  private async theQuestionStillWaiting(checkInId: string, userId: string): Promise<string | null> {
    try {
      const t: any = await this.conversation.getTranscript?.(checkInId, userId);
      const turns: { role: string; content: string }[] = Array.isArray(t?.turns) ? t.turns : [];
      const last = turns[turns.length - 1];
      return last && last.role === 'AI' && last.content?.trim() ? last.content.trim() : null;
    } catch {
      return null;
    }
  }

  /**
   * Whether this check-in's opening went to them as the direct morning's own words, free inside the 24 hours: kind exactly `checkin-open`
   * or its catch-up, and sent (outside the window it goes as the template, recorded as `checkin-open:template`). Never throws.
   */
  private async thePersonalOpeningWentAsAMessage(checkInId: string): Promise<boolean> {
    const row = await Promise.resolve((this.prisma as any).whatsAppSend?.findFirst?.({ where: { checkInId, kind: { in: ['checkin-open', 'checkin-catch-up'] }, sentAt: { not: null } }, select: { id: true } })).catch(() => null);
    return !!row;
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
      { thinkingBudget: 128 },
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
  private async backIn(target: AnOpenCheckIn, userId: string, ask: string, organizationId: string, from: string): Promise<string> {
    const opened = await this.openIfWaiting(target, userId);
    const waiting = opened || target.status === 'COMPLETED' ? null : await this.theQuestionStillWaiting(target.id, userId);
    return opened ? `${sessionHeader(target)}${await this.theWordsOnce(ask, organizationId, from)}\n\n${opened}` : waiting ? `${BACK_IN(target)}\n\n${waiting}` : BACK_IN(target);
  }

  private async openIfWaiting(c: AnOpenCheckIn, userId: string): Promise<string | null> {
    if (c.status !== 'NOT_STARTED') return null;
    const first = await this.conversation.open(c.id, userId);
    this.today(c, first);
    c.status = 'IN_PROGRESS';
    return first.reply;
  }
}
