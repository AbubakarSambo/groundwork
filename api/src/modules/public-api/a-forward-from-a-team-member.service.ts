import { InTheOrderTheyCame } from '../../common/in-the-order-they-came';
import { inTheOrganisationsOwnDay } from '../../common/the-organisations-own-day';
import { keepTheFile } from '../documents/a-file-as-it-came';
import { YearEndService } from '../year-end/year-end.service';
import { ReportsOnRequestService } from '../reports-on-request/reports-on-request.service';
import { ExecutiveOnboardingService } from '../executive-onboarding/executive-onboarding.service';
import { AssistantService } from '../assistant/assistant.service';
import { byEmail } from '../assistant/a-check-in-kept-in-the-app-is-not-read-on-whatsapp';
import { AskService } from '../ask/ask.service';
import { asAnEmail } from './a-reply-reads-as-a-text-message';
import { LEAVING_KIND, youLeftEarlier } from '../assistant/what-the-assistant-can-do';
import { WHAT_DID_YOU_MEAN, itIsForACheckIn, type TheReading } from '../assistant/who-a-message-is-for';
import { aNameFromAnEmailAddress } from '../../common/an-email-domain';
import { AN_OUTSIDE_EMAIL_FOR_THE_LEAD_PROMPT, AN_OUTSIDE_EMAIL_FOR_THE_LEAD_SCHEMA } from '../conversation/a-files-own-reply';
import { whatADocumentSays, notReadWholeYet, theReadingIfItLandsSoon, isBeingRead } from '../documents/what-a-document-says';
import { withoutBankDetails } from '../documents/bank-details-are-never-kept';
import { theRecordChanged } from '../account/the-record-changed';
import { theRisksAsThisReaderReadsThem, theDayToActOn, theDayIn, type ARiskForAReader } from '../board/the-risk-writer';
import { theDifferencesPutTo, theOnesStillBeingChecked, theyWereAsked, whatTheChecksFoundInTheEnd, whatTheChecksOfTheseFound, type ADifferenceRow } from '../alignment/the-reconciliation-runs';
import { theDifferenceSaid, theQuestionTheDifferencesAsk } from '../alignment/a-statement-and-a-cash-book-are-reconciled';
import { theOrganisationsZone, THE_PRODUCTS_OWN_ZONE } from '../../common/the-organisations-own-day';
import { A_GROUND_IS_OVER, A_GROUND_HAS_STOPPED, A_GROUND_IS_HELD } from '../grounds/a-ground-that-has-ended';
import { whoThisIs, isSomebodyHere, theOrganisationsThatKnowThisAddress } from '../people/who-this-is';
import { anotherOrganisationNamed, type AnOpenCheckIn } from './a-whatsapp-message-is-routed';
import { whoAnUpdateGoesTo, whoHasItSaid } from '../assistant/what-somebody-in-no-check-in-sends';
import { saidWithNoCheckInRunning, whereTheyStandWithNothingRunning } from '../assistant/said-with-no-check-in-running';
import { theSessionTakesIt } from '../grounds/the-session-for-a-day';
import { theNextQuestion } from './several-check-ins-open';
import { Inject, Injectable, Logger, Optional, ServiceUnavailableException } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import { DocumentsService } from '../documents/documents.service';
import { ConversationService } from '../conversation/conversation.service';
import { TRANSCRIBER, GeminiTranscriber, theNamesThisOrganisationUses, theTranscriptKept, isAudio, isThisWhatYouSaidInTheMail, type Transcriber } from '../voice/the-transcriber';
import { AnthropicService } from '../conversation/anthropic.service';
import { WhatsAppForAnOrganisationService } from './whatsapp-for-an-organisation.service';
import { GroundworkEvents } from '../../common/events';
import { theAssistantsAddress, theAssistantItself } from '../email/the-assistants-address';
import { SomebodyNewWritesService, OPEN_THIS_LINK } from './somebody-new-writes.service';
import { INBOUND_MAIL_CLIENT, InboundMailClient, ResendInboundMailClient } from '../email/inbound-mail-client';
import {
  AForward, aFirstName, theHashOfAForward, theHashOfBytes, oneEmailIsOneThing, theSubjectOfOurReply, whatAForwardIs,
  whatWeSayToTheirAnswer, whatIsSaidOfTheRest, whatWeSayWhenItWasKept, whatWeSayWhenTheCheckFinishedLater, whatWeSayToSomeoneNobodyAdded, whatTheLeadIsToldAboutMailFromOutside, theFirstTheyHearOfIt, greeted, whatWeSayWhenItCameBefore, whenItCameSaid, whatWeSayWhenThePastWasKept, whatWeSayWhenAFileIsMissing, howToSayItWasPassedOn, whatWeSayToSomebodyWhoLeft, whatWeSayWhenWeNeedToKnowWhich, whichOneDidTheySay, whatWeSayWhenWeNeedToKnowWhichOrganisation, theOrganisationTheyChose, type WhatWasHeard,
} from '../email/a-forward-from-a-team-member';
import { withTheReadingOf, theReadingAlreadyMade } from '../assistant/the-reading-of-this-message';
import { THE_OPENER_IS_SLOW } from '../conversation/a-failed-open-says-the-right-thing-to-each-reader';
import { THE_ANSWER_IS_LATE } from '../conversation/a-late-answer-is-sent-when-ready';
import { aHoldingLine } from '../assistant/the-holding-line';

type AHoldingLine = ReturnType<typeof aHoldingLine>;

export type WhatBecameOfAForward = 'ignored' | 'already seen' | 'kept for the lead' | 'kept' | 'kept as history' | 'a file is missing' | 'nothing open' | 'asked which' | 'year-end' | 'her words' | 'kept for her' | 'kept for a team member' | 'report' | 'ask' | 'first conversation' | 'set up' | 'they have left' | 'placed';

/** Said when Ask failed on our side and kept nothing to answer later: the plain truth, and what to do. */
export const ASK_COULD_NOT_ANSWER = 'I could not answer this just now because of a problem on our side, and nothing you wrote has been put anywhere. Please send it again in a few minutes.';

/** A question about which check-in stands for three days; a later reply that names one is read as its answer. */
const THE_QUESTION_STANDS_FOR_MS = 3 * 24 * 60 * 60 * 1000;
/** How long the note about mail from outside waits for a long file to be read whole: the same wait as a file's own reply (conversation.service). */
const WAIT_FOR_THE_WHOLE_OF_IT = 90_000;

/**
 * A TEAM MEMBER'S FORWARDED MAIL IS THEIR CHECK-IN (Ebele, increment 1).
 *
 * Mail to assistant+<slug>@myground.work from an address the organisation knows (people/who-this-is.ts: its roster, its sign-ins, or a check-in
 * the lead put the address on) is read as that person's own, and is their message to their check-in, the same as a WhatsApp message: their
 * own words are their answer, and the files that came with them go through the same upload their WhatsApp document takes, shared only with
 * the people in that check-in, as that answer's files. Only a forward is somebody else's mail: it is kept as material, never as their
 * account, and nothing in it is ever acted on. (The check-in's own read-back of an attached document reads it as something to describe.)
 *
 * Not the company's inbox. hello@ keeps its own path and its rule that it is never evidence.
 */
import { theNewWordsOnly, theMailTheyRepliedTo } from '../email/the-new-words-only';
import { theRestOfWhatWentAtOnce } from '../assistant/a-message-is-carried';
import { theBodyWithoutItsSignOff } from '../email/the-message-without-its-sign-off';
import { StockService } from '../suites/the-stock.service';
export { theNewWordsOnly, theMailTheyRepliedTo };

/** Said when a note to whoever should have it could not go: the mail is kept, and nobody is said to have it (D-03-02). */
const NOT_PASSED_ON_YET = 'Thank you for writing. I have kept your message, and I could not send it on to anyone yet.';

/**
 * How long an emailed answer may take before they are told it is coming (D-01-R7-03): email is read in minutes, not seconds. At a minute
 * it went before almost every answer in recording 18 (F5): a reply to an email with a file waits for the file to be read, six model calls
 * in a row, and came in 63 to 170 seconds, so people got a holding note and then the answer a minute or two later. Five minutes still
 * covers the slow ones it was made for (Neema's eleven minutes, Peter's seven to nine).
 */
export const AN_EMAIL_ANSWER_IS_LATE_AFTER_MS = 5 * 60_000;

