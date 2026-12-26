import { theOutboxKey, mayItGo, letItGoAgain } from '../../common/the-one-outbox';
import { theNameAfterAsk } from '../assistant/ask-name';
/*
 * The one outbox key for a send. A message held for the night was claimed when it was held, so its morning send claims its own key: the held
 * queue sent Wanjiru's morning summary three times in eleven seconds (two-week check, 15 January).
 */
function aKeyForThisSend(to: string, text: string, context: { kind?: string | null; checkInId?: string | null; answering?: string | null }): string | null {
  return theOutboxKey({ channel: 'whatsapp', to, kind: String(context.kind ?? '').replace(/:(?:template|held|quiet-hours)$/, '') || null, about: context.checkInId ?? null, text, answering: context.answering ?? null });
}
/** A read receipt and the "typing" sign are not a message to anybody: they go through the one door, and claim nothing. */
const A_RECEIPT = Symbol('a read receipt');
/** What a message already sent is answered: nothing goes. */
const ALREADY_SENT = 'already sent';
import * as crypto from 'crypto';
import { aPersonNeverReadsAnInternalName } from '../../common/no-internal-name-reaches-a-person';
import { whoIsReachedOnTheNumber, type SomebodyOnTheNumber } from '../../common/the-number-each-person-is-reached-on';
import { sealTheirKey, theirKey, theServerCanKeepSecrets, THE_SERVER_HAS_NO_KEY, isSealed, THEIR_KEYS_CANNOT_BE_OPENED, KEYS_NEED_TYPING_AGAIN, theKeysCannotBeOpened, whyItCannot } from './an-organisations-own-keys';
import { OnModuleInit, Injectable, Logger, UnauthorizedException, BadRequestException, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** Did it go. One shape from both numbers; see sendMessage. */
export type SendResult = {
  sent: boolean; status?: number; error?: string; /** Meta's id for the message, so a reply to it can be traced back (decision 106 item 1). */ messageId?: string;
  /**
   * What became of the same words by email, where WhatsApp could not take them (byEmailInstead), as the email door said: sent, held for the
   * person's quiet hours, or not sent at all (nobody on the roster with this number, already sent once, or held back by the door). Absent where
   * no email was tried. A caller says "by email" only from this, never from the reason WhatsApp gave (Halden round 3, group 12 review).
   */
  byEmail?: 'sent' | 'held' | 'not sent';
  /** The template it went as, where it went as one: a first contact carries shorter words than the rest (the-leads-daily-nudge.ts). */
  template?: string;
};

/** The body Meta answered with, or nothing when it cannot be read. Never throws. */
async function readTheBody(res: any): Promise<string> {
  try { return typeof res?.text === 'function' ? String((await res.text()) ?? '') : ''; } catch { return ''; }
}

/** Meta's id for a message it accepted, from the body it answered with. Undefined when there is none. */
/**
 * WhatsApp refuses a text over 4,096 characters (B-144). Anything longer is cut at a sentence and says where the rest is. The last
 * paragraph is kept whole after the cut, because that is where a message asks what it needs from the person: a long leave say-back
 * ended "The rest is in Groundwork." and never asked "Shall I set it up like this?" (20-day run day 01, D-137).
 */
export const WHATSAPP_TEXT_LIMIT = 4096;
const THE_REST_IS_IN_THE_APP = ' The rest is in Groundwork.';
export function withinWhatsAppsLimit(text: string): string {
  if (text.length <= WHATSAPP_TEXT_LIMIT) return text;
  const split = text.lastIndexOf('\n\n');
  const last = split > 0 && text.length - split < WHATSAPP_TEXT_LIMIT / 4 ? text.slice(split) : '';
  const body = last ? text.slice(0, split) : text;
  const room = WHATSAPP_TEXT_LIMIT - THE_REST_IS_IN_THE_APP.length - last.length - 1;
  const cut = body.slice(0, room);
  const at = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('.\n'), cut.lastIndexOf('\n'));
  return `${(at > room / 2 ? cut.slice(0, at + 1) : cut.replace(/\s+\S*$/, '')).trimEnd()}${THE_REST_IS_IN_THE_APP}${last}`;
}

export function theMessageIdIn(body: string): string | undefined {
  try { const id = JSON.parse(body)?.messages?.[0]?.id; return typeof id === 'string' && id ? id : undefined; } catch { return undefined; }
}
/** Who is writing from a number, in one organisation. `onThePhone` is there only when several people share the phone. */
export type WhoIsWriting = { personId: string | null; userId: string | null; externalId: string | null; onThePhone?: SomebodyOnThePhone[] };

/** What a send was for, so the row can be found later. Both optional: a notice has no check-in. */
export type SendContext = {
  checkInId?: string | null;
  kind?: string;
  /** The id of the message from the person that this one answers: a reply to a different message is a different reply, even in the same words. */
  answering?: string | null;
  /** The product's own words for the template's {{1}}, {{2}}, used when the message has to go as a template. */
  params?: string[];
  /** The words for a newer template's blanks, by its name, where they differ from `params` (a-message-outside-the-window.ts, THE_NEWER_TEMPLATE_FIRST). */
  paramsFor?: Record<string, string[]>;
  /** Set only by held-for-the-night.cron.ts: the message was held for quiet hours and its morning has come, so the night is not asked again. */
  afterTheNight?: boolean;
  /** The questions this message carries (executive-onboarding/information-gaps.ts anAskKey): marked asked here only when it really goes, kept with a held message. */
  sendKey?: string;
  /** What makes this one message, where it is about no check-in (a carried message: its own id). Its email instead is sent once for this, not once a day. */
  oneMessageKey?: string;
  /** Somebody asked for this one message now: an invitation on the lead's yes, or one she asked to send again. Like the invitation by email
   * (the way back in), it is held only by the person's own "Not now", never by how many messages they have had today (D-289M). */
  askedFor?: boolean;
  /** What the message is about, in the words its writer gives its own email, for the email it goes as where WhatsApp cannot take it. Without one,
   * the message's first sentence, which for a message that opens with a greeting was only "Hi Fatima" (the 21 December demo run, F1.5). */
  subject?: string;
};

/**
 * WHAT META REFUSED, WITHOUT WHAT WE SENT IT (G4).
 *
 * A failed send used to log two hundred characters of Meta's response body. That body quotes the
 * request back, so a delivery failure wrote the message - somebody's check-in question, or their
 * own report - into the application log. The code and type are what a failure is diagnosed from;
 * the free-text half is Meta's prose about our request and is not needed to act on it.
 */
/**
 * How long the read receipt and typing indicator may take before it is abandoned. It is a courtesy
 * on the way to the real answer, so it never waits longer than the answer would have taken anyway.
 */
export const READ_RECEIPT_DEADLINE_MS = 5_000;

export function metaErrorCode(body: string): string {
  try {
    const e = (JSON.parse(body) ?? {}).error ?? {};
    const bits = [e.type, e.code, e.error_subcode].filter((b: unknown) => b !== undefined && b !== null);
    return bits.length ? bits.join('/') : 'no error code';
  } catch {
    return 'unparseable error body';
  }
}
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import { whatsAppReachesThem } from './whatsapp-reaches-them';
import { META_REFUSED_IT, ALREADY_GO_BY_EMAIL, AN_OPENING, BY_EMAIL_ROUTINE, BY_EMAIL_AFTER_THEIR_OWN, THE_OPENING_EMAILS, oneMessage, theOnceKey, theSenderFor, theSubjectFor, theWordsForAnEmail, whatsAppCouldNotTakeIt } from './by-email-instead';
import { hasBeenToldOnce, nowToldOnce } from '../engagement/a-message-sent-once';
import { WhatsAppAddOnService } from '../billing/whatsapp-add-on.service';
import { aPersonWhoWasRemoved } from '../participants/held-for-a-seat';
import { aLocalForm, formsOfTheSameNumber, tidyANumber } from './a-number-whatsapp-can-reach';
import { theSameNumberHere } from '../people/who-this-is';
import { tidyANumberFor } from './the-organisations-country';
import { itSendsFromTheirNumber, WHAT_SAYS_IT_WORKS, whatIsMissingFrom, NOTHING_WAS_SAVED_BECAUSE, THIS_IS_FOR_YOUR_OWN_NUMBER, THAT_IS_A_TEAM_MEMBERS_NUMBER, A_PHONE_NUMBER_IS_NOT_ITS_ID } from './a-connection-that-works';
import { WhichNumber, inboundKeysFrom, whichNumberOf } from './one-number-per-conversation';
import { GroundworksOwnNumber, OurNumber } from './groundworks-own-number';
import { aSignInsNumberChanged } from './one-number-for-a-person';
import { type SomebodyOnThePhone, thePersonsKey, theAnswerStillHolds, THIS_MESSAGE_IS_FOR } from './a-phone-several-people-share';
import { FIRST_CONTACT, FIRST_CONTACT_NOT_APPROVED, theFirstContactLine } from './the-first-message-to-a-number';
import { aRoutineWhatsApp, theirRoutineMessagesToday } from '../engagement/one-routine-message-a-day';
import { heldUntilTheMorning, QUIET_HOURS_HELD } from './quiet-hours-are-the-organisations';
import { giveTheAskBack, theAskWent } from '../executive-onboarding/information-gaps';
import { theQuietHoursNow } from '../../common/the-clock';
import { GROUNDWORK_IS_PAUSED_THERE, CHECK_INS_ARE_PAUSED, thisOrganisationIsPaused } from '../billing/the-trial-grace';
import { ATemplate, TEMPLATES, insideTheServiceWindow, isBusinessInitiated, WENT_BEFORE_THIS_RELEASE, templateFor, theTemplateToUse, OUTSIDE_THE_WINDOW, THEY_SAID_STOP, FIRST_MESSAGES, APPROVALS, ONLY_HELD_BY_NOT_NOW, OPENING_OR_CLOSING, NOT_TODAY, THEY_SAID_NOT_NOW, NEVER_THE_FIRST_MESSAGE } from './a-message-outside-the-window';

/**
 * Single Groundwork-owned WhatsApp Business number, shared across every org -
 * there is no per-org toggle. Inbound messages are matched to a person by number
 * ("it detects your number"); a phone several people share is asked who is
 * writing (a-phone-several-people-share.ts).
 *
 * Until WHATSAPP_ACCESS_TOKEN/WHATSAPP_PHONE_NUMBER_ID are set, sends are
 * dev-logged only - mirrors EmailService's [DEV EMAIL] pattern so the rest
 * of the app can wire against this service today and it goes live the
 * moment credentials land, with no code change.
 */
/**
 * The messages about a moment in the night: "in an hour", "in half an hour", and that a quiet check-in has just closed. By the morning after a night
 * held, the moment they were about has passed. A quiet check-in only ever closes once its day is over (whenAQuietSessionCloses), so its close note
 * was always held, and went out at seven beside the next check-in's first question, three messages at once (the 21 December demo run, F4.E1).
 */
export const ABOUT_THE_NEXT_HOUR: ReadonlySet<string> = new Set(['opens-soon', 'closes-soon', 'closes-in-half-an-hour', 'closed-by-the-clock']);
export const THE_HOUR_IT_WAS_ABOUT_HAS_PASSED = 'Held for quiet hours, and the hour it was about has passed; not sent';

@Injectable()
export class WhatsAppService implements OnModuleInit {
  private readonly logger = new Logger(WhatsAppService.name);

  constructor(
    private config: ConfigService,
    private prisma: PrismaService,
    /*
     * WHATSAPP IS A PAID ADD-ON, WITH A MONTHLY LIMIT (decision 78). Asked before every message an
     * organisation's check-ins send, and told about every one that went. Optional only so a test that
     * builds this by hand without it still runs; Nest always provides it.
     */
    @Optional() private addOn?: WhatsAppAddOnService,
    /* For a message WhatsApp could not take: the same message, by email instead (by-email-instead.ts). Optional and last, so a test that builds this by hand still runs. */
    @Optional() private email?: EmailService,
  ) {
    this.ownNumber = new GroundworksOwnNumber(config, prisma);
  }

  /**
   * GROUNDWORK'S OWN NUMBER AND ITS KEYS: saved in the back office first (/admin/whatsapp), the
   * WHATSAPP_* server settings when nothing is saved there. Every send on our number, the signature
   * check and the verify-token check read it here. See groundworks-own-number.ts.
   */
  readonly ownNumber: GroundworksOwnNumber;

  /** The back office's page for our number: the IDs, "set" or "not set" for each secret, the webhook address and the switch. */
  async ourNumberAsStaffReadIt() {
    const [page, toggle] = await Promise.all([
      this.ownNumber.asStaffReadIt(this.config.get<string>('app.publicApiUrl')),
      this.getToggleState(),
    ]);
    return {
      ...page,
      switch: {
        ...toggle,
        saying: toggle.live
          ? 'WhatsApp is on for everyone. Messages go from this number.'
          : toggle.adminEnabled
            ? 'WhatsApp is switched on, but nothing can go until the phone number ID and the access token are both set.'
            : toggle.credentialsConfigured
              ? 'WhatsApp is switched off. Nothing goes from this number until you switch it on in the System tab.'
              : 'WhatsApp is switched off, and the phone number ID and the access token are not both set yet.',
      },
    };
  }

