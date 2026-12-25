import { YearEndService } from '../year-end/year-end.service';
import { ReportsOnRequestService } from '../reports-on-request/reports-on-request.service';
import { ExecutiveOnboardingService } from '../executive-onboarding/executive-onboarding.service';
import { AssistantService } from '../assistant/assistant.service';
import { AskService } from '../ask/ask.service';
import { asATextMessage } from './a-reply-reads-as-a-text-message';
import { WHAT_DID_YOU_MEAN, type TheReading } from '../assistant/who-a-message-is-for';
import { aNameFromAnEmailAddress } from '../../common/an-email-domain';
import { AN_OUTSIDE_EMAIL_FOR_THE_LEAD_PROMPT, AN_OUTSIDE_EMAIL_FOR_THE_LEAD_SCHEMA } from '../conversation/a-files-own-reply';
import { whatADocumentSays, notReadWholeYet, theReadingIfItLandsSoon, isBeingRead } from '../documents/what-a-document-says';
import { withoutBankDetails } from '../documents/bank-details-are-never-kept';
import { afterTheRecordChanged, theRisksAsThisReaderReadsThem, theDayToActOn, theDayIn, type ARiskForAReader } from '../board/the-risk-writer';
import { theDifferencesPutTo, theOnesStillBeingChecked, theyWereAsked, whatTheChecksFoundInTheEnd, whatTheChecksOfTheseFound, type ADifferenceRow } from '../alignment/the-reconciliation-runs';
import { theDifferenceSaid, theQuestionTheDifferencesAsk } from '../alignment/a-statement-and-a-cash-book-are-reconciled';
import { theOrganisationsZone, THE_PRODUCTS_OWN_ZONE } from '../../common/the-organisations-own-day';
import { A_GROUND_IS_OVER, A_GROUND_HAS_STOPPED, A_GROUND_IS_HELD } from '../grounds/a-ground-that-has-ended';
import { whoThisIs, isSomebodyHere } from '../people/who-this-is';
import { theSessionTakesIt } from '../grounds/the-session-for-a-day';
import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import { DocumentsService } from '../documents/documents.service';
import { ConversationService } from '../conversation/conversation.service';
import { TRANSCRIBER, GeminiTranscriber, theNamesThisOrganisationUses, isAudio, isThisWhatYouSaidInTheMail, type Transcriber } from '../voice/the-transcriber';
import { AnthropicService } from '../conversation/anthropic.service';
import { WhatsAppForAnOrganisationService } from './whatsapp-for-an-organisation.service';
import { GroundworkEvents } from '../../common/events';
import { theAssistantsAddress } from '../email/the-assistants-address';
import { INBOUND_MAIL_CLIENT, InboundMailClient, ResendInboundMailClient } from '../email/inbound-mail-client';
import {
  AForward, aFirstName, theHashOfAForward, theHashOfBytes, theMessageAsAFile, theSubjectOfOurReply, whatAForwardIs,
  whatWeSayToTheirAnswer, whatWeSayWhenItWasKept, whatWeSayWhenTheCheckFinishedLater, whatWeSayToSomeoneNobodyAdded, whatTheLeadIsToldAboutMailFromOutside, whatWeSayWhenTheyAreInNoCheckIn, whatWeSayWhenThePastWasKept, whatWeSayWhenAFileIsMissing, whatWeSayWhenWeNeedToKnowWhich, whichOneDidTheySay, type WhatWasHeard,
} from '../email/a-forward-from-a-team-member';

