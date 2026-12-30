import { Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { SubscriptionPlan, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import { PricingService } from './pricing.service';
import { whatCoversThem, isPaused } from '../../common/subscription';
import { TheFreeTrialService } from './the-free-trial.service';
import { theGraceInForce } from './the-trial-grace';
import { whenItWas } from '../../common/a-date-reads-the-same-everywhere';

/**
 * WHATSAPP IS PART OF EVERY PLAN (Hafsah, 10 December 2026; docs/whatsapp-built-in-plan.md). It replaces decision 78 (a paid
 * add-on), the 15 October price per person and the 25 November cap of 20 people in the free month.
 *
 * Every organisation has WhatsApp wherever the platform has it on, in its free month and on any plan. Its price is in the
 * plan's price, so there is no switch, no second Stripe line and nothing to turn on. A paused organisation is stopped by the
 * pause itself (whatsapp.service.ts), the same as in the app.
 *
 * THE LIMIT is the one thing left here. Every organisation has its plan's monthly limit (`whatsappMonthlyLimit`, edited at
 * Admin, System, Pricing), counted per calendar month (UTC). At the limit nothing more goes by WhatsApp that month, check-ins
 * carry on in the app, the person reads why, and the organisation's admins are told once. It is what keeps Meta's charges
 * inside what a plan costs.
 */

export const WHATSAPP_IS_INCLUDED = 'WhatsApp is included in your plan.';

export type WhyHeld = 'at the limit';

/** The calendar month a message counts towards, in UTC, as "2026-10". */
export function monthOf(now: Date): string {
  return now.toISOString().slice(0, 7);
}

/** The first day of the next calendar month, in UTC: when WhatsApp starts again after the limit. */
export function theNextMonthStarts(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
}

/** "1 November 2026", by the UTC calendar the monthly count keeps. */
export function aDay(d: Date): string {
  return whenItWas(d, 'full', 'UTC');
}

function aMonthName(d: Date): string {
  return whenItWas(d, 'month', 'UTC');
}

function aNumber(n: number): string {
  return n.toLocaleString('en-US');
}

/** What a person reads when a message to them was not sent by WhatsApp: only ever because of the month's limit. */
export function whatThePersonReads(now: Date): string {
  return `Your organisation has used all its WhatsApp messages for this month, so this check-in stays in the app. WhatsApp starts again on ${aDay(theNextMonthStarts(now))}.`;
}

/** What the organisation's admins are told, once, when the month's limit is reached. */
export function whatTheAdminIsToldAtTheLimit(limit: number, now: Date): string {
  return `Your organisation has used all ${aNumber(limit)} of its WhatsApp messages for ${aMonthName(now)}. Nothing more is sent by WhatsApp until ${aDay(theNextMonthStarts(now))}. Check-ins carry on in the app, so nobody misses one.`;
}

/** The same, as its email says it. */
export function theLimitByEmail(limit: number, now: Date): { headline: string; lines: string[] } {
  return {
    headline: `You’ve used all ${aNumber(limit)} WhatsApp messages for ${aMonthName(now)}`,
    lines: [`Nothing more goes by WhatsApp until ${aDay(theNextMonthStarts(now))}. Check-ins carry on in the app, so nobody misses one.`],
  };
}

export interface WhatsAppStanding {
  /** The plan whose limit applies to this organisation now, or null if none does. */
  plan: SubscriptionPlan | null;
  limit: number | null;
  month: string;
  sent: number;
  sending: boolean;
  heldBecause: WhyHeld | null;
}

const ORG_FIELDS = {
  id: true, createdAt: true, subscriptionPlan: true, subscriptionStatus: true, subscriptionStripeId: true, subscriptionPeriodEnd: true,
  freeUntil: true, freePlan: true, freeTrialStartedAt: true, freeMonthOfReleaseAt: true, careFeeStatus: true,
} as const;

@Injectable()
export class WhatsAppAddOnService {
  private readonly logger = new Logger(WhatsAppAddOnService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly pricing: PricingService,
    @Optional() private readonly mailer?: EmailService,
  ) {}

  /** Where this organisation stands against its month's limit. Throws only for an organisation that does not exist. */
  async standing(organizationId: string, now: Date = new Date()): Promise<WhatsAppStanding> {
    let org = await this.prisma.organization.findUnique({ where: { id: organizationId }, select: ORG_FIELDS });
    if (!org) throw new NotFoundException('We could not find that organisation, so sign in again and try once more.');
    /* The free trial is granted the first time a team needs cover (22 November 2026), the same grant billing makes, so the
       limit read here is the plan the rest of billing says covers them. */
    const graceNow = await theGraceInForce(this.prisma).catch(() => null);
    if (whatCoversThem(org, now).covers === 'free tier' && !isPaused(org, graceNow)) {
      const got = await new TheFreeTrialService(this.prisma, this.pricing).grantIfItApplies(organizationId, now).catch(() => null);
      if (got?.granted) org = (await this.prisma.organization.findUnique({ where: { id: organizationId }, select: ORG_FIELDS })) ?? org;
    }
    const [trial, plans, use] = await Promise.all([
      this.pricing.getFreeTrial(),
      this.prisma.pricingPlan.findMany(),
      this.prisma.whatsAppMonthlyUse.findUnique({ where: { organizationId_month: { organizationId, month: monthOf(now) } } }),
    ]);
    const cover = whatCoversThem(org, now, graceNow);
    /* What covers them says it, so the day everyone is free until counts here too (11 December 2026). */
    const inAFreeRun = (cover.covers === 'on the house' && !!org.freePlan) || !!cover.afterItsTrial;

    /* The plan whose limit applies: what they pay for, else the free run's plan, else the smallest plan the free trial's size fits. */
    let plan: SubscriptionPlan | null = null;
    if (inAFreeRun) plan = org.freePlan as SubscriptionPlan;
    else if (cover.covers === 'paid') plan = org.subscriptionPlan as SubscriptionPlan;
    else {
      const freeSize = trial.teamsUnder - 1;
      const fits = plans
        .filter((p) => p.amountCents !== null && (p.memberCap === null || p.memberCap >= freeSize))
        .sort((a, b) => (a.amountCents as number) - (b.amountCents as number));
      plan = fits[0]?.plan ?? null;
    }
    const limit = (plan ? plans.find((p) => p.plan === plan)?.whatsappMonthlyLimit : null) ?? null;
    const sent = use?.sent ?? 0;
    const heldBecause: WhyHeld | null = limit !== null && sent >= limit ? 'at the limit' : null;
    return { plan, limit, month: monthOf(now), sent, sending: heldBecause === null, heldBecause };
  }

  /** WHETHER A WHATSAPP MESSAGE FOR THIS ORGANISATION MAY GO. Never throws: if the answer cannot be read, the message goes. */
  async mayWeSend(organizationId: string, now: Date = new Date()): Promise<{ send: true } | { send: false; why: WhyHeld; saying: string }> {
    try {
      const s = await this.standing(organizationId, now);
      if (s.sending) return { send: true };
      return { send: false, why: 'at the limit', saying: whatThePersonReads(now) };
    } catch (err: any) {
      this.logger.warn(`Could not read WhatsApp standing for ${organizationId}, so the message goes: ${err?.message}`);
      return { send: true };
    }
  }

  /** One message went. Counted towards this calendar month. Never throws. */
  async countSent(organizationId: string, now: Date = new Date()): Promise<void> {
    const month = monthOf(now);
    await this.prisma.whatsAppMonthlyUse
      .upsert({
        where: { organizationId_month: { organizationId, month } },
        create: { organizationId, month, sent: 1 },
        update: { sent: { increment: 1 } },
      })
      .catch((err: any) => this.logger.warn(`Could not count a WhatsApp message for ${organizationId}: ${err?.message}`));
  }

  /** One message was held at the limit. The organisation's admins are told, once a month. Never throws. */
  async countHeld(organizationId: string, now: Date = new Date()): Promise<void> {
    const month = monthOf(now);
    try {
      await this.prisma.whatsAppMonthlyUse.upsert({
        where: { organizationId_month: { organizationId, month } },
        create: { organizationId, month, held: 1 },
        update: { held: { increment: 1 } },
      });
      /* Claimed first, so two messages held at once cannot tell them twice. */
      const claimed = await this.prisma.whatsAppMonthlyUse.updateMany({
        where: { organizationId, month, adminToldAt: null },
        data: { adminToldAt: now },
      });
      if (!claimed.count) return;
      const s = await this.standing(organizationId, now);
      await this.tellTheAdmins(organizationId, theLimitByEmail(s.limit ?? s.sent, now));
    } catch (err: any) {
      this.logger.warn(`Could not record a held WhatsApp message for ${organizationId}: ${err?.message}`);
    }
  }

  private async tellTheAdmins(organizationId: string, change: { headline: string; lines: string[] }): Promise<void> {
    if (!this.mailer) return;
    const admins = await this.prisma.user.findMany({
      where: { organizationId, role: UserRole.ADMIN, deletedAt: null },
      select: { email: true, firstName: true },
    });
    for (const a of admins) {
      await this.mailer.sendBillingChangeNotification(a.email, change).catch(() => undefined);
    }
  }

  /**
   * WHAT PLAN AND BILLING SAYS ABOUT WHATSAPP. An admin reads that it is included, this month's use against the limit, and what
   * happens at the limit. Anybody else reads only why their check-ins stay in the app, when the limit is reached.
   */
  async whatTheyRead(organizationId: string, isAdmin: boolean, now: Date = new Date()) {
    const s = await this.standing(organizationId, now);
    const held = s.heldBecause ? whatThePersonReads(now) : null;
    if (!isAdmin) return { sending: s.sending, says: held };
    return {
      sending: s.sending,
      heldBecause: s.heldBecause,
      use: { month: s.month, sent: s.sent, limit: s.limit, startsAgainOn: theNextMonthStarts(now) },
      says: {
        included: WHATSAPP_IS_INCLUDED,
        use: s.limit !== null
          ? `Your organisation has sent ${aNumber(s.sent)} of its ${aNumber(s.limit)} WhatsApp messages this month.`
          : `Your organisation has sent ${aNumber(s.sent)} WhatsApp messages this month.`,
        atTheLimit: s.limit !== null
          ? `If your organisation sends all ${aNumber(s.limit)} messages in a month, nothing more is sent by WhatsApp until the next month begins. Check-ins carry on in the app, and you are told once.`
          : null,
        reachedTheLimit: s.heldBecause && s.limit !== null ? whatTheAdminIsToldAtTheLimit(s.limit, now) : null,
        held,
      },
    };
  }
}