  /** The number, its keys and whether both the token and the number ID are there. */
  async ours(): Promise<OurNumber> {
    return this.ownNumber.inUse();
  }

  /**
   * WHOSE MESSAGE THIS IS, for the add-on and the limit. A send on our own number carries no
   * organisation, so it is read from the check-in it is about, or from the number when exactly one
   * organisation has it. Null when nobody can be named, which is a message about finding the person
   * their organisation (not recognised, or which one), and those are never held.
   */
  private async whoseMessage(context: SendContext, to: string): Promise<string | null> {
    if (context.checkInId) {
      const ci = await this.prisma.checkIn
        .findUnique({ where: { id: context.checkInId }, select: { ground: { select: { organizationId: true } } } })
        .catch(() => null);
      if (ci?.ground?.organizationId) return ci.ground.organizationId;
    }
    const orgs = await this.whichOrganisations(to).catch(() => [] as { id: string }[]);
    return orgs.length === 1 ? orgs[0].id : null;
  }

  /**
   * HELD, WHEN THE ORGANISATION HAS NOT TURNED WHATSAPP ON OR HAS USED THIS MONTH'S MESSAGES. Nothing
   * goes by WhatsApp; the send record says why in the sentence the person reads in the app, and the
   * month's count of held messages goes up (at the limit, the admins are told once). Null when it may go.
   */
  private async heldFor(organizationId: string | null, to: string, context: SendContext, text?: string): Promise<SendResult | null> {
    /* NOBODY WHO WAS REMOVED IS WRITTEN TO FIRST (run 7): the one owner of that is asked here, for every send Groundwork starts. A reply to somebody who just wrote still goes (the removal message is one). */
    if (isBusinessInitiated(String(context.kind ?? '').split(':')[0]) && (await aPersonWhoWasRemoved(this.prisma as any, { phone: to }))) {
      const result: SendResult = { sent: false, error: 'They were removed from the check-in, and nothing more is sent to them.' };
      await this.writeItDown(organizationId, to, result, { ...context, kind: `${context.kind}:removed` });
      return result;
    }
    if (!organizationId) return null;
    /* GROUNDWORK IS PAUSED THERE (2 November 2026): nothing Groundwork starts goes, and nobody is told on WhatsApp why. Written
       down, so the app and the daily delivery alert can say it. Somebody who writes is answered with the pause sentence instead (below). */
    if (isBusinessInitiated(String(context.kind ?? '').split(':')[0]) && (await thisOrganisationIsPaused(this.prisma, organizationId))) {
      const result: SendResult = { sent: false, error: GROUNDWORK_IS_PAUSED_THERE };
      await this.writeItDown(organizationId, to, result, { ...context, kind: `${context.kind}:paused` });
      return result;
    }
    /* A person who writes in a pause is told, once, that check-ins are paused: not that WhatsApp is off and the check-in carries on in the app. */
    if (await thisOrganisationIsPaused(this.prisma, organizationId)) {
      const result: SendResult = { sent: false, error: GROUNDWORK_IS_PAUSED_THERE };
      await this.writeItDown(organizationId, to, result, { ...context, kind: context.kind ? `${context.kind}:paused` : 'paused' });
      await this.tellThemItIsHeld(organizationId, to, context, CHECK_INS_ARE_PAUSED).catch((err: any) => this.logger.warn(`Could not tell ${to} that check-ins are paused: ${err?.message}`));
      return result;
    }
    if (!this.addOn) return null;
    const may = await this.addOn.mayWeSend(organizationId);
    if (may.send) return null;
    const result: SendResult = { sent: false, error: may.saying };
    await this.writeItDown(organizationId, to, result, { ...context, kind: context.kind ? `${context.kind}:held` : 'held' });
    await this.addOn.countHeld(organizationId);
    await this.tellThemItIsHeld(organizationId, to, context, may.saying).catch((err: any) => this.logger.warn(`Could not tell ${to} that WhatsApp is held: ${err?.message}`));
    /* A REPLY IS NEVER LOST TO THE HOLD (D-03-R3-01). Grace wrote on WhatsApp while it was held; her answer was kept and
       answered, and the answer went nowhere. What answers somebody who wrote goes by email instead, as any message WhatsApp could not take. */
    if (text && !isBusinessInitiated(context.kind)) return this.withTheEmail(result, await this.byEmailInstead(organizationId, to, text, context, may.saying, true));
    return result;
  }

  /**
   * CAN SOMEBODY BE REACHED ON WHATSAPP HERE (D-03-R3-01): the platform's switch, and the plan's monthly limit, by the same rule this door holds a message by. Whatever promises WhatsApp (the set-up's say-back, the invitation) reads this.
   */
  async reaches(organizationId: string, phone: string | null | undefined): Promise<boolean> {
    if (!(await this.isEnabled().catch(() => false))) return false;
    return !!phone && whatsAppReachesThem(this.prisma, organizationId, this.addOn ?? null);
  }

  /**
   * NEVER SILENCE WHEN WHATSAPP IS HELD (decision 82, item 4; morning report item 71). A person who
   * wrote and heard nothing reads the product as dead. So when a message is held by the add-on or the
   * month's limit and the person wrote in the last 24 hours (a reply always is), they get ONE free
   * message, not counted towards the month, saying why and that the check-in carries on in the app.
   * Once in any 24 hours, so a conversation does not become a stream of the same sentence (except in a pause, which answers every message). Outside
   * the 24 hours nothing can go at all, and the app says it from the send record.
   */
  static heldSaying(saying: string): string {
    /* In a pause there is nothing to carry on with anywhere. */
    if (saying === CHECK_INS_ARE_PAUSED) return saying;
    return `${saying} You can carry on in the Groundwork app.`;
  }