export type WhatBecameOfAForward = 'ignored' | 'already seen' | 'kept for the lead' | 'kept' | 'kept as history' | 'a file is missing' | 'nothing open' | 'asked which' | 'year-end' | 'her words' | 'kept for her' | 'kept for a team member' | 'report' | 'ask';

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
/** What somebody just wrote in a reply, without the mail they were replying to (the "On ... wrote:" line and the quoted lines under it). */
const WHERE_THE_QUOTED_MAIL_BEGINS = /\r?\n(?:On .{5,200}wrote:|-{2,}\s*Original Message|>)/i;
export const theNewWordsOnly = (body: string): string => String(body ?? '').split(WHERE_THE_QUOTED_MAIL_BEGINS)[0].trim();
/** The mail they replied to (the quoted part under their words), without the quote marks. Empty when they did not reply to one. */
export const theMailTheyRepliedTo = (body: string | null | undefined): string => {
  const b = String(body ?? '');
  const at = WHERE_THE_QUOTED_MAIL_BEGINS.exec(b);
  return at ? b.slice(at.index).replace(/^[ \t]*>[ \t]?/gm, '').trim().slice(0, 6_000) : '';
};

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
  ) {
    this.client = client ?? new ResendInboundMailClient();
    this.transcriber = transcriber ?? new GeminiTranscriber(anthropic as AnthropicService);
  }
  private readonly transcriber: Transcriber;

  @OnEvent(GroundworkEvents.MAIL_FOR_AN_ASSISTANT)
  async onMail(e: { event: any }): Promise<void> {
    try {
      await this.handle(e?.event);
    } catch (err: any) {
      /* Never the webhook's problem: a 500 makes the provider retry, which is how one failure becomes many. */
      this.logger.warn(`Could not handle a forward to an assistant: ${err?.message}`);
    }
  }

  async handle(event: any): Promise<WhatBecameOfAForward> {
    const f = whatAForwardIs(event);
    if (!f || f.automatic) return 'ignored';
    const org = await this.prisma.organization.findUnique({ where: { slug: f.organisationSlug }, select: { id: true, name: true, slug: true } });
    if (!org) return 'ignored';
    const db = this.prisma as any;

    /* A redelivery is not a second copy. */
    if (f.providerId && (await db.inboundForward.findUnique({ where: { providerId: f.providerId }, select: { id: true } }))) return 'already seen';

    const who = await whoThisIs(this.prisma, org.id, { email: f.fromAddress });
    if (!isSomebodyHere(who)) return this.fromSomeoneNobodyAdded(org, f);

    /* Where the webhook carried no words, they are fetched; a message with neither words nor files has nothing to keep. */
    if (!f.body && f.providerId) {
      const fetched = await this.client.body(f.providerId);
      if (fetched) f.body = (fetched.text ?? '').trim() || null;
    }

    /*
     * THE FIRST MAIL FROM AN ADDRESS THE LEAD PUT ON A CHECK-IN ACCEPTS EVERY INVITATION WAITING FOR IT, the rule WhatsApp follows
     * (people/who-this-is.ts). Fatuma had a sign-in from the day she was added, so her invitation was never accepted from her mail, her
     * check-in never opened, and all five of her emails were refused (Msingi, round 2, M3).
     */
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
        return this.keep(org, who, userId, meant, earlier, files, held);
      }
    }

    /* A REPORT THEY ASKED FOR (reports-on-request, S8): asked for by mail, or what they forward and attach while one is open, and their yes to its outline. */
    if (userId && this.reportsOnRequest) {
      const said = await this.reportsOnRequest.byEmail({ organizationId: org.id, userId, subject: f.subject, newWords: theNewWordsOnly(f.body ?? ''), wholeBody: f.body, hasFiles: f.allAttachments.length > 0, files: async () => (await this.fetchTheFiles(f, true)).map((x) => ({ name: x.fileName, mimeType: x.mimeType, bytes: x.bytes })), replyTo: { email: f.fromAddress, subject: theSubjectOfOurReply(f.subject) } }).catch(() => null);
      if (said) { await this.email.sendTheAssistantsReply(f.fromAddress, theSubjectOfOurReply(f.subject), said, theAssistantsAddress(org)); return 'report'; }
    }

    /* A REPLY ABOUT THE YEAR-END DRAFT revises the same draft, and is not check-in material. Only her own words, with nothing attached; what she is replying to (the quoted mail) is cut off first. */
    if (userId && this.yearEnd && !f.attachments.length && f.body) {
      const said = await this.yearEnd.handle({ organizationId: org.id, userId, message: theNewWordsOnly(f.body), channel: 'email' }).catch(() => null);
      if (said) { await this.email.sendTheAssistantsReply(f.fromAddress, theSubjectOfOurReply(f.subject), said, theAssistantsAddress(org)); return 'year-end'; }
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
        if (hers.reply) await this.email.sendTheAssistantsReply(f.fromAddress, theSubjectOfOurReply(f.subject), hers.reply, theAssistantsAddress(org));
        return hers.became;
      }
    }

    const files = await this.fetchTheFiles(f);
    if (!f.body && !files.length) return 'ignored';

    const contentHash = theHashOfAForward({ fromAddress: f.fromAddress, subject: f.subject, body: f.body, fileHashes: files.map((x) => x.hash ?? `missing:${x.fileName}`) });
    const before = await db.inboundForward.findFirst({ where: { organizationId: org.id, personId: who.personId, contentHash } });
    if (before?.status === 'KEPT' || before?.status === 'WHICH_ONE') return 'already seen';

    const first = aFirstName(who.firstName);
    const subject = theSubjectOfOurReply(f.subject);
    const meta = files.map((x) => ({ id: x.id, fileName: x.fileName, mimeType: x.mimeType, hash: x.hash }));
    const base = { organizationId: org.id, personId: who.personId, userId, providerId: f.providerId, contentHash, fromAddress: f.fromAddress, toAddress: f.toAddress, subject: f.subject, body: f.body, attachments: meta, receivedAt: f.receivedAt };

    /*
     * THEIR OWN WORDS ARE READ ONCE, AS ON WHATSAPP (assistant/who-a-message-is-for.ts; Halden quarter test, round 2, change A). A new mail and a
     * reply are read the same way: the subject line no longer decides. Amina's "Which payments are overdue?" went into her own check-in because it
     * came as a reply, and a report asked for by mail was answered "I will email you what I said about...". A question goes to Ask, an
     * instruction is said back and sent only on their yes, a request for a report starts one, and an answer or a note goes in a check-in. A
     * forward, and anything with files, is material and is kept below.
     */
    const forwarded = /^\s*fwd?:/i.test(f.subject ?? '');
    if (!files.length && f.body && !forwarded && userId) {
      const words = theNewWordsOnly(f.body);
      const subjectSaid = String(f.subject ?? '').replace(/^\s*(?:(?:re|fwd?|fw)\s*:\s*)+/i, '').trim();
      const r = await this.whatsapp.whatAMessageIs(org.id, who.personId, userId, words, theirs, { channel: 'email', recent: subjectSaid ? [{ from: 'them', said: `The subject line of their email: ${subjectSaid}` }] : [], noFileCame: f.allAttachments.length === 0 });
      /* It says a file is attached and none came: they are told what is missing, and nothing is described (x-w01-off-05). */
      if (r.is !== 'unclear' && r.missing) {
        await this.email.sendTheAssistantsReply(f.fromAddress, subject, whatWeSayWhenAFileIsMissing(first, r.missing), theAssistantsAddress(org));
        return 'a file is missing';
      }
      const thread = theMailTheyRepliedTo(f.body);
      const elsewhere = await this.whereItGoesIfNotACheckIn(org, who, userId, r, words, f.fromAddress, subject, thread);
      if (elsewhere) return elsewhere;
      const meant = theirs.find((c) => c.id === (r as any).checkInId) ?? (theirs.length === 1 ? theirs[0] : null);
      if (meant) return this.keep(org, who, userId, meant, f, files, before);
      if (!theirs.length) {
        /* In no check-in that is running: a note goes where Ask keeps one, and anything else is Ask's. */
        const theyRun = await this.whatsapp.theCheckInsTheyRun(org.id, userId).catch(() => []);
        const reply = theyRun.length && who.personId && this.assistant ? await this.assistant.aNoteForTheRecord(org.id, who.personId, words).catch(() => null) : await this.askAbout(org, who, userId, words, f.fromAddress, thread, r);
        const answered = (reply as any)?.blocks ? asATextMessage(reply as any) : '';
        if (answered) { await this.email.sendTheAssistantsReply(f.fromAddress, subject, answered, theAssistantsAddress(org)); return 'ask'; }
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
        ? await this.assistant.filesAboutThePast(org.id, who.personId, userId, await this.theWordsOf(files), theNewWordsOnly(f.body ?? '')).catch((err: any) => { this.logger.warn(`Keeping mail as history failed: ${err?.message}`); return null; })
        : null;
      if (past) {
        if (!before) await db.inboundForward.create({ data: { ...base, status: past.left.length ? 'NO_CHECK_IN' : 'KEPT_AS_HISTORY' } }).catch((err: any) => this.logger.warn(`Storing a forward failed: ${err?.message}`));
        await this.email.sendTheAssistantsReply(f.fromAddress, subject, whatWeSayWhenThePastWasKept(first, asATextMessage(past.reply as any), past.left), theAssistantsAddress(org));
        return 'kept as history';
      }
      /* In no check-in that is running, so there is nothing to put it in: kept, and said plainly. */
      if (!before) await db.inboundForward.create({ data: { ...base, status: 'NO_CHECK_IN' } }).catch((err: any) => this.logger.warn(`Storing a forward failed: ${err?.message}`));
      await this.email.sendTheAssistantsReply(f.fromAddress, subject, whatWeSayWhenTheyAreInNoCheckIn(first), theAssistantsAddress(org));
      return 'nothing open';
    }
    /* More than one open, and nothing ties this to one: asked, as WhatsApp asks, and what they sent is kept until they say. */
    if (theirs.length > 1) {
      await db.inboundForward.create({ data: { ...base, status: 'WHICH_ONE' } }).catch((err: any) => this.logger.warn(`Storing a forward failed: ${err?.message}`));
      await this.email.sendTheAssistantsReply(f.fromAddress, subject, whatWeSayWhenWeNeedToKnowWhich(first, theirs.map((c) => c.label)), theAssistantsAddress(org));
      return 'asked which';
    }
    return this.keep(org, who, userId, theirs[0], f, files, before);
  }

  /**
   * Ask by email, on the one road WhatsApp takes (change B): through the door the panel uses for somebody who signs in, which checks who they
   * are, else by their roster entry. Either way the answer is written for email, with the mail they replied to as what the question is about.
   */
  private async askAbout(org: { id: string }, who: { personId: string | null }, userId: string | null, words: string, fromAddress: string, thread: string, reading: TheReading | null = null): Promise<any> {
    if (userId && this.ask) return this.ask.ask({ userId, email: fromAddress, organizationId: org.id }, { message: words, byEmail: { thread, reading } }).catch(() => null);
    return who.personId && this.assistant ? this.assistant.respondByEmail(org.id, who.personId, words, thread, reading).catch(() => null) : null;
  }

  /**
   * WHERE THEIR WORDS GO WHEN THE READING SAYS THEY ARE NOT FOR A CHECK-IN, by email, as on WhatsApp (whereItGoesIfNotACheckIn there): an
   * instruction said back and sent only on their yes, a report started, a question answered by Ask, and one plain line when it could not be read.
   * Null for an answer or a note.
   */
  private async whereItGoesIfNotACheckIn(org: { id: string; name: string; slug: string }, who: { personId: string | null }, userId: string, r: TheReading, words: string, to: string, subject: string, thread: string): Promise<WhatBecameOfAForward | null> {
    if (r.is === 'answer' || r.is === 'note') return null;
    const reply = (said: string) => this.email.sendTheAssistantsReply(to, subject, said, theAssistantsAddress(org));
    if (r.is === 'unclear') { await reply(WHAT_DID_YOU_MEAN); return 'ask'; }
    /* A message for a named person: said back, and carried on their yes, as on WhatsApp (Halden round 3, group 12). */
    if (r.is === 'carry' && this.executive) {
      const back = await this.executive.aCarry({ organizationId: org.id, userId, message: words, checkInId: r.checkInId }).catch(() => null);
      if (back) { await reply(back); return 'her words'; }
    }
    if (r.is === 'instruction' && this.executive) {
      const back = await this.executive.anInstruction({ organizationId: org.id, userId, message: words }).catch(() => null);
      if (back) { await reply(back); return 'her words'; }
    }
    if (r.is === 'document' && this.reportsOnRequest) {
      const asked = { organizationId: org.id, userId, message: [subject.replace(/^Re:\s*/i, ''), words].filter(Boolean).join('\n\n'), channel: 'email' as const, replyTo: { email: to, subject } };
      /* The report they have open hears it, as on WhatsApp, or a new one starts. */
      const started = (await this.reportsOnRequest.hear(asked).catch(() => null)) ?? (await this.reportsOnRequest.start(asked).catch(() => null));
      if (started?.said) { await reply(started.said); return 'report'; }
    }
    const answered = asATextMessage((await this.askAbout(org, who, userId, words, to, thread, r)) ?? { blocks: [] });
    if (!answered) return null;
    await reply(answered);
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

  private async fetchTheFiles(f: AForward, every = false): Promise<Array<{ id: string | null; fileName: string; mimeType: string; bytes: Buffer | null; hash: string | null }>> {
    const files: Array<{ id: string | null; fileName: string; mimeType: string; bytes: Buffer | null; hash: string | null }> = [];
    for (const a of every ? f.allAttachments : f.attachments) {
      const bytes = await this.client.attachment(f.providerId, a);
      files.push({ id: a.id, fileName: a.fileName, mimeType: a.mimeType, bytes, hash: bytes ? theHashOfBytes(bytes) : null });
    }
    return files;
  }

  /** Puts the words, the files and the voice notes of one email in their session of one check-in, and says back what was done. */
  private async keep(
    org: { id: string; name: string; slug: string },
    who: { personId: string | null; firstName: string | null },
    userId: string,
    current: { id: string; label: string },
    f: AForward,
    files: Array<{ id: string | null; fileName: string; mimeType: string; bytes: Buffer | null; hash: string | null }>,
    before: any,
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
    const sessionId = checkIn ? await theSessionTakesIt(this.prisma, this.conversation, session, userId) : current.id;
    /*
     * THEIR OWN WORDS ARE THEIR ANSWER, with files or without (evaluation, 23 November 2026; Msingi round 3). Eric's reply was filed as "a
     * document, an email from Eric Kariuki", and the next question asked for an amount already in his file. A reply with nothing attached
     * goes into the conversation the way a WhatsApp message does; with files, their words go on the record as the words that came with them,
     * as a caption on WhatsApp does, and the files are that answer's files. Only a forward is somebody else's mail, kept as material.
     */
    const forwarded = /^\s*fwd?:/i.test(f.subject ?? '');
    const theirWords = forwarded ? '' : theNewWordsOnly(f.body ?? '');
    if (theirWords && checkIn && !files.length) {
      const r: any = await this.conversation.sendMessage(sessionId, userId, theirWords, { door: 'email' });
      const data = {
        organizationId: org.id, personId: who.personId, userId, providerId: f.providerId,
        contentHash: theHashOfAForward({ fromAddress: f.fromAddress, subject: f.subject, body: f.body, fileHashes: [] }),
        fromAddress: f.fromAddress, toAddress: f.toAddress, subject: f.subject, body: f.body, attachments: [], receivedAt: f.receivedAt,
        status: 'KEPT', groundId: checkIn.groundId, checkInId: sessionId, documentIds: [],
      };
      if (before) await db.inboundForward.update({ where: { id: before.id }, data: { status: 'KEPT', groundId: data.groundId, checkInId: data.checkInId } });
      else await db.inboundForward.create({ data }).catch((err: any) => this.logger.warn(`Storing a forward failed: ${err?.message}`));
      await this.email.sendTheAssistantsReply(f.fromAddress, subject, whatWeSayToTheirAnswer(first, String(r?.reply ?? '')), replyTo);
      return 'kept';
    }
    if (theirWords && checkIn) await this.prisma.conversationTurn.create({ data: { checkInId: sessionId, role: 'PERSON' as any, content: theirWords } });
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
        await Promise.resolve((this.prisma as any).voiceNote?.create?.({ data: { organizationId: org.id, personId: who.personId, userId, channel: 'email', reference: [f.providerId, id].filter(Boolean).join('/') || fileName, mimeType, fileName, transcript: heard.ok ? heard.text : null, wasUnsure: heard.ok && heard.unclear.length > 0 } })).catch(() => undefined);
        if (!heard.ok) { voice.couldNotHear.push(fileName); return; }
        if (heard.unclear.length) voice.unsure.push(isThisWhatYouSaidInTheMail(fileName, heard.unclear));
        listedAs = `the voice note ${fileName}`;
        bytes = Buffer.from(`Voice note ${fileName}, sent by ${f.fromName ?? f.fromAddress}\n\n${heard.text}`, 'utf8');
        mimeType = 'text/plain';
        fileName = `Voice note ${fileName.replace(/\.[^.]+$/, '')}.txt`;
      }
      try {
        const doc: any = await this.documents.upload(checkIn!.groundId, userId, { originalname: fileName, mimetype: mimeType, buffer: bytes, size: bytes.length } as any, false, theirWords || undefined, { sharedWithTheCheckIn: true });
        if (doc?.couldNotRead) { couldNotOpen.push(fileName); return; }
        if (doc?.id) documentIds.push(doc.id);
        if (listedAs) kept.push(listedAs);
      } catch {
        couldNotOpen.push(fileName);
      }
    };
    if (forwarded && f.body) {
      const m = theMessageAsAFile(f);
      await offer(m.fileName, 'text/plain', Buffer.from(m.text, 'utf8'), null, null);
    }
    for (const x of files) await offer(x.fileName, x.mimeType, x.bytes, x.id);

    const meta = files.map((x) => ({ id: x.id, fileName: x.fileName, mimeType: x.mimeType, hash: x.hash }));
    const data = {
      organizationId: org.id, personId: who.personId, userId, providerId: f.providerId,
      contentHash: theHashOfAForward({ fromAddress: f.fromAddress, subject: f.subject, body: f.body, fileHashes: files.map((x) => x.hash ?? `missing:${x.fileName}`) }),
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
  private async fromSomeoneNobodyAdded(org: { id: string; name: string; slug: string }, f: AForward): Promise<WhatBecameOfAForward> {
    const db = this.prisma as any;
    if (!f.body && f.providerId) {
      const fetched = await this.client.body(f.providerId);
      if (fetched) f.body = (fetched.text ?? '').trim() || null;
    }
    const company = aNameFromAnEmailAddress(f.fromAddress);
    const writtenBy = company ? `someone at ${company}` : null;
    const files = await this.fetchTheFiles(f, true);
    const there = await this.theCheckInItFits(org.id, f, files.map((x) => x.fileName), writtenBy ?? `someone writing from ${f.fromAddress}`);
    const documentIds: string[] = [];
    const kept: string[] = [];
    if (there) {
      const keepIt = async (fileName: string, mimeType: string, bytes: Buffer | null, listedAs: string | null) => {
        if (!bytes) return;
        const doc: any = await this.documents.upload(there.id, there.initiatorId, { originalname: fileName, mimetype: mimeType, buffer: bytes, size: bytes.length } as any, false).catch(() => null);
        if (doc?.id) documentIds.push(doc.id);
        if (doc?.id && listedAs) kept.push(listedAs);
      };
      if (f.body) {
        const words = `An email from ${writtenBy ?? f.fromAddress}, written from ${f.fromAddress}, an address nobody has added to Groundwork.\nSubject: ${f.subject ?? 'none'}\n\n${f.body}`;
        await keepIt(`Email from ${writtenBy ?? f.fromAddress}.txt`, 'text/plain', Buffer.from(words, 'utf8'), null);
      }
      for (const x of files) await keepIt(x.fileName, x.mimeType, x.bytes, x.fileName);
    }
    await db.inboundForward.create({ data: { organizationId: org.id, providerId: f.providerId, fromAddress: f.fromAddress, toAddress: f.toAddress, status: 'KEPT_FOR_THE_LEAD', subject: f.subject, body: f.body, attachments: files.map((x) => ({ id: x.id, fileName: x.fileName, mimeType: x.mimeType, hash: x.hash })), receivedAt: f.receivedAt, groundId: there?.id ?? null, documentIds } })
      .catch((err: any) => this.logger.warn(`Storing mail from ${writtenBy ?? 'an address nobody added'} failed: ${err?.message}`));
    /*
     * WHAT IN IT MATTERS TO THE LEAD, AND A RISK WHERE A DATE OR MONEY IS AT STAKE (Msingi round 2, M5). The note once gave only the subject
     * line. The email and the files kept with it are read whole, and the model says what they mean for the lead. Where a date or money is at
     * stake, the email goes to the risk writer, the one store of risks, so it reaches the lead by its latest useful date (D2), and the note
     * says it is on the board only when the risk writer kept a risk from it.
     */
    const underWay = there ? theOnesStillBeingChecked(documentIds) : [];
    const saidInTheNote = new Set<string>();
    const meant = await this.whatItMeansForTheLead(org.id, f, writtenBy, documentIds, there ? [] : files.map((x) => x.fileName), there?.id ?? null, saidInTheNote);
    const onTheBoard = there && meant?.somethingAtStake ? await this.aRiskFromIt(org.id, there.id, f, writtenBy, meant) : null;
    const told: any[] = there
      ? [await this.prisma.user.findUnique({ where: { id: there.initiatorId }, select: { firstName: true, email: true } }).catch(() => null)]
      : ((await Promise.resolve(this.prisma.user.findMany?.({ where: { organizationId: org.id, role: 'ADMIN', deletedAt: null }, select: { firstName: true, email: true } })).catch(() => [])) ?? []);
    const about = writtenBy ? `An email from ${writtenBy}` : `An email from ${f.fromAddress}`;
    for (const person of told.filter((p) => p?.email)) {
      await this.email.sendTheAssistantsReply(person.email, about, whatTheLeadIsToldAboutMailFromOutside({ first: aFirstName(person.firstName), writtenBy, address: f.fromAddress, means: meant?.forTheLead ?? null, onTheBoard, files: there ? kept : files.map((x) => x.fileName), checkIn: there?.label ?? null, words: there ? null : f.body }), theAssistantsAddress(org));
    }
    await this.email.sendTheAssistantsReply(f.fromAddress, theSubjectOfOurReply(f.subject), whatWeSayToSomeoneNobodyAdded(org.name), theAssistantsAddress(org));
    /* To the check-in's lead alone, who runs it and reads every difference on it; never to the sender. */
    if (there) void this.sayWhatTheCheckFoundLater(there.id, underWay, async (found) => {
      const later = found.filter((d) => !saidInTheNote.has(d.id)).map((d) => { const x = theDifferenceSaid(d); return `${x.title} ${x.says}`.trim(); });
      const lead = told[0];
      if (!later.length || !lead?.email) return;
      await this.email.sendTheAssistantsReply(lead.email, theSubjectOfOurReply(about), whatWeSayWhenTheCheckFinishedLater(aFirstName(lead.firstName), `what came with the email from ${writtenBy ?? f.fromAddress}`, later), theAssistantsAddress(org));
    });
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
  private async whatItMeansForTheLead(organizationId: string, f: AForward, writtenBy: string | null, documentIds: string[], notKept: string[], groundId: string | null = null, saidInTheNote: Set<string> = new Set()): Promise<{ forTheLead: string; somethingAtStake: boolean; read: string; today: string } | null> {
    if (!this.anthropic?.extract) return null;
    const docs: any[] = documentIds.length
      ? ((await Promise.resolve((this.prisma as any).groundDocument?.findMany?.({ where: { id: { in: documentIds } }, select: { id: true, fileName: true, content: true, synthesis: true } })).catch(() => [])) ?? [])
      : [];
    const read: string[] = [];
    for (const d of documentIds.map((id) => docs.find((x) => x.id === id)).filter(Boolean)) {
      const reading = notReadWholeYet(d) ? await theReadingIfItLandsSoon(d.id, WAIT_FOR_THE_WHOLE_OF_IT) : null;
      const whole = { ...d, synthesis: d.synthesis ?? reading };
      read.push(`[${read.length ? 'A file that came with it' : 'The email'}]\n${whatADocumentSays(whole, undefined, { stillReading: notReadWholeYet(whole) && isBeingRead(d.id) })}`);
    }
    /* With nowhere to keep it, the email's own words, and the names of the files that could not be kept. */
    if (!read.length) read.push(`[The email]\nSubject: ${f.subject ?? 'none'}\n\n${String(f.body ?? '').trim()}${notKept.length ? `\n\nIt came with ${notKept.join(', ')}, which could not be opened here.` : ''}`);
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
    const content = [`Today is ${today}.`, `It is from ${writtenBy ?? `somebody writing from ${f.fromAddress}`}.`, said, ...(checked.length ? [`[What Groundwork's own check of the files found]\n${checked.join('\n')}`] : [])].join('\n\n');
    const r = await this.anthropic.extract<{ forTheLead?: string; somethingAtStake?: boolean }>(AN_OUTSIDE_EMAIL_FOR_THE_LEAD_PROMPT, [{ role: 'user', content }], AN_OUTSIDE_EMAIL_FOR_THE_LEAD_SCHEMA as any).catch(() => null);
    const forTheLead = String(r?.forTheLead ?? '').replace(/\s+/g, ' ').trim();
    if (forTheLead) for (const d of found) saidInTheNote.add(d.id);
    return forTheLead ? { forTheLead, somethingAtStake: r?.somethingAtStake === true, read: said, today } : null;
  }

  /**
   * An email with a date or money at stake goes to the risk writer, the one store of risks (board/the-risk-writer.ts, group 11), with what it
   * says, as something just heard in the check-in. A risk it keeps reaches the lead the same day when its latest useful day is before the next
   * morning (D2), and every other morning after that. Returned is its latest useful day, as the board says it, only when a risk was written now;
   * otherwise null, and the note says nothing about the board.
   */
  private async aRiskFromIt(organizationId: string, groundId: string, f: AForward, writtenBy: string | null, meant: { forTheLead: string; read: string; today: string }): Promise<string | null> {
    if (!this.anthropic?.extract) return null;
    const on = f.receivedAt ?? new Date();
    const words = `An email from ${writtenBy ?? f.fromAddress}, kept for the lead. ${meant.forTheLead} What the email and its files say follows. ${meant.read.slice(0, 12_000)}`;
    await afterTheRecordChanged({ prisma: this.prisma, anthropic: this.anthropic as any }, groundId, { participantId: null, words, on });
    /* Its own risk, as the writer marked it, never another item's written in the same run. None, nothing said about the board. */
    const its = (await theRisksAsThisReaderReadsThem(this.prisma, groundId, { runsIt: true, participantId: null }).catch(() => [] as ARiskForAReader[]))
      .find((r) => r.risk.cameFrom === on.toISOString());
    return its ? theDayToActOn(its.risk.actBy, meant.today) : null;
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
