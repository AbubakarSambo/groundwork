/**
 * THE REAL SEAMS BEHIND ONBOARDING WITHOUT REGISTRATION (Ebele, increment 5). Mail goes through the one mail door (EmailService), WhatsApp through the
 * one gate (WhatsAppService.sendFor: the 24-hour window, the approved templates, the night, the day's one message, STOP), and files are read by the
 * same code an upload is (DocumentsService.readForMaterial). Nothing here reaches either provider another way.
 *
 * The decisions are in the plain files next to this one, each testable with local fakes; this class only joins them to Nest and to the channels.
 */
import type { AssistantService } from '../assistant/assistant.service';
import type { TheirReplyReadAlready } from '../assistant/a-message-is-carried';
import { asATextMessage } from '../public-api/a-reply-reads-as-a-text-message';
import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { Cron } from '@nestjs/schedule';
import { PrismaService, CronLock } from '../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import { WhatsAppService } from '../whatsapp/whatsapp.service';
import { DocumentsService } from '../documents/documents.service';
import { AnthropicService } from '../conversation/anthropic.service';
import { TRANSCRIBER, GeminiTranscriber, theNamesThisOrganisationUses, COULD_NOT_FETCH_THE_VOICE_NOTE, COULD_NOT_HEAR_THE_VOICE_NOTE, type Transcriber } from '../voice/the-transcriber';
import { YearEndService } from '../year-end/year-end.service';
import { addAnExecutive, theAddressForHer, type AddAnExecutive, type TheAddition } from './onboard-an-executive';
import { theQuietHoursNow } from '../../common/the-clock';
import { releaseTheIntroductionHeldForANumber, retryTheHeldIntroductions, type TheOnboardingPorts } from './the-introduction-delivery';
import { answerTheQuietBatches, type TheAcknowledgementPorts } from './the-first-picture';
import { herOwnWords, keepWhatWasForwarded, type TheIntakePorts } from './the-intake';
import { hearHer, whoIsSpeakingForWhom, type TheHearingPorts } from './her-words';
import { aWelcomeThatKnowsHerOffice } from './her-welcome';
import { whichOneIsItFor } from './an-assistant-for-several-principals';
import { PrincipalWork } from '../principal-work/principal-work';
import { ReaderWithAModel, readerWithoutAModel, type TheWorkReader } from '../principal-work/the-work-reader';
import { keepATeamMembersReply } from './a-team-members-reply';
import { answeredByTheWork } from './the-material-for-work';
import { closeWhatTheyAnswered } from './information-gaps';
import { theTeamMemberWhoWroteFrom, type TheTeamPorts } from './team-introductions';
import type { TeamLoopService } from '../team-loop/team-loop.service';
import { aCheckInCarriesWith, whatIsSaidInACheckInIsHeardBy } from '../assistant/a-message-is-carried';
import type { WhatItChanged } from '../assistant/what-a-message-changes-in-the-work';
import { theNewWordsOnly } from '../email/the-new-words-only';

export type AForwardForHer = {
  organizationId: string;
  userId: string | null;
  /** Asked only when it is needed: whether this person has a check-in open, which is then answered by the check-in. */
  hasOpenCheckIn: () => Promise<boolean>;
  fromAddress: string;
  providerId: string | null;
  subject: string | null;
  body: string | null;
  receivedAt: Date;
  beyondTheLimit: number;
  /** Fetches the files only when they are going to be kept. */
  loadFiles: () => Promise<{ fileName: string; mimeType: string; bytes: Buffer | null }[]>;
};