  private async tellThemItIsHeld(organizationId: string, to: string, context: SendContext, saying: string): Promise<void> {
    const forms = formsOfTheSameNumber(to);
    if (isBusinessInitiated(context.kind)) {
      const person = await this.prisma.person
        ?.findFirst({ where: { organizationId, phone: { in: forms } }, select: { whatsappLastInboundAt: true } })
        .catch(() => null);
      if (!insideTheServiceWindow(person?.whatsappLastInboundAt)) return;
    }
    const told = await (this.prisma.whatsAppSend as any)
      ?.findFirst?.({ where: { phone: { in: forms }, kind: 'held-told', sentAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } }, select: { id: true } })
      ?.catch?.(() => null);
    /* In a pause the line goes every time somebody writes: they are each answered, and nothing else is going to answer (run 9). Any other held sentence is still said once in 24 hours. */
    if (told && saying !== CHECK_INS_ARE_PAUSED) return;
    const text = WhatsAppService.heldSaying(saying);
    const own = await this.prisma.whatsAppConnection.findUnique({ where: { organizationId } }).catch(() => null);
    let result: SendResult;
    if (own && itSendsFromTheirNumber(own)) result = theirKey(own, 'accessToken') ? await this.deliver(own.phoneNumberId, theirKey(own, 'accessToken'), to, text, { kind: 'held-told' }) : { sent: false, error: THEIR_KEYS_CANNOT_BE_OPENED };
    else if (await this.isEnabled()) { const ours = await this.ours(); result = await this.post(ours.phoneNumberId ?? '', ours.accessToken ?? '', to, text, { kind: 'held-told' }); }
    else result = { sent: false, error: 'WhatsApp is not configured on this deployment' };
    /* Written down, never counted: this one is free. */
    await this.writeItDown(organizationId, to, result, { checkInId: context.checkInId ?? null, kind: 'held-told' });
  }

  /** The messages that are about the next hour, so are untrue once a night has passed. */
  static readonly ABOUT_THE_NEXT_HOUR = ABOUT_THE_NEXT_HOUR;

  /**
   * HELD FOR THE NIGHT (release plan Part 0; Drop Access run 1, item 12). A message Groundwork starts, asked to go in quiet hours
   * where the organisation is, is kept with its words and sent at seven by held-for-the-night.cron.ts, which asks every other rule
   * again then (STOP, "Not now", one a day, the 24 hours). A reply is never held. Where the hold cannot be written (no such table, as
   * in a test built by hand), the message goes now rather than being lost. Null when it may go now.
   */
  private async heldForTheNight(organizationId: string | null, to: string, text: string, context: SendContext): Promise<SendResult | null> {
    if (context.afterTheNight || !isBusinessInitiated(context.kind)) return null;
    const scheduled = (this.prisma as any).scheduledWhatsApp;
    if (!organizationId || typeof scheduled?.create !== 'function') return null;
    try {
      const until = await heldUntilTheMorning(this.prisma, organizationId);
      if (!until) return null;
      const { afterTheNight: _ignored, ...kept } = context;
      await scheduled.create({ data: { organizationId, phone: to, text, context: kept as any, notBefore: until } });
      const result: SendResult = { sent: false, error: QUIET_HOURS_HELD(until) };
      await this.writeItDown(organizationId, to, result, { ...context, kind: context.kind ? `${context.kind}:quiet-hours` : 'quiet-hours' });
      this.logger.log(`Holding a WhatsApp message to ${to} until ${until.toISOString()} (quiet hours where the organisation is).`);
      return result;
    } catch (err: any) {
      this.logger.warn(`Could not hold a WhatsApp message to ${to} for the night: ${err?.message}; sending now.`);
      return null;
    }
  }

  /** A message held for the night, when its morning has come. Every other rule is asked again on the way. */
  async sendHeldForTheNight(row: { organizationId: string | null; phone: string; text: string; context: unknown }): Promise<SendResult> {
    const context = { ...((row.context ?? {}) as SendContext), afterTheNight: true };
    /*
     * "OPENS IN AN HOUR" IS NEVER SENT THE MORNING AFTER (engine test, Muchemi & Co, Sunday 18 October). At 9pm Aisha, Njeri and Brian
     * were each to be told "your check-in for Fee notes opens in an hour, at 12:00 am East Africa Time". It was quiet hours, so it was
     * held, and at seven the next morning it went out beside "your check-in for Fee notes is open". A message about the next hour or
     * half hour is about a moment that has passed by the morning: it is written down as not sent, with the reason, and never sent.
     */
    if (ABOUT_THE_NEXT_HOUR.has(String(context.kind ?? '').replace(/:template$/, ''))) {
      const result: SendResult = { sent: false, error: THE_HOUR_IT_WAS_ABOUT_HAS_PASSED };
      await this.writeItDown(row.organizationId, row.phone, result, context);
      return result;
    }
    return row.organizationId ? this.sendFor(row.organizationId, row.phone, row.text, context) : this.sendMessage(row.phone, row.text, context);
  }

  /**
   * WHAT WAS HELD FOR THE NIGHT GOES WITH THE MORNING'S FIRST MESSAGE (recording 18, F4.E4 and F4.E1; for Hafsah to confirm). Thursday's
   * "Everyone has checked in" messages were held overnight and went at six as two messages of their own, one second before Hajiya Fatima's
   * morning summary, and Ngozi's check-in-closed message came beside her morning question. Nothing is sent at any other time than before:
   * what is held is taken into the first message that goes to the person once its morning has come, written first, so each moment is one
   * message. Only a message that goes as written can carry it; a template cannot, and it waits for its own turn. If the message does not go,
   * what it carried is put back, so it is never lost.
   */
  private async withWhatWasHeldForTheNight(organizationId: string | null, to: string, text: string, context: SendContext): Promise<{ text: string; putBack: () => Promise<void> }> {
    const held = (this.prisma as any).scheduledWhatsApp;
    const none = { text, putBack: async () => undefined };
    if (!organizationId || typeof held?.findMany !== 'function' || typeof held?.updateMany !== 'function') return none;
    const due = (((await Promise.resolve(held.findMany({ where: { organizationId, phone: to, sentAt: null, notBefore: { lte: theQuietHoursNow() } }, orderBy: { notBefore: 'asc' } })).catch(() => [])) ?? []) as any[])
      .filter((r) => !ABOUT_THE_NEXT_HOUR.has(String(r.context?.kind ?? '').replace(/:template$/, '')));
    const taken: any[] = [];
    for (const r of due) if (((await held.updateMany({ where: { id: r.id, sentAt: null }, data: { sentAt: new Date() } }).catch(() => null))?.count ?? 0) > 0) taken.push(r);
    if (!taken.length) return none;
    return {
      /* In the order it was held: a held message going on its own comes first, as the oldest. */
      text: (context.afterTheNight ? [text, ...taken.map((r) => String(r.text ?? '').trim())] : [...taken.map((r) => String(r.text ?? '').trim()), text]).filter(Boolean).join('\n\n'),
      putBack: async () => { await held.updateMany({ where: { id: { in: taken.map((r) => r.id) } }, data: { sentAt: null } }).catch(() => undefined); },
    };
  }

  /** A message that went counts towards its organisation's month. */
  private async counted(organizationId: string | null, result: SendResult): Promise<SendResult> {
    if (organizationId && result.sent && this.addOn) await this.addOn.countSent(organizationId);
    return result;
  }

  private static readonly TOGGLE_KEY = 'whatsapp_enabled';

  /**
   * Two independent gates, both must pass:
   * (1) credentials configured (WHATSAPP_ACCESS_TOKEN/PHONE_NUMBER_ID) - this
   *     is the "is it technically available" check.
   * (2) the GW admin toggle - on unless the row says off (Hafsah, 22 November 2026: nothing is switched off).
   * Credentials being set is what makes it live.
   */

  /**
   * MESSAGES FROM META, OR NOTHING.
   *
   * The inbound handler used to trust `message.from` - a phone number written in the request body -
   * as proof of identity, and then wrote into that person's private check-in as them. Nothing
   * verified the request came from Meta at all: the class was `@Public()`, the admin toggle and the
   * credential check both govern SENDING, and the GET handler's verifyToken is only the subscribe
   * handshake. So anyone who knew one linked number could author somebody else's answers.
   *
   * FAIL CLOSED, in the same shape the Resend webhook already uses: no secret, no header, a
   * malformed header or a mismatch all reject and nothing is processed. An unconfigured deployment
   * therefore has no live inbound path, which is the correct default for a channel that writes to
   * the record.
   *
   * Compared with `timingSafeEqual` on equal-length buffers, so the comparison cannot leak the
   * expected digest a byte at a time.
   */
  async verifySignature(headers: Record<string, string | string[] | undefined>, raw: Buffer): Promise<void> {
    const secret = (await this.ours()).appSecret;
    if (!secret) throw new UnauthorizedException('That message could not be checked as coming from WhatsApp, so it was not accepted.');

    const header = headers['x-hub-signature-256'];
    const provided = Array.isArray(header) ? header[0] : header;
    if (!provided || !provided.startsWith('sha256=')) {
      throw new UnauthorizedException('That message could not be checked as coming from WhatsApp, so it was not accepted.');
    }

    const expected = crypto.createHmac('sha256', secret).update(raw).digest('hex');
    const got = provided.slice('sha256='.length);
    /** Length check first: timingSafeEqual throws on unequal lengths rather than returning false. */
    if (got.length !== expected.length ||
        !crypto.timingSafeEqual(Buffer.from(got, 'utf8'), Buffer.from(expected, 'utf8'))) {
      throw new UnauthorizedException('That message could not be checked as coming from WhatsApp, so it was not accepted.');
    }
  }

  async isEnabled(): Promise<boolean> {
    if (!(await this.ours()).enabled) return false;
    const setting = await this.prisma.platformSetting.findUnique({ where: { key: WhatsAppService.TOGGLE_KEY } });
    return setting?.value !== false;
  }

  async getToggleState(): Promise<{ credentialsConfigured: boolean; adminEnabled: boolean; live: boolean; displayNumber?: string | null }> {
    const ours = await this.ours();
    const credentialsConfigured = ours.enabled;
    const setting = await this.prisma.platformSetting.findUnique({ where: { key: WhatsAppService.TOGGLE_KEY } });
    const adminEnabled = setting?.value !== false;
    /* The number people read is not a secret; it rides with the switch so every reader of the switch has it. */
    return { credentialsConfigured, adminEnabled, live: credentialsConfigured && adminEnabled, displayNumber: ours.displayNumber ?? null };
  }

  async setEnabled(enabled: boolean, adminUserId: string): Promise<void> {
    await this.prisma.platformSetting.upsert({
      where: { key: WhatsAppService.TOGGLE_KEY },
      create: { key: WhatsAppService.TOGGLE_KEY, value: enabled, updatedBy: adminUserId },
      update: { value: enabled, updatedBy: adminUserId },
    });
  }

  /**
   * The one stored form ("+2348012345678") of a number that already carries its country, such as
   * the number WhatsApp sends. A local number cannot be tidied without its organisation's country;
   * see `tidyFor` for numbers people type.
   */
  static normalize(rawNumber: string): string {
    const tidied = tidyANumber(rawNumber ?? '');
    if ('number' in tidied) return tidied.number;
    const digits = (rawNumber ?? '').trim().replace(/[^\d+]/g, '');
    return digits.startsWith('+') ? digits : `+${digits}`;
  }

  /**
   * A NUMBER SOMEBODY TYPED, IN THE ONE STORED FORM (survey item 6). A local number takes the
   * organisation's country; with none known it is refused with a sentence asking for the whole number.
   */
  async tidyFor(organizationId: string | null, rawNumber: string): Promise<string> {
    return tidyANumberFor(this.prisma as any, organizationId, rawNumber);
  }

  /** The number to send to: a stored local number gets its organisation's country, when one is known. */
  private async reachable(organizationId: string | null, rawNumber: string): Promise<string> {
    if (!aLocalForm(rawNumber)) return WhatsAppService.normalize(rawNumber);
    return this.tidyFor(organizationId, rawNumber).catch(() => WhatsAppService.normalize(rawNumber));
  }

  /**
   * Send a WhatsApp message to a phone number. Returns true if actually sent
   * via the API, false if dev-logged only (no credentials configured yet).
   */
  /**
   * ONE ANSWER TO "DID IT GO", FROM BOTH NUMBERS. `sendMessage` (the platform number) threw on a
   * non-2xx while `deliver` (an organisation's own number) returned false, so the same failure
   * reached a caller two different ways and the register's own description of it was half right.
   * Both return this now, both write a WhatsAppSend row, and neither throws into the flow of the
   * check-in it was about: a message that could not go is a fact to record, not a failure of the
   * conversation.
   */
  async sendMessage(phoneNumber: string, text: string, context: SendContext = {}): Promise<SendResult> {
    let to = WhatsAppService.normalize(phoneNumber);
    const org = this.addOn ? await this.whoseMessage(context, to) : null;
    if (aLocalForm(phoneNumber)) to = await this.reachable(org, phoneNumber);
    const held = (await this.heldFor(org, to, context, text)) ?? (await this.heldForTheNight(org, to, text, context));
    if (held) return held;
    /* Free text only: a template's fixed words are Meta's and never pass through here. No internal name is ever sent (night quality run 2). */
    return this.sendOnOurNumber(org, to, aPersonNeverReadsAnInternalName(text, 'a WhatsApp reply', this.logger), context);
  }

  /** Our own number, once the add-on and the limit have said it may go. */
  private async sendOnOurNumber(org: string | null, to: string, text: string, context: SendContext): Promise<SendResult> {
    const gate = await this.mayInitiate(org, to, context, 'ours', text);
    if (!gate.free) {
      if (gate.quiet) return { sent: false, error: gate.because };
      if (gate.template) { const ours = await this.ours(); return this.sendTemplate(ours.phoneNumberId ?? '', ours.accessToken ?? '', org, to, text, gate.template, gate.params ? { ...context, params: gate.params } : context); }
      const result: SendResult = { sent: false, error: gate.because };
      await this.writeItDown(org, to, result, context);
      return this.withTheEmail(result, await this.byEmailInstead(org, to, text, context, gate.because));
    }
    if (!(await this.isEnabled())) {
      /*
       * THE BODY ONLY OUTSIDE PRODUCTION.
       *
       * This branch is "the channel is off", not "this is a developer's laptop" — and a production
       * deployment with no WhatsApp credentials configured is exactly that state. So a message
       * meant for one person's phone was written into the production log, where staff can read it.
       * The address stays because knowing a send was attempted and to whom is the point of the
       * line; the body is somebody's message.
       */
      if (process.env.NODE_ENV === 'production') {
        this.logger.warn(`WhatsApp is not configured; a message to ${to} was not sent (${text.length} characters).`);
      } else {
        /* The length, never the message. A check-in question and a person's own report both go
           out this way, and a local log is still a log (G4). */
        this.logger.warn(`[DEV WHATSAPP] a message of ${text.length} characters was not sent.`);
      }
      const result: SendResult = { sent: false, error: 'WhatsApp is not configured on this deployment' };
      await this.writeItDown(org, to, result, context);
      return result;
    }

    const ours = await this.ours();
    const carried = await this.withWhatWasHeldForTheNight(org, to, text, context);
    const result = await this.post(ours.phoneNumberId ?? '', ours.accessToken ?? '', to, await this.namedForSomebodyInTwoOrganisations(org, to, carried.text, context), context);
    if (!result.sent) await carried.putBack();
    if (result.sent) this.logger.log(`WhatsApp message sent to ${to}`);
    await this.writeItDown(org, to, result, context);
    if (!result.sent && result.status) return this.withTheEmail(result, await this.byEmailInstead(org, to, text, context, META_REFUSED_IT));
    return this.counted(org, result);
  }

  /**
   * WHERE META'S GRAPH API IS. Meta's own address unless WHATSAPP_GRAPH_BASE_URL says otherwise, which only a test
   * sets (to a recorder on this machine, so a local run of the journeys sends nothing to anyone).
   */
  private graphBase(): string {
    return (this.config.get<string>('whatsapp.graphBaseUrl') || 'https://graph.facebook.com/v20.0').replace(/\/+$/, '');
  }

  /**
   * IS GROUNDWORK'S NUMBER CONNECTED? One cheap read of the phone number ID with the token in use,
   * for the back office. The token goes in the header and nowhere else: not in the answer, not in a
   * log line. Says what Meta answered in a sentence.
   */
  async isOurNumberConnected(): Promise<{ connected: boolean; saying: string }> {
    const ours = await this.ours();
    if (!ours.accessToken || !ours.phoneNumberId) {
      return { connected: false, saying: 'Not connected. Groundwork needs both the phone number ID and the access token before it can reach Meta.' };
    }
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 8000);
    try {
      const res = await fetch(`${this.graphBase()}/${encodeURIComponent(ours.phoneNumberId)}?fields=display_phone_number,verified_name`, {
        headers: { Authorization: `Bearer ${ours.accessToken}` },
        signal: ac.signal,
      });
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        this.logger.warn(`Checking Groundwork's WhatsApp number: Meta answered ${res.status} ${metaErrorCode(body)}.`);
        return { connected: false, saying: `Not connected. Meta did not accept the saved access token and phone number ID together. Meta answered with error ${res.status}.` };
      }
      const info = (await res.json().catch(() => ({}))) as { display_phone_number?: string; verified_name?: string };
      const number = info.display_phone_number ? ` Meta has this number as ${info.display_phone_number}` : '';
      const name = info.verified_name ? `${number ? ',' : ' Meta has this number'} under the name ${info.verified_name}` : '';
      return { connected: true, saying: `Connected.${number}${name}${number || name ? '.' : ''}` };
    } catch {
      this.logger.warn("Checking Groundwork's WhatsApp number: Meta could not be reached.");
      return { connected: false, saying: 'Not connected. Groundwork could not reach Meta just now. Try again in a minute.' };
    } finally {
      clearTimeout(timer);
    }
  }

  static readonly OUR_TEST_MESSAGE = "This is a test message from Groundwork. If you can read it, Groundwork's WhatsApp number is working.";

  /**
   * A TEST MESSAGE FROM GROUNDWORK'S NUMBER, to the one number a member of staff typed and to nobody
   * else. Goes whether or not the platform switch is on, because it is how staff check the keys before
   * switching it on. Written down like every send (kind `admin-test:<staff user id>`), and logged with the
   * same id. Never carries a secret back.
   */
  async sendOurTest(rawNumber: string, byUserId: string): Promise<{ sent: boolean; to: string; saying: string }> {
    const typed = (rawNumber ?? '').trim();
    if (!typed) throw new BadRequestException('Type the number to send the test message to.');
    if (aLocalForm(typed) || !/^\+?[\d\s()-]{7,}$/.test(typed)) {
      throw new BadRequestException('Type the whole number with its country code, for example +44 7700 900123.');
    }
    const to = WhatsAppService.normalize(typed);
    const ours = await this.ours();
    if (!ours.accessToken || !ours.phoneNumberId) {
      return { sent: false, to, saying: `Nothing was sent to ${to}. Save the phone number ID and the access token first.` };
    }
    const result = await this.post(ours.phoneNumberId, ours.accessToken, to, WhatsAppService.OUR_TEST_MESSAGE, { kind: `admin-test:${byUserId}` });
    /* Who sent it, on the row and in the log: the staff member's id, never a secret. */
    await this.writeItDown(null, to, result, { kind: `admin-test:${byUserId}` });
    this.logger.log(`A WhatsApp test message to ${to} was ${result.sent ? 'sent' : 'not sent'} by staff member ${byUserId}.`);
    return result.sent
      ? { sent: true, to, saying: `The test message went to ${to}. Check that phone to see that it arrived.` }
      : { sent: false, to, saying: `The test message did not go to ${to}. ${result.status ? `Meta answered with error ${result.status}.` : 'Meta could not be reached.'} If the number has not written to Groundwork's number in the last 24 hours, Meta may refuse a message that is not a template.` };
  }

  /**
   * THE ONE DOOR TO META (Hafsah, 29 October; two-week check, Wanjiru's morning summary went three times on 25 January). Every message,
   * from every path (a reply, a template, a list, a held message, a summary, a report, an apology), reaches WhatsApp here and nowhere
   * else, and claims its key in the one outbox (common/the-one-outbox.ts) first: a key already claimed was already sent, and nothing goes.
   * A send Meta refused gives its key back, so it can be tried again. A read receipt claims nothing. the-one-door.spec.ts fails if any
   * other code reaches Meta.
   */
  private async toMeta(phoneNumberId: string, accessToken: string, payload: Record<string, unknown> | FormData, key: string | null | typeof A_RECEIPT, signal?: AbortSignal): Promise<Response | typeof ALREADY_SENT> {
    const claims = key !== A_RECEIPT && !!key;
    if (claims && !(await mayItGo(this.prisma, key as string))) return ALREADY_SENT;
    /* A file is uploaded to Meta's media first (it is no message, so it claims nothing); the message that carries it comes through here after. */
    const upload = payload instanceof FormData;
    try {
      const res = await fetch(upload ? `${this.graphBase()}/${phoneNumberId}/media` : `${this.graphBase()}/${phoneNumberId}/messages`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, ...(upload ? {} : { 'Content-Type': 'application/json' }) },
        body: upload ? payload : JSON.stringify(payload),
        ...(signal ? { signal } : {}),
      });
      if (!res.ok && claims) await letItGoAgain(this.prisma, key as string);
      return res;
    } catch (err) {
      if (claims) await letItGoAgain(this.prisma, key as string);
      throw err;
    }
  }

  /** The one text message both numbers send. Never throws: the answer is in the result. */
  private async post(phoneNumberId: string, accessToken: string, to: string, text: string, context: SendContext = {}): Promise<SendResult> {
    try {
      const res = await this.toMeta(phoneNumberId, accessToken, { messaging_product: 'whatsapp', to: to.replace('+', ''), type: 'text', text: { body: withinWhatsAppsLimit(text) } }, aKeyForThisSend(to, text, context));
      if (res === ALREADY_SENT) {
        this.logger.log(`Not sending a WhatsApp message to ${to}: the same message already went.`);
        return { sent: false, error: ALREADY_SENT };
      }
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        /* Meta's status and error code, not the body it echoed back to us - that body can carry
           the message we just tried to send. */
        this.logger.error(`WhatsApp send failed for ${to}: ${res.status} ${metaErrorCode(body)}`);
        return { sent: false, status: res.status, error: body.slice(0, 500) || `HTTP ${res.status}` };
      }
      const accepted = await readTheBody(res);
      return { sent: true, status: res.status, messageId: theMessageIdIn(accepted) };
    } catch (err: any) {
      this.logger.error(`WhatsApp send failed for ${to}: ${err?.message}`);
      return { sent: false, error: String(err?.message ?? err).slice(0, 500) };
    }
  }

  /**
   * A FILE SHE ASKED FOR, AS A WHATSAPP DOCUMENT (fix-plan-round-2, change C). Only as a reply, inside the 24 hours since she last wrote to this
   * number, since Meta takes no file outside them. The file goes to Meta's media first, then a document message carries its id, its name and one
   * line saying what it is, through the one door. Never throws: whether it went is in the result, and it is written down like every send.
   */
  async sendFileOn(via: WhichNumber, organizationId: string, phoneNumber: string, file: { filename: string; contentType: string; content: Buffer }, caption: string, context: SendContext = {}): Promise<SendResult> {
    const to = await this.reachable(organizationId, phoneNumber);
    const held = await this.heldFor(organizationId, to, context);
    if (held) return held;
    const own = via === 'theirs' ? await this.prisma.whatsAppConnection.findUnique({ where: { organizationId } }).catch(() => null) : null;
    const theirs = !!own && itSendsFromTheirNumber(own);
    const ours = theirs ? null : await this.ours();
    const phoneNumberId = theirs ? own!.phoneNumberId : ours?.phoneNumberId;
    const accessToken = theirs ? theirKey(own!, 'accessToken') : ours?.accessToken;
    let result: SendResult;
    if (!insideTheServiceWindow(await this.lastWroteOn(theirs ? 'theirs' : 'ours', organizationId, to))) result = { sent: false, error: OUTSIDE_THE_WINDOW };
    else if (!phoneNumberId || !accessToken || (!theirs && !(await this.isEnabled()))) result = { sent: false, error: 'WhatsApp is not configured on this deployment' };
    else {
      try {
        const form = new FormData();
        form.append('messaging_product', 'whatsapp');
        form.append('type', file.contentType);
        form.append('file', new Blob([new Uint8Array(file.content)], { type: file.contentType }), file.filename);
        const up = await this.toMeta(phoneNumberId, accessToken, form, A_RECEIPT);
        const mediaId = up !== ALREADY_SENT && up.ok ? String(((await up.json().catch(() => ({}))) as any)?.id ?? '') : '';
        if (!mediaId) result = { sent: false, status: up !== ALREADY_SENT ? up.status : undefined, error: 'Meta did not take the file' };
        else {
          const key = aKeyForThisSend(to, `${file.filename}:${crypto.createHash('sha256').update(file.content).digest('hex')}`, context);
          const res = await this.toMeta(phoneNumberId, accessToken, { messaging_product: 'whatsapp', to: to.replace('+', ''), type: 'document', document: { id: mediaId, filename: file.filename, caption: withinWhatsAppsLimit(caption) } }, key);
          if (res === ALREADY_SENT) result = { sent: false, error: ALREADY_SENT };
          else if (!res.ok) { const body = await res.text().catch(() => ''); this.logger.error(`WhatsApp file send failed for ${to}: ${res.status} ${metaErrorCode(body)}`); result = { sent: false, status: res.status, error: body.slice(0, 500) || `HTTP ${res.status}` }; }
          else result = { sent: true, status: res.status, messageId: theMessageIdIn(await readTheBody(res)) };
        }
      } catch (err: any) {
        result = { sent: false, error: String(err?.message ?? err).slice(0, 500) };
      }
    }
    if (result.sent && theirs) await this.prisma.whatsAppConnection.update({ where: { id: own!.id }, data: { lastOutboundAt: new Date() } }).catch(() => undefined);
    await this.writeItDown(organizationId, to, result, context);
    return this.counted(organizationId, result);
  }

  /**
   * THE TICKS TURN BLUE AND "typing…" APPEARS, IN ONE CALL TO META.
   *
   * An opener is composed by the model and can take ten seconds or more. For that whole time the
   * person who just wrote sees nothing: no ticks, no sign anybody is there. Long enough to write
   * again, or to decide the thing is dead.
   *
   * Meta marks the message read and raises the indicator from the same request, and drops the
   * indicator when the reply goes or after 25 seconds, whichever comes first. So this is called
   * only where a reply is actually coming - after the redelivery and double-tap guards, never
   * before them - which is Meta's own instruction too: do not show it if you will not answer.
   *
   * ON THE NUMBER THE MESSAGE ARRIVED ON, which is why `via` is passed rather than guessed. A
   * receipt sent from Groundwork's number for a message somebody wrote to their organisation's own
   * number is about a message that number never saw, and Meta refuses it.
   *
   * NEVER THROWS, AND NEVER COSTS THE REPLY. A receipt that did not go is worth a debug line and
   * nothing more - it must not take a check-in down with it - and the request carries its own
   * deadline so a slow Meta cannot hold up the answer the person is waiting for.
   */
  async weAreReadingThis(messageId: string, organizationId: string | null, via: WhichNumber = 'ours'): Promise<void> {
    if (!messageId) return;
    try {
      let phoneNumberId: string | undefined;
      let accessToken: string | undefined;
      if (via === 'theirs' && organizationId) {
        const own = await this.prisma.whatsAppConnection.findUnique({ where: { organizationId } }).catch(() => null);
        if (!own || !itSendsFromTheirNumber(own)) return;
        phoneNumberId = own.phoneNumberId;
        /* Sealed on the row, so it goes through the same opener every send uses. */
        accessToken = theirKey(own, 'accessToken');
      } else {
        const ours = await this.ours();
        phoneNumberId = ours.phoneNumberId;
        accessToken = ours.accessToken;
      }
      if (!phoneNumberId || !accessToken) return;
      const res = await this.toMeta(phoneNumberId, accessToken, { messaging_product: 'whatsapp', status: 'read', message_id: messageId, typing_indicator: { type: 'text' } }, A_RECEIPT, AbortSignal.timeout(READ_RECEIPT_DEADLINE_MS));
      if (res !== ALREADY_SENT && !res.ok) {
        const body = await res.text().catch(() => '');
        this.logger.debug(`Read receipt refused for ${messageId}: ${res.status} ${metaErrorCode(body)}`);
      }
    } catch (err: any) {
      this.logger.debug(`Read receipt could not be sent for ${messageId}: ${err?.message}`);
    }
  }

  /** The row, awaited so a caller that asks the record straight afterwards (the halfway sweeps) finds it; a ledger that cannot be written still never stops a reply that can be sent. */
  private async writeItDown(organizationId: string | null, phone: string, result: SendResult, context: SendContext): Promise<void> {
    await this.prisma.whatsAppSend
      .create({
        data: {
          organizationId,
          phone,
          checkInId: context.checkInId ?? null,
          kind: context.kind ?? null,
          /* Stamped by the application's clock, as the email record is, so the day's one-message count follows the same clock when it is moved (the test bed). */
          createdAt: new Date(),
          sentAt: result.sent ? new Date() : null,
          failedAt: result.sent ? null : new Date(),
          status: result.status ?? null,
          error: result.error ?? null,
          ...(result.messageId ? { providerMessageId: result.messageId } : {}),
        },
      })
      .catch((err: any) => this.logger.warn(`Could not record a WhatsApp send to ${phone}: ${err?.message}`));
    /* WHAT A MESSAGE ASKED IS ASKED ONLY WHEN IT WENT (Halden stress test, D4). Held for the night, it stays waiting and is marked when the morning sends it; refused, its questions are let go of. */
    if (context.sendKey) {
      if (result.sent) await theAskWent(this.prisma, context.sendKey, theQuietHoursNow());
      else if (!String(result.error ?? '').startsWith(QUIET_HOURS_HELD(new Date(0)).split(';')[0])) await giveTheAskBack(this.prisma, context.sendKey);
    }
    /* And the same fact in the ledger every channel writes to (Notification), so a failed send is findable beside a suppressed mail. */
    await this.prisma.notification
      .create({ data: { channel: 'whatsapp', organizationId, toAddress: phone, sender: context.kind ?? null, outcome: result.sent ? 'sent' : 'failed', because: result.sent ? null : (result.error ?? null) } })
      .catch(() => undefined);
  }

  /** Finds the account a check-in link should go to, by phone number - the "auto-detect" step. */
  /**
   * SEND ON THE ORGANISATION'S OWN NUMBER, OR OURS.
   *
   * An organisation with a connection sends from its number with its token; one without falls back to
   * the platform number, which is what every send did before. Returns false when nothing could send,
   * and never throws into the caller's flow: a notice that could not go is a warning, not a failure of
   * the check-in it was about.
   */
  async sendFor(organizationId: string, phoneNumber: string, text: string, context: SendContext = {}): Promise<SendResult> {
    const to = await this.reachable(organizationId, phoneNumber);
    /* The one outbox is asked at the one door to Meta (toMeta, below), so a message held now claims its key only when it goes. */
    const held = (await this.heldFor(organizationId, to, context, text)) ?? (await this.heldForTheNight(organizationId, to, text, context));
    if (held) return held;
    const own = await this.prisma.whatsAppConnection.findUnique({ where: { organizationId } }).catch(() => null);
    /* A row that is switched off, or half set up and never proven, is no connection: Groundwork's own number (a-connection-that-works.ts). */
    if (!own || !itSendsFromTheirNumber(own)) return this.sendOnOurNumber(organizationId, to, text, context);
    if (!theirKey(own, 'accessToken')) {
      /* The token is sealed and this server cannot open it (the key was changed or removed). Nothing is sent, and the reason is kept. */
      const result: SendResult = { sent: false, error: THEIR_KEYS_CANNOT_BE_OPENED };
      await this.writeItDown(organizationId, to, result, context);
      return result;
    }
    const gate = await this.mayInitiate(organizationId, to, context, 'theirs', text);
    if (!gate.free) {
      if (gate.quiet) return { sent: false, error: gate.because };
      if (gate.template) return this.sendTemplate(own.phoneNumberId, theirKey(own, 'accessToken'), organizationId, to, text, gate.template, gate.params ? { ...context, params: gate.params } : context);
      const result: SendResult = { sent: false, error: gate.because };
      await this.writeItDown(organizationId, to, result, context);
      return this.withTheEmail(result, await this.byEmailInstead(organizationId, to, text, context, gate.because));
    }
    const carried = await this.withWhatWasHeldForTheNight(organizationId, to, text, context);
    const result = await this.deliver(own.phoneNumberId, theirKey(own, 'accessToken'), to, await this.namedForSomebodyInTwoOrganisations(organizationId, to, carried.text, context), context);
    if (!result.sent) await carried.putBack();
    if (result.sent) await this.prisma.whatsAppConnection.update({ where: { id: own.id }, data: { lastOutboundAt: new Date() } }).catch(() => undefined);
    await this.writeItDown(organizationId, to, result, context);
    if (!result.sent && result.status) return this.withTheEmail(result, await this.byEmailInstead(organizationId, to, text, context, META_REFUSED_IT));
    return this.counted(organizationId, result);
  }

  /**
   * A REPLY GOES FROM THE NUMBER THE PERSON WROTE TO (survey item 8). `theirs` is the organisation's
   * own number, falling back to ours when it has none; `ours` is Groundwork's number, even for an
   * organisation that has its own, because that is the number this person is talking to.
   */
  async sendOn(via: WhichNumber, organizationId: string, phoneNumber: string, text: string, context: SendContext = {}): Promise<SendResult> {
    if (via === 'theirs') return this.sendFor(organizationId, phoneNumber, text, context);
    const to = await this.reachable(organizationId, phoneNumber);
    const held = (await this.heldFor(organizationId, to, context, text)) ?? (await this.heldForTheNight(organizationId, to, text, context));
    if (held) return held;
    return this.sendOnOurNumber(organizationId, to, text, context);
  }

  /** The list of check-ins, on the number the person wrote to. Our number sends the numbered text. */
  async sendListOn(via: WhichNumber, organizationId: string, phoneNumber: string, body: string, rows: { id: string; title: string; description: string }[], fallbackText: string, context: SendContext = {}): Promise<boolean> {
    if (via === 'theirs') return this.sendListFor(organizationId, phoneNumber, body, rows, fallbackText, context);
    return (await this.sendOn('ours', organizationId, phoneNumber, fallbackText, context)).sent;
  }

  /** A file the person sent, fetched with the token of the number they sent it to. */
  async fetchMediaOn(via: WhichNumber, organizationId: string, mediaId: string): Promise<{ buffer: Buffer; mimeType: string } | null> {
    return this.fetchMediaFor(via === 'theirs' ? organizationId : null, mediaId);
  }

  /**
   * WHICH NUMBER THIS PERSON LAST WROTE TO, read from the claim on the last message they sent. Null
   * when nothing they sent was claimed with its number.
   */
  async lastWroteTo(organizationId: string, phoneNumber: string): Promise<WhichNumber | null> {
    const phone = WhatsAppService.normalize(phoneNumber);
    const last = await this.prisma.whatsAppInboundMessage
      .findFirst({
        where: { organizationId, OR: [{ messageId: { startsWith: inboundKeysFrom('ours', phone) } }, { messageId: { startsWith: inboundKeysFrom('theirs', phone) } }] },
        orderBy: { handledAt: 'desc' },
        select: { messageId: true },
      })
      .catch(() => null);
    return whichNumberOf(last?.messageId);
  }

  /** When this person last wrote to this one number. */
  private async lastWroteOn(via: WhichNumber, organizationId: string | null, to: string): Promise<Date | null> {
    const last = await this.prisma.whatsAppInboundMessage
      ?.findFirst({
        where: { ...(organizationId ? { organizationId } : {}), messageId: { startsWith: inboundKeysFrom(via, to) } },
        orderBy: { handledAt: 'desc' },
        select: { handledAt: true },
      })
      .catch(() => null);
    return last?.handledAt ?? null;
  }

  /**
   * A LIST THEY CAN TAP. Meta's interactive list message, up to ten rows; the text fallback is the
   * numbered version, sent when the organisation has no connection of its own or the list is refused.
   *
   * The list asks about the message they just sent, so it is a reply to it (`answering`), held only as any reply is. It was a kind of its own,
   * sent once a day in the same words, so Mercy's second "which check-in?" of the day never went while her words waited for her pick (D-242).
   */
  async sendListFor(organizationId: string, phoneNumber: string, body: string, rows: { id: string; title: string; description: string }[], fallbackText: string, context: SendContext = {}): Promise<boolean> {
    if (await this.heldFor(organizationId, WhatsAppService.normalize(phoneNumber), context)) return false;
    const own = await this.prisma.whatsAppConnection.findUnique({ where: { organizationId } }).catch(() => null);
    if (!own || !itSendsFromTheirNumber(own)) return (await this.sendOnOurNumber(organizationId, WhatsAppService.normalize(phoneNumber), fallbackText, context)).sent;
    if (!theirKey(own, 'accessToken')) { this.logger.warn(`WhatsApp list not sent for org ${organizationId}: ${THEIR_KEYS_CANNOT_BE_OPENED}`); return false; }
    const to = WhatsAppService.normalize(phoneNumber).replace('+', '');
    try {
      const res = await this.toMeta(own.phoneNumberId, theirKey(own, 'accessToken') as string, {
        messaging_product: 'whatsapp', to, type: 'interactive',
        interactive: { type: 'list', body: { text: body.slice(0, 1024) }, action: { button: 'Choose', sections: [{ title: 'Your check-ins', rows: rows.slice(0, 10) }] } },
      }, aKeyForThisSend(`+${to}`, fallbackText, context));
      if (res === ALREADY_SENT) return false;
      if (res.ok) { await this.counted(organizationId, { sent: true }); return true; }
      this.logger.warn(`WhatsApp list refused for ${to}: ${res.status}; sending the numbered text instead.`);
    } catch (err: any) {
      this.logger.warn(`WhatsApp list failed for ${to}: ${err?.message}; sending the numbered text instead.`);
    }
    return (await this.counted(organizationId, await this.deliver(own.phoneNumberId, theirKey(own, 'accessToken'), `+${to}`, fallbackText, context))).sent;
  }

  /**
   * A PHOTO OR A DOCUMENT THEY SENT. Meta hands over an id; the bytes are fetched with the
   * organisation's own token in two steps, the second signed the same way. Ten megabytes is the
   * document pipeline's own ceiling.
   */
  async fetchMediaFor(organizationId: string | null, mediaId: string): Promise<{ buffer: Buffer; mimeType: string } | null> {
    const own = organizationId ? await this.prisma.whatsAppConnection.findUnique({ where: { organizationId } }).catch(() => null) : null;
    const token = (own && itSendsFromTheirNumber(own) ? theirKey(own, 'accessToken') : undefined) ?? (await this.ours()).accessToken;
    if (!token) return null;
    try {
      const meta = await fetch(`${this.graphBase()}/${mediaId}`, { headers: { Authorization: `Bearer ${token}` } });
      if (!meta.ok) { this.logger.warn(`WhatsApp media lookup failed: ${meta.status}`); return null; }
      const info = (await meta.json()) as { url?: string; mime_type?: string; file_size?: number };
      if (!info.url) return null;
      if ((info.file_size ?? 0) > 10 * 1024 * 1024) return null;
      const file = await fetch(info.url, { headers: { Authorization: `Bearer ${token}` } });
      if (!file.ok) { this.logger.warn(`WhatsApp media download failed: ${file.status}`); return null; }
      return { buffer: Buffer.from(await file.arrayBuffer()), mimeType: info.mime_type ?? 'application/octet-stream' };
    } catch (err: any) {
      this.logger.warn(`WhatsApp media fetch failed: ${err?.message}`);
      return null;
    }
  }

  private async deliver(phoneNumberId: string, accessToken: string, to: string, text: string, context: SendContext = {}): Promise<SendResult> {
    return this.post(phoneNumberId, accessToken, to, text, context);
  }

  /**
   * WHETHER THIS MESSAGE MAY GO AS FREE TEXT. A reply to something the person just wrote always may.
   * A message the product starts may only inside Meta's 24-hour window, measured from the last time
   * THIS person wrote to us, and never to somebody who said STOP. Outside the window it goes as an
   * approved template or is recorded as not sent, with the reason - checked before anything is
   * composed or paid for. See a-message-outside-the-window.ts.
   */
  private async mayInitiate(organizationId: string | null, to: string, context: SendContext, via: WhichNumber, text = ''): Promise<{ free: true } | { free: false; template: ATemplate | null; because: string; quiet?: boolean; params?: string[] }> {
    if (!isBusinessInitiated(context.kind)) return { free: true };
    const person = await this.prisma.person
      .findFirst({
        where: { phone: { in: formsOfTheSameNumber(to) }, ...(organizationId ? { organizationId } : {}) },
        orderBy: { whatsappLastInboundAt: { sort: 'desc', nulls: 'last' } },
        select: { whatsappStoppedAt: true, whatsappLastInboundAt: true },
      })
      .catch(() => null);
    if (person?.whatsappStoppedAt || (await this.saidStopFrom(to))) return { free: false, template: null, because: THEY_SAID_STOP };
    const often = await this.howOftenToday(to, context.kind, context.askedFor);
    if (often) return { free: false, template: null, because: often, quiet: true };
    /*
     * THE WINDOW IS PER BUSINESS NUMBER (survey item 8). When the organisation has a number of its
     * own, two numbers are in play, and a message the person wrote to one does not open the window
     * on the other: only what they wrote to THIS number counts. With only our number in play, the
     * person's own stamp is the same thing, and is what older messages carry.
     */
    const ownNumber = organizationId
      ? await this.prisma.whatsAppConnection?.findUnique({ where: { organizationId }, select: WHAT_SAYS_IT_WORKS }).catch(() => null)
      : null;
    const onThisNumber = await this.lastWroteOn(via, organizationId, to);
    /*
     * THE PERSON'S OWN STAMP IS ABOUT THE NUMBER IT CAME FROM (Drop Access, 21 October; findings 1.4 D). When a number is changed the
     * stamp stays on the roster entry, so a new number that has never written read as inside the 24 hours: the message went as plain
     * text and Meta refused it. The stamp counts only for a number Groundwork has been in touch with; a new one gets the first contact.
     */
    const theirStamp = !onThisNumber && person?.whatsappLastInboundAt && !(await this.neverInTouchWith(to)) ? person.whatsappLastInboundAt : null;
    const lastWrote = itSendsFromTheirNumber(ownNumber) ? onThisNumber : (onThisNumber ?? theirStamp);
    if (insideTheServiceWindow(lastWrote)) return { free: true };
    const approved = await this.approvedFor(organizationId, via);
    /*
     * THE FIRST MESSAGE TO A NUMBER NAMES THE ORGANISATION AND SAYS "NOT YOU? REPLY STOP" (decision 106
     * item 2). A number typed wrong reaches a stranger; the first thing they read says who it is for and how
     * to end it. "First" is: nothing ever sent to this number and nothing ever received from it. It goes as
     * groundwork_first_contact, carrying the message's own words; until Meta approves that template, a first
     * message is recorded as not sent, rather than sent without the protection.
     */
    /* Never a first contact; otherwise, once Meta approved its own template (groundwork_checkin_thanks) and it is listed, it goes as that. */
    if (NEVER_THE_FIRST_MESSAGE.has(context.kind as string) && !lastWrote && (await this.neverInTouchWith(to))) return { free: false, template: null, because: OUTSIDE_THE_WINDOW };
    if (NEVER_THE_FIRST_MESSAGE.has(context.kind as string)) {
      const thanks = theTemplateToUse(context.kind, approved, { params: context.params, paramsFor: context.paramsFor });
      return { free: false, template: thanks?.template ?? null, because: OUTSIDE_THE_WINDOW, ...(thanks?.params ? { params: thanks.params } : {}) };
    }
    if (!lastWrote && !this.somebodyIsAlreadyWritingFirstTo(to) && (await this.neverInTouchWith(to)) && !this.somebodyIsAlreadyWritingFirstTo(to)) {
      /* Claimed at once, so a second check-in opening for the same number in the same moment is the ordinary notice and not a second introduction (user journeys, F-19). */
      const first = templateFor(FIRST_CONTACT, approved);
      if (!first) return { free: false, template: null, because: FIRST_CONTACT_NOT_APPROVED };
      this.firstContactsBeingSent.set(WhatsAppService.normalize(to), Date.now());
      /* A message that says which shorter words it carries as a first contact (the direct morning: whole sentences that fit, never cut mid-sentence) carries those. */
      const ownFirstWords = context.paramsFor?.[first.name]?.[0];
      return { free: false, template: first, because: OUTSIDE_THE_WINDOW, params: [await this.nameOfTheOrganisation(organizationId), ownFirstWords ?? theFirstContactLine(context.kind, context.params, text)] };
    }
    const organisation = context.paramsFor?.[TEMPLATES[FIRST_CONTACT].name] ? await this.nameOfTheOrganisation(organizationId) : undefined;
    const chosen = theTemplateToUse(context.kind, approved, { params: context.params, paramsFor: context.paramsFor, organisation });
    return { free: false, template: chosen?.template ?? null, because: OUTSIDE_THE_WINDOW, ...(chosen?.params ? { params: chosen.params } : {}) };
  }

  /**
   * THE SAME MESSAGE BY EMAIL, WHEN WHATSAPP COULD NOT TAKE IT (Hafsah, 19 October, point 2; see by-email-instead.ts for every rule).
   * Never throws into the sender's flow: an email that could not go is a warning, and the WhatsApp record already says why.
   *
   * IT SAYS WHAT IT DID (Halden round 3, group 12 review). It returned nothing, so a caller that wanted to tell somebody "I have sent it by email"
   * guessed it from WhatsApp's reason, and Musa read that while nothing went: nobody on the roster had the number, the once-key was already used
   * that day, or the email door held it or held it back. Now: null where this message never goes by email (not one Groundwork starts, a reason
   * that is not WhatsApp's, or one with its own email), otherwise what the email door did, or 'not sent'.
   */
  private async byEmailInstead(organizationId: string | null, to: string, text: string, context: SendContext, because: string, aReplyHeldHere = false): Promise<'sent' | 'held' | 'not sent' | null> {
    const kind = context.kind ?? '';
    if (!this.email || !organizationId || ALREADY_GO_BY_EMAIL.has(kind)) return null;
    if (!aReplyHeldHere && (!isBusinessInitiated(kind) || !whatsAppCouldNotTakeIt(because))) return null;
    try {
      const forms = formsOfTheSameNumber(to);
      /* Whose message it is: the check-in's own person, or the one person on this organisation's roster with this number. */
      const ci: any = context.checkInId
        ? await Promise.resolve((this.prisma as any).checkIn?.findUnique?.({ where: { id: context.checkInId }, select: { id: true, createdAt: true, participantId: true, participant: { select: { email: true, user: { select: { email: true } } } } } })).catch(() => null)
        : null;
      const onTheRoster: any = ci ? null : await Promise.resolve((this.prisma as any).person?.findFirst?.({ where: { organizationId, phone: { in: forms }, active: true }, select: { email: true } })).catch(() => null);
      const address = String(ci?.participant?.user?.email ?? ci?.participant?.email ?? onTheRoster?.email ?? '').trim();
      if (!address || /@unclaimed\.invalid$/i.test(address)) return 'not sent';
      /* Each reply is its own message: the one it answers and its words make it one. */
      const oneKey = context.oneMessageKey ?? (aReplyHeldHere ? `${context.answering ?? 'reply'}.${crypto.createHash('sha256').update(text).digest('hex').slice(0, 16)}` : undefined);
      const once = theOnceKey(kind, context.checkInId, WhatsAppService.normalize(to), new Date(), oneKey);
      if (await hasBeenToldOnce(this.prisma, once)) return 'not sent';
      /* One channel per opening: an opening already told by email for this check-in is not told again. */
      if (AN_OPENING.has(kind) && ci?.createdAt) {
        const told = await Promise.resolve((this.prisma as any).notification?.findFirst?.({
          where: { channel: 'email', sender: { in: THE_OPENING_EMAILS }, outcome: { in: ['sent', 'held'] }, toAddress: { equals: address, mode: 'insensitive' }, createdAt: { gte: ci.createdAt } },
          select: { id: true },
        })).catch(() => null);
        if (told) return 'not sent';
      }
      const words = theWordsForAnEmail(text);
      const frontend = (this.config.get<string>('resend.frontendUrl') || '').replace(/\/$/, '');
      /* A message about a check-in that is still to answer links to it; the thank-you and the report do not. */
      const link = context.checkInId && frontend && oneMessage(kind) !== 'report' && kind !== 'report-thanks' ? { label: 'Open your check-in', url: `${frontend}/checkin/${context.checkInId}` } : null;
      const sender = aReplyHeldHere ? BY_EMAIL_AFTER_THEIR_OWN : theSenderFor(kind);
      const send = sender === BY_EMAIL_ROUTINE ? this.email.sendTheRoutineMessageByEmail : sender === BY_EMAIL_AFTER_THEIR_OWN ? this.email.sendTheAnswerByEmail : this.email.sendTheMessageByEmail;
      const went = await send.call(this.email, address, context.subject?.trim() || theSubjectFor(words), words, link?.label ?? null, link?.url ?? null, ci?.participantId ?? undefined);
      await nowToldOnce(this.prisma, once, went, { sender, to: address });
      this.logger.log(`A ${kind} message WhatsApp could not take went by email instead (${went}).`);
      return went === 'sent' ? 'sent' : went === 'held' ? 'held' : 'not sent';
    } catch (err: any) {
      this.logger.warn(`A ${kind} message WhatsApp could not take could not go by email either: ${err?.message}`);
      return 'not sent';
    }
  }

  /** The send's result, with what became of the same words by email where that was tried. */
  private withTheEmail(result: SendResult, byEmail: 'sent' | 'held' | 'not sent' | null): SendResult {
    return byEmail ? { ...result, byEmail } : result;
  }

  /** Numbers the first message is on its way to, by when it was claimed. Only one introduction goes to a number: the very first message. */
  private readonly firstContactsBeingSent = new Map<string, number>();
  private somebodyIsAlreadyWritingFirstTo(to: string): boolean {
    const key = WhatsAppService.normalize(to);
    const at = this.firstContactsBeingSent.get(key);
    if (at === undefined) return false;
    if (Date.now() - at > 10 * 60_000) { this.firstContactsBeingSent.delete(key); return false; }
    return true;
  }

  /**
   * NEVER IN TOUCH: nothing has gone to this number and nothing has come from it, on either number. A staff
   * test from the back office does not count. When the record cannot be read, it is treated as in touch.
   */
  private async neverInTouchWith(to: string): Promise<boolean> {
    const sends = (this.prisma.whatsAppSend as any)?.findFirst;
    const inbound = (this.prisma.whatsAppInboundMessage as any)?.findFirst;
    if (typeof sends !== 'function' || typeof inbound !== 'function') return false;
    const forms = formsOfTheSameNumber(to);
    const phone = WhatsAppService.normalize(to);
    try {
      const went = await (this.prisma.whatsAppSend as any).findFirst({ where: { phone: { in: forms }, sentAt: { not: null }, NOT: { kind: { startsWith: 'admin-test' } } }, select: { id: true } });
      if (went) return false;
      const came = await (this.prisma.whatsAppInboundMessage as any).findFirst({ where: { OR: [{ messageId: { startsWith: inboundKeysFrom('ours', phone) } }, { messageId: { startsWith: inboundKeysFrom('theirs', phone) } }] }, select: { messageId: true } });
      return !came;
    } catch {
      return false;
    }
  }

  /**
   * A MESSAGE GROUNDWORK STARTS, TO A NUMBER THAT IS ON TWO ORGANISATIONS' ROSTERS, SAYS WHICH ONE (B-123). Inside the 24 hours a reminder
   * went as plain words, without "This is Ask Msingi Foods." and "Not you? Reply STOP.", which everybody else's reminder
   * carried; the one person who most needed the organisation named was the one who was not told. A reply to what the person wrote is
   * not started by Groundwork and is left as it is.
   *
   * AND, TO A PHONE SEVERAL PEOPLE SHARE, WHO IT IS FOR (Kestrel, 3 December 2026): it starts with their first name, so whoever holds
   * the phone hands it over. Read from the check-in the message is about. A template's words are Meta's and are not changed here.
   */
  private async namedForSomebodyInTwoOrganisations(organizationId: string | null, to: string, text: string, context: SendContext): Promise<string> {
    if (!isBusinessInitiated(context.kind)) return text;
    try {
      const orgs = await this.whichOrganisations(to);
      const name = orgs.length < 2 ? null : orgs.find((o) => o.id === organizationId)?.name ?? (await this.nameOfTheOrganisation(organizationId));
      const said = name ? `This is Ask ${theNameAfterAsk(name)}. ${text} Not you? Reply STOP.` : text;
      const forWhom = await this.theFirstNameOnASharedPhone(organizationId, to, context.checkInId);
      return forWhom ? THIS_MESSAGE_IS_FOR(forWhom, said) : said;
    } catch {
      return text;
    }
  }

  /** The first name of the person a check-in's message is for, when the phone it goes to is shared; null otherwise. */
  private async theFirstNameOnASharedPhone(organizationId: string | null, to: string, checkInId: string | null | undefined): Promise<string | null> {
    if (!organizationId || !checkInId) return null;
    const people = await this.everyoneOnThePhone(organizationId, to);
    if (people.length < 2) return null;
    const ci: any = await Promise.resolve(this.prisma.checkIn.findUnique({ where: { id: checkInId }, select: { participant: { select: { userId: true, email: true } } } })).catch(() => null);
    const who = ci?.participant;
    if (!who) return null;
    const email = String(who.email ?? '').trim().toLowerCase();
    const it = people.find((p) => (who.userId && p.userId === who.userId) || (!!email && String(p.email ?? '').toLowerCase() === email));
    return it?.firstName || null;
  }

  /** The name after "Ask" in "This is Ask ...": the organisation's short name (theNameAfterAsk). */
  private async nameOfTheOrganisation(organizationId: string | null): Promise<string> {
    if (!organizationId) return theNameAfterAsk(null);
    const org = await (this.prisma as any).organization?.findUnique?.({ where: { id: organizationId }, select: { name: true } })?.catch?.(() => null);
    return theNameAfterAsk(org?.name);
  }

  /**
   * STOP FROM A NUMBER WITH NO ROSTER ENTRY (decision 106 item 2: STOP stops everything to that number).
   * A roster entry carries its own stamp; a number that is only on a sign-in is stopped by the record of
   * the word itself, and resumed by START the same way. The latest of the two decides.
   */
  private async saidStopFrom(to: string): Promise<boolean> {
    const latest = await (this.prisma.whatsAppSend as any)?.findFirst?.({
      where: { phone: { in: formsOfTheSameNumber(to) }, kind: { in: ['stopped', 'resumed'] } },
      orderBy: { createdAt: 'desc' },
      select: { kind: true },
    })?.catch?.(() => null);
    return latest?.kind === 'stopped';
  }

  /** Whether the last word from this number was STOP, by the send record. */
  async hasSaidStop(to: string): Promise<boolean> {
    return this.saidStopFrom(to);
  }

  /** Whether this number asked not to be written to first: STOP, or "Not now" today. The same two rules every first message keeps. */
  async hasOptedOut(to: string): Promise<'said STOP' | 'said "Not now" today' | null> {
    if (await this.saidStopFrom(to)) return 'said STOP';
    return (await this.howOftenToday(to, 'checkin-open')) === THEY_SAID_NOT_NOW ? 'said "Not now" today' : null;
  }

  /** Whether a "your check-in is open" template is approved for the number this organisation's messages go from (Groundwork's, when null). */
  async aCheckInOpenTemplateIsApproved(organizationId: string | null): Promise<boolean> {
    return !!theTemplateToUse('checkin-open', await this.approvedFor(organizationId), { params: ['the person', 'the check-in'] });
  }

  /** "stop" or "start" from a number, kept in the send record so the sender can read it whoever the number belongs to. */
  async stopOrResume(organizationId: string | null, phoneNumber: string, word: 'stopped' | 'resumed'): Promise<void> {
    await this.prisma.whatsAppSend
      .create({ data: { organizationId, phone: WhatsAppService.normalize(phoneNumber), kind: word, checkInId: null, sentAt: null, failedAt: null, status: null, error: null, createdAt: new Date() } })
      .catch((err: any) => this.logger.warn(`Could not record "${word}" from ${phoneNumber}: ${err?.message}`));
  }

  /**
   * HOW OFTEN GROUNDWORK HAS WRITTEN FIRST TODAY (decision 83, alongside decision 13). The one place
   * every first message goes through: at most one a day to a person, or two on a day one of their
   * check-ins opens or closes, and none after they replied "Not now" today. Null when this one may go.
   * Read from the send record, by the person's number in every form it is kept in. The day is the
   * UTC day. A message held back here is not written down: it was not attempted, and the sweep that
   * wanted it tries again another day.
   */
  private async howOftenToday(to: string, kind: string | undefined, askedFor?: boolean): Promise<string | null> {
    if (!kind || !(FIRST_MESSAGES.has(kind) || APPROVALS.has(kind) || ONLY_HELD_BY_NOT_NOW.has(kind))) return null;
    const now = new Date();
    const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const rows: { kind: string | null }[] = await (this.prisma.whatsAppSend as any)
      ?.findMany?.({
        where: { phone: { in: formsOfTheSameNumber(to) }, createdAt: { gte: today }, OR: [{ sentAt: { not: null } }, { kind: 'not-now' }] },
        select: { kind: true },
      })
      ?.catch?.(() => []) ?? [];
    if ((rows ?? []).some((r) => r.kind === 'not-now')) return THEY_SAID_NOT_NOW;
    /* Approvals go straight away (decision 92): only the person's own "Not now" holds them, never how many they have had. */
    if (APPROVALS.has(kind) || ONLY_HELD_BY_NOT_NOW.has(kind) || askedFor) return null;
    /*
     * THE LEAD'S DAILY SUMMARY IS HER ONE ROUTINE MESSAGE OF THE DAY, AND IT WINS (standing decision, 18 October; Drop Access run 1,
     * item 16). On 21 and 22 October Grace's summary was held back by routine mail sent earlier those mornings ("runs out in 7 days",
     * "session 8 is complete"). Other routine mail to a lead now waits for the summary and folds into it (email.service.ts), so the
     * summary is held only by a summary already sent, or by Friday's weekly insight, which takes its place (decision 105 item 2).
     */
    if (kind === 'lead-summary') {
      return (rows ?? []).some((r) => /^(?:lead-summary|anchor-weekly-insight)(?::|$)/.test(r.kind ?? '')) ? NOT_TODAY : null;
    }
    const went = (rows ?? []).filter((r) => r.kind && FIRST_MESSAGES.has(r.kind.split(':')[0])).length;
    if (went >= (OPENING_OR_CLOSING.has(kind) ? 2 : 1)) return NOT_TODAY;
    /* ONE ROUTINE MESSAGE A DAY ACROSS EMAIL AND WHATSAPP (decision 109, item 6): a routine message does not go to somebody who has had a routine
       email today. A check-in opening or closing is an exception, as it always was. */
    if (aRoutineWhatsApp(kind) && (await theirRoutineMessagesToday(this.prisma as any, { phone: to })).email >= 1) return NOT_TODAY;
    return null;
  }

  /** "Not now": nothing more is written first to this person today. Kept in the send record, which the rule above reads. */
  async notNow(organizationId: string | null, phoneNumber: string): Promise<void> {
    await this.prisma.whatsAppSend
      .create({ data: { organizationId, phone: WhatsAppService.normalize(phoneNumber), kind: 'not-now', checkInId: null, sentAt: null, failedAt: null, status: null, error: null, createdAt: new Date() } })
      .catch((err: any) => this.logger.warn(`Could not record "Not now" from ${phoneNumber}: ${err?.message}`));
  }

  /**
   * WHOSE APPROVAL COUNTS, WHICH IS WHOEVER OWNS THE META APP.
   *
   * On our own number that is us, and the names live in WHATSAPP_APPROVED_TEMPLATES. On an
   * organisation's own number it is THEM: their app, their submission, their approval. This read
   * was the env var either way, so a customer who connected their own number and got their own
   * templates approved still had every business-initiated message recorded as not sent - and
   * nothing anywhere said our environment was the reason.
   *
   * Theirs counts only for a message that goes on their number: a connection that is switched on,
   * and a send on 'theirs'. A switched-off connection sends on our number (sendFor), so it is read
   * exactly like no connection, with our list; reading their list there, which starts empty, left
   * everything Groundwork starts outside the 24 hours recorded as not sent (Drop Access, October).
   * A message on our number, for an organisation that has its own, is ours too.
   */
  /** Whether Groundwork may write first to a new number for this organisation: its first-contact template is approved and listed for the number it sends from. */
  async canSendFirstContact(organizationId: string): Promise<boolean> {
    return !!templateFor(FIRST_CONTACT, await this.approvedFor(organizationId));
  }

  private async approvedFor(organizationId: string | null, via: WhichNumber = 'theirs'): Promise<readonly string[]> {
    if (organizationId && via === 'theirs') {
      const own = await this.prisma.whatsAppConnection
        .findUnique({ where: { organizationId }, select: { approvedTemplates: true, ...WHAT_SAYS_IT_WORKS } })
        .catch(() => null);
      if (itSendsFromTheirNumber(own)) return own!.approvedTemplates ?? [];
    }
    return this.config.get<string[]>('whatsapp.approvedTemplates') ?? [];
  }

  /** Meta's template message. The plain text the caller composed rides as the body parameter. */
  private async sendTemplate(phoneNumberId: string, accessToken: string, organizationId: string | null, to: string, text: string, template: ATemplate, context: SendContext): Promise<SendResult> {
    let result: SendResult;
    /* A template with more blanks than the product gave words for would be refused by Meta, or worse, sent half empty. */
    const blanks = new Set(template.body.match(/\{\{\d+\}\}/g) ?? []).size;
    if (blanks > (context.params?.length ?? 1)) {
      result = { sent: false, error: `No words for every blank of ${template.name}; not sent` };
      await this.writeItDown(organizationId, to, result, { ...context, kind: `${context.kind}:template` });
      return result;
    }
    try {
      const res = await this.toMeta(phoneNumberId, accessToken, {
        messaging_product: 'whatsapp', to: to.replace('+', ''), type: 'template',
        template: { name: template.name, language: { code: template.language }, components: template.components(text, context.params) },
      }, aKeyForThisSend(to, text, context));
      if (res === ALREADY_SENT) return { sent: false, error: ALREADY_SENT };
      result = res.ok ? { sent: true, status: res.status, messageId: theMessageIdIn(await readTheBody(res)), template: template.name } : { sent: false, status: res.status, error: (await res.text().catch(() => '')).slice(0, 500) };
    } catch (err: any) {
      result = { sent: false, error: err?.message ?? 'template send failed' };
    }
    await this.writeItDown(organizationId, to, result, { ...context, kind: `${context.kind}:template` });
    /* Meta answered and refused it: the same words go by email instead (by-email-instead.ts). */
    if (!result.sent && result.status) return this.withTheEmail(result, await this.byEmailInstead(organizationId, to, text, context, META_REFUSED_IT));
    return this.counted(organizationId, result);
  }

  /**
   * WHO IS WRITING, INSIDE ONE ORGANISATION, as People shows the number for them (whoIsOnTheNumber). Scoped to the organisation
   * whose webhook received it, so a number never crosses organisations.
   *
   * A PHONE SEVERAL PEOPLE SHARE IS NEVER GUESSED (Kestrel, 3 December 2026; a-phone-several-people-share.ts). The first person found
   * was taken, so one person's message could go into another's check-in. With more than one person on the number, the person they
   * said they are is read from the thread while that still holds (six hours from the phone's last message); otherwise nobody is named,
   * and `onThePhone` lists who it may be, so the handler asks.
   */
  async whoIsWritingTo(organizationId: string, rawNumber: string): Promise<WhoIsWriting> {
    const people = await this.everyoneOnThePhone(organizationId, rawNumber);
    const as = (p: SomebodyOnThePhone) => ({ personId: p.personId, userId: p.userId, externalId: p.externalId });
    if (people.length < 2) return people[0] ? as(people[0]) : { personId: null, userId: null, externalId: null };
    const thread: any = await Promise.resolve((this.prisma as any).whatsAppThread?.findUnique?.({
      where: { organizationId_phone: { organizationId, phone: WhatsAppService.normalize(rawNumber) } }, select: { writerId: true, writerSeenAt: true },
    })).catch(() => null);
    const said = theAnswerStillHolds(thread?.writerSeenAt) ? people.find((p) => thePersonsKey(p) === thread?.writerId) : undefined;
    return said ? { ...as(said), onThePhone: people } : { personId: null, userId: null, externalId: null, onThePhone: people };
  }

  /**
   * EVERYBODY ON ONE PHONE IN ONE ORGANISATION, ONCE EACH, WITH THEIR NAMES. Names are read only when there is more than one person,
   * because only the question uses them. Everybody with the same full name on the number is one person, two sign-ins included (below).
   */
  async everyoneOnThePhone(organizationId: string, rawNumber: string): Promise<SomebodyOnThePhone[]> {
    const found = await this.whoIsOnTheNumber(rawNumber, organizationId);
    const once = [...new Map(found.map((f) => [thePersonsKey(f), f])).values()];
    const blank = (f: SomebodyOnTheNumber): SomebodyOnThePhone => ({ personId: f.personId, userId: f.userId, externalId: f.externalId, email: null, firstName: '', fullName: '' });
    if (once.length < 2) return once.map(blank);
    const userIds = once.map((f) => f.userId).filter((x): x is string => !!x);
    const personIds = once.map((f) => f.personId).filter((x): x is string => !!x);
    const [users, rows]: [any[], any[]] = await Promise.all([
      userIds.length ? Promise.resolve((this.prisma as any).user.findMany({ where: { id: { in: userIds } }, select: { id: true, firstName: true, lastName: true, email: true } })).catch(() => []) : [],
      personIds.length ? Promise.resolve((this.prisma as any).person.findMany({ where: { id: { in: personIds } }, select: { id: true, givenName: true, familyName: true, displayName: true, email: true } })).catch(() => []) : [],
    ]);
    const named = once.map((f) => {
      const u = (users ?? []).find((x) => x.id === f.userId);
      const r = (rows ?? []).find((x) => x.id === f.personId);
      const fullName = ((u ? [u.firstName, u.lastName] : [r?.givenName, r?.familyName]).filter(Boolean).join(' ') || r?.displayName || u?.email || r?.email || '').trim();
      const firstName = ((u?.firstName ?? r?.givenName) || fullName.split(/\s+/)[0] || '').trim();
      return { ...blank(f), email: u?.email ?? r?.email ?? null, firstName, fullName };
    });
    /*
     * ONE PERSON, HOWEVER MANY TIMES THEY SIGNED UP (Hafsah, 3 December 2026: "the same person can even have 2 accounts with same number,
     * that happens, people signing up twice"). Entries on the number with the same full name are one person, and are never asked apart
     * ("1. Juma Mwangi 2. Juma Mwangi"). The one kept is the sign-in with the most check-ins here, so their messages reach the check-in
     * they are on; then the sign-in changed most recently; a roster entry with no sign-in only where nobody with the name signs in.
     */
    const key = (p: SomebodyOnThePhone) => p.fullName.toLowerCase() || `\u0000${thePersonsKey(p)}`;
    const groups = new Map<string, SomebodyOnThePhone[]>();
    for (const p of named) groups.set(key(p), [...(groups.get(key(p)) ?? []), p]);
    const twice = [...groups.values()].filter((g) => g.filter((p) => p.userId).length > 1).flat().map((p) => p.userId as string).filter(Boolean);
    const [checkIns, changed]: [any[], any[]] = twice.length ? await Promise.all([
      Promise.resolve((this.prisma as any).checkIn?.groupBy?.({ by: ['participantId'], where: { participant: { userId: { in: twice }, ground: { organizationId } } }, _count: { _all: true } })).catch(() => []),
      Promise.resolve((this.prisma as any).user.findMany({ where: { id: { in: twice } }, select: { id: true, updatedAt: true } })).catch(() => []),
    ]) : [[], []];
    const participants: any[] = twice.length ? await Promise.resolve((this.prisma as any).groundParticipant?.findMany?.({ where: { userId: { in: twice } }, select: { id: true, userId: true } })).catch(() => []) ?? [] : [];
    const checkInsOf = (userId: string) => (checkIns ?? []).filter((c) => (participants ?? []).some((gp) => gp.id === c.participantId && gp.userId === userId)).reduce((n, c) => n + (c._count?._all ?? 0), 0);
    const changedAt = (userId: string) => new Date((changed ?? []).find((u) => u.id === userId)?.updatedAt ?? 0).getTime();
    return [...groups.values()].map((g) => {
      const signIns = g.filter((p) => p.userId);
      if (!signIns.length) return g[0];
      return [...signIns].sort((a, b) => checkInsOf(b.userId!) - checkInsOf(a.userId!) || changedAt(b.userId!) - changedAt(a.userId!))[0];
    });
  }

  /** When the server starts with a key, any organisation's keys that were saved as typed are sealed. Nothing already connected stops working. */
  async onModuleInit(): Promise<void> {
    try { await this.sealWhatWasKeptPlain(); } catch (err: any) { this.logger.warn(`Could not seal the organisations' WhatsApp keys: ${err?.message}`); }
  }

  /** Seals every organisation's access token and app secret that is still kept as typed. Returns how many rows it sealed. */
  async sealWhatWasKeptPlain(): Promise<number> {
    const rows = await this.prisma.whatsAppConnection.findMany({ select: { id: true, organizationId: true, accessToken: true, appSecret: true } });
    /* Sealed keys this server cannot open (the key was changed or removed) are counted and named by organisation, never by key, so somebody
       finds out before a customer does. Their admin is told on the Connections page. */
    const cannotOpen = (rows ?? []).filter((r) => (['accessToken', 'appSecret'] as const).some((f) => isSealed(r[f]) && !theirKey(r, f))).map((r) => r.organizationId);
    if (cannotOpen.length) this.logger.error(`${cannotOpen.length} organisation(s) have WhatsApp keys that this server cannot open, so nothing is sent from their numbers and their messages are refused until the keys are typed in again: ${cannotOpen.join(', ')}`);
    if (!theServerCanKeepSecrets()) return 0;
    let sealed = 0;
    for (const r of rows ?? []) {
      let did = false;
      /* One field at a time, and only where the value is still the one that was read: a key typed in since is left alone. */
      for (const f of ['accessToken', 'appSecret'] as const) {
        if (!r[f] || isSealed(r[f])) continue;
        const done = await this.prisma.whatsAppConnection.updateMany({ where: { id: r.id, [f]: r[f] }, data: { [f]: sealTheirKey(r.organizationId, f, r[f]) } });
        if (done?.count) did = true;
      }
      if (did) sealed += 1;
    }
    return sealed;
  }

  /** The organisation's connection, with the secrets left out, for its admin to read. */
  async connectionFor(organizationId: string) {
    const c = await this.prisma.whatsAppConnection.findUnique({ where: { organizationId } });
    if (!c) return null;
    return {
      phoneNumberId: c.phoneNumberId,
      businessAccountId: c.businessAccountId,
      displayNumber: c.displayNumber,
      verifyToken: c.verifyToken,
      approvedTemplates: c.approvedTemplates,
      enabled: c.enabled,
      connectedAt: c.connectedAt,
      lastInboundAt: c.lastInboundAt,
      lastOutboundAt: c.lastOutboundAt,
      /* U.18: the callback address is proven once Meta's handshake answered, or a message came in through it. */
      webhookProvenAt: c.webhookVerifiedAt ?? c.lastInboundAt ?? null,
      tokenEndsWith: theirKey(c, 'accessToken').slice(-4),
      /* A sealed key this server cannot open. The admin reads what to do; nothing is sent from the number until then. */
      keysNeedTypingAgain: theKeysCannotBeOpened(c),
      ...(theKeysCannotBeOpened(c) ? { keysNeedTypingAgainSays: KEYS_NEED_TYPING_AGAIN } : {}),
    };
  }

  async connect(organizationId: string, dto: { phoneNumberId?: string; businessAccountId?: string; displayNumber?: string; accessToken?: string; appSecret?: string }) {
    const phoneNumberId = dto.phoneNumberId?.trim();
    const accessToken = dto.accessToken?.trim();
    const appSecret = dto.appSecret?.trim();
    /* Secrets are never written in the clear: a NEW secret with no key on the server is not saved, and the admin is told, in words that are about us and not about a setting. The setting's name goes to the log only. A save with no new secret (the display number, say) needs no key. */
    if ((accessToken || appSecret) && !theServerCanKeepSecrets()) {
      this.logger.error(`An organisation (${organizationId}) tried to save WhatsApp keys, and they were not saved: ${whyItCannot()} (SETTINGS_ENCRYPTION_KEY).`);
      throw new BadRequestException(THE_SERVER_HAS_NO_KEY);
    }
    const existing = await this.prisma.whatsAppConnection.findUnique({ where: { organizationId } });
    /*
     * NEVER HALF SET UP FROM SOMEBODY TYPING A NUMBER (Drop Access, 21 October; a-connection-that-works.ts). Every key is needed, or
     * nothing is saved and the admin reads why and where a team member's number goes instead. A key already kept stays when it is not
     * typed again; a business account ID or a display number that is not sent is kept, never wiped (findings 1.4 J).
     */
    const businessAccountId = dto.businessAccountId?.trim() || existing?.businessAccountId || '';
    const displayTyped = dto.displayNumber?.trim() || existing?.displayNumber || '';
    const missing = whatIsMissingFrom({ ...dto, phoneNumberId, accessToken, appSecret, businessAccountId, displayNumber: displayTyped }, existing && { accessToken: existing.accessToken, appSecret: existing.appSecret });
    if (missing.length) throw new BadRequestException(NOTHING_WAS_SAVED_BECAUSE(missing));
    if (!/^\d{6,}$/.test(phoneNumberId!)) throw new BadRequestException(A_PHONE_NUMBER_IS_NOT_ITS_ID);
    if (!/^\d{6,}$/.test(businessAccountId)) throw new BadRequestException(`Nothing was saved, because the WhatsApp Business account ID is digits only. You find it in Meta Business, under WhatsApp accounts. ${THIS_IS_FOR_YOUR_OWN_NUMBER}`);
    /* Kept as typed, for people to read; checked in the one stored form. */
    const displayNumber = displayTyped;
    const displayAsStored = await this.tidyFor(organizationId, displayTyped).catch(() => {
      throw new BadRequestException(`Nothing was saved, because the number as people will see it is not a whole phone number. ${THIS_IS_FOR_YOUR_OWN_NUMBER}`);
    });
    /* A team member's own number, typed where the organisation's Business number goes, is refused, and so is a phone number typed as its ID. */
    const someone = (await this.whoseNumberInThisOrganisation(organizationId, displayAsStored)) ?? (await this.whoseNumberInThisOrganisation(organizationId, phoneNumberId!));
    if (someone) throw new BadRequestException(THAT_IS_A_TEAM_MEMBERS_NUMBER(someone.name));
    if (phoneNumberId!.startsWith('0') || phoneNumberId === displayAsStored.replace(/\D/g, '')) throw new BadRequestException(A_PHONE_NUMBER_IS_NOT_ITS_ID);
    const verifyToken = existing?.verifyToken || `gwv_${crypto.randomBytes(16).toString('hex')}`;
    const row = await this.prisma.whatsAppConnection.upsert({
      where: { organizationId },
      create: {
        organizationId, phoneNumberId: phoneNumberId!, businessAccountId, displayNumber,
        /* Built before Prisma chooses create or update, so only sealed when typed: an existing row saved again keeps its own (the update below). */
        accessToken: accessToken ? sealTheirKey(organizationId, 'accessToken', accessToken) : '', appSecret: appSecret ? sealTheirKey(organizationId, 'appSecret', appSecret) : '', verifyToken, enabled: true,
      },
      update: {
        phoneNumberId: phoneNumberId!, businessAccountId, displayNumber, verifyToken,
        ...(accessToken ? { accessToken: sealTheirKey(organizationId, 'accessToken', accessToken) } : {}), ...(appSecret ? { appSecret: sealTheirKey(organizationId, 'appSecret', appSecret) } : {}),
      },
    });
    this.logger.log(`WhatsApp connected for org ${organizationId} on number id ${row.phoneNumberId}`);
    return this.connectionFor(organizationId);
  }

  /** Whose number this is among the people of this organisation (its roster, and the sign-ins of its members), by name. Null when nobody's. */
  private async whoseNumberInThisOrganisation(organizationId: string, raw: string): Promise<{ name: string | null } | null> {
    const forms = formsOfTheSameNumber(raw);
    if (!forms.length) return null;
    const onTheRoster: any = await Promise.resolve((this.prisma as any).person?.findFirst?.({ where: { organizationId, phone: { in: forms } }, select: { givenName: true, familyName: true, displayName: true } })).catch(() => null);
    if (onTheRoster) return { name: (onTheRoster.displayName || [onTheRoster.givenName, onTheRoster.familyName].filter(Boolean).join(' ')).trim() || null };
    const signIn: any = await Promise.resolve((this.prisma as any).user?.findFirst?.({ where: { phoneNumber: { in: forms }, deletedAt: null, memberships: { some: { organizationId } } }, select: { firstName: true, lastName: true } })).catch(() => null);
    if (signIn) return { name: [signIn.firstName, signIn.lastName].filter(Boolean).join(' ').trim() || null };
    return null;
  }

  async setConnectionEnabled(organizationId: string, enabled: boolean) {
    await this.prisma.whatsAppConnection.update({ where: { organizationId }, data: { enabled } });
    return this.connectionFor(organizationId);
  }

  async disconnect(organizationId: string) {
    await this.prisma.whatsAppConnection.delete({ where: { organizationId } }).catch(() => undefined);
    return { disconnected: true };
  }

  /** A test message to the admin's own number, on the organisation's connection. Proves the token and the number id. */
  async sendTest(organizationId: string, toNumber: string) {
    const own = await this.prisma.whatsAppConnection.findUnique({ where: { organizationId } });
    if (!own) throw new BadRequestException('Connect a number first.');
    if (!toNumber?.trim()) throw new BadRequestException('Say which number to send the test to.');
    if (!theirKey(own, 'accessToken')) throw new BadRequestException(KEYS_NEED_TYPING_AGAIN);
    const ok = (await this.deliver(own.phoneNumberId, theirKey(own, 'accessToken'), await this.tidyFor(organizationId, toNumber), 'Groundwork is connected to this number. Reply here when a check-in is open and it goes into the record.')).sent;
    if (!ok) throw new BadRequestException('Meta refused the message. Check the token, the number id, and that this number may receive messages from your Meta app.');
    await this.prisma.whatsAppConnection.update({ where: { id: own.id }, data: { lastOutboundAt: new Date() } });
    return { sent: true };
  }

  /** Verify an inbound POST against the organisation's own app secret. Same rule as the platform route. */
  verifySignatureWith(appSecret: string, headers: Record<string, string | string[] | undefined>, raw: Buffer): void {
    /* No secret to check against (a sealed one this server cannot open) is never a reason to accept: an HMAC made with an empty key is
       something anybody can make. */
    if (!appSecret) throw new UnauthorizedException('That message could not be checked as coming from WhatsApp, so it was not accepted.');
    const header = headers['x-hub-signature-256'];
    const provided = Array.isArray(header) ? header[0] : header;
    if (!provided || !provided.startsWith('sha256=')) throw new UnauthorizedException('That message could not be checked as coming from WhatsApp, so it was not accepted.');
    const expected = crypto.createHmac('sha256', appSecret).update(raw).digest('hex');
    const got = provided.slice('sha256='.length);
    if (got.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(got, 'utf8'), Buffer.from(expected, 'utf8'))) {
      throw new UnauthorizedException('That message could not be checked as coming from WhatsApp, so it was not accepted.');
    }
  }

  /**
   * WHICH ORGANISATIONS A NUMBER IS ON. The platform webhook carries no organisation, so the old
   * lookup was a bare global `user.findUnique` on the phone - one person, whichever tenant. This lists
   * every organisation whose roster or Settings carries the number, and the inbound handler asks the
   * person which they mean when there is more than one, rather than guessing.
   */
  /**
   * A NUMBER IS ONLY OFFERED THE ORGANISATIONS WHERE WHATSAPP WORKS FOR IT (B-107). Neema was offered Lakeview Clinic, where WhatsApp is off,
   * chose it, and then wrote a handover that was taken into a check-in whose next question she never received. Where every organisation is
   * held, all are kept, so the person is told why as before.
   */
  async whichOrganisationsWhereItWorks(rawNumber: string): Promise<{ id: string; name: string }[]> {
    const all = await this.whichOrganisations(rawNumber);
    if (all.length < 2 || !this.addOn) return all;
    const works: { id: string; name: string }[] = [];
    for (const o of all) {
      const may = await this.addOn.mayWeSend(o.id).catch(() => ({ send: true as const }));
      if (may.send) works.push(o);
    }
    return works.length ? works : all;
  }

  async whichOrganisations(rawNumber: string): Promise<{ id: string; name: string }[]> {
    const seen = new Map<string, { id: string; name: string }>();
    for (const f of await this.whoIsOnTheNumber(rawNumber)) seen.set(f.organization.id, f.organization);
    return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
  }

  /**
   * WHO A NUMBER REACHES, AS PEOPLE SHOWS IT (common/the-number-each-person-is-reached-on.ts): the one reader for "which
   * organisations" and "who is writing", so a number People shows is always one a message from it finds. A local form counts only in
   * its own country.
   */
  async whoIsOnTheNumber(rawNumber: string, organizationId?: string): Promise<SomebodyOnTheNumber[]> {
    const found = await whoIsReachedOnTheNumber(this.prisma, formsOfTheSameNumber(rawNumber), organizationId);
    const same: SomebodyOnTheNumber[] = [];
    for (const f of found) if (await theSameNumberHere(this.prisma, f.organization.id, f.number, rawNumber)) same.push(f);
    return same;
  }

  /** Set (or clear) a user's WhatsApp number. Called from Settings (self) or org roster (admin/HR on someone's behalf). */
  async setPhoneNumber(userId: string, rawNumber: string | null): Promise<void> {
    const user = rawNumber?.trim() ? await this.prisma.user.findUnique({ where: { id: userId }, select: { organizationId: true } }) : null;
    const number = rawNumber?.trim() ? await this.tidyFor(user?.organizationId ?? null, rawNumber) : null;
    await this.prisma.user.update({ where: { id: userId }, data: { phoneNumber: number } });
    await aSignInsNumberChanged(this.prisma, userId, number);
  }
}
