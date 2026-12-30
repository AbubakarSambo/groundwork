import { Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { theNameAfterAsk } from '../assistant/ask-name';
import { ModuleRef } from '@nestjs/core';
import { OnEvent } from '@nestjs/event-emitter';
import { randomBytes } from 'crypto';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from './email.service';
import type { DeliveryContext } from './delivery.service';
import { GroundworkEvents, RoundCompletedEvent } from '../../common';
import { mayNotSend, digestBody, theDigestByEmail, DigestFacts } from './nothing-lands-at-3am';
import { theRisksAsThisReaderReadsThem, whenTheRiskWriteUnderWayIsDone, aDayInWords, theDayIn } from '../board/the-risk-writer';
import { theOrganisationsZone, THE_PRODUCTS_OWN_ZONE } from '../../common/the-organisations-own-day';
import { howManyHaveAnswered } from '../reports/how-many-have-answered';
import { whatTheStoredReportHasNotReadOf } from '../reports/a-report-is-rebuilt-when-something-new-comes-in';
import { theFindingsAndTheRisksFor, theFindingsAndTheRisksOf, whatTheReportFoundAndWhatIsAtRisk } from './the-leads-weekly-letter';
import { keptOffThePhone } from '../whatsapp/a-check-in-kept-off-the-phone';
import { theirRosterEntry } from '../suites/a-roster-entry-and-its-sign-in';
import { ROUND_CLOSED_KIND, TEMPLATES } from '../whatsapp/a-message-outside-the-window';
import { isHeldForTheNight } from '../whatsapp/quiet-hours-are-the-organisations';
import { FIRST_CONTACT } from '../whatsapp/the-first-message-to-a-number';
import { theQuietHoursNow } from '../../common/the-clock';
import { whenItWas } from '../../common/a-date-reads-the-same-everywhere';
import { heldUntilTheMorning } from '../whatsapp/quiet-hours-are-the-organisations';
import { theRisksTheLeadHasNotBeenTold, markTheRisksTold, type TheRisksNotToldYet } from '../engagement/a-risk-told-the-same-day';

/** Said to an unknown unsubscribe token, in place of an error. */
export const NOT_A_LINK_WE_KNOW = 'That link is not one I recognise, which usually means these emails have already stopped. If any still arrive, reply to one and I will stop them by hand.';

/**
 * ONE MAIL PER ROUND, TO THE PEOPLE WHO WANT IT, IN THEIR OWN HOURS.
 *
 * §13D.3: digest, not per-event. The event this listens to is `round.completed`, which is already
 * the "everybody is in" fact - so there is no place here to accidentally send per finding, because
 * findings are never iterated.
 *
 * WHY IT IS HELD UNTIL THE ROUND COMPLETES is not a delivery preference. §13 holds reports until
 * every party has checked in, so that nobody can read the others' accounts before giving their own -
 * and mail sent earlier would be a way around a rule the product otherwise keeps.
 */
@Injectable()
export class RoundDigestService {
  private readonly logger = new Logger(RoundDigestService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly config: ConfigService,
    @Optional() private readonly moduleRef?: ModuleRef,
  ) {}

  /**
   * ONE PERSON'S DIGEST, READ FROM THE RISK STORE NOW: the risks this reader may read, counted, and the first day one must be acted on. Written
   * once, when the check-in completes; the email and the WhatsApp copy, held for the night or not, both carry that one text (recording 14:
   * Tunde's WhatsApp said "was Monday 30 November" while his email, rewritten when it went, said "is Thursday 7 January"). Null where they
   * are no longer in the check-in.
   */
  private async theDigestFor(groundId: string, participantId: string, base: Omit<DigestFacts, 'needsAttention'>): Promise<(DigestFacts & { told?: TheRisksNotToldYet }) | null> {
    const ground = await this.prisma.ground.findUnique({
      where: { id: groundId },
      select: { organizationId: true, initiatorId: true, scenario: true, peersVisibleToEachOther: true, participants: { where: { leftAt: null }, select: { id: true, userId: true, partyType: true, managingOnly: true, createdAt: true } } },
    });
    const p = (ground?.participants ?? []).find((x) => x.id === participantId);
    if (!ground || !p) return null;
    const reader = { runsIt: !!p.userId && p.userId === ground.initiatorId, participantId: p.id };
    /*
     * WHAT IT SAYS NEEDS THE LEAD IS WHAT SHE HAS NOT BEEN TOLD YET (recording 13, F4; recording 14, F2.6): her morning tells every risk and
     * marks it told. Her close message reads the same owner: a risk goes in it only while still untold, and never before her morning, the
     * night included, since a message written then is held to seven beside it.
     */
    const zone = (ground.organizationId ? await theOrganisationsZone(this.prisma, ground.organizationId).catch(() => null) : null) ?? THE_PRODUCTS_OWN_ZONE;
    const all = await theRisksAsThisReaderReadsThem(this.prisma, groundId, reader).catch(() => [] as Awaited<ReturnType<typeof theRisksAsThisReaderReadsThem>>);
    const untold = reader.runsIt ? await theRisksTheLeadHasNotBeenTold(this.prisma, ground.initiatorId, [{ id: groundId }], zone, theQuietHoursNow()).catch(() => null) : null;
    const stillToTell = new Set((untold?.risks ?? []).map((r) => `${r.itemId}.${r.risk.key}`));
    const theirs = reader.runsIt ? all.filter((r) => stillToTell.has(`${r.itemId}.${r.risk.key}`)) : all;
    /*
     * Who was asked and how many gave an account, from the one count the report-ready mail and every page read (Msingi round 8, R7-7):
     * Kito read "Everyone has checked in ... 2 people took part" where two of the four asked had, from the event's own count.
     */
    const count = await howManyHaveAnswered(this.prisma, groundId, base.sessionNumber).catch(() => null);
    const gave = (count?.answeredIds ?? []).filter((id) => !(count?.declinedIds ?? []).includes(id));
    /*
     * WHAT THE CHECK-IN FOUND, IN THE MESSAGE ITSELF, FOR EVERY READER (channels month, run 11, R11-7, and run 12, R12-7). The close message said
     * "Two risks in your part of the work need acting on ... the check-in's board shows what they are": the content was behind a link. Each
     * reader is told what the report found as they open it (the one wrapper, which builds nothing, and gives somebody who does not run the
     * check-in only their own finding and never the lead's judgement) and the risks as they read them on the board, through the reader the
     * lead's weekly letter uses, so the board, the letter and this message say one thing.
     */
    const read = await theFindingsAndTheRisksFor(this.prisma, { id: groundId, initiatorId: ground.initiatorId }, new Date(), await this.theReports(), { userId: p.userId, ...reader }).catch(() => ({} as Awaited<ReturnType<typeof theFindingsAndTheRisksFor>>));
    /* AND WHAT THE REPORT FOUND ONLY ONCE IT HAS READ THIS ROUND (recording 18, F2.5). Tunde's check-in 2 closed while the model was out: the
       report was still the one written before his Tuesday answer, and his message said it found the spare parts waiting on the Ministry since
       14 October, beside the risk, read from the record, that said them done on his word. Whether the report holds every answer of the round
       is the share's own question (theAnswersItHasNotRead), here with the answers whose read is owed. Until it does, the risks say where things stand. */
    const notRead = await whatTheStoredReportHasNotReadOf(this.prisma, groundId, base.sessionNumber).catch(() => null);
    const report = notRead && notRead.beingRead + notRead.cameInAfter + notRead.owed === 0 ? read : { ...(read.risks ? { risks: read.risks } : {}) };
    /* AND WHAT IT FOUND IS HER MORNING'S TO TELL WHILE HER MORNING CARRIES EVERYTHING (recording 15, F2.6). Her Tuesday close message, written at
       04:05 and held to seven, said no risk but "Here is what the report found", the spare parts and the packaging waiting on the Ministry and
       the containers at Apapa, in the same second as her morning's numbered list of the same items. Where the one owner says nothing is untold
       yet (the night, or before her morning), her close message says that the check-in closed and who took part, and nothing it found. */
    const parts = reader.runsIt && !untold ? {} : reader.runsIt ? { ...report, risks: theirs.map((r) => r.text) } : report;
    const found = whatTheReportFoundAndWhatIsAtRisk(parts);
    const yours = reader.runsIt || !(count?.expectedIds ?? []).includes(p.id) ? null : await this.theirOwnPart(p.id, base.sessionNumber, (count?.answeredIds ?? []).includes(p.id), (ground as any).organizationId ?? null);
    return {
      ...base,
      ...(yours ? { yours } : {}),
      ...(found.length ? { found, foundParts: theFindingsAndTheRisksOf(parts) } : {}),
      ...(count ? { participantCount: count.expected, accountsGiven: gave.length } : {}),
      onlyTheirOwn: !reader.runsIt,
      needsAttention: theirs.length, firstActBy: theirs.length ? aDayInWords(theirs[0].risk.actBy) : null,
      ...(theirs.length ? { firstActByIs: await this.whereTheDayStands(theirs[0].risk.actBy, (ground as any).organizationId ?? null) } : {}),
      ...(untold?.risks.length ? { told: { ...untold, risks: untold.risks.filter((r) => theirs.slice(0, 3).some((t) => t.itemId === r.itemId && t.risk.key === r.risk.key)) } } : {}),
    };
  }

  /**
   * Whether they answered this one, and their own next check-in from its row: open now, or when it opens in the organisation's zone (R13-7).
   * WHEN IT OPENS IS SAID FROM THE MOMENT THE MESSAGE GOES (recording 24, F4.E1). Thursday's close message, written in the night and held to
   * the morning, said "The next one opens on Friday 8 January" on that Friday. It goes when the night ends where the organisation is, or now:
   * a check-in open by then is "open now", one opening later that day is "today at 8:00 am", and any other is its day.
   */
  private async theirOwnPart(participantId: string, sessionNumber: number, answered: boolean, organizationId: string | null): Promise<NonNullable<DigestFacts['yours']>> {
    const row: any = await Promise.resolve(this.prisma.checkIn.findFirst({
      where: { participantId, isSetup: false, sessionNumber: { gt: sessionNumber }, status: { in: ['NOT_STARTED', 'IN_PROGRESS'] as any } },
      orderBy: { sessionNumber: 'asc' }, select: { sessionNumber: true, availableFrom: true },
    })).catch(() => null);
    if (!row) return { answered, next: null };
    const opens = row.availableFrom ? new Date(row.availableFrom) : null;
    const zone = (organizationId ? await theOrganisationsZone(this.prisma, organizationId).catch(() => null) : null) ?? THE_PRODUCTS_OWN_ZONE;
    const goesAt = (await heldUntilTheMorning(this.prisma, organizationId).catch(() => null)) ?? theQuietHoursNow();
    if (!opens || opens.getTime() <= goesAt.getTime()) return { answered, next: { number: row.sessionNumber, openNow: true, when: null } };
    const when = theDayIn(opens, zone) === theDayIn(goesAt, zone) ? `today at ${whenItWas(opens, 'hourOfDay', zone)}` : `on ${aDayInWords(theDayIn(opens, zone))}`;
    return { answered, next: { number: row.sessionNumber, openNow: false, when } };
  }

  /** The report as its reader opens it. Found by name: the reports module imports this one. Absent in a test that builds this alone. */
  private async theReports(): Promise<{ get(groundId: string, userId: string): Promise<any> } | undefined> {
    if (!this.moduleRef) return undefined;
    const { ReportsService } = await import('../reports/reports.service');
    const reports: any = (() => { try { return this.moduleRef!.get(ReportsService, { strict: false }); } catch { return null; } })();
    return reports ? { get: (groundId: string, userId: string) => reports.get(groundId, userId) } : undefined;
  }

  /** A latest useful day against today in the organisation's zone, as the morning and the board read it. */
  private async whereTheDayStands(actBy: string, organizationId: string | null): Promise<'past' | 'today' | 'ahead'> {
    const zone = (organizationId ? await theOrganisationsZone(this.prisma, organizationId).catch(() => null) : null) ?? THE_PRODUCTS_OWN_ZONE;
    const today = theDayIn(new Date(), zone);
    return actBy < today ? 'past' : actBy === today ? 'today' : 'ahead';
  }

  private appUrl(): string {
    return this.config.get<string>('resend.frontendUrl') ?? 'http://localhost:5173';
  }

  /**
   * The row, created on first use with a token.
   *
   * Lazily, so somebody who never receives a mail never has a preference row - and the default is
   * opted IN for a round digest they are a party to, which is the thing they signed up for, while
   * the unsubscribe link makes leaving one click and no login.
   */
  async prefsFor(organizationId: string, personExternalId: string) {
    const existing = await this.prisma.emailPreference.findUnique({
      where: { organizationId_personExternalId: { organizationId, personExternalId } },
    });
    if (existing) return existing;
    return this.prisma.emailPreference.create({
      data: {
        organizationId, personExternalId,
        /* Long and random: it is the whole of the authentication on a link that works without
           signing in, so guessing one must not be worth attempting. */
        unsubscribeToken: randomBytes(32).toString('base64url'),
      },
    });
  }

  @OnEvent(GroundworkEvents.ROUND_COMPLETED)
  async onRoundCompleted(e: RoundCompletedEvent) {
    try {
      const ground = await this.prisma.ground.findUnique({
        where: { id: e.groundId },
        select: {
          organizationId: true, label: true, initiatorId: true, scenario: true, peersVisibleToEachOther: true, overWhatsApp: true,
          /* Not somebody who has left, nor somebody held for a seat: nothing is sent to them (run 7). */
          participants: { where: { leftAt: null, awaitingSeat: false }, select: { id: true, userId: true, email: true, partyType: true, managingOnly: true, createdAt: true } },
        },
      });
      if (!ground) return;

      const base: Omit<DigestFacts, 'needsAttention'> = {
        groundLabel: ground.label,
        sessionNumber: e.sessionNumber,
        participantCount: e.waitedOn ?? e.participantCount,
        accountsGiven: e.accountsGiven,
        permalink: `${this.appUrl().replace(/\/$/, '')}/grounds/${e.groundId}`,
      };

      /*
       * ONE MESSAGE, ON THE DOOR THE PERSON USES. Amani, who runs the check-in and has only a WhatsApp number, heard nothing when it closed: this
       * went by email alone (channels month, run 12, R12-7), and then by both. The burden test: the same thing is never told on both channels. It
       * goes on WhatsApp where it can, and by email where it did not go there.
       */
      /*
       * After the write the round's last words started (R8-9): sent on an event, not by the clock, so it may wait, capped. Once for the check-in,
       * before anybody's message, so every person's goes from the same moment (recording 18, F2.6): waited for once a person, in turn, behind a
       * write that never ended, Ngozi's went that night and Hajiya Fatima's a day later.
       */
      await whenTheRiskWriteUnderWayIsDone(e.groundId);
      for (const p of ground.participants) {
        /* The risks on the check-in, from the risk writer's one store (Halden round 3, group 11). Each reader is told only what they may read. */
        const facts = await this.theDigestFor(e.groundId, p.id, base);
        if (!facts) continue;
        const told = (await this.onWhatsApp(ground, p, digestBody(facts))) || (await this.byEmail(ground.organizationId, e.groundId, p, facts));
        /* One held back for the day's one message, or waiting for the lead's morning, told nobody: its risks are the morning's to tell. */
        if (told) await markTheRisksTold(this.prisma, facts.told).catch(() => undefined);
      }
    } catch (err: any) {
      /* Best effort, like every other listener here: a mail failing must never roll back the round
         that closed. */
      this.logger.warn(`Could not send round digest for ${e.groundId}: ${err.message}`);
    }
  }

  /** True when it went. The close message by email, through the one email door, with the person's own wishes and quiet hours. */
  private async byEmail(organizationId: string, groundId: string, p: { id: string; email: string | null }, facts: DigestFacts): Promise<boolean> {
    if (!p.email) return false;
    /*
     * Matched to a Person so preferences and timezone can be found. Somebody unmatchable gets no
     * mail rather than a mail with defaults: sending to an address we cannot tie to a preference
     * is sending to somebody whose opt-out we would not have seen.
     */
    const person = await this.prisma.person.findFirst({
      where: { organizationId, email: p.email },
      select: { externalId: true, timezone: true },
    });
    if (!person) return false;
    const prefs = await this.prefsFor(organizationId, person.externalId);
    const refuse = mayNotSend({ kind: 'round_digest', prefs, timezone: person.timezone, now: new Date() });
    /* Quiet hours are no longer a reason to drop it: sendEmail holds the mail for the morning
       and held-mail.cron.ts sends it. The other reasons still refuse here. */
    if (refuse && refuse !== 'quiet_hours') {
      this.logger.log(`No digest to ${person.externalId} for ${groundId}: ${refuse}.`);
      return false;
    }
    const context: DeliveryContext = { kind: 'OTHER', groundId, participantId: p.id };
    await this.email.sendRoundDigest(p.email, theDigestByEmail(facts), context);
    return !context.outcome || context.outcome === 'sent';
  }

  /**
   * True when it went, or is held for the night. THE SAME WORDS ON WHATSAPP, where the person has a number and the check-in is not kept off the phone, through the one WhatsApp door: STOP,
   * the night, their own "Not now" and WhatsApp being on for the organisation all hold, and outside the 24 hours it goes as the approved
   * groundwork_first_contact, with the organisation's name and these words.
   */
  private async onWhatsApp(ground: { organizationId: string; overWhatsApp?: boolean | null }, p: { userId: string | null; email: string | null }, text: string): Promise<boolean> {
    if (keptOffThePhone(ground)) return false;
    const whatsapp = await this.theWhatsApp();
    if (!whatsapp) return false;
    const entry: any = p.userId
      ? await theirRosterEntry(this.prisma, ground.organizationId, p.userId, { phone: true }).catch(() => null)
      : await this.prisma.person.findFirst({ where: { organizationId: ground.organizationId, email: { equals: p.email ?? '', mode: 'insensitive' }, active: true }, select: { phone: true } }).catch(() => null);
    const user = p.userId ? await this.prisma.user.findUnique({ where: { id: p.userId }, select: { phoneNumber: true } }).catch(() => null) : null;
    const phone = String(entry?.phone ?? user?.phoneNumber ?? '').trim();
    if (!phone) return false;
    const org = await this.prisma.organization.findUnique({ where: { id: ground.organizationId }, select: { name: true } }).catch(() => null);
    const first = TEMPLATES[FIRST_CONTACT].name;
    const went: any = await whatsapp.sendFor(ground.organizationId, phone, text, { kind: ROUND_CLOSED_KIND, params: [theNameAfterAsk(org?.name), text], paramsFor: { [first]: [text] } })
      .catch((err: any) => { this.logger.warn(`The close message could not go on WhatsApp: ${err?.message}`); return null; });
    return !!went?.sent || isHeldForTheNight(went?.error);
  }

  /** The one WhatsApp door. Found by name, as the reports are. Absent in a test that builds this alone. */
  private async theWhatsApp(): Promise<{ sendFor(organizationId: string, phone: string, text: string, context: Record<string, unknown>): Promise<unknown> } | undefined> {
    if (!this.moduleRef) return undefined;
    const { WhatsAppService } = await import('../whatsapp/whatsapp.service');
    try { return this.moduleRef.get(WhatsAppService, { strict: false }) as any; } catch { return undefined; }
  }

  /**
   * WHAT AN ADMIN MAY SET, AND THE ONE THING THEY MAY NOT.
   *
   * §13D.3 says an opt-out is honoured without an admin override. So an integration can set the
   * individual preferences and the quiet hours - useful, because most organisations will want to
   * push their own working hours in - and it CANNOT clear `unsubscribedAt`. Somebody who has said
   * stop has said stop, and only they can undo it from the link they were sent.
   */
  async setPreferences(
    organizationId: string,
    personExternalId: string,
    dto: { roundDigest?: boolean; nudges?: boolean; quietBeforeHour?: number; quietAfterHour?: number },
  ) {
    const p = await this.prefsFor(organizationId, personExternalId);
    for (const [k, v] of [['quietBeforeHour', dto.quietBeforeHour], ['quietAfterHour', dto.quietAfterHour]] as const) {
      if (v !== undefined && (!Number.isInteger(v) || v < 0 || v > 23)) {
        throw new NotFoundException(`${k} must be an hour from 0 to 23.`);
      }
    }
    const updated = await this.prisma.emailPreference.update({
      where: { id: p.id },
      data: {
        ...(dto.roundDigest === undefined ? {} : { roundDigest: dto.roundDigest }),
        ...(dto.nudges === undefined ? {} : { nudges: dto.nudges }),
        ...(dto.quietBeforeHour === undefined ? {} : { quietBeforeHour: dto.quietBeforeHour }),
        ...(dto.quietAfterHour === undefined ? {} : { quietAfterHour: dto.quietAfterHour }),
      },
    });
    const { unsubscribeToken, ...safe } = updated;
    return safe;
  }

  /**
   * The link on every mail, and it works.
   *
   * By token alone and with no session, because somebody who wants to stop hearing from us must not
   * have to remember a password to do it - and a link that fails at that moment is the one that
   * turns into a spam complaint.
   */
  async unsubscribe(token: string) {
    const pref = await this.prisma.emailPreference.findUnique({ where: { unsubscribeToken: token } });
    /* An unknown token is not an error to the person holding it. Somebody trying to make the mail
       stop must never be told their link is broken: the next click is the spam button, and that costs
       every tenant on the domain. Same posture as stop-reminders.controller.ts. */
    if (!pref) return { ok: true, already: true, says: NOT_A_LINK_WE_KNOW };
    if (pref.unsubscribedAt) return { ok: true, already: true };
    await this.prisma.emailPreference.update({
      where: { id: pref.id },
      data: { unsubscribedAt: new Date() },
    });
    return { ok: true, already: false };
  }
}