@Injectable()
export class ExecutiveOnboardingService {
  private readonly logger = new Logger(ExecutiveOnboardingService.name);
  private readonly transcriber: Transcriber;
  private readonly reader: TheWorkReader;
  private theWork?: PrincipalWork;
  /** The model, for reading who a message to carry is for (assistant/a-message-is-carried.ts). */
  private readonly engine: AnthropicService | null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly whatsapp: WhatsAppService,
    private readonly documents: DocumentsService,
    private readonly moduleRef: ModuleRef,
    @Optional() @Inject(TRANSCRIBER) transcriber?: Transcriber,
    @Optional() anthropic?: AnthropicService,
    @Optional() private readonly yearEnd?: YearEndService,
    /** What a team member's reply means as their check-in, their private help, her standing instructions and corrections (team-loop). Last and optional, so what builds this positionally still compiles. */
    @Optional() @Inject('TEAM_LOOP') private readonly teamLoop?: TeamLoopService,
  ) {
    this.transcriber = transcriber ?? new GeminiTranscriber(anthropic as AnthropicService);
    this.reader = anthropic ? new ReaderWithAModel(anthropic) : readerWithoutAModel;
    this.engine = anthropic ?? null;
    /* A check-in in the app carries a message for the lead by this same road (assistant/a-message-is-carried.ts). */
    aCheckInCarriesWith((x) => this.aCarryFromACheckIn(x));
    whatIsSaidInACheckInIsHeardBy(async ({ checkInId, message }) => {
      const ci: any = await this.db.checkIn.findUnique({ where: { id: checkInId }, select: { participant: { select: { userId: true } }, ground: { select: { organizationId: true } } } });
      return ci?.participant?.userId && ci.ground?.organizationId ? this.whatItChanges({ organizationId: ci.ground.organizationId, userId: ci.participant.userId, message, heardInACheckIn: true }) : null;
    });
  }

  private get db(): any { return this.prisma as any; }

  /** Mail goes through the one door; WhatsApp through the one gate. A message held for the night is queued there and counts as held here, never as sent. */
  ports(): TheHearingPorts {
    return {
      theWork: (a) => this.work().hear(a),
      mind: this.teamLoop?.theMind ?? null,
      theInstruction: this.teamLoop ? (a) => this.teamLoop!.hearAnInstruction(a) : undefined,
      email: { send: (a) => this.email.sendTheIntroduction(a.to, a.subject, a.text, a.replyTo, a.sendKey) },
      whatsapp: {
        send: async (a) => {
          /* An introduction is the customer's own script, so it rides whole inside the first-contact template (the template's own words cap at 800 and would cut it). WhatsApp takes one line, so the paragraphs follow each other. */
          const whole = a.text.replace(/\s+/g, ' ').trim();
          const r = await this.whatsapp.sendFor(a.organizationId, a.phone, a.text, { kind: a.kind as any, ...(a.kind === 'introduction' || a.kind === 'team-introduction' ? { paramsFor: { groundwork_first_contact: [whole] } } : {}) });
          return { sent: !!r.sent, error: r.error };
        },
      },
      theirCheckInAccount: async (organizationId, personId) => {
        /* The existing join-from-roster logic, found when it is needed, so this service does not depend on the one that depends on it. */
        const { WhatsAppForAnOrganisationService } = await import('../public-api/whatsapp-for-an-organisation.service');
        const joiner = this.moduleRef.get(WhatsAppForAnOrganisationService, { strict: false });
        return joiner.theirCheckInAccount(organizationId, personId);
      },
    };
  }

  /** The payments, the Assembly report, voice changes to the draft, recipients and the briefings (principal-work/), built from what this service already holds. */
  private work(): PrincipalWork {
    return (this.theWork ??= new PrincipalWork({
      prisma: this.db,
      ports: {
        email: {
          reply: (a) => this.email.sendTheAssistantsReply(a.to, a.subject, a.text, a.replyTo),
          ask: async (a) => this.email.sendTheRoutineMessageByEmail(a.to, a.subject, a.text, null, null, undefined, (await theAddressForHer(this.db, a.organizationId).catch(() => undefined)) ?? undefined, a.askKey, a.attachments),
        },
        whatsapp: { send: async (a) => { const r = await this.whatsapp.sendFor(a.organizationId, a.phone, a.text, { kind: a.kind as any }); return { sent: !!r.sent, error: r.error }; } },
      },
      yearEnd: this.yearEnd ?? null,
      reader: this.reader,
      replyTo: async (organizationId) => (await theAddressForHer(this.db, organizationId)) ?? undefined,
      /* What waits for her to approve is read the way Ask reads it, found when it is needed so this service does not depend on the one that depends on it. */
      waitingForHer: async (organizationId, principalUserId) => {
        const { AssistantService } = await import('../assistant/assistant.service');
        const asks: any = this.moduleRef.get(AssistantService, { strict: false });
        return ((await asks.waitingForYouToDecide(organizationId, principalUserId)) as any[]).map((w) => ({ ref: w.ref, firstName: w.firstName, thing: w.thing }));
      },
    }));
  }

  private intakePorts(): TheIntakePorts {
    return { transcriber: this.transcriber, read: async (f) => this.documents.readForMaterial({ originalname: f.fileName, mimetype: f.mimeType, buffer: f.bytes }) };
  }

  private acknowledgementPorts(): TheAcknowledgementPorts {
    return {
      email: { reply: (a) => this.email.sendTheAssistantsReply(a.to, a.subject, a.text, a.replyTo) },
      whatsapp: { send: async (a) => { const r = await this.whatsapp.sendFor(a.organizationId, a.phone, a.text, { kind: a.kind as any }); return { sent: !!r.sent, error: r.error }; } },
      narrate: this.teamLoop ? (facts) => this.teamLoop!.narrate(facts) : undefined,
      theirCheckIn: this.teamLoop ? (a) => this.teamLoop!.theirCheckIn(a) : undefined,
      anUnclearMatter: this.teamLoop ? (texts) => this.teamLoop!.anUnclearMatter(texts) : undefined,
      whatIsOutstanding: this.teamLoop ? (texts) => this.teamLoop!.whatIsOutstandingIn(texts) : undefined,
    };
  }

  /** An administrator adds a senior person. The permission is checked in here, in the backend. */
  async add(args: Omit<AddAnExecutive, 'now'>): Promise<TheAddition> {
    /* What the plan includes, for the seat question her placement asks (third review, item 4). */
    const { BillingService } = await import('../billing/billing.service');
    const billing: any = this.moduleRef.get(BillingService, { strict: false });
    const seatsIncluded = await billing.theSeatsThePlanIncludes(args.organizationId);
    return addAnExecutive(this.db, this.ports(), { ...args, seatsIncluded, now: theQuietHoursNow() });
  }

  /** Her hello, met with what was set up for her office (her-welcome.ts). Null for anybody an admin did not set up. */
  async welcomeHer(a: { organizationId: string; userId: string }): Promise<string | null> {
    return aWelcomeThatKnowsHerOffice(this.db, a);
  }

  /** Her words, from chat, a reply to the mail, WhatsApp or a voice note's transcript. Null when they are not about any of this. */
  async hearHer(a: { organizationId: string; userId: string | null; message: string }): Promise<string | null> {
    const said = await hearHer(this.db, this.ports(), { ...a, now: theQuietHoursNow() });
    if (said) return said;
    /* Not about her setup or a standing instruction (read first, in her-words.ts): a correction of what her team told Groundwork (team-loop). */
    return this.teamLoop ? this.teamLoop.hearACorrection(a).catch(() => null) : null;
  }

  /**
   * WHAT THE ONE READING SAID IS AN INSTRUCTION (who-a-message-is-for.ts), from anybody about the people they lead: said back with who will be
   * asked, and sent only on their yes (team-loop/standing-instructions.ts). Null when it is not one after all, so the caller hands it to Ask.
   */
  async anInstruction(a: { organizationId: string; userId: string | null; message: string }): Promise<string | null> {
    /* What it changes in the work comes first, as in aCarry, so one reading decides who is asked, who is left alone and what stops, on every door. */
    const changed = a.userId ? await this.whatItChanges({ organizationId: a.organizationId, userId: a.userId, message: a.message }) : null;
    if (changed?.said) return changed.said;
    return this.teamLoop ? this.teamLoop.hearAnInstruction({ ...a, now: theQuietHoursNow(), readAsAnInstruction: true }).catch(() => null) : null;
  }

  /**
   * WHAT THE ONE READING SAID IS A MESSAGE TO CARRY (who-a-message-is-for.ts, `carry`; Halden round 3, group 12), from anybody: said back in their
   * own words with what the record holds, and sent the same day by the one same-day send path only on their yes (assistant/a-message-is-carried.ts).
   * Null when there is nobody it can be carried to, so the caller hands it on as before.
   */
  async aCarry(a: { organizationId: string; userId: string | null; message: string; checkInId?: string | null; onlyAtOnce?: boolean; oneOfSeveral?: boolean; about?: TheirReplyReadAlready }): Promise<string | null> {
    const { hearACarry } = await import('../assistant/a-message-is-carried');
    return hearACarry({ ...await this.theCarrysDoors(), theWork: (x) => this.whatItChanges(x) }, { ...a, now: theQuietHoursNow() });
  }

  /**
   * THE OFFER WAITING OWNS WHAT THE NEXT REPLY ANSWERS (fix plan 15, U6: D-12-R15-01). While a message said back for passing on waits for their
   * yes, their next reply on any door is read against it first, by the model (whatTheyDoWithTheSayBack, inside answerTheCarryWaiting), whatever
   * state their check-in is in: a yes sends it and says so, a no lets it go, and a change or their answer to "who is it for?" is read with it.
   * Null where nothing waits, or where the reply is about something else, so the door reads it as anything else. Mercy's "Yes please." to "Shall
   * I send it?" came by email three seconds after her check-in closed, the mail door read it by her check-in first, it was kept as an answer in
   * that check-in, and nothing went to Lilian. `door` is the channel it came on, so the offer said back there is the one it answers; by email
   * `thread` is the mail they replied to, which the model reads beside the offer.
   */
  async theReplyToTheOfferWaiting(a: { organizationId: string; userId: string | null; message: string; checkInId?: string | null; door?: 'email' | 'whatsapp' | 'web'; thread?: string | null }): Promise<string | null> {
    if (!a.userId || !String(a.message ?? '').trim()) return null;
    const { answerTheCarryWaiting, theCarryWaiting } = await import('../assistant/a-message-is-carried');
    const { byEmail, onWhatsApp } = await import('../assistant/a-check-in-kept-in-the-app-is-not-read-on-whatsapp');
    const read = async (): Promise<string | null> => {
      /* Where the message they reply to offered other things too, the one reply is read beside them all. */
      const toThemAll = await (await this.theAssistant())?.theReplyToWhatWasOfferedTogether?.(a.organizationId, a.userId!, a.message).catch(() => null);
      if (toThemAll) return asATextMessage(toThemAll);
      /* At the mail and phone doors, the offer said back on that door: a yes there to a check-in's own question never sends a message offered on
         another door. The app's check-in also hears an offer made on another door, for its yes only (D-309A). */
      if (a.door && a.door !== 'web' && !(await theCarryWaiting(this.db, a.organizationId, a.userId!).catch(() => null))) return null;
      const answered = await answerTheCarryWaiting(await this.theCarrysDoors(), { organizationId: a.organizationId, userId: a.userId, message: a.message, now: theQuietHoursNow() }).catch(() => ({ said: null, waiting: null }));
      if (answered.said !== null) return answered.said;
      /* Their answer to the question about the message waiting (who it is for, or a change to it) is read with that message, never alone (D-194). */
      if ('change' in answered && answered.change) return this.aCarry({ organizationId: a.organizationId, userId: a.userId, message: a.message, checkInId: a.checkInId ?? null });
      return null;
    };
    return (a.door === 'email' ? byEmail(read, a.thread ?? null) : a.door === 'whatsapp' ? onWhatsApp(read) : read()).catch(() => null);
  }

  /** What a whole message changes in the work of the office, read once and done by its rules (assistant/what-a-message-changes-in-the-work.ts). */
  async whatItChanges(a: { organizationId: string; userId: string; message: string; parts?: string[]; heardInACheckIn?: boolean }): Promise<WhatItChanged | null> {
    const { whatAMessageChanges } = await import('../assistant/what-a-message-changes-in-the-work');
    return whatAMessageChanges(await this.theCarrysDoors(), { ...a, now: theQuietHoursNow() }).catch((err) => { this.logger.warn(`What a message changes in the work could not be read: ${err?.message}`); return null; });
  }

  /** What a carry is read and sent with: the model, the prompt store, and the one same-day send path. */
  private async theCarrysDoors() {
    /* The link in a carried message is the app's own address, the same setting the mail door reads (FRONTEND_URL, config/configuration.ts).
       It is read here by its own name, because this folder names no mail provider: everything it sends goes through this.email and this.whatsapp. */
    const theAppsAddress = process.env.FRONTEND_URL || 'http://localhost:5173';
    return {
      prisma: this.db, engine: this.engine as any, prompts: await this.thePrompts(),
      send: { prisma: this.db, whatsapp: this.whatsapp as any, email: this.email as any, frontendUrl: theAppsAddress },
    };
  }

  /**
   * A MESSAGE TYPED IN A CHECK-IN IN THE APP (Halden round 3, group 12): read by the one reading, as on every other door, and carried by aCarry
   * when it is a message for a named person. Null otherwise, so the check-in answers it as before.
   *
   * WHILE A CARRY WAITS FOR THEIR YES, their next message is heard as its yes or no first (Halden round 3, group 12 review), as on WhatsApp, so
   * "yes" sends Musa's message to Ebele and is never read as an answer to the check-in. Anything that is not a yes or a no is read as usual.
   */
  async aCarryFromACheckIn(a: { checkInId: string; message: string; offered?: boolean }): Promise<string | null> {
    const ci: any = await Promise.resolve(this.db.checkIn?.findUnique?.({ where: { id: a.checkInId }, select: { id: true, participant: { select: { userId: true } }, groundId: true, ground: { select: { organizationId: true, label: true, initiatorId: true } } } })).catch(() => null);
    const userId: string | null = ci?.participant?.userId ?? null;
    const organizationId: string | null = ci?.ground?.organizationId ?? null;
    if (!userId || !organizationId) return null;
    /* The check-in was asked to pass it on, on any door: said back by the one carry and kept waiting for their yes (D-08-R11-02). */
    if (a.offered) return this.aCarry({ organizationId, userId, message: a.message, checkInId: ci.id });
    const toTheOffer = await this.theReplyToTheOfferWaiting({ organizationId, userId, message: a.message, checkInId: ci.id });
    if (toTheOffer !== null) return toTheOffer;
    const { aCarryWaitingForTheReading } = await import('../assistant/a-message-is-carried');
    /*
     * A DEADLINE OR TARGET SHE SETS FOR SOMEBODY IN A CHECK-IN SHE RUNS (20-day run, D-194) goes the one way a target is kept, Ask's: said
     * back here, written by the board's one writer on her yes here, and said back from the row. Her answer to that say-back is heard first.
     */
    const turns: any[] = ((await Promise.resolve(this.db.conversationTurn?.findMany?.({ where: { checkInId: ci.id }, orderBy: { createdAt: 'desc' }, take: 5, select: { role: true, content: true } })).catch(() => [])) ?? []) as any[];
    /* What was just said in this check-in, oldest first, so an answer to its question ("Kiprono.") is read with what she first wrote. */
    const before = turns.filter((t) => String(t.content ?? '').trim() && String(t.content).trim() !== String(a.message).trim()).slice(0, 4).reverse();
    const justSaid = before.map((t) => `${t.role === 'AI' ? 'Groundwork' : 'She'} said: ${String(t.content).trim().slice(0, 400)}`).join('\n');
    const targets = ci.ground?.initiatorId === userId ? await this.theAssistant() : null;
    const forTheTarget = { organizationId, userId, checkInId: ci.id, groundId: ci.groundId, message: a.message, justSaid };
    const answeredTheTargets = targets ? await targets.aTargetSetInACheckIn({ ...forTheTarget, onlyAnAnswer: true }).catch(() => null) : null;
    if (answeredTheTargets) return answeredTheTargets;
    const { whatTheMessageIs } = await import('../assistant/who-a-message-is-for');
    const { theReadingOfThisMessage } = await import('../assistant/the-reading-of-this-message');
    const waiting = await aCarryWaitingForTheReading(this.db, organizationId, userId).catch(() => null);
    /* Her words are read with what was just said in this check-in, oldest first, so "Kiprono." is read as the answer it is. */
    const recent = before.map((t) => ({ from: t.role === 'AI' ? 'groundwork' as const : 'them' as const, said: String(t.content).slice(0, 600) }));
    /* Kept as the reading of this message for the rest of the check-in's answer, which reads from it whether to offer to pass something on (D-08-R13-01). */
    const prompts = await this.thePrompts();
    const reading = await theReadingOfThisMessage(a.message, () => whatTheMessageIs(this.engine as any, prompts, { message: a.message, channel: 'web', open: [{ id: ci.id, label: ci.ground.label ?? 'your check-in' }], waiting: waiting ? [waiting] : [], recent }));
    this.logger.log(`A message typed in check-in ${ci.id} was read as ${reading.is}.`);
    /* The goal reader says itself whether her words set a target, as in Ask (D-287M), however they are put: "the Naivasha ICD clearance report is
       due from Musa by 19 February" read as an answer, so it never reached it, and the check-in told Achieng she could not put it on his list
       because he has to agree to his own deadlines; it was kept only on her third ask (D-273W). Only a message to pass on is kept from it. */
    if (reading.is !== 'carry' && targets) {
      const said = await targets.aTargetSetInACheckIn(forTheTarget).catch(() => null);
      if (said) return said;
    }
    if (reading.is !== 'carry') return null;
    /* Several things asked in one message are Ask's to split and answer, as on every other door, so none is lost to the message passed on. */
    const answered = reading.means?.asks ? await (targets ?? (await this.theAssistant()))?.severalThingsAskedInACheckIn(organizationId, userId, a.message, reading) : null;
    if (answered) return answered;
    return this.aCarry({ organizationId, userId, message: a.message, checkInId: ci.id });
  }

  /** Ask, found when it is needed, so this service does not depend on the one that depends on it. */
  private async theAssistant(): Promise<Pick<AssistantService, 'aTargetSetInACheckIn' | 'severalThingsAskedInACheckIn' | 'theReplyToWhatWasOfferedTogether'> | null> {
    return (async () => {
      const { AssistantService } = await import('../assistant/assistant.service');
      return this.moduleRef.get(AssistantService, { strict: false });
    })().catch(() => null);
  }

  /** The prompt store, so a version stored in the database is the one that runs. Found when it is needed. */
  private async thePrompts(): Promise<{ getActive: (key: string) => Promise<{ content: string } | null> } | null> {
    const prompts = await (async () => {
      const { PromptsService } = await import('../prompts/prompts.service');
      return this.moduleRef.get(PromptsService, { strict: false });
    })().catch(() => null);
    return prompts ? { getActive: (key: string) => prompts.getActive(key).catch(() => null) } : null;
  }

  /**
   * A forward arrives. Returns what became of it, or null when it is not hers, so the check-in's own handling carries on.
   *   her words      she (or her assistant) said something this code answers: "slow down", yes to the question, names and contacts.
   *   kept for her   it is her material, answered once for the batch.
   *   kept for a team member   somebody she named wrote back, and that is their participation.
   */
  async receiveForward(a: AForwardForHer): Promise<{ became: 'her words' | 'kept for her' | 'kept for a team member'; reply: string | null } | null> {
    const now = theQuietHoursNow();
    let speaking = await whoIsSpeakingForWhom(this.db, a.organizationId, a.userId);
    /* Somebody who acts for several senior people, and does not say which one this is for, is asked once (an-assistant-for-several-principals.ts). */
    let namedAmongSeveral = false;
    if (!speaking && a.userId && !(await a.hasOpenCheckIn())) {
      const several = await whichOneIsItFor(this.db, { organizationId: a.organizationId, userId: a.userId, text: [a.subject, herOwnWords(a.body, a.subject)].filter(Boolean).join(' '), now, withFiles: (await a.loadFiles()).length > 0 });
      if (several?.kind === 'ask') return { became: 'her words', reply: several.say };
      if (several?.kind === 'go') { speaking = await whoIsSpeakingForWhom(this.db, a.organizationId, a.userId, several.principalUserId); namedAmongSeveral = true; }
    }
    if (speaking && (speaking.speaker.isPrincipal || !(await a.hasOpenCheckIn()))) {
      const own = namedAmongSeveral ? '' : herOwnWords(a.body, a.subject);
      if (own) {
        const said = await hearHer(this.db, this.ports(), { organizationId: a.organizationId, userId: a.userId, message: own, now, channel: 'email' });
        if (said) return { became: 'her words', reply: said };
      }
      /* Only what she forwards or attaches is material. Her own message with nothing under it is read by the one reader every mail goes to, and answered now, as on WhatsApp (D-17-R31-04: Rose's two questions were kept as material and became her own to-dos, after two sweeps). */
      if (own === theNewWordsOnly(a.body ?? '') && !(await a.loadFiles()).length) return null;
      await keepWhatWasForwarded(this.db, this.intakePorts(), { organizationId: a.organizationId, principalUserId: speaking.principalUserId, fromUserId: speaking.speaker.userId, fromAddress: a.fromAddress, channel: 'email', providerId: a.providerId, subject: a.subject, body: a.body, receivedAt: a.receivedAt, files: await a.loadFiles(), beyondTheLimit: a.beyondTheLimit, now });
      /* Somebody who acts for her, asked about something that was missing, has answered it by sending this. */
      if (!speaking.speaker.isPrincipal) await closeWhatTheyAnswered(this.db, { organizationId: a.organizationId, email: a.fromAddress, now });
      return { became: 'kept for her', reply: null };
    }
    const contact = speaking ? null : await theTeamMemberWhoWroteFrom(this.db, a.organizationId, a.fromAddress).catch(() => null);
    if (contact && !(await a.hasOpenCheckIn())) {
      /* Short words that ask for help, or say a record is wrong, are answered now, privately; the rest is kept and read as their check-in. */
      const files = await a.loadFiles();
      const keep = { it: false };
      const helped = !files.length && a.body && this.teamLoop ? await this.teamLoop.hearATeamMember({ organizationId: a.organizationId, contact, text: a.body, keep }).catch(() => null) : null;
      /* A request for help is private and is never kept (help-the-team-member.ts). */
      if (helped && !keep.it) return { became: 'kept for a team member', reply: helped };
      /* A CORRECTION IS ON THE RECORD TOO (Halden stress test, D10 and D12: Ruth's "use 5, not 7" and Oluwaseun's correction were answered and never kept, so the next
         version left them out and her team summary said they had sent nothing). Answered here, its batch is marked answered so it is not answered twice. */
      const kept = await keepATeamMembersReply(this.db, this.intakePorts(), { organizationId: a.organizationId, contact, fromAddress: a.fromAddress, channel: 'email', providerId: a.providerId, subject: a.subject, body: a.body, receivedAt: a.receivedAt, files, beyondTheLimit: a.beyondTheLimit, now });
      if (helped) { await answeredByTheWork(this.db, kept.batchId, now).catch(() => undefined); return { became: 'kept for a team member', reply: helped }; }
      return { became: 'kept for a team member', reply: null };
    }
    return null;
  }

  /**
   * A WhatsApp message from her, her assistant, or somebody she named. Null when it is none of those, or when it belongs to a check-in that is
   * open, so the check-in's own handling carries on. A reply of null inside the answer means it was kept and will be answered once for the batch.
   */
  async onWhatsApp(a: { organizationId: string; from: string; userId: string | null; personId: string | null; hasOpenCheckIn: () => Promise<boolean>; arrived: any; fetchMedia: (mediaId: string) => Promise<{ buffer: Buffer; mimeType: string } | null> }): Promise<{ reply: string | null } | null> {
    const now = theQuietHoursNow();
    const phone = WhatsAppService.normalize(a.from);
    const speaking = await whoIsSpeakingForWhom(this.db, a.organizationId, a.userId);
    const person: any = a.personId ? await this.db.person.findUnique({ where: { id: a.personId }, select: { id: true } }).catch(() => null) : null;
    const contact = !speaking && person ? await this.db.outreachContact.findFirst({ where: { organizationId: a.organizationId, personId: person.id, state: 'introduced' } }).catch(() => null) : null;
    if (!speaking && !contact) return null;
    /* Writing to this number first is what lets a held introduction go: it goes now, once, before anything else is said. */
    const introductionsReleased = await releaseTheIntroductionHeldForANumber(this.db, this.ports(), { phone, now, normalise: WhatsAppService.normalize }).catch((err) => { this.logger.warn(`Releasing the held introduction failed: ${err?.message}`); return 0; });
    if (!speaking?.speaker.isPrincipal && (await a.hasOpenCheckIn())) return null;

    let text: string | null = a.arrived.kind === 'text' ? a.arrived.text : null;
    let files: { fileName: string; mimeType: string; bytes: Buffer | null }[] = [];
    if (a.arrived.kind === 'media') {
      const got = await a.fetchMedia(a.arrived.mediaId).catch(() => null);
      /* A voice note that could not be fetched is said so, and asked for again: never kept in silence (Ebele round 3, the senior person gets an answer to every voice note). */
      if (a.arrived.what === 'recording' && !got && speaking) return { reply: COULD_NOT_FETCH_THE_VOICE_NOTE };
      if (a.arrived.what === 'recording' && got) {
        const heard = await this.transcriber.transcribe({ buffer: got.buffer, mimeType: got.mimeType || a.arrived.mimeType, fileName: a.arrived.fileName, names: await theNamesThisOrganisationUses(this.db, a.organizationId) }).catch(() => ({ ok: false as const }));
        if (!heard.ok && speaking) return { reply: COULD_NOT_HEAR_THE_VOICE_NOTE };
        /* What she said aloud is heard as her words first: a change to her draft, a go-ahead, names. Anything else is kept as material. */
        if (heard.ok && speaking) {
          /* A change to her draft, said aloud, is read as what she meant and made to the current draft. Where the transcriber was unsure, she is asked first and nothing changes yet. */
          const revised = await this.work().hearAVoiceNote({ organizationId: a.organizationId, userId: a.userId!, text: heard.text, unclear: heard.unclear, channel: 'whatsapp', now }).catch(() => null);
          if (revised) return { reply: revised };
          if (!heard.unclear.length) {
            const spoken = await this.herWordsOnWhatsApp({ organizationId: a.organizationId, userId: a.userId, message: heard.text, now });
            if (spoken) return { reply: spoken };
          }
        }
      }
      files = [{ fileName: a.arrived.fileName, mimeType: a.arrived.mimeType, bytes: got?.buffer ?? null }];
      text = a.arrived.caption || null;
    } else if (a.arrived.kind !== 'text') return null;

    if (speaking) {
      /* Plain words that are not about her setup go on to Ask and the check-in as they always did. */
      if (a.arrived.kind === 'text') {
        const said = await this.herWordsOnWhatsApp({ organizationId: a.organizationId, userId: a.userId, message: a.arrived.text, now });
        if (said) return { reply: said };
        /* Her first words to this number are what let her introduction go, and the introduction is the answer to them: a second hello from the chat, seconds later, answers nothing more (Ebele round 4, N26). */
        return introductionsReleased > 0 && speaking.speaker.isPrincipal ? { reply: null } : null;
      }
      await keepWhatWasForwarded(this.db, this.intakePorts(), { organizationId: a.organizationId, principalUserId: speaking.principalUserId, fromUserId: speaking.speaker.userId, fromAddress: phone, channel: 'whatsapp', providerId: null, subject: null, body: text, receivedAt: now, files, beyondTheLimit: 0, now });
      /* A voice note is answered at once, with when the rest follows: she is not left wondering for three minutes whether it was heard (Ebele round 5). */
      return { reply: a.arrived.what === 'recording' ? 'I have your voice note and I am listening to it now. I will tell you what I made of it in a few minutes.' : null };
    }
    const keep = { it: false };
    const helped = a.arrived.kind === 'text' && this.teamLoop ? await this.teamLoop.hearATeamMember({ organizationId: a.organizationId, contact, text: a.arrived.text, keep }).catch(() => null) : null;
    /* Help stays private; a correction is kept on the record, as an email's is (D10, D12), and its batch is not answered again. */
    if (helped && !keep.it) return { reply: helped };
    const kept = await keepATeamMembersReply(this.db, this.intakePorts(), { organizationId: a.organizationId, contact, fromAddress: contact.email ?? phone, channel: 'whatsapp', providerId: null, subject: null, body: text, receivedAt: now, files, beyondTheLimit: 0, now });
    if (helped) { await answeredByTheWork(this.db, kept.batchId, now).catch(() => undefined); return { reply: helped }; }
    return { reply: null };
  }

  /**
   * HER WORDS ON WHATSAPP, TYPED OR SAID ALOUD, IN ONE ORDER (release test 21 November, 82): a change to her draft first, as Ask hears it, then her setup and her
   * instructions. Typed words were read as an instruction to her team first, so "add March to the report" was answered "I can follow up with the team on ...".
   */
  private async herWordsOnWhatsApp(a: { organizationId: string; userId: string | null; message: string; now: Date }): Promise<string | null> {
    const draft = a.userId ? await this.yearEnd?.handle({ organizationId: a.organizationId, userId: a.userId, message: a.message, channel: 'whatsapp' }).catch(() => null) : null;
    return draft ?? hearHer(this.db, this.ports(), { ...a, channel: 'whatsapp' });
  }

  /** Every minute: the batches that have gone quiet are answered once, and the introductions that were held are tried again when their hour has passed. */
  @Cron('* * * * *', { timeZone: 'UTC' })
  async sweep(): Promise<void> {
    await this.prisma.withAdvisoryLock(CronLock.EXECUTIVE_ONBOARDING, async () => {
      const replyTo = (organizationId: string) => theAddressForHer(this.db, organizationId);
      /* The sheets, the weekly report and the voice notes in what she forwarded are read first, so a batch that is only those is answered by what was done with it. */
      const worked = await this.work().readTheQuietBatches(theQuietHoursNow()).catch((err) => { this.logger.warn(`Reading the batches failed: ${err?.message}`); return 0; });
      await this.work().sendWhatIsDue(theQuietHoursNow()).catch((err) => { this.logger.warn(`Sending the standing notes failed: ${err?.message}`); return 0; });
      await this.work().askAboutTheReports(theQuietHoursNow()).catch((err) => { this.logger.warn(`Asking about the reports failed: ${err?.message}`); return 0; });
      const answered = await answerTheQuietBatches(this.db, this.acknowledgementPorts(), theQuietHoursNow(), replyTo).catch((err) => { this.logger.warn(`Answering the batches failed: ${err?.message}`); return []; });
      const retried = await retryTheHeldIntroductions(this.db, this.ports(), theQuietHoursNow()).catch((err) => { this.logger.warn(`Retrying the introductions failed: ${err?.message}`); return 0; });
      if (answered.length || retried || worked) this.logger.log(`Answered ${answered.length} batch(es), read ${worked} for work, and sent ${retried} held introduction(s).`);
    });
  }
}