@Injectable()
export class AForwardFromATeamMemberService {
  private readonly logger = new Logger(AForwardFromATeamMemberService.name);
  private readonly client: InboundMailClient;

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly documents: DocumentsService,
    private readonly conversation: ConversationService,
    private readonly whatsapp: WhatsAppForAnOrganisationService,
    @Optional() @Inject(INBOUND_MAIL_CLIENT) client?: InboundMailClient,
    /* The same transcriber a voice note on WhatsApp goes through. */
    @Optional() @Inject(TRANSCRIBER) transcriber?: Transcriber,
    @Optional() private readonly anthropic?: AnthropicService,
    /* The principal's words about her year-end draft, said in a reply to the mail it came in (year-end/year-end.service.ts). Last and optional, so what builds this positionally still compiles. */
    @Optional() private readonly yearEnd?: YearEndService,
    /* A senior person's forwards, and the replies of the people she named (executive-onboarding). Last and optional, so what builds this positionally still compiles. */
    @Optional() private readonly executive?: ExecutiveOnboardingService,
    /* A report they asked for: what they forward or attach is kept for it, and their words take it a step on (reports-on-request, S8). Last and optional, so what builds this positionally still compiles. */
    @Optional() private readonly reportsOnRequest?: ReportsOnRequestService,
    /* Ask, the same lanes a WhatsApp message with nothing open goes to. Last and optional, so what builds this positionally still compiles. */
    @Optional() private readonly assistant?: AssistantService,
    /* Ask for somebody who signs in: the same door the panel uses, which knows who they are, a guest included. */
    @Optional() private readonly ask?: AskService,
    /* Somebody with no account who wrote to Groundwork itself (sign-up by chat). Last and optional, so what builds this positionally still compiles. */
    @Optional() private readonly somebodyNew?: SomebodyNewWritesService,
  ) {
    this.client = client ?? new ResendInboundMailClient();
    this.transcriber = transcriber ?? new GeminiTranscriber(anthropic as AnthropicService);
  }
  private readonly transcriber: Transcriber;

  /** Each sender's mails, handled one at a time in the order they came, now that the webhook no longer waits for them (D-354M). */
  private readonly theirMails = new InTheOrderTheyCame();

  @OnEvent(GroundworkEvents.MAIL_FOR_AN_ASSISTANT)
  async onMail(e: { event: any }): Promise<void> {
    const arrived = whatAForwardIs(e?.event);
    const from = String(arrived?.fromAddress ?? '').toLowerCase();
    /* Marked as it arrives, before it waits behind this sender's earlier mail, so an answer about the stock reads the list after it (F5.I5). */
    const marked = arrived?.organisationSlug ? new StockService(this.prisma as any).aKeepersMessageCameIn({ slug: arrived.organisationSlug }, from).catch(() => () => undefined) : null;
    /* Never the webhook's problem: a 500 makes the provider retry, which is how one failure becomes many. */
    await this.theirMails.inTurn(from, null, () => this.handle(e?.event)).catch((err: any) => this.logger.warn(`Could not handle a forward to an assistant: ${err?.message}`));
    if (marked) (await marked)();
  }

  async handle(event: any): Promise<WhatBecameOfAForward> {
    const f = whatAForwardIs(event);
    if (!f || f.automatic) return 'ignored';
    /*
     * WRITTEN TO GROUNDWORK ITSELF (sign-up by chat, 11 December 2026). Somebody with an account reaches their own organisation's assistant,
     * as if they had written to it. Somebody with none is talked with (somebody-new-writes.service.ts), and once they start, their new
     * organisation's assistant takes the same email.
     */
    /*
     * WHICH ORGANISATION, WHEN THE ADDRESS DOES NOT SAY (channels month, run 6, R6-26). Written to one organisation's own assistant, that address
     * decides. Written to Groundwork itself by somebody two organisations know, it is read as WhatsApp reads it, and they are asked when unclear.
     */
    const known = f.organisationSlug ? [] : await theOrganisationsThatKnowThisAddress(this.prisma, f.fromAddress).catch(() => []);
    if (known.length > 1) {
      const meant = await this.theOrganisationTheyMean(f, known);
      if (!meant) return 'asked which';
      f.organisationSlug = meant.slug;
    } else if (known.length === 1) f.organisationSlug = known[0].slug;
    if (!f.organisationSlug) {
      const theirs = await this.prisma.user.findUnique({ where: { email: f.fromAddress }, select: { organization: { select: { slug: true } } } }).catch(() => null);
      if (theirs?.organization?.slug) f.organisationSlug = theirs.organization.slug;
      else {
        if (!this.somebodyNew) return 'ignored';
        if (!f.body && f.providerId) {
          const fetched = await this.client.body(f.providerId);
          if (fetched) f.body = (fetched.text ?? '').trim() || null;
        }
        await this.theirMessageRead(f);
        const said = await this.somebodyNew.onEmail(f.fromAddress, f.fromName, [f.subject ? `Subject: ${f.subject}` : '', f.body ?? ''].filter(Boolean).join('\n\n'));
        /* The model was not reached: their words are kept and answered later, never bounced back to them (R8-1). */
        if ('kept' in said) return 'first conversation';
        if ('reply' in said) {
          await this.email.sendTheAssistantsReply(f.fromAddress, theSubjectOfOurReply(f.subject), said.reply, theAssistantItself());
          return 'first conversation';
        }
        /*
         * ONE ROAD FOR THE MESSAGE THAT STARTED THEM (channels month, run 12, R12-8). The email went on through this door, which read the
         * address again, found only a sign-in not yet confirmed, and took her for somebody nobody added: Neha's yes reached her as the admins'
         * notice about an outside email, and as "I have passed this to Neha", beside the link. Who wrote is what the sign-up just made, so her
         * new organisation's assistant reads all she said, as it reads any message of hers, and its answer, with the link, is the one reply.
         */
        const made = await this.prisma.organization.findUnique({ where: { id: said.organizationId }, select: { id: true, slug: true } });
        if (!made) return 'ignored';
        const her = await this.prisma.user.findUnique({ where: { id: said.userId }, select: { firstName: true } }).catch(() => null);
        const answer: any = await this.askAbout(made, { personId: null }, said.userId, said.everythingTheySaid, f.fromAddress, theMailTheyRepliedTo(f.body));
        const answered = answer?.blocks && !answer.notReached ? asAnEmail(answer) : '';
        const withTheLink = [answered, said.theLink ? OPEN_THIS_LINK(said.theLink) : ''].filter(Boolean).join('\n\n');
        if (withTheLink) await this.email.sendTheAssistantsReply(f.fromAddress, theSubjectOfOurReply(f.subject), greeted(aFirstName(her?.firstName), withTheLink), theAssistantsAddress(made), undefined, true);
        return 'first conversation';
      }
    }
    const org = await this.prisma.organization.findUnique({ where: { slug: f.organisationSlug }, select: { id: true, name: true, slug: true } });
    if (!org) return 'ignored';
    /* In the organisation's own day, as a signed-in request is: a mail has no sign-in, so every day it said was the product's own zone's. Mercy's
       bank letter, sent at midnight in Nairobi on 16 January, was called "15 January" in the reply while Ask said 16 January (retest 6, D-12-R6-02). */
    return inTheOrganisationsOwnDay(this.prisma as any, org.id, () => this.fromSomebodyIn(org, f));
  }

  private async fromSomebodyIn(org: { id: string; name: string; slug: string }, f: AForward): Promise<WhatBecameOfAForward> {
    const db = this.prisma as any;

    /* A redelivery is not a second copy. */
    if (f.providerId && (await db.inboundForward.findUnique({ where: { providerId: f.providerId }, select: { id: true } }))) return 'already seen';

    const who = await whoThisIs(this.prisma, org.id, { email: f.fromAddress });
    if (!isSomebodyHere(who)) return this.fromSomeoneNobodyAdded(org, f);
    /*
     * A SLOW REPLY IS SAID TO BE COMING FROM WHEN THE EMAIL ARRIVES, ON EVERY ROAD (20-day run, retest 9, D-12-R8-03). cf9ad2adb gave the email
     * door one holding line, but it started only when the mail reached its check-in. Peter's checklists and Mercy's letter spent their minutes
     * before that, in deciding where each file goes (aFileArrived, a model call per file), so they waited 439 and 539 seconds with nothing said.
     * It now starts here, as WhatsApp's starts when the message arrives, and every reply below stops it first (this.reply).
     */
    const late = aHoldingLine([[AN_EMAIL_ANSWER_IS_LATE_AFTER_MS, THE_ANSWER_IS_LATE]]);
    late.start((line) => this.email.sendTheAssistantsReply(f.fromAddress, theSubjectOfOurReply(f.subject), whatWeSayToTheirAnswer(aFirstName(who.firstName), line), theAssistantsAddress(org)));
    try {
      return await this.fromSomebodyHere(org, f, who, late);
    } finally {
      await late.answerGoes();
    }
  }

  /** A reply to the person who wrote: their holding line stops first, so it is never said after an answer. */
  private async reply(late: AHoldingLine, ...args: Parameters<EmailService['sendTheAssistantsReply']>): Promise<unknown> {
    await late.answerGoes();
    return this.email.sendTheAssistantsReply(...args);
  }

  private async fromSomebodyHere(org: { id: string; name: string; slug: string }, f: AForward, who: Awaited<ReturnType<typeof whoThisIs>>, late: AHoldingLine): Promise<WhatBecameOfAForward> {
    const db = this.prisma as any;

    /* Where the webhook carried no words, they are fetched; a message with neither words nor files has nothing to keep. */
    if (!f.body && f.providerId) {
      const fetched = await this.client.body(f.providerId);
      if (fetched) f.body = (fetched.text ?? '').trim() || null;
    }
    await this.theirMessageRead(f);

    /*
     * THE FIRST MAIL FROM AN ADDRESS THE LEAD PUT ON A CHECK-IN ACCEPTS EVERY INVITATION WAITING FOR IT, the rule WhatsApp follows
     * (people/who-this-is.ts). Fatuma had a sign-in from the day she was added, so her invitation was never accepted from her mail, her
     * check-in never opened, and all five of her emails were refused (Msingi, round 2, M3).
     */
    /*
     * SOMEBODY WHO HAS LEFT IS ANSWERED, as a stranger is (channels month, run 9, R9-8). Whether they are still here is read once, before
     * anything is done, so what they ask for in this mail (leaving included, R9-2) is answered whatever it changes. Somebody who left before
     * they wrote is told what was done and how to come back, and nothing they wrote goes anywhere else.
     */
    if (who.userId && (await this.hasLeft(who.userId))) {
      await this.reply(late, f.fromAddress, theSubjectOfOurReply(f.subject), whatWeSayToSomebodyWhoLeft(aFirstName(who.firstName), await this.whatSomebodyWhoLeftIsTold(org, who.userId, who.externalId)), theAssistantsAddress(org), undefined, true);
      return 'they have left';
    }
    const joined = who.checkIns.some((c) => c.invited) ? await this.whatsapp.acceptTheInvitationsWaiting(org.id, who).catch(() => null) : null;
    const userId = joined ?? who.userId;
    const open = userId ? await this.whatsapp.openCheckInsFor(org.id, userId) : [];
    /* Nothing open this minute: their session for this period in each check-in they are in, as on WhatsApp (grounds/the-session-for-a-day.ts). */
    const theirs = open.length || !userId ? open : await this.whatsapp.theirSessionsNow(org.id, userId).catch(() => []);

    /* THEIR ANSWER TO "WHICH ONE?" A short reply that names one of the check-ins we listed adds what they sent before to it. */
    if (!f.attachments.length && theirs.length > 1) {
      const held = await db.inboundForward.findFirst({ where: { organizationId: org.id, fromAddress: f.fromAddress, status: 'WHICH_ONE' }, orderBy: { receivedAt: 'desc' } });
      /* The model reads which one they mean ("the second one"); a name or a number they wrote settles it without it. */
      const asked = held && userId && new Date(f.receivedAt ?? Date.now()).getTime() - new Date(held.receivedAt).getTime() < THE_QUESTION_STANDS_FOR_MS;
      const read = asked && f.body && !whichOneDidTheySay(f.body, theirs) ? await this.whatsapp.whatItMeans?.(theNewWordsOnly(f.body), { channel: 'email', openCheckIns: theirs.map((c) => ({ id: c.id, label: c.label })), listOffered: 'check_ins' }) : null;
      const meant = asked ? whichOneDidTheySay(f.body, theirs) ?? (read?.means === 'switch_check_in' ? theirs.find((c) => c.id === read.checkInId) ?? null : null) : null;
      if (held && meant && userId) {
        const earlier: AForward = { ...f, providerId: held.providerId, subject: held.subject, body: held.body, receivedAt: new Date(held.receivedAt), attachments: Array.isArray(held.attachments) ? held.attachments.map((a: any) => ({ id: a.id ?? null, fileName: a.fileName, mimeType: a.mimeType, size: null })) : [] };
        const files = await this.fetchTheFiles(earlier);
        return this.keep(org, who, userId, meant, earlier, files, held, late);
      }
    }

    /* A REPORT THEY ASKED FOR (reports-on-request, S8): asked for by mail, or what they forward and attach while one is open, and their yes to its outline. */
    if (userId && this.reportsOnRequest) {
      const said = await this.reportsOnRequest.byEmail({ organizationId: org.id, userId, subject: f.subject, newWords: theNewWordsOnly(f.body ?? ''), wholeBody: f.body, hasFiles: f.allAttachments.length > 0, files: async () => (await this.fetchTheFiles(f, true)).map((x) => ({ name: x.fileName, mimeType: x.mimeType, bytes: x.bytes })), replyTo: { email: f.fromAddress, subject: theSubjectOfOurReply(f.subject) } }).catch(() => null);
      if (said) { await this.reply(late, f.fromAddress, theSubjectOfOurReply(f.subject), said, theAssistantsAddress(org)); return 'report'; }
    }

    /* A REPLY ABOUT THE YEAR-END DRAFT revises the same draft, and is not check-in material. Only her own words, with nothing attached; what she is replying to (the quoted mail) is cut off first. */
    if (userId && this.yearEnd && !f.attachments.length && f.body) {
      const said = await this.yearEnd.handle({ organizationId: org.id, userId, message: theNewWordsOnly(f.body), channel: 'email' }).catch(() => null);
      if (said) { await this.reply(late, f.fromAddress, theSubjectOfOurReply(f.subject), said, theAssistantsAddress(org)); return 'year-end'; }
    }

    /*
     * A SENIOR PERSON'S FORWARD IS HER MATERIAL, AND SOMEBODY SHE NAMED WHO WRITES BACK IS TAKING PART (executive-onboarding). Kept whole with its
     * originals, and answered once for the batch. Nothing in a forward is read as an instruction, and only her own words above the forwarded
     * part can answer for her.
     */
    if (this.executive) {
      const hers = await this.executive.receiveForward({
        organizationId: org.id, userId, hasOpenCheckIn: async () => open.length > 0, fromAddress: f.fromAddress, providerId: f.providerId, subject: f.subject, body: f.body, receivedAt: f.receivedAt, beyondTheLimit: f.beyondTheLimit,
        loadFiles: async () => (await this.fetchTheFiles(f, true)).map((x) => ({ fileName: x.fileName, mimeType: x.mimeType, bytes: x.bytes })),
      });
      if (hers) {
        if (hers.reply) await this.reply(late, f.fromAddress, theSubjectOfOurReply(f.subject), hers.reply, theAssistantsAddress(org));
        return hers.became;
      }
    }

    const files = await this.fetchTheFiles(f);
    if (!f.body && !files.length) return 'ignored';

    const contentHash = theHashOfAForward({ fromAddress: f.fromAddress, subject: f.subject, body: f.asSent ?? f.body, fileHashes: files.map((x) => x.hash ?? `missing:${x.fileName}`) });
    const before = await db.inboundForward.findFirst({ where: { organizationId: org.id, personId: who.personId, contentHash } });
    /* The same email again, already in their check-in or waiting on "which one?": kept once, and they are told so in one line (run 11, R11-20:
       Joseph's second routes email was kept once and he heard nothing, so he could not know it had arrived). */
    if (before?.status === 'KEPT' || before?.status === 'WHICH_ONE') {
      await this.reply(late, f.fromAddress, theSubjectOfOurReply(f.subject), greeted(aFirstName(who.firstName), await this.itCameBefore(org.id, before.receivedAt, f.receivedAt, 'added it')), theAssistantsAddress(org));
      return 'already seen';
    }

    const first = aFirstName(who.firstName);
    const subject = theSubjectOfOurReply(f.subject);
    const meta = whatIsKeptOfEach(files);
    const base = { organizationId: org.id, personId: who.personId, userId, providerId: f.providerId, contentHash, fromAddress: f.fromAddress, toAddress: f.toAddress, subject: f.subject, body: f.body, attachments: meta, receivedAt: f.receivedAt };

    /*
     * THEIR OWN WORDS ARE READ ONCE, AS ON WHATSAPP (assistant/who-a-message-is-for.ts; Halden quarter test, round 2, change A). A new mail and a
     * reply are read the same way: the subject line no longer decides. Amina's "Which payments are overdue?" went into her own check-in because it
     * came as a reply, and a report asked for by mail was answered "I will email you what I said about...". A question goes to Ask, an
     * instruction is said back and sent only on their yes, a request for a report starts one, and an answer or a note goes in a check-in. A
     * forward, and anything with files, is material and is kept below.
     */
    const forwarded = /^\s*fwd?:/i.test(f.subject ?? '');
    /* Read for somebody on the list with no sign-in too (channels month, run 9, R9-16): Joseph's "Did the meter report I sent on Monday reach
       you?" was never read, so it was passed to Amani with the stock line, and his question went unanswered. */
    if (!files.length && f.body && !forwarded && (userId || who.personId)) {
      const words = theNewWordsOnly(f.body);
      const thread = theMailTheyRepliedTo(f.body);
      /* AN OFFER WAITING HEARS THEIR REPLY FIRST, whatever state their check-in is in (fix plan 15, U6: D-12-R15-01): Mercy's "Yes please." to
         "Shall I send it?" was read by her check-in, kept in it as an answer, and nothing went to Lilian. */
      const toTheOffer = userId && this.executive ? await this.executive.theReplyToTheOfferWaiting({ organizationId: org.id, userId, message: words, door: 'email', thread }).catch(() => null) : null;
      if (toTheOffer && userId) return this.whatWasDoneWithTheirMessage(org, who, userId, words, toTheOffer, (said) => this.reply(late, f.fromAddress, subject, said, theAssistantsAddress(org), undefined, true), f.fromAddress, thread);
      /* A mail right after targets were kept, about them, goes to the goal reader with those targets, never to a "which one" pick (D-340M). */
      const aboutThem = who.personId && this.assistant ? await Promise.resolve().then(() => (this.assistant as any).aboutTheTargetsJustKept?.(org.id, who.personId, words, { channel: 'email', thread: theMailTheyRepliedTo(f.body) }) ?? null).catch(() => null) : null;
      if (aboutThem) { await this.reply(late, f.fromAddress, subject, greeted(first, asAnEmail(aboutThem)), theAssistantsAddress(org), undefined, true); return 'ask'; }
      const r = await this.theReadingOf(org.id, who, userId, words, theirs, f);
      /* It says a file is attached and none came: they are told what is missing, and nothing is described (x-w01-off-05). */
      if (r.is !== 'unclear' && r.missing) {
        await this.reply(late, f.fromAddress, subject, whatWeSayWhenAFileIsMissing(first, r.missing), theAssistantsAddress(org));
        return 'a file is missing';
      }
      const elsewhere = await this.whereItGoesIfNotACheckIn(org, who, userId, r, words, f.fromAddress, subject, thread, late);
      if (elsewhere) return elsewhere;
      /* Into the check-in it names, never into whichever is open: named and not one open to them (one they run), it is a note on that one or
         Ask's, as on WhatsApp (20-day run, sweep 1, fix B2; D-377M, D-03-08). */
      const named = (r as any).checkInId as string | null | undefined;
      /* One they are in with nothing open this minute: its session for this period (D-03-08). */
      const theirsNamed = named && userId && !theirs.some((c) => c.id === named) ? await this.whatsapp.theirSessionOf(org.id, userId, named).catch(() => null) : null;
      if (theirsNamed && userId) return withTheReadingOf(words, r, () => this.keep(org, who, userId, theirsNamed, f, files, before, late));
      if (named && !theirs.some((c) => c.id === named)) {
        /* A lead's news about a check-in she runs is Ask's, which checks it as a confirmation or a reason first (D-04-R2-01, D-02-R2-01), as on WhatsApp. */
        const reply = await this.askAbout(org, who, userId, words, f.fromAddress, thread, r);
        if ((reply as any)?.notReached) return 'ask';
        const answered = (reply as any)?.blocks ? asAnEmail(reply as any) : '';
        await this.reply(late, f.fromAddress, subject, greeted(first, answered || ASK_COULD_NOT_ANSWER), theAssistantsAddress(org), undefined, true);
        return 'ask';
      }
      /* Only an answer falls to the one check-in open; a note it names no check-in for is Ask's, as on WhatsApp (D-02-R28-11: Achieng's mail
         about the Kitengela yard's KEBS form was kept in her open D2S Q1 border plan check-in because it was the one open). */
      const meant = theirs.find((c) => c.id === named) ?? (theirs.length === 1 && r.is === 'answer' ? theirs[0] : null);
      /* With the one reading of their words, so the check-in does not read what they mean a second time (R12-21). */
      if (meant && userId) return withTheReadingOf(words, r, () => this.keep(org, who, userId, meant, f, files, before, late));
      if (!theirs.length || r.is !== 'answer') {
        /* In no check-in that is running: Ask's, which reads the record, and keeps a note when they ask for one (R11-9, D-04-R2-01). */
        const reply = await this.askAbout(org, who, userId, words, f.fromAddress, thread, r);
        /* Not answered because of our failure: kept and answered later, so nothing is sent now (NotReachedNow). */
        if ((reply as any)?.notReached) return 'ask';
        const answered = (reply as any)?.blocks ? asAnEmail(reply as any) : '';
        await this.reply(late, f.fromAddress, subject, greeted(first, answered || ASK_COULD_NOT_ANSWER), theAssistantsAddress(org), undefined, true);
        return 'ask';
      }
    }
    /*
     * WHAT EACH FILE IS FOR, ONCE, WHATEVER IS OPEN (Hafsah's year-end plan, 11 December 2026). A lead's 2027 plan, sent as a reply to the year-end
     * offer, went into the check-in she answers as a participant, because only a mail with nothing open had its files decided. Now each file is
     * decided by the one decision, with the check-in open to her as one of the places, and a plan to set up from goes to the set-up by talking.
     */
    const theirFiles = userId && who.personId && this.assistant && files.length ? await this.theWordsOf(files) : [];
    /*
     * KEPT AS IT CAME, ONCE ITS WORDS ARE READ (R9-31): a file this mail carries outside a check-in, kept in the one store and named on the mail
     * record, so its sender can be sent it back. A file that goes into a check-in is kept by the upload itself. Never one with bank details.
     */
    for (const m of meta as any[]) {
      const x = files.find((y) => y.fileName === m.fileName);
      const read = theirFiles.find((y) => y.fileName === m.fileName);
      const keptFileId = x && read ? await keepTheFile(this.prisma, org.id, x.bytes, x.mimeType, read.words) : null;
      if (keptFileId) m.keptFileId = keptFileId;
    }
    /*
     * WITH A CHECK-IN OPEN, EACH FILE GOES WHERE IT IS FOR BY THE ONE DECISION WHATSAPP USES (assistant.aFileArrived), the Desk among the places
     * for an admin or a lead (20-day run, retest 1, D-06-R1-02). Sipho's travel standard, "keep this for the whole of Finance Shared Services",
     * went into his open D2 Month-end close, because the mail door decided with a narrower list that had no Desk, and the check-in's own reply
     * then told him it was saved for everyone. A file for the Desk is said back for his yes, as on WhatsApp, and the reply says where each file
     * really went. Only the files that decision puts on the check-in go into it, below.
     */
    if (theirs.length && userId && who.personId && this.assistant && theirFiles.length) {
      const checkIn = theirs.length === 1 ? { label: theirs[0].label } : null;
      const placed: string[] = [];
      const forTheCheckIn: typeof files = [];
      let setUp = false;
      /* With several open, the check-in the decision named for each file, by what the file is about (F5.D4). */
      const named = new Set<string>();
      for (const x of files) {
        const read = theirFiles.find((y) => y.fileName === x.fileName);
        /* Ask answers each file as by email, as it does their words (respondByEmail), so what it offers waits there for their yes. */
        const d = read ? await byEmail(async () => this.assistant!.aFileArrived(org.id, who.personId!, userId, { fileName: x.fileName, named: true, what: 'document', caption: theNewWordsOnly(f.body ?? ''), words: read.words, mimeType: x.mimeType, buffer: x.bytes }, { checkIn })).catch(() => null) : null;
        if (!d || d.for === 'check-in') { forTheCheckIn.push(x); named.add(d?.into?.groundId ?? ''); continue; }
        if (d.for === 'set-up') setUp = true;
        const said = d.reply ? asAnEmail(d.reply as any) : '';
        if (said) placed.push(said);
      }
      if (placed.length) {
        if (!forTheCheckIn.length) {
          if (!before) await db.inboundForward.create({ data: { ...base, status: setUp ? 'SET_UP' : 'PLACED' } }).catch((err: any) => this.logger.warn(`Storing a forward failed: ${err?.message}`));
          await this.reply(late, f.fromAddress, subject, greeted(first, placed.join('\n\n')), theAssistantsAddress(org));
          return setUp ? 'set up' : 'placed';
        }
        await this.reply(late, f.fromAddress, subject, greeted(first, placed.join('\n\n')), theAssistantsAddress(org));
      }
      if (theirs.length === 1) return this.keep(org, who, userId, theirs[0], f, forTheCheckIn, before, late);
      const theOne = named.size === 1 ? theirs.find((c) => c.groundId === [...named][0]) : undefined;
      if (theOne && forTheCheckIn.length) return this.keep(org, who, userId, theOne, f, forTheCheckIn, before, late);
      files.splice(0, files.length, ...forTheCheckIn);
    }
    /* Nothing open: what each file is for, among the places a file with no check-in can go (the organisation's history, or a set-up). */
    const decidedWhere = theirFiles.length && !theirs.length ? await Promise.resolve().then(() => this.assistant!.whatEachFileIsFor(org.id, userId!, theirFiles, theNewWordsOnly(f.body ?? ''), null)).catch(() => null) : null;
    /*
     * A LETTER ABOUT THE WORK OF ONE OF THEIR CHECK-INS GOES ON IT, though nothing of theirs is open this minute (the 19 December demo run,
     * F5.D4: Hajiya Fatima's forwarded hearing invitation came after her session had finished, and was offered only the history). The one
     * decision says which check-in from the letter and the work of each; it goes in their session for the period, as Tunde's files did, or on
     * the check-in they run.
     */
    const into = decidedWhere?.length && decidedWhere.every((d) => d.for === 'check-in' && d.checkIn?.groundId === decidedWhere[0].checkIn?.groundId) ? decidedWhere[0].checkIn ?? null : null;
    if (into && userId) {
      const session = await this.whatsapp.theirSessionOf(org.id, userId, into.groundId).catch(() => null);
      if (session) return this.keep(org, who, userId, session, f, files, before, late);
      return this.keptOnTheCheckInTheyRun(org, who, userId, into, f, files, before);
    }
    const decided = decidedWhere?.map((d) => d.for) ?? null;
    const thePlan = decided ? decided.indexOf('set-up') : -1;
    if (thePlan >= 0) {
      const setUp = await byEmail(async () => this.assistant!.setUpFromAnEmailedFile(org.id, who.personId!, theirFiles[thePlan], theNewWordsOnly(f.body ?? ''))).catch(() => null);
      if (setUp) {
        if (!before) await db.inboundForward.create({ data: { ...base, status: 'SET_UP' } }).catch((err: any) => this.logger.warn(`Storing a forward failed: ${err?.message}`));
        await this.reply(late, f.fromAddress, subject, whatWeSayWhenThePastWasKept(first, asAnEmail(setUp as any), []), theAssistantsAddress(org));
        return 'set up';
      }
    }
    if (!theirs.length || !userId) {
      /*
       * MATERIAL ABOUT THE PAST IS KEPT AS THE ORGANISATION'S HISTORY (Halden round 3, group 9). Ebele's 2024 and 2025 reports, the tracker, the
       * lessons note and the handover note came with no check-in for them to answer, and were refused. Each file is now decided as a WhatsApp
       * file is; what is about the office's past or background is kept at once, read by her, the leads and the admins, and only the Desk is
       * said back for a yes. Anything else is kept as before, and said plainly.
       */
      const past = userId && who.personId && this.assistant && files.length
        ? await byEmail(async () => this.assistant!.filesAboutThePast(org.id, who.personId!, userId, theirFiles, theNewWordsOnly(f.body ?? ''), decided ?? undefined)).catch((err: any) => { this.logger.warn(`Keeping mail as history failed: ${err?.message}`); return null; })
        : null;
      if (past) {
        if (!before) await db.inboundForward.create({ data: { ...base, status: past.setUp ? 'SET_UP' : past.placed ? 'PLACED' : past.left.length ? 'NO_CHECK_IN' : 'KEPT_AS_HISTORY' } }).catch((err: any) => this.logger.warn(`Storing a forward failed: ${err?.message}`));
        /* The files that were not about the past, said by the one writer for somebody in no running check-in (R12-17). */
        const rest = past.left.length
          ? await saidWithNoCheckInRunning(this.anthropic, {
            happened: `They emailed files with no check-in running. Some were kept as the history of the organisation, and they have been told so already. These were not about the past, so they have been kept, and not added to a check-in: ${past.left.join(', ')}.`,
            whereTheyStand: await whereTheyStandWithNothingRunning(this.prisma, org.id, userId),
            theirWords: theNewWordsOnly(f.body ?? ''),
            fallback: whatIsSaidOfTheRest(past.left),
          })
          : null;
        await this.reply(late, f.fromAddress, subject, whatWeSayWhenThePastWasKept(first, asAnEmail(past.reply as any), past.left, rest), theAssistantsAddress(org));
        return past.setUp ? 'set up' : past.placed ? 'placed' : 'kept as history';
      }
      /*
       * IN NO CHECK-IN THAT IS RUNNING: PASSED ON, AS MAIL FROM OUTSIDE IS (channels week 1, run 3). Halima's billing spend and an auditor's
       * request were answered "I have kept it", and nobody was told. Now it takes the one road for mail nothing holds: kept on the check-in
       * whose work it fits, or its words to the admins, and the sender told it has reached the organisation. Nothing from the record goes back.
       * With a check-in open, files that were not kept as history go into it, below, as before.
       */
    }
    if (!theirs.length || !userId) {
      if (!before) {
        /* Its own row first, so the same thing sent again once a check-in is open is filed there. */
        await db.inboundForward.create({ data: { ...base, status: 'NO_CHECK_IN' } }).catch((err: any) => this.logger.warn(`Storing a forward failed: ${err?.message}`));
        await late.answerGoes();
        /* Somebody on the list: offered to whoever it would go to, and sent only on their yes, as in Ask and on WhatsApp. */
        const offered = who.personId && this.assistant?.offeredToWhoTheyReportTo
          ? await byEmail(async () => this.assistant!.offeredToWhoTheyReportTo(org.id, who.personId!, theNewWordsOnly(f.body ?? ''), (await this.theWordsOf(files)).map((x) => ({ name: x.fileName, words: x.words })))).catch(() => null) : null;
        if (offered) {
          await this.reply(late, f.fromAddress, subject, greeted(first, asAnEmail(offered as any)), theAssistantsAddress(org));
          return 'nothing open';
        }
        await this.fromSomeoneNobodyAdded(org, f, (who as any).name || [who.firstName, (who as any).lastName].filter(Boolean).join(' ') || f.fromAddress, who.personId, userId);
        return 'nothing open';
      }
      /* The same email again (R9-14): one short line, and nobody is told twice. */
      await this.reply(late, f.fromAddress, subject, greeted(first, await this.itCameBefore(org.id, before.receivedAt, f.receivedAt)), theAssistantsAddress(org));
      return 'already seen';
    }
    /*
     * MORE THAN ONE OPEN: the one reading of their words and the thread places it, as it places a mail with no files (the 19 December demo recording, Flow 5:
     * a reply to a check-in's own mail, with a letter attached, is about that check-in). Only when nothing ties it to one are they asked, as
     * WhatsApp asks, and what they sent is kept until they say.
     */
    if (theirs.length > 1 && userId) {
      const r = await this.theReadingOf(org.id, who, userId, theNewWordsOnly(f.body ?? '') || (f.subject ?? ''), theirs, f);
      const named = 'checkInId' in r && r.checkInId ? theirs.find((c) => c.id === r.checkInId) : undefined;
      if (named) return this.keep(org, who, userId, named, f, files, before, late);
    }
    if (theirs.length > 1) {
      await db.inboundForward.create({ data: { ...base, status: 'WHICH_ONE' } }).catch((err: any) => this.logger.warn(`Storing a forward failed: ${err?.message}`));
      await this.reply(late, f.fromAddress, subject, whatWeSayWhenWeNeedToKnowWhich(first, theirs.map((c) => c.label)), theAssistantsAddress(org));
      return 'asked which';
    }
    return this.keep(org, who, userId, theirs[0], f, files, before, late);
  }

  /** The one reading of what they wrote (whatsapp.whatAMessageIs), told the email's subject line, which is the thread it belongs to. */
  private theReadingOf(organizationId: string, who: { personId: string | null }, userId: string | null, words: string, theirs: AnOpenCheckIn[], f: AForward): Promise<TheReading> {
    const subjectSaid = String(f.subject ?? '').replace(/^\s*(?:(?:re|fwd?|fw)\s*:\s*)+/i, '').trim();
    /* A reply says so, as WhatsApp tells the reading the message replied to: Ngozi's "I am here and ready to start", in reply to her invitation,
       was read as a hello for Ask and never began her check-in (the 20 December demo run, F5.D2). */
    const said = /^\s*re\s*:/i.test(f.subject ?? '') ? `Their email is a reply to an email with the subject line "${subjectSaid}".` : `The subject line of their email: ${subjectSaid}`;
    return this.whatsapp.whatAMessageIs(organizationId, who.personId, userId, words, theirs, { channel: 'email', recent: subjectSaid ? [{ from: 'them', said }] : [], noFileCame: f.allAttachments.length === 0 });
  }

  /**
   * Ask by email, on the one road WhatsApp takes (change B): through the door the panel uses for somebody who signs in, which checks who they
   * are, else by their roster entry. Either way the answer is written for email, with the mail they replied to as what the question is about.
   */
  /**
   * THEIR MESSAGE, WITHOUT THE EMAIL'S GREETING AND SIGNATURE, IS WHAT THEY SAID (R14-14; email/the-message-without-its-sign-off.ts). Read
   * once, where the mail becomes their words, so the check-in, Ask, a report on request, the year-end draft and everything passed on read
   * the message alone. The mail as it was sent is kept beside it for telling the same mail sent twice. A forward is somebody else's mail,
   * and is kept whole.
   */
  private async theirMessageRead(f: AForward): Promise<void> {
    f.asSent = f.body;
    if (/^\s*fwd?:/i.test(f.subject ?? '')) return;
    f.body = await theBodyWithoutItsSignOff(this.anthropic as any, f.body);
  }

  private async askAbout(org: { id: string }, who: { personId: string | null }, userId: string | null, words: string, fromAddress: string, thread: string, reading: TheReading | null = null, answers: string | null = null): Promise<any> {
    if (userId && this.ask) return this.ask.ask({ userId, email: fromAddress, organizationId: org.id }, { message: words, byEmail: { thread, reading, ...(answers ? { answers } : {}) } }).catch(() => null);
    return who.personId && this.assistant ? (answers ? this.assistant.respondByEmail(org.id, who.personId, words, thread, reading, answers) : this.assistant.respondByEmail(org.id, who.personId, words, thread, reading)).catch(() => null) : null;
  }

  /**
   * THE CHECK-IN THE MAIL THEY REPLIED TO WAS ABOUT, READ IN CODE FROM WHAT WAS SENT (20-day run, day 02, D-342M). Kwabena replied on its own to
   * "Efua asked you to lead a check-in: D2Z Audit requests" and was asked which of two check-ins to start. Groundwork wrote that mail, with the
   * check-in's name in its subject, so a reply to it is about that check-in: the one check-in waiting for them whose name is in the subject or the
   * quoted mail. Null where none or more than one is.
   */
  private async theCheckInTheReplyIsAbout(organizationId: string, userId: string | null, subject: string | null, thread: string): Promise<string | null> {
    if (!userId || !/^\s*re\s*:/i.test(subject ?? '')) return null;
    const waiting: { id: string; label: string | null }[] = (await Promise.resolve((this.prisma as any).ground?.findMany?.({ where: { organizationId, initiatorId: userId, status: 'AWAITING_LEAD' }, select: { id: true, label: true } })).catch(() => [])) ?? [];
    const sent = `${subject ?? ''}\n${thread}`.toLowerCase();
    const named = waiting.filter((g) => String(g.label ?? '').trim() && sent.includes(String(g.label).trim().toLowerCase()));
    return named.length === 1 ? named[0].id : null;
  }

  /**
   * WHERE THEIR WORDS GO WHEN THE READING SAYS THEY ARE NOT FOR A CHECK-IN, by email, as on WhatsApp (whereItGoesIfNotACheckIn there): an
   * instruction said back and sent only on their yes, a report started, a question answered by Ask, and one plain line when it could not be read.
   * Null for an answer or a note.
   */
  /**
   * THE ORGANISATION MAIL TO GROUNDWORK ITSELF IS ABOUT, for somebody more than one organisation knows. Their answer to our question first, then
   * the one organisation the message names (anotherOrganisationNamed, WhatsApp's own reading). Otherwise they are asked, as on WhatsApp, and
   * nothing goes anywhere until they say.
   */
  async theOrganisationTheyMean<T extends { id: string; name: string; slug: string }>(f: AForward, orgs: T[]): Promise<T | null> {
    if (!f.body && f.providerId) {
      const fetched = await this.client.body(f.providerId);
      if (fetched) f.body = (fetched.text ?? '').trim() || null;
    }
    const newWords = theNewWordsOnly(f.body ?? '');
    const chose = theOrganisationTheyChose(newWords, theMailTheyRepliedTo(f.body), orgs);
    if (chose) {
      if (chose.words) f.body = chose.words;
      return chose.org;
    }
    const named = anotherOrganisationNamed([f.subject ?? '', newWords].join('\n'), orgs, null);
    if (named) return named;
    const who = await whoThisIs(this.prisma, orgs[0].id, { email: f.fromAddress }).catch(() => null);
    const text = whatWeSayWhenWeNeedToKnowWhichOrganisation(aFirstName(who?.firstName ?? f.fromName), orgs, newWords || null, f.attachments.length > 0);
    await this.email.sendTheAssistantsReply(f.fromAddress, theSubjectOfOurReply(f.subject), text, theAssistantItself());
    return null;
  }

  /** "I already have this one", with when the first copy came, in the organisation's own day (R9-14). */
  private async itCameBefore(organizationId: string, firstAt: Date | string, now: Date, what: 'passed it on' | 'added it' = 'passed it on'): Promise<string> {
    const zone = (await theOrganisationsZone(this.prisma, organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
    return whatWeSayWhenItCameBefore(whenItCameSaid(new Date(firstAt), now, zone), what);
  }

  /** Their sign-in was turned off or removed: the mail door's own reading of somebody who is no longer here (email.service, stillHere). */
  private async hasLeft(userId: string): Promise<boolean> {
    const u: any = await Promise.resolve().then(() => this.prisma.user.findUnique({ where: { id: userId }, select: { isActive: true, deletedAt: true } })).catch(() => null);
    return !!u && (u.isActive === false || !!u.deletedAt);
  }

  /** What somebody who has left reads when they write: when they left (the yes that did it), and who can let them back in. */
  private async whatSomebodyWhoLeftIsTold(org: { id: string; name: string }, userId: string, externalId: string | null): Promise<string> {
    const db = this.prisma as any;
    const yes: any = externalId ? await Promise.resolve(db.assistantProposal?.findFirst?.({ where: { organizationId: org.id, personExternalId: externalId, kind: LEAVING_KIND, state: 'ACCEPTED' }, orderBy: { resolvedAt: 'desc' }, select: { resolvedAt: true } })).catch(() => null) : null;
    const zone = (await theOrganisationsZone(this.prisma, org.id).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
    const on = yes?.resolvedAt ? new Date(yes.resolvedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: zone }) : null;
    const admin: any = await Promise.resolve(db.user?.findFirst?.({ where: { organizationId: org.id, role: 'ADMIN', isActive: true, deletedAt: null, id: { not: userId } }, orderBy: { createdAt: 'asc' }, select: { firstName: true, lastName: true } })).catch(() => null);
    const anotherAdmin = admin ? [admin.firstName, admin.lastName].filter(Boolean).join(' ').trim() || null : null;
    return youLeftEarlier({ organisation: org.name, on, anotherAdmin });
  }

  /** A message carried, or their answer to one waiting: kept with Ask's turns, and answered with what else they asked, in one reply. */
  private async whatWasDoneWithTheirMessage(org: { id: string; name: string; slug: string }, who: { personId: string | null }, userId: string, words: string, back: string, reply: (said: string) => Promise<unknown>, to: string, thread: string): Promise<WhatBecameOfAForward> {
    /* Kept with Ask's own turns, so what they write next is read with it (D-300A). */
    if (who.personId && this.assistant) await Promise.resolve().then(() => this.assistant?.keepWhatAnotherDoorSaid?.(org.id, who.personId!, words, back, 'a_message_carried')).catch(() => undefined);
    /* What else they asked beside it is answered in the same reply, by Ask's own road, as on WhatsApp (D-243M). */
    const rest = await theRestOfWhatWentAtOnce(this.prisma, org.id, userId).catch(() => null);
    const answer = rest ? await this.askAbout(org, who, userId, rest, to, thread) : null;
    const more = answer && !answer.notReached ? asAnEmail(answer) : '';
    await reply(more ? `${back}\n\n${more}` : back);
    return 'her words';
  }

  private async whereItGoesIfNotACheckIn(org: { id: string; name: string; slug: string }, who: { personId: string | null; firstName?: string | null }, userId: string | null, r: TheReading, words: string, to: string, subject: string, thread: string, late: AHoldingLine): Promise<WhatBecameOfAForward | null> {
    if (itIsForACheckIn(r)) return null;
    /* Every reply here answers what they wrote, so it reaches them whatever their message changed (R9-2). */
    const reply = (said: string) => this.reply(late, to, subject, said, theAssistantsAddress(org), undefined, true);
    if (r.is === 'unclear') { await reply(WHAT_DID_YOU_MEAN); return 'ask'; }
    /* Several things asked in one mail are Ask's to split and answer, as on WhatsApp. */
    const oneThing = !r.means?.asks;
    /* A message for a named person: said back, and carried on their yes, as on WhatsApp (Halden round 3, group 12). */
    /* An instruction for Groundwork to ask their people something is the same road, offered here, so its yes is heard here. */
    if (oneThing && (r.is === 'carry' || r.is === 'instruction') && this.executive && userId) {
      const asked = { organizationId: org.id, userId, message: words };
      const back = await byEmail(() => (r.is === 'carry' ? this.executive!.aCarry({ ...asked, checkInId: r.checkInId }) : this.executive!.anInstruction(asked))).catch(() => null);
      if (back) return this.whatWasDoneWithTheirMessage(org, who, userId, words, back, reply, to, thread);
    }
    if (oneThing && r.is === 'document' && this.reportsOnRequest && userId) {
      const asked = { organizationId: org.id, userId, message: [subject.replace(/^Re:\s*/i, ''), words].filter(Boolean).join('\n\n'), channel: 'email' as const, replyTo: { email: to, subject } };
      /* The report they have open hears it, as on WhatsApp, or a new one starts. */
      const started = await this.reportsOnRequest.start(asked).catch(() => null);
      if (started?.said) {
        /* Kept with Ask's own turns, as on WhatsApp, so a yes to the outline by mail is read as that (the 21 December demo run, F4.E6). */
        if (who.personId && this.assistant) await Promise.resolve().then(() => this.assistant?.keepWhatAnotherDoorSaid?.(org.id, who.personId!, words, started.said, 'report_on_request')).catch(() => undefined);
        await reply(started.said);
        return 'report';
      }
    }
    const asked = await this.askAbout(org, who, userId, words, to, thread, r, await this.theCheckInTheReplyIsAbout(org.id, userId, subject, thread));
    if (asked?.notReached) return 'ask';
    /* A correction of what their open check-in just said back, which nothing on the record holds yet: it goes into that check-in, as on WhatsApp. */
    if (asked?.forTheCheckIn) return null;
    /* What the reading sent to Ask is Ask's, answered or not: an answer that failed is said plainly, and the words never fall into a check-in or
       out to the admins instead (20-day run, retest 1, D-19-R1-02: Zuri's "What can you do for me?" got no reply at all). */
    await reply(greeted(aFirstName(who.firstName), asAnEmail(asked ?? { blocks: [] }) || ASK_COULD_NOT_ANSWER));
    return 'ask';
  }

  /** The words of each file, read once by the one reader every upload uses. A file that cannot be read has no words, and is decided by its name and their words. */
  private async theWordsOf(files: Array<{ fileName: string; mimeType: string; bytes: Buffer | null }>): Promise<{ fileName: string; mimeType: string; words: string }[]> {
    const out: { fileName: string; mimeType: string; words: string }[] = [];
    for (const x of files) {
      if (!x.bytes) continue;
      const bytes = x.bytes;
      const words = await Promise.resolve().then(() => this.documents.textOutOf({ originalname: x.fileName, mimetype: x.mimeType, buffer: bytes, size: bytes.length } as any)).catch(() => '');
      out.push({ fileName: x.fileName, mimeType: x.mimeType, words: String(words ?? '') });
    }
    return out;
  }

  private async fetchTheFiles(f: AForward, every = false): Promise<Array<{ id: string | null; fileName: string; mimeType: string; bytes: Buffer | null; hash: string | null; keptFileId?: string | null }>> {
    const files: Array<{ id: string | null; fileName: string; mimeType: string; bytes: Buffer | null; hash: string | null; keptFileId?: string | null }> = [];
    for (const a of every ? f.allAttachments : f.attachments) {
      const bytes = await this.client.attachment(f.providerId, a);
      files.push({ id: a.id, fileName: a.fileName, mimeType: a.mimeType, bytes, hash: bytes ? theHashOfBytes(bytes) : null });
    }
    return files;
  }

  /** Puts the words, the files and the voice notes of one email in their session of one check-in, and says back what was done. */
  /** Files for a check-in they run, with no session of theirs to answer in: put on it as the lead's own documents, read, and said back. */
  private async keptOnTheCheckInTheyRun(
    org: { id: string; name: string; slug: string },
    who: { personId: string | null; firstName: string | null },
    userId: string,
    into: { groundId: string; label: string },
    f: AForward,
    files: Array<{ id: string | null; fileName: string; mimeType: string; bytes: Buffer | null; hash: string | null }>,
    before: any,
  ): Promise<WhatBecameOfAForward> {
    const kept: string[] = [];
    const couldNotOpen: string[] = [];
    const documentIds: string[] = [];
    const { wordsWithIt, asAFile } = oneEmailIsOneThing(f, files.length);
    const all = [...(asAFile ? [{ fileName: asAFile.fileName, mimeType: 'text/plain', bytes: Buffer.from(asAFile.text, 'utf8'), listed: false }] : []), ...files.map((x) => ({ ...x, listed: true }))];
    for (const x of all) {
      if (!x.bytes) { couldNotOpen.push(x.fileName); continue; }
      const doc: any = await this.documents.upload(into.groundId, userId, { originalname: x.fileName, mimetype: x.mimeType, buffer: x.bytes, size: x.bytes.length } as any, false, wordsWithIt, { sharedWithTheCheckIn: true }).catch(() => null);
      if (!doc?.id || doc.couldNotRead) { couldNotOpen.push(x.fileName); continue; }
      documentIds.push(doc.id);
      if (x.listed) kept.push(x.fileName);
    }
    const db = this.prisma as any;
    const data = {
      organizationId: org.id, personId: who.personId, userId, providerId: f.providerId,
      contentHash: theHashOfAForward({ fromAddress: f.fromAddress, subject: f.subject, body: f.asSent ?? f.body, fileHashes: files.map((x) => x.hash ?? `missing:${x.fileName}`) }),
      fromAddress: f.fromAddress, toAddress: f.toAddress, subject: f.subject, body: f.body, attachments: whatIsKeptOfEach(files), receivedAt: f.receivedAt,
      status: 'KEPT', groundId: into.groundId, documentIds,
    };
    if (before) await db.inboundForward.update({ where: { id: before.id }, data: { status: 'KEPT', groundId: into.groundId, documentIds } }).catch(() => undefined);
    else await db.inboundForward.create({ data }).catch((err: any) => this.logger.warn(`Storing a forward failed: ${err?.message}`));
    /* What is in it, said back to check, by the reader every file on a check-in has (the 19 December demo run, F5.D4): it was only "added to your check-in". */
    const mine: any = documentIds.length ? await Promise.resolve(db.groundParticipant?.findFirst?.({ where: { groundId: into.groundId, userId, leftAt: null }, select: { id: true } })).catch(() => null) : null;
    const readBack: string | null = mine?.id
      ? await Promise.resolve().then(() => (this.conversation as any).aFilesOwnReply?.({ checkInId: null, groundId: into.groundId, participantId: mine.id, firstName: who.firstName ?? null }, documentIds[documentIds.length - 1])).then((r: any) => String(r?.said ?? '').trim() || null).catch(() => null)
      : null;
    await this.email.sendTheAssistantsReply(f.fromAddress, theSubjectOfOurReply(f.subject), whatWeSayWhenItWasKept(aFirstName(who.firstName), into.label, kept, couldNotOpen, readBack), theAssistantsAddress(org));
    return 'kept';
  }

  private async keep(
    org: { id: string; name: string; slug: string },
    who: { personId: string | null; firstName: string | null },
    userId: string,
    current: { id: string; label: string },
    f: AForward,
    files: Array<{ id: string | null; fileName: string; mimeType: string; bytes: Buffer | null; hash: string | null }>,
    before: any,
    /* The email's holding line, started when it arrived (fromSomebodyIn); none when this is called on its own. */
    late: AHoldingLine = aHoldingLine([]),
  ): Promise<WhatBecameOfAForward> {
    const db = this.prisma as any;
    const replyTo = theAssistantsAddress(org);
    const first = aFirstName(who.firstName);
    const subject = theSubjectOfOurReply(f.subject);
    const checkIn = await this.prisma.checkIn.findUnique({ where: { id: current.id }, select: { groundId: true, status: true } });
    /*
     * AN EMAIL FROM SOMEBODY IN A CHECK-IN IS THEIR MESSAGE TO IT, THE SAME AS ON WHATSAPP (Msingi round 3, M3 and M21). Their session for the
     * period opens if it is waiting, and a finished one takes it for the rest of its period: the one rule WhatsApp follows
     * (grounds/the-session-for-a-day.ts, theSessionTakesIt). A mail with files used to skip that, and its words were filed as a document,
     * so Fatuma's four sheets never opened her check-in, and Tobi's week 3 job cards left week 3 waiting until his week 4 answer filled it.
     */
    const session = { id: current.id, status: checkIn?.status ?? 'IN_PROGRESS' };
    /*
     * THEIR OWN WORDS ARE THEIR ANSWER, with files or without (evaluation, 23 November 2026; Msingi round 3). Eric's reply was filed as "a
     * document, an email from Eric Kariuki", and the next question asked for an amount already in his file. A reply with nothing attached
     * goes into the conversation the way a WhatsApp message does; with files, their words go on the record as the words that came with them,
     * as a caption on WhatsApp does, and the files are that answer's files. Only a forward is somebody else's mail, kept as material.
     */
    const forwarded = /^\s*fwd?:/i.test(f.subject ?? '');
    const theirWords = forwarded ? '' : theNewWordsOnly(f.body ?? '');
    /*
     * A REPLY THAT ONLY SAYS THEY ARE READY OPENS THE CHECK-IN WITH ITS FIRST QUESTION (20-day run, retest 1 and 2, D-01-R1-01). Rehema's
     * "Hello. Happy to answer." to her invitation was put in after an inserted "What would you like to add?", as if it were an answer. Where the
     * one reading of the mail says it is a greeting or a yes, and nothing came with it, the check-in opens as it does in the app, and the
     * first question is the reply. Anything else is their answer, as before.
     */
    const readAs = theirWords && !files.length && session.status === 'NOT_STARTED' ? await (theReadingAlreadyMade(theirWords) ?? Promise.resolve(null)).catch(() => null) : null;
    const onlyReady = ['greeting', 'agreement'].includes(String((readAs as any)?.means?.kind ?? ''));
    /*
     * AND A SLOW FIRST QUESTION IS WAITED FOR, NEVER DROPPED (fix round 5, F1: D-01-R1-01, retest 4). Otieno's "Happy to go through it" met an
     * opener that took longer than the screen's wait; the door took that as no opener, put his words in as an answer, and the opener, still
     * working, was kept just before them without ever being sent. Nobody stares at a screen here, so the door asks again, which joins the
     * same opener (ConversationService.open), until it lands or really fails.
     */
    const openWhenReady = (): Promise<any> => this.conversation.open(current.id, userId).catch((err: any) => (err?.message === THE_OPENER_IS_SLOW ? openWhenReady() : null));
    /*
     * A SLOW ANSWER BY EMAIL IS SAID TO BE COMING, AS IT IS ON WHATSAPP (D-01-R7-03). Neema's first emailed answer got its reply eleven minutes
     * later with nothing before it: the late sentence (THE_ANSWER_IS_LATE) went only when the model gave up, never while it was slow. It goes
     * once, at a minute, and the late sentence is not sent a second time if the model then gives up.
     */
    /* The holding line started when the email arrived (fromSomebodyIn), with files or without (D-12-R8-03). */
    const opened: any = onlyReady && checkIn ? await openWhenReady() : null;
    const sessionId = opened ? String(opened.checkInId ?? current.id) : !checkIn ? current.id
      /* Words for a finished one are read first, and only what adds to it opens it again (ConversationService.sendMessage). */
      : theirWords && !files.length && session.status === 'COMPLETED' ? session.id : await theSessionTakesIt(this.prisma, this.conversation, session, userId);
    if (theirWords && checkIn && !files.length) {
      /* A sentence written for them (the model is late: their words are kept and the answer follows) is their reply, never silence (F1, D-03-R4-03). */
      const r: any = await Promise.resolve(opened ?? this.conversation.sendMessage(sessionId, userId, theirWords, { door: 'email' })
        .catch((err: any) => { if (err instanceof ServiceUnavailableException) return { reply: err.message }; throw err; }))
        .finally(() => late.answerGoes());
      /* The conversation goes on to their next check-in this week in the same reply, as it does on WhatsApp (ConversationService.theNextThisWeek). */
      const next = r?.sessionComplete ? await Promise.resolve().then(() => this.conversation.theNextThisWeek(sessionId, userId, 'email')).catch(() => null) : null;
      if (next?.says) r.reply = `${r.reply}\n\n${theNextQuestion(next.label, next.says)}`;
      const hours = r?.sessionComplete && !next ? await Promise.resolve().then(() => this.conversation.theWeeksHours(sessionId, userId)).catch(() => null) : null;
      if (hours) r.reply = `${r.reply}\n\n${hours}`;
      const data = {
        organizationId: org.id, personId: who.personId, userId, providerId: f.providerId,
        contentHash: theHashOfAForward({ fromAddress: f.fromAddress, subject: f.subject, body: f.asSent ?? f.body, fileHashes: [] }),
        fromAddress: f.fromAddress, toAddress: f.toAddress, subject: f.subject, body: f.body, attachments: [], receivedAt: f.receivedAt,
        status: 'KEPT', groundId: checkIn.groundId, checkInId: sessionId, documentIds: [],
      };
      if (before) await db.inboundForward.update({ where: { id: before.id }, data: { status: 'KEPT', groundId: data.groundId, checkInId: data.checkInId } });
      else await db.inboundForward.create({ data }).catch((err: any) => this.logger.warn(`Storing a forward failed: ${err?.message}`));
      if (!(late.said() && String(r?.reply ?? '') === THE_ANSWER_IS_LATE)) await this.email.sendTheAssistantsReply(f.fromAddress, subject, whatWeSayToTheirAnswer(first, String(r?.reply ?? '')), replyTo);
      return 'kept';
    }
    if (theirWords && checkIn) {
      await this.prisma.conversationTurn.create({ data: { checkInId: sessionId, role: 'PERSON' as any, content: theirWords, door: 'email' } });
      /* WHAT ELSE THEIR WORDS SAY REACHES THE RECORD AS ANY ANSWER'S DOES (20-day run, retest 10, D-12-R10-02). Mercy's email with the bank letter
         also asked that Janet be reminded about her leave form. Her words sat as a turn in her check-in, open since 14 January, and were read only
         when it closed, so nothing reached Lilian and Ask said they were "still being read". Words with files are read by the one path every
         answer in an open round takes (readTheOpenRoundSoon), once she has gone quiet, and once the files that came with them are on record (below). */
    }
    const oneEmail = oneEmailIsOneThing(f, files.length);
    const documentIds: string[] = [];
    const kept: string[] = [];
    const couldNotOpen: string[] = [];
    const voice: WhatWasHeard = { couldNotHear: [], unsure: [] };
    /** `listedAs` is how the person is told it was kept; null for the message's own words, which are not a file they attached. */
    const offer = async (fileName: string, mimeType: string, bytes: Buffer | null, id: string | null, listedAs: string | null = fileName) => {
      if (!bytes) { couldNotOpen.push(fileName); return; }
      /* A voice note goes through the same transcriber as one on WhatsApp. Its words are kept as the person's own, in a text file named for it; the audio is kept as a reference only. */
      if (isAudio(mimeType, fileName)) {
        const heard = await this.transcriber.transcribe({ buffer: bytes, mimeType, fileName, names: await theNamesThisOrganisationUses(this.prisma, org.id) });
        await Promise.resolve((this.prisma as any).voiceNote?.create?.({ data: { organizationId: org.id, personId: who.personId, userId, channel: 'email', reference: [f.providerId, id].filter(Boolean).join('/') || fileName, mimeType, fileName, transcript: theTranscriptKept(heard), wasUnsure: heard.ok && heard.unclear.length > 0 } })).catch(() => undefined);
        if (!heard.ok) { voice.couldNotHear.push(fileName); return; }
        if (heard.unclear.length) voice.unsure.push(isThisWhatYouSaidInTheMail(fileName, heard.unclear));
        listedAs = `the voice note ${fileName}`;
        bytes = Buffer.from(`Voice note ${fileName}, sent by ${f.fromName ?? f.fromAddress}\n\n${heard.text}`, 'utf8');
        mimeType = 'text/plain';
        fileName = `Voice note ${fileName.replace(/\.[^.]+$/, '')}.txt`;
      }
      try {
        const doc: any = await this.documents.upload(checkIn!.groundId, userId, { originalname: fileName, mimetype: mimeType, buffer: bytes, size: bytes.length } as any, false, oneEmail.wordsWithIt, { sharedWithTheCheckIn: true });
        if (doc?.couldNotRead) { couldNotOpen.push(fileName); return; }
        if (doc?.id) documentIds.push(doc.id);
        if (listedAs) kept.push(listedAs);
      } catch {
        couldNotOpen.push(fileName);
      }
    };
    if (oneEmail.asAFile) await offer(oneEmail.asAFile.fileName, 'text/plain', Buffer.from(oneEmail.asAFile.text, 'utf8'), null, null);
    for (const x of files) await offer(x.fileName, x.mimeType, x.bytes, x.id);
    /* THE WORDS ARE READ WITH THE FILES THEY CAME WITH (recording 13, F5.E5 and F5.E6). Tunde's "The approval letter is attached" was read before his
       photo of the 14 October letter was on record, so his wait on the ministry was dated the day the mail came in, Monday 11 January, and Ask
       said so to Fatima until a later read dated it from the letter. On WhatsApp the file is on record before its caption is read. */
    if (theirWords && checkIn) try { this.conversation.readTheOpenRoundSoon(sessionId); } catch { /* a read of the open round is never why a mail fails */ }

    const meta = whatIsKeptOfEach(files);
    const data = {
      organizationId: org.id, personId: who.personId, userId, providerId: f.providerId,
      contentHash: theHashOfAForward({ fromAddress: f.fromAddress, subject: f.subject, body: f.asSent ?? f.body, fileHashes: files.map((x) => x.hash ?? `missing:${x.fileName}`) }),
      fromAddress: f.fromAddress, toAddress: f.toAddress, subject: f.subject, body: f.body, attachments: meta, receivedAt: f.receivedAt,
      status: 'KEPT', groundId: checkIn!.groundId, checkInId: sessionId, documentIds,
    };
    if (before) await db.inboundForward.update({ where: { id: before.id }, data: { status: 'KEPT', groundId: data.groundId, checkInId: data.checkInId, documentIds, attachments: meta } });
    else await db.inboundForward.create({ data }).catch((err: any) => this.logger.warn(`Storing a forward failed: ${err?.message}`));

    /* What is in it said back, as it is for a document sent on WhatsApp, and used as context for what is asked next. */
    const underWay = theOnesStillBeingChecked(documentIds);
    const readBack: string | null = documentIds.length
      ? await Promise.resolve().then(() => this.conversation.documentReceived(sessionId, userId, documentIds[documentIds.length - 1] ?? null)).then((r: any) => String(r?.reply ?? '').trim() || null).catch(() => null)
      : null;
    await late.answerGoes();
    await this.email.sendTheAssistantsReply(f.fromAddress, subject, whatWeSayWhenItWasKept(first, current.label, kept, couldNotOpen, readBack, voice), replyTo);
    /* Only what is theirs to be asked, and only what the reply above did not put to them (it marks what it did). */
    void this.sayWhatTheCheckFoundLater(checkIn!.groundId, underWay, async (found) => {
      const me = await db.groundParticipant?.findFirst?.({ where: { groundId: checkIn!.groundId, userId }, select: { id: true } });
      const theirs = me?.id ? theDifferencesPutTo(found, me.id) : [];
      const asks = theirs.length ? theQuestionTheDifferencesAsk(theirs)?.question : null;
      if (!asks) return;
      await this.email.sendTheAssistantsReply(f.fromAddress, subject, whatWeSayWhenTheCheckFinishedLater(first, 'what you sent me', [asks]), replyTo);
      await theyWereAsked(this.prisma, theirs, asks, new Date());
    });
    return 'kept';
  }

  /**
   * MAIL FROM AN ADDRESS NOBODY ADDED IS KEPT, NEVER REFUSED (decision 2 of fix-plan-round-2, Hafsah, 30 November 2026; D1 of fix-plan-round-3,
   * 1 December 2026). Tunde's levy email from a Halden Cement address, Sokoware's licence renewal and Ledgerline's invoice were refused, and a
   * second Sokoware letter was dropped with no word to anybody. Each one is kept now. The one reading (assistant/who-a-message-is-for.ts) places
   * it on the running check-in whose work it fits, read as from "someone at Sokoware". Its words and files are kept there privately for that
   * check-in's lead, and she is told it came in. With no check-in it fits, the organisation's admins are told, with its words. The sender is
   * thanked, and told nothing from the record.
   */
  private async fromSomeoneNobodyAdded(org: { id: string; name: string; slug: string }, f: AForward, onTheRosterAs: string | null = null, personId: string | null = null, sentBy: string | null = null): Promise<WhatBecameOfAForward> {
    const db = this.prisma as any;
    if (!f.body && f.providerId) {
      const fetched = await this.client.body(f.providerId);
      if (fetched) f.body = (fetched.text ?? '').trim() || null;
    }
    const company = aNameFromAnEmailAddress(f.fromAddress);
    const writtenBy = onTheRosterAs ?? (company ? `someone at ${company}` : null);
    const files = await this.fetchTheFiles(f, true);
    /* The same email from an address nobody added, again (channels month, run 9, R9-14: Joseph's meter report, twice in two minutes, reached
       Amani twice). Read by what it says and carries, as a team member's is; somebody on the list was checked by the caller. */
    const contentHash = onTheRosterAs ? null : theHashOfAForward({ fromAddress: f.fromAddress, subject: f.subject, body: f.asSent ?? f.body, fileHashes: files.map((x) => x.hash ?? `missing:${x.fileName}`) });
    const sentBefore: any = contentHash ? await Promise.resolve().then(() => db.inboundForward.findFirst({ where: { organizationId: org.id, fromAddress: f.fromAddress, contentHash }, select: { receivedAt: true } })).catch(() => null) : null;
    if (sentBefore) {
      await this.email.sendTheAssistantsReply(f.fromAddress, theSubjectOfOurReply(f.subject), greeted('', await this.itCameBefore(org.id, sentBefore.receivedAt, f.receivedAt)), theAssistantsAddress(org));
      return 'already seen';
    }
    const there = await this.theCheckInItFits(org.id, f, files.map((x) => x.fileName), writtenBy ?? `someone writing from ${f.fromAddress}`);
    const documentIds: string[] = [];
    const kept: string[] = [];
    if (there) {
      /* One email is one thing on record (oneEmailIsOneThing): with files, its words are read with them; with none, its words are the document. */
      const words = f.body ? `An email from ${writtenBy ?? f.fromAddress}, written from ${f.fromAddress}, an address nobody has added to Groundwork.\nSubject: ${f.subject ?? 'none'}\n\n${f.body}` : undefined;
      const keepIt = async (fileName: string, mimeType: string, bytes: Buffer | null, listedAs: string | null, note?: string) => {
        if (!bytes) return;
        const doc: any = await this.documents.upload(there.id, there.initiatorId, { originalname: fileName, mimetype: mimeType, buffer: bytes, size: bytes.length } as any, false, note).catch(() => null);
        if (doc?.id) documentIds.push(doc.id);
        if (doc?.id && listedAs) kept.push(listedAs);
      };
      if (words && !files.length) await keepIt(`Email from ${writtenBy ?? f.fromAddress}.txt`, 'text/plain', Buffer.from(words, 'utf8'), null);
      for (const x of files) await keepIt(x.fileName, x.mimeType, x.bytes, x.fileName, words);
    }
    /* With no check-in to hold them, the files are kept as the organisation's own, read by the leads and the admins, as any document sent with no
       check-in is (memory/the-organisations-history.ts) (channels week 1: Halima's billing spreadsheet was dropped and Amani told to ask again). */
    const keptForTheLeads: string[] = [];
    if (!there && files.length && this.assistant) {
      const withWords: { fileName: string; name: string; words: string }[] = [];
      for (const x of files) withWords.push({ fileName: x.fileName, name: x.fileName, words: x.bytes ? ((await this.theWordsOf([x]).catch(() => []))[0]?.words ?? '') : '' });
      /* WHO SENT IT IS KEPT WITH IT (R9-20): Halima's billing sheet and Zawadi's garage receipt were kept with nobody as sender, so neither could
         read her own document in Ask. Somebody on the list is a user; an address nobody added stays nobody. */
      const r = await Promise.resolve().then(() => this.assistant!.keepAsHistory(org.id, sentBy, withWords, f.body)).catch(() => null);
      if (r) keptForTheLeads.push(...files.map((x) => x.fileName).filter((n) => !r.notKept.includes(n)));
    }
    const notKept = there ? [] : files.map((x) => x.fileName).filter((n) => !keptForTheLeads.includes(n));
    if (!onTheRosterAs) await db.inboundForward.create({ data: { organizationId: org.id, providerId: f.providerId, contentHash, fromAddress: f.fromAddress, toAddress: f.toAddress, status: 'KEPT_FOR_THE_LEAD', subject: f.subject, body: f.body, attachments: whatIsKeptOfEach(files), receivedAt: f.receivedAt, groundId: there?.id ?? null, documentIds } })
      .catch((err: any) => this.logger.warn(`Storing mail from ${writtenBy ?? 'an address nobody added'} failed: ${err?.message}`));
    /*
     * WHAT IN IT MATTERS TO THE LEAD, AND A RISK WHERE A DATE OR MONEY IS AT STAKE (Msingi round 2, M5). The note once gave only the subject
     * line. The email and the files kept with it are read whole, and the model says what they mean for the lead. Where a date or money is at
     * stake, the email goes to the risk writer, the one store of risks, so it reaches the lead by its latest useful date (D2), and the note
     * says it is on the board only when the risk writer kept a risk from it.
     */
    const underWay = there ? theOnesStillBeingChecked(documentIds) : [];
    /*
     * ONE READING OF THE RISKS FOR THIS ARRIVAL, STARTED NOW AND NEVER WAITED FOR BY THE REPLY (channels month, run 11, R11-18). The auditor's
     * two-line reply, and the note to Wairimu, waited 9.4 minutes for the risk writer, which ran twice: once when the email was read and once
     * for its letter. The email's own words go to the one entry point as soon as its files are kept, and the reads of those files join the
     * same run (the-risk-writer.ts waits for them); the person who wrote is answered first, and the lead's note follows when the run is done.
     */
    const risksRead = there ? this.theRisksReadFrom(there.id, f, writtenBy, documentIds) : null;
    const saidInTheNote = new Set<string>();
    /* Who it goes to with no check-in to hold it, the one rule Ask follows too (whoAnUpdateGoesTo, R9-16): their manager or the admins for
       somebody on the list, and the admins for an address nobody added. The reading is told them for every writer, so the reply is written
       by the one pass-on writer on every road; it is said only to a writer who may be told who has it (run 12, R12-4: Faith, writing from an
       address nobody added, with an update and a question, read the old fixed line because the reading was never told who has it). */
    const theirManagerOrAdmins = !there ? await whoAnUpdateGoesTo(this.prisma, org.id, onTheRosterAs ? personId ?? null : null, f.fromAddress) : null;
    const told: any[] = there
      ? [await this.prisma.user.findUnique({ where: { id: there.initiatorId }, select: { firstName: true, lastName: true, email: true } }).catch(() => null)]
      : (theirManagerOrAdmins ?? []).map((t) => ({ firstName: t.first, name: t.name, email: t.email }));
    /* Said to the model that reads the email, so it writes their reply too, in the same call (R11-21). Kept on a check-in, it is that check-in's
       lead who has it (run 12, R12-17: Peter's audit request, kept on Wairimu's check-in, was never written by the model, since only the road with
       no check-in told it who has it, and he read the fixed "You are not in a check-in that is running, so I have passed this to Wairimu Ndegwa."). */
    const theLead = there && told[0] ? [told[0].firstName, told[0].lastName].filter(Boolean).join(' ').trim() : '';
    const passedOnTo = there ? theLead || null : theirManagerOrAdmins?.length ? whoHasItSaid(theirManagerOrAdmins, org.name) : null;
    const meant = await this.whatItMeansForTheLead(org.id, f, writtenBy, documentIds, notKept, there?.id ?? null, saidInTheNote, passedOnTo);
    /* The name they signed with, when nobody added the address (channels month, run 4: "this is Faith from customer care" reached Amani as
       "someone at Tumaini"). */
    const signedAs = !onTheRosterAs && meant?.writersFirstName ? `${meant.writersFirstName}${company ? ` at ${company}` : ''}` : writtenBy;
    const about = signedAs ? `An email from ${signedAs}` : `An email from ${f.fromAddress}`;
    /*
     * WHO HAS IT, BY NAME, FOR A COLLEAGUE (channels month, run 6, R6-10). Faith wrote from customer care, from Tumaini's own address, before
     * anybody added her, and read "I have passed it on to the person it is for." Somebody on the list, or somebody the reading says works in
     * or for the organisation, is told the first name of who has it. An auditor, a supplier or a customer is still told nothing from the record.
     */
    const mayBeTold = !!onTheRosterAs || meant?.aColleague === true;
    const passing = { there, told, about, signedAs, writtenBy, meant, risksRead, onTheRosterAs, kept, notKept, keptForTheLeads, underWay, saidInTheNote };
    /*
     * PASSED ON IS SAID ONLY OF WHO IT WENT TO (20-day run, sweep 1, D-03-02). Lena read "I have passed your message to Rose Nakato" and nothing
     * reached Rose: the line was written before the note was sent, and the note failed out of sight. With no check-in to hold it, the notes go
     * first (they wait for nothing), and the writer's line names only the people a note went to. Kept on a check-in, the lead's note waits for
     * the risk writer, so it follows the reply as before, and the reply says only where it is kept.
     */
    const went = there ? null : await this.passItOn(org, f, passing).catch((err: any) => { this.logger.warn(`Passing on the email from ${writtenBy ?? 'an address nobody added'} failed: ${err?.message}`); return [] as string[]; });
    const reached = went ? told.filter((p) => p?.email && went.includes(String(p.email).toLowerCase())) : told.filter((p) => p?.email);
    /* Every writer reads the one line every road says when something is passed on (R9-18, R11-2), with who has it by name where they may be told. */
    const hasIt = mayBeTold ? reached.map((p) => String(p.name ?? [p.firstName, p.lastName].filter(Boolean).join(' ')).trim()).filter(Boolean) : [];
    const toThem = went && !reached.length
      ? greeted(onTheRosterAs ? aFirstName(onTheRosterAs) : '', [NOT_PASSED_ON_YET, meant?.forTheWriter ?? ''].filter(Boolean).join('\n\n'))
      : whatWeSayToSomeoneNobodyAdded(org.name, onTheRosterAs ? aFirstName(onTheRosterAs) : null, meant?.forTheWriter ?? null, mayBeTold && !hasIt.length ? [whoHasItSaid([], org.name)] : hasIt, meant?.writersFirstName ?? null, passedOnTo && reached.length === told.filter((p) => p?.email).length ? meant?.passedOn ?? null : null);
    await this.email.sendTheAssistantsReply(f.fromAddress, theSubjectOfOurReply(f.subject), toThem, theAssistantsAddress(org));
    /* Kept on a check-in: the lead's note, after their reply, since it waits for the risk writer. */
    if (there) void this.passItOn(org, f, passing).catch((err: any) => this.logger.warn(`Passing on the email from ${writtenBy ?? 'an address nobody added'} failed: ${err?.message}`));
    return 'kept for the lead';
  }

  /**
   * WHAT A CHECK FOUND AFTER OUR EMAIL HAD GONE (Msingi round 9, R9-9). Our email about a file waits 90 seconds for the check of its figures. On
   * a busy model the check takes longer, so Baraka's note gave an invoice's own total, KES 846,800, and nothing told him it bills a fifth
   * depot. Once the checks under way have landed, what they found and nobody was told is sent, once. Nothing is sent when they find nothing.
   * Held in this process only: after a restart the finding is still on the board and in the check-in.
   */
  private async sayWhatTheCheckFoundLater(groundId: string, underWay: string[], tell: (found: ADifferenceRow[]) => Promise<void>): Promise<void> {
    if (!underWay.length) return;
    try {
      const found = await whatTheChecksFoundInTheEnd(this.prisma, groundId, underWay);
      if (found.length) await tell(found);
    } catch (err: any) {
      this.logger.warn(`What the check of a file found for ${groundId} could not be sent: ${err?.message}`);
    }
  }

  /**
   * What an email from outside means for the lead: the email and the files kept with it, read whole (what-a-document-says), and the model's one
   * or two sentences, by the same rule as a file's own reply (conversation/a-files-own-reply.ts). Null when the model gives nothing.
   */
  private async whatItMeansForTheLead(organizationId: string, f: AForward, writtenBy: string | null, documentIds: string[], notKept: string[], groundId: string | null = null, saidInTheNote: Set<string> = new Set(), passedOnTo: string | null = null): Promise<{ forTheLead: string; somethingAtStake: boolean; read: string; today: string; forTheWriter: string | null; aColleague?: boolean; writersFirstName: string | null; passedOn: string | null } | null> {
    if (!this.anthropic?.extract) return null;
    const docs: any[] = documentIds.length
      ? ((await Promise.resolve((this.prisma as any).groundDocument?.findMany?.({ where: { id: { in: documentIds } }, select: { id: true, fileName: true, content: true, synthesis: true } })).catch(() => [])) ?? [])
      : [];
    /* One email is one thing (oneEmailIsOneThing): with files, its own words were kept with them rather than as a document, so they are read here first. */
    const read: string[] = f.allAttachments.length && f.body?.trim() ? [`[The email]\nSubject: ${f.subject ?? 'none'}\n\n${f.body.trim()}`] : [];
    for (const d of documentIds.map((id) => docs.find((x) => x.id === id)).filter(Boolean)) {
      const reading = notReadWholeYet(d) ? await theReadingIfItLandsSoon(d.id, WAIT_FOR_THE_WHOLE_OF_IT) : null;
      const whole = { ...d, synthesis: d.synthesis ?? reading };
      read.push(`[${read.length ? 'A file that came with it' : 'The email'}]\n${whatADocumentSays(whole, undefined, { stillReading: notReadWholeYet(whole) && isBeingRead(d.id) })}`);
    }
    /* With nowhere to keep it, the email's own words, and the names of the files that could not be kept. */
    if (!read.length) read.push(`[The email]\nSubject: ${f.subject ?? 'none'}\n\n${String(f.body ?? '').trim()}${notKept.length ? `\n\nIt came with ${notKept.join(', ')}, which the note already says could not be kept.` : ''}`);
    const zone = (await theOrganisationsZone(this.prisma as any, organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
    const today = theDayIn(new Date(), zone);
    const said = withoutBankDetails(read.join('\n\n'));
    /*
     * WHAT GROUNDWORK'S OWN CHECK OF THE FILES FOUND (Msingi rounds 5 to 7, R5-6). The Ledgerline invoice charges for a fifth depot, Eldoret,
     * which the record does not hold; the check found it and the board said "The right total is KES 735,440, not KES 846,800", while the
     * note to Baraka said "This invoice charges you KES 846,800" and nothing more. The check of each file kept is waited for, and what it
     * found is handed to the note's writer, so the note says the catch and never gives a total it corrects as what is owed.
     */
    const found = groundId && documentIds.length ? await whatTheChecksOfTheseFound(this.prisma, groundId, documentIds).catch(() => []) : [];
    const checked = found.map((d) => { const x = theDifferenceSaid(d); return `- ${x.title} ${x.says}`.trim(); });
    const content = [`Today is ${today}.`, `It is from ${writtenBy ?? `somebody writing from ${f.fromAddress}`}.`, said, ...(checked.length ? [`[What Groundwork's own check of the files found]\n${checked.join('\n')}`] : []), ...(passedOnTo ? [`[Their reply]\n${howToSayItWasPassedOn(passedOnTo)}`] : [])].join('\n\n');
    const r = await this.anthropic.extract<{ forTheLead?: string; somethingAtStake?: boolean; forTheWriter?: string; aColleague?: boolean; writersFirstName?: string; passed_on?: string }>(AN_OUTSIDE_EMAIL_FOR_THE_LEAD_PROMPT, [{ role: 'user', content }], AN_OUTSIDE_EMAIL_FOR_THE_LEAD_SCHEMA as any).catch(() => null);
    const forTheLead = String(r?.forTheLead ?? '').replace(/\s+/g, ' ').trim();
    if (forTheLead) for (const d of found) saidInTheNote.add(d.id);
    const forTheWriter = String(r?.forTheWriter ?? '').replace(/\s+/g, ' ').trim() || null;
    const passedOn = passedOnTo ? String(r?.passed_on ?? '').replace(/\s+/g, ' ').trim() || null : null;
    return forTheLead ? { forTheLead, somethingAtStake: r?.somethingAtStake === true, read: said, today, forTheWriter, passedOn, aColleague: typeof r?.aColleague === 'boolean' ? r.aColleague : undefined, writersFirstName: String(r?.writersFirstName ?? '').trim().split(/\s+/)[0] || null } : null;
  }

  /**
   * WHAT THE LEAD (OR WHOEVER IT GOES TO) IS SENT, AFTER THE WRITER'S REPLY. Where a date or money is at stake, the note says the day the board
   * gives once the risk writer has read this arrival (D2), so it waits for that run; the writer never does (R11-18).
   */
  private async passItOn(org: { id: string; name: string; slug: string }, f: AForward, a: {
    there: { id: string; label: string; initiatorId: string } | null; told: any[]; about: string; signedAs: string | null; writtenBy: string | null;
    meant: { forTheLead: string; somethingAtStake: boolean; today: string; aColleague?: boolean } | null; risksRead: Promise<unknown> | null;
    onTheRosterAs: string | null; kept: string[]; notKept: string[]; keptForTheLeads: string[]; underWay: string[]; saidInTheNote: Set<string>;
  }): Promise<string[]> {
    const { there, told, meant } = a;
    /* The addresses each note really went to (sent, or held for the night), so "I have passed it to" is said only of them (D-03-02). */
    const went: string[] = [];
    const on = f.receivedAt ?? new Date();
    const onTheBoard = there && meant?.somethingAtStake && a.risksRead ? await this.theDayOnTheBoard(there.id, on, a.risksRead, meant.today) : null;
    for (const person of told.filter((p) => p?.email)) {
      /* Somebody on the list in no check-in: the lead or admin is told once where such updates go (Hafsah, 11 December 2026). */
      const theFirstTheyHear = a.onTheRosterAs && !there ? await theFirstTheyHearOfIt(this.prisma as any, org.id, person.email).catch(() => false) : false;
      const outcome = await this.email.sendTheAssistantsReply(person.email, a.about, whatTheLeadIsToldAboutMailFromOutside({ theFirstTheyHear, writtenBy: a.signedAs, address: f.fromAddress, means: meant?.forTheLead ?? null, onTheBoard, files: there ? a.kept : a.notKept, keptForTheLeads: a.keptForTheLeads, checkIn: there?.label ?? null, words: there ? null : f.body, onTheRoster: !!a.onTheRosterAs, aColleague: meant?.aColleague ?? true }, a.about), theAssistantsAddress(org)).catch(() => 'suppressed' as const);
      if (outcome !== 'suppressed') went.push(String(person.email).toLowerCase());
    }
    /* To the check-in's lead alone, who runs it and reads every difference on it; never to the sender. */
    if (there) await this.sayWhatTheCheckFoundLater(there.id, a.underWay, async (found) => {
      const later = found.filter((d) => !a.saidInTheNote.has(d.id)).map((d) => { const x = theDifferenceSaid(d); return `${x.title} ${x.says}`.trim(); });
      const lead = told[0];
      if (!later.length || !lead?.email) return;
      await this.email.sendTheAssistantsReply(lead.email, theSubjectOfOurReply(a.about), whatWeSayWhenTheCheckFinishedLater(aFirstName(lead.firstName), `what came with the email from ${a.writtenBy ?? f.fromAddress}`, later), theAssistantsAddress(org));
    });
    return went;
  }

  /**
   * An email that came into a check-in goes to the risk writer, the one store of risks (board/the-risk-writer.ts, group 11), with what it and
   * its files say, as something just heard in the check-in: once, as soon as it is kept, so the reads of its files join that one run. A risk
   * it keeps reaches the lead the same day when its latest useful day is before the next morning (D2), and every other morning after that.
   */
  private theRisksReadFrom(groundId: string, f: AForward, writtenBy: string | null, documentIds: string[]): Promise<unknown> | null {
    if (!this.anthropic?.extract) return null;
    const on = f.receivedAt ?? new Date();
    return Promise.resolve((this.prisma as any).groundDocument?.findMany?.({ where: { id: { in: documentIds } }, select: { id: true, fileName: true, content: true, synthesis: true } }))
      .catch(() => [])
      .then((docs: any[] | null) => {
        const said = documentIds.map((id) => (docs ?? []).find((x) => x.id === id)).filter(Boolean).map((d) => whatADocumentSays(d)).join('\n\n')
          || `Subject: ${f.subject ?? 'none'}\n\n${String(f.body ?? '').trim()}`;
        const words = `An email from ${writtenBy ?? f.fromAddress}, kept for the lead. What the email and its files say follows. ${withoutBankDetails(said).slice(0, 12_000)}`;
        return theRecordChanged(groundId, { participantId: null, words, on });
      })
      .catch((err: any) => { this.logger.warn(`Reading the risks in an email for ${groundId} failed: ${err?.message}`); return null; });
  }

  /** Once that run is done, the email's own risk, as the writer marked it, never another item's written in the same run: its latest useful day as the board says it. */
  private async theDayOnTheBoard(groundId: string, on: Date, risksRead: Promise<unknown>, today: string): Promise<string | null> {
    await risksRead;
    const its = (await theRisksAsThisReaderReadsThem(this.prisma, groundId, { runsIt: true, participantId: null }).catch(() => [] as ARiskForAReader[]))
      .find((r) => r.risk.cameFrom === on.toISOString());
    return its ? theDayToActOn(its.risk.actBy, today) : null;
  }

  /** The running check-in whose work the mail fits, by the one reading: the only one, or the one the reading names. Null when it names none. */
  private async theCheckInItFits(organizationId: string, f: AForward, fileNames: string[], writtenBy: string): Promise<{ id: string; label: string; initiatorId: string } | null> {
    const running: any[] = (await Promise.resolve((this.prisma as any).ground?.findMany?.({
      where: { organizationId, status: { notIn: [...A_GROUND_IS_OVER, ...A_GROUND_HAS_STOPPED, ...A_GROUND_IS_HELD] } },
      orderBy: { createdAt: 'asc' }, select: { id: true, label: true, brief: true, initiatorId: true },
    })).catch(() => [])) ?? [];
    if (running.length <= 1) return running[0] ?? null;
    const message = [f.subject ? `Subject: ${f.subject}` : '', String(f.body ?? '').slice(0, 3000), fileNames.length ? `Attached: ${fileNames.join(', ')}` : ''].filter(Boolean).join('\n\n');
    const r: any = this.assistant ? await this.assistant.whatTheMessageIs(organizationId, null, { message, channel: 'email', open: running.map((g) => ({ id: g.id, label: g.label ?? 'a check-in', about: g.brief ?? null })), writtenBy }).catch(() => null) : null;
    return running.find((g) => g.id === r?.checkInId) ?? null;
  }
}

/** What the mail record keeps of each file: its name, type and hash, and where its bytes are kept, so it can be sent back to whoever sent it. */
function whatIsKeptOfEach(files: Array<{ id: string | null; fileName: string; mimeType: string; hash: string | null; keptFileId?: string | null }>) {
  return files.map((x) => ({ id: x.id, fileName: x.fileName, mimeType: x.mimeType, hash: x.hash, ...(x.keptFileId ? { keptFileId: x.keptFileId } : {}) }));
}
