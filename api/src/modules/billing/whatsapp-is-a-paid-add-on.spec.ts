import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PlatformAdminGuard } from '../../common/guards/platform-admin.guard';
import { PricingService, EXTRA_SEAT_KIND } from './pricing.service';
import { WhatsAppAddOnService, WHATSAPP_IS_INCLUDED } from './whatsapp-add-on.service';
import { BillingController } from './billing.controller';
import { BillingService } from './billing.service';
import { AdminController } from '../admin/admin.controller';
import { WhatsAppService } from '../whatsapp/whatsapp.service';

/**
 * WHATSAPP IS A PAID ADD-ON, WITH A MONTHLY LIMIT (decision 78, 2 October 2026).
 *
 * Rewritten 24 December 2026 (Hafsah, 10 December 2026: WhatsApp is part of every plan; the add-on, its switch, the $4 per
 * person and the 20-person cap are gone). Each test below now proves the replacement: WhatsApp goes for every organisation,
 * nothing about it reaches Stripe, there is no switch, and the plan's monthly limit is the one thing that holds a message.
 *
 * Baridi Appliances. Grace is its admin; Miriam takes part; Wairimu leads. Ama is one of Groundwork's
 * own staff, a platform admin. Today is 15 October 2026.
 *
 * Read as each reader: the platform admin who sets the prices and limits; Grace, who turns WhatsApp
 * on and reads its price, its use and the trial on Plan and billing; Miriam, who is told why her
 * check-in stays in the app. And as each kind of organisation: in its free trial, after its trial
 * without the add-on, with the add-on, and at the limit.
 */
const NOW = new Date('2026-10-15T10:00:00Z');
const SWITCHED_ON = '2026-09-01T00:00:00Z';

const PLAN_ROWS = () => [
  { plan: 'STARTER', amountCents: 2500, memberCap: 5, whatsappAddOnCents: 2000, whatsappMonthlyLimit: 500, whatsappAddOnStripePriceId: null as string | null, whatsappPersonCents: 400 as number | null, whatsappPersonStripePriceId: null as string | null },
  { plan: 'SMALL_TEAM', amountCents: 9000, memberCap: 20, whatsappAddOnCents: 7200, whatsappMonthlyLimit: 2000, whatsappAddOnStripePriceId: null as string | null, whatsappPersonCents: 400 as number | null, whatsappPersonStripePriceId: null as string | null },
  { plan: 'GROWTH', amountCents: 40000, memberCap: 100, whatsappAddOnCents: 32000, whatsappMonthlyLimit: 10000, whatsappAddOnStripePriceId: null as string | null, whatsappPersonCents: 400 as number | null, whatsappPersonStripePriceId: null as string | null },
  { plan: 'BUSINESS', amountCents: 90000, memberCap: 250, whatsappAddOnCents: 72000, whatsappMonthlyLimit: 25000, whatsappAddOnStripePriceId: null as string | null, whatsappPersonCents: 400 as number | null, whatsappPersonStripePriceId: null as string | null },
  { plan: 'SCALE', amountCents: 165000, memberCap: 500, whatsappAddOnCents: 132000, whatsappMonthlyLimit: 50000, whatsappAddOnStripePriceId: null as string | null, whatsappPersonCents: 400 as number | null, whatsappPersonStripePriceId: null as string | null },
  { plan: 'ENTERPRISE', amountCents: null, memberCap: null, whatsappAddOnCents: null, whatsappMonthlyLimit: null, whatsappAddOnStripePriceId: null as string | null, whatsappPersonCents: null as number | null, whatsappPersonStripePriceId: null as string | null },
];

const IN_ITS_TRIAL = {
  createdAt: new Date('2026-10-01T09:00:00Z'), subscriptionPlan: null, subscriptionStatus: null, subscriptionStripeId: null,
  freeUntil: new Date('2026-11-01T09:00:00Z'), freePlan: 'SMALL_TEAM', freeTrialStartedAt: new Date('2026-10-01T09:00:00Z'),
  whatsappAddOnOn: false, whatsappAddOnItemId: null,
};
const PAYING = {
  createdAt: new Date('2026-09-01T09:00:00Z'), subscriptionPlan: 'SMALL_TEAM', subscriptionStatus: 'active', subscriptionStripeId: 'sub_test_baridi',
  freeUntil: new Date('2026-10-01T09:00:00Z'), freePlan: 'SMALL_TEAM', freeTrialStartedAt: new Date('2026-09-01T09:00:00Z'),
  whatsappAddOnOn: false, whatsappAddOnItemId: null,
};

function world(opts: { trial?: any; org?: any; sent?: number; stripeConfigured?: boolean } = {}) {
  const org: any = { id: 'org-baridi', ...(opts.org ?? PAYING) };
  const plans = PLAN_ROWS();
  const use: any = opts.sent === undefined ? null : { organizationId: 'org-baridi', month: '2026-10', sent: opts.sent, held: 0, adminToldAt: null };
  const uses: any = { row: use };
  const trial = opts.trial ?? { on: true, teamsUnder: 20, months: 1, onSince: SWITCHED_ON };
  const prisma: any = {
    organization: {
      findUnique: jest.fn(async () => ({ ...org })),
      findMany: jest.fn(async () => [{ id: org.id }]),
      update: jest.fn(async (q: any) => { Object.assign(org, q.data); return org; }),
      updateMany: jest.fn(async (q: any) => { if (org.freeTrialStartedAt) return { count: 0 }; Object.assign(org, q.data); return { count: 1 }; }),
    },
    ground: { findFirst: jest.fn(async () => null), findMany: jest.fn(async () => []) },
    pricingPlan: {
      findMany: jest.fn(async () => plans),
      findUnique: jest.fn(async (q: any) => plans.find((p) => p.plan === q.where.plan)),
      update: jest.fn(async (q: any) => { Object.assign(plans.find((p) => p.plan === q.where.plan)!, q.data); return {}; }),
    },
    platformSetting: {
      findUnique: jest.fn(async (q: any) => {
        if (q.where.key === 'pricing.freeTrial') return { value: trial };
        if (q.where.key === 'pricing.freeMemberLimit') return { value: 5 };
        /* The add-on's price, use and limit are hidden at release; this spec proves them, so they are turned on here. */
        if (q.where.key === 'release.planAndBillingNewParts') return { value: { on: true } };
        return null;
      }),
    },
    whatsAppMonthlyUse: {
      findUnique: jest.fn(async () => (uses.row ? { ...uses.row } : null)),
      upsert: jest.fn(async (q: any) => {
        if (!uses.row) uses.row = { ...q.create, sent: q.create.sent ?? 0, held: q.create.held ?? 0, adminToldAt: null };
        else {
          if (q.update.sent) uses.row.sent += 1;
          if (q.update.held) uses.row.held += 1;
        }
        return uses.row;
      }),
      updateMany: jest.fn(async (q: any) => {
        if (uses.row && uses.row.adminToldAt === null && q.where.adminToldAt === null) { uses.row.adminToldAt = q.data.adminToldAt; return { count: 1 }; }
        return { count: 0 };
      }),
    },
    user: { findMany: jest.fn(async () => [{ email: 'grace@baridi.test', firstName: 'Grace' }]), count: jest.fn(async () => 12) },
    /* Fix list item 6: the people who used WhatsApp this month are read from the record of what was sent. */
    whatsAppSend: { findMany: jest.fn(async () => [{ phone: '+254700000001' }, { phone: '254700000001' }, { phone: '+254700000002' }]) },
  };
  const stripeCalls: any[] = [];
  const stripe: any = {
    isConfigured: opts.stripeConfigured ?? true,
    stripe: {
      prices: { create: jest.fn(async (a: any) => { stripeCalls.push(['prices.create', a]); return { id: `price_test_wa_${a.metadata.plan}` }; }) },
      subscriptionItems: {
        create: jest.fn(async (a: any) => { stripeCalls.push(['items.create', a]); return { id: 'si_test_wa' }; }),
        retrieve: jest.fn(async () => ({ price: { id: 'price_test_wa_SMALL_TEAM' } })),
        update: jest.fn(async (id: string, a: any) => { stripeCalls.push(['items.update', id, a]); return {}; }),
        del: jest.fn(async (id: string) => { stripeCalls.push(['items.del', id]); return {}; }),
        createUsageRecord: jest.fn(async (id: string, a: any) => { stripeCalls.push(['usage', id, a]); return {}; }),
      },
    },
  };
  const emails: any[] = [];
  const email: any = { sendBillingChangeNotification: jest.fn(async (to: string, name: string, what: string) => { emails.push({ to, name, what }); }) };
  const pricing = new PricingService(prisma, stripe);
  const addOn = new WhatsAppAddOnService(prisma, pricing, email);
  return { org, plans, uses, prisma, stripe, stripeCalls, emails, pricing, addOn };
}

describe('the prices and limits a fresh database ends with', () => {
  /* Hafsah, 10 December 2026: WhatsApp is part of every plan; the add-on price is no longer read, so the folded migrations are
     checked for what is: each plan's price with WhatsApp in it, the $10 extra seat, and the monthly limit that stays. */
  it('are each plan with $5 a seat for WhatsApp in it, a $10 extra seat and a monthly limit, and none for Enterprise', () => {
    const DIR = join(__dirname, '../../../prisma/migrations');
    const table: Record<string, { cents: number | null; seat: number | null; limit: number | null }> = {};
    const row = (plan: string) => (table[plan] = table[plan] ?? { cents: null, seat: null, limit: null });
    const take = (plan: string, col: string, v: string) => {
      const n = v === 'NULL' ? null : Number(v);
      if (col === 'amount_cents') row(plan).cents = n;
      if (col === 'extra_seat_cents') row(plan).seat = n;
      if (col === 'whatsapp_monthly_limit') row(plan).limit = n;
    };
    for (const dir of readdirSync(DIR).filter((d) => !d.endsWith('.toml')).sort()) {
      let sql: string;
      try { sql = readFileSync(join(DIR, dir, 'migration.sql'), 'utf8'); } catch { continue; }
      sql = sql.replace(/--.*$/gm, '');
      for (const ins of sql.matchAll(/\(\s*'([A-Z_]+)'\s*,\s*(\d+|NULL)\s*(?:,\s*(?:\d+|NULL)\s*)?,\s*CURRENT_TIMESTAMP\s*\)/g)) take(ins[1], 'amount_cents', ins[2]);
      for (const up of sql.matchAll(/UPDATE "pricing_plans" SET ([^;]*?) WHERE ([^;]*);/g)) {
        const plans = [...up[2].matchAll(/"plan" = '(\w+)'/g)].map((m) => m[1]);
        const every = /"plan" <> 'ENTERPRISE'/.test(up[2]) ? ['STARTER', 'SMALL_TEAM', 'GROWTH', 'BUSINESS', 'SCALE'] : [];
        for (const plan of [...plans, ...every]) for (const set of up[1].matchAll(/"(\w+)" = (NULL|\d+)/g)) take(plan, set[1], set[2]);
      }
    }
    expect(table).toMatchObject({
      STARTER: { cents: 5000, seat: 1000, limit: 500 },
      SMALL_TEAM: { cents: 19000, seat: 1000, limit: 2000 },
      GROWTH: { cents: 90000, seat: 1000, limit: 10000 },
      BUSINESS: { cents: 215000, seat: 1000, limit: 25000 },
      SCALE: { cents: 415000, seat: 1000, limit: 50000 },
    });
  });

  it('the free trial row becomes one month and its switch is left alone', () => {
    const sql = readFileSync(join(__dirname, '../../../prisma/migrations/20261002160000_whatsapp_is_a_paid_add_on/migration.sql'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    expect(sql).toMatch(/'pricing\.freeTrial', '\{"on": false, "teamsUnder": 20, "months": 1\}'/);
    expect(sql).toMatch(/ON CONFLICT \("key"\) DO UPDATE SET "value" = jsonb_set\("platform_settings"\."value", '\{months\}', '1'\)/);
  });
});

describe('Ama, a platform admin, sets the limit the way she sets a plan price', () => {
  function admin() {
    const w = world();
    const c = new AdminController({} as any, {} as any, w.pricing, {} as any, {} as any, {} as any, {} as any, {} as any);
    return { c, ...w };
  }

  it('the route is for Groundwork’s own staff only', () => {
    expect(new Reflector().get('__guards__', AdminController)).toContain(PlatformAdminGuard);
  });

  /* Hafsah, 10 December 2026: WhatsApp is part of every plan; there is no WhatsApp price to set, only the limit. */
  it('the limit is kept and changes nothing in Stripe; a WhatsApp price sent anyway is not stored', async () => {
    const { c, plans, stripeCalls } = admin();
    await c.setPricing('GROWTH', { whatsappMonthlyLimit: 12000, ...({ whatsappAddOnCents: 30000, whatsappPersonCents: 900 } as any) });
    const growth: any = plans.find((p) => p.plan === 'GROWTH');
    expect(growth.whatsappMonthlyLimit).toBe(12000);
    expect(growth.whatsappAddOnCents).toBe(32000);
    expect(growth.whatsappPersonCents).toBe(400);
    expect(stripeCalls).toEqual([]);
  });

  it('the plans she reads carry the limit and no WhatsApp price', async () => {
    const { pricing } = admin();
    const small: any = (await pricing.listPlans()).find((p) => p.plan === 'SMALL_TEAM');
    expect(small).toMatchObject({ whatsappMonthlyLimit: 2000 });
    expect(small).not.toHaveProperty('whatsappAddOnCents');
    expect(small).not.toHaveProperty('whatsappPersonCents');
  });

  it('a limit that is not a count is refused with a sentence', async () => {
    const { c } = admin();
    await expect(c.setPricing('GROWTH', { whatsappMonthlyLimit: -1 })).rejects.toThrow(BadRequestException);
    await expect(c.setPricing('GROWTH', { whatsappMonthlyLimit: 1.5 })).rejects.toThrow(/whole number of messages/);
  });
});

/* Hafsah, 10 December 2026: WhatsApp is part of every plan; there is no switch, so there is no route to turn it on or off. */
describe('nobody turns WhatsApp on: the route is gone', () => {
  it('PATCH /billing/whatsapp does not exist, for an admin or anyone else', () => {
    expect((BillingController.prototype as any).turnWhatsApp).toBeUndefined();
    expect((WhatsAppAddOnService.prototype as any).turn).toBeUndefined();
  });
  it('the read route is still served to anybody signed in', () => {
    const guard = new RolesGuard(new Reflector());
    const ctx = (role: string) => ({
      getHandler: () => (BillingController.prototype as any).whatsapp,
      getClass: () => BillingController,
      switchToHttp: () => ({ getRequest: () => ({ user: { id: `u-${role}`, organizationId: 'org-baridi', role } }) }),
    }) as any;
    expect(guard.canActivate(ctx('ADMIN'))).toBe(true);
    expect(guard.canActivate(ctx('MEMBER'))).toBe(true);
  });
});

describe('while the free trial’s switch is off', () => {
  /* Hafsah, 10 December 2026: nothing about WhatsApp is ever charged on its own, switch on or off. */
  it('nothing is held and nothing reaches Stripe', async () => {
    const { addOn, stripeCalls } = world({ trial: { on: false, teamsUnder: 20, months: 1 } });
    expect(await addOn.mayWeSend('org-baridi', NOW)).toEqual({ send: true });
    expect(stripeCalls).toEqual([]);
    const read: any = await addOn.whatTheyRead('org-baridi', true, NOW);
    expect(read.says.included).toBe(WHATSAPP_IS_INCLUDED);
    expect(JSON.stringify(read)).not.toMatch(/charged|\$4/);
  });
});

describe('Baridi in its free trial', () => {
  /* Hafsah, 10 December 2026: the page says WhatsApp is included, the use and the limit; no price, no switch, no free-people cap. */
  it('WhatsApp goes, nothing reaches Stripe, and Grace reads that it is included, the use and the limit', async () => {
    const { addOn, stripeCalls } = world({ org: IN_ITS_TRIAL });
    expect(await addOn.mayWeSend('org-baridi', NOW)).toEqual({ send: true });
    expect(stripeCalls).toEqual([]);
    const read: any = await addOn.whatTheyRead('org-baridi', true, NOW);
    expect(read.says).toEqual({
      included: 'WhatsApp is included in your plan.',
      use: 'Your organisation has sent 0 of its 2,000 WhatsApp messages this month.',
      atTheLimit: 'If your organisation sends all 2,000 messages in a month, nothing more is sent by WhatsApp until the next month begins. Check-ins carry on in the app, and you are told once.',
      reachedTheLimit: null,
      held: null,
    });
  });
});

describe('Baridi after its trial, paying for Small Team, never having touched a switch', () => {
  /* Hafsah, 10 December 2026: an organisation that never turned anything on gets WhatsApp like everyone. */
  it('a WhatsApp message goes, and Miriam is told nothing', async () => {
    const { addOn } = world();
    expect(await addOn.mayWeSend('org-baridi', NOW)).toEqual({ send: true });
    expect(await addOn.whatTheyRead('org-baridi', false, NOW)).toEqual({ sending: true, says: null });
  });

  it('Miriam is served nothing about the price, the use or the limit', async () => {
    const { addOn } = world({ sent: 120 });
    const read = await addOn.whatTheyRead('org-baridi', false, NOW);
    expect(JSON.stringify(read)).not.toMatch(/\$72|2,000|120|7200|price|limit/);
  });

  it('Grace reads that it is included, with no price and nothing to switch on', async () => {
    const { addOn } = world();
    const read: any = await addOn.whatTheyRead('org-baridi', true, NOW);
    expect(read.says.included).toBe('WhatsApp is included in your plan.');
    expect(read).not.toHaveProperty('on');
    expect(read).not.toHaveProperty('price');
    expect(read.says.held).toBeNull();
    expect(JSON.stringify(read)).not.toMatch(/turned on|switch|\$4|per person/);
  });

  it('the WhatsApp service sends it, and nothing is held', async () => {
    const { addOn, prisma, uses } = world({ sent: 0 });
    const sends: any[] = [];
    prisma.whatsAppSend = { create: jest.fn(async (q: any) => { sends.push(q.data); return {}; }), findMany: jest.fn(async () => []), findFirst: jest.fn(async () => null), count: jest.fn(async () => 0) };
    prisma.notification = { create: jest.fn(async () => ({})) };
    prisma.person = { findFirst: jest.fn(async () => ({ whatsappStoppedAt: null, whatsappLastInboundAt: new Date(NOW.getTime() - 3_600_000) })), findMany: jest.fn(async () => []) };
    prisma.whatsAppConnection = { findUnique: jest.fn(async () => ({ id: 'c1', enabled: true, phoneNumberId: '123456', accessToken: 'test-token', appSecret: 'test-secret', verifyToken: 'v', webhookVerifiedAt: new Date('2026-10-01') })) };
    const wa = new WhatsAppService({ get: () => undefined } as any, prisma, addOn);
    const may = await (wa as any).heldFor?.('org-baridi', '+254700000001', { checkInId: 'ci-1', kind: 'checkin-open' });
    expect(may ?? null).toBeNull();
    expect(sends.filter((s) => String(s.kind ?? '').endsWith(':held'))).toEqual([]);
    expect(uses.row.held).toBe(0);
  });
});

/* Hafsah, 10 December 2026: WhatsApp is in the plan's price, so no WhatsApp line is ever made on Stripe, metered or flat. */
describe('no WhatsApp line is ever made on Stripe', () => {
  it('the service has nothing that writes to Stripe', () => {
    for (const gone of ['syncTheStripeLine', 'syncEveryLine', 'hourly', 'nightly', 'turn']) expect((WhatsAppAddOnService.prototype as any)[gone]).toBeUndefined();
    expect((PricingService.prototype as any).getOrCreateWhatsAppPersonPrice).toBeUndefined();
    expect((PricingService.prototype as any).getOrCreateWhatsAppAddOnPrice).toBeUndefined();
  });

  it('never more than the plan line and the extra seats line', async () => {
    const { addOn, stripeCalls } = world({ org: { ...PAYING, whatsappAddOnOn: true }, sent: 10 });
    await addOn.standing('org-baridi', NOW);
    await addOn.whatTheyRead('org-baridi', true, NOW);
    expect(stripeCalls).toEqual([]);
  });
});

describe('an organisation that was paying the old flat WhatsApp line', () => {
  /* Hafsah, 10 December 2026: nobody pays today, and the flat line is no longer kept or read; it has WhatsApp like everyone. */
  it('has WhatsApp like everyone, and nothing reaches Stripe', async () => {
    const { addOn, stripeCalls } = world({ org: { ...PAYING, whatsappAddOnOn: true, whatsappFlatAddOnKept: true, whatsappAddOnItemId: 'si_test_wa' } });
    expect(await addOn.mayWeSend('org-baridi', NOW)).toEqual({ send: true });
    expect(stripeCalls).toEqual([]);
  });

  it('with no Stripe key, nothing reaches Stripe', async () => {
    const { addOn, stripeCalls } = world({ stripeConfigured: false });
    await addOn.whatTheyRead('org-baridi', true, NOW);
    expect(stripeCalls).toEqual([]);
  });

  it('messages go, and each one counts towards the month', async () => {
    const { addOn, uses } = world({ sent: 10 });
    expect(await addOn.mayWeSend('org-baridi', NOW)).toEqual({ send: true });
    await addOn.countSent('org-baridi', NOW);
    expect(uses.row.sent).toBe(11);
  });

  it('a plan change moves the plan’s own line, never the extra seats’', async () => {
    const { org, prisma, stripe } = world({ org: PAYING });
    const updates: any[] = [];
    stripe.ensureCustomer = jest.fn();
    stripe.stripe.subscriptions = {
      retrieve: jest.fn(async () => ({ items: { data: [{ id: 'si_test_seats', price: { metadata: { kind: EXTRA_SEAT_KIND } } }, { id: 'si_test_plan', price: { metadata: { plan: 'SMALL_TEAM' } } }] } })),
      update: jest.fn(async (_id: string, a: any) => { updates.push(a); return { current_period_end: null }; }),
    };
    const pricing: any = { getOrCreateStripePrice: async () => 'price_test_growth' };
    const billing = new BillingService(prisma, stripe, pricing, {} as any, { sendBillingChangeNotification: async () => undefined } as any, {} as any);
    (billing as any).syncTheSeatLine = jest.fn(async () => 'unchanged');
    prisma.organization.findUnique = jest.fn(async () => ({ ...org, id: 'org-baridi' }));
    await billing.changeSubscriptionPlan('org-baridi', 'GROWTH' as any);
    expect(updates[0].items).toEqual([{ id: 'si_test_plan', price: 'price_test_growth' }]);
  });
});

describe('Baridi at its monthly limit', () => {
  it('nothing more is sent, Miriam reads why and when it starts again, and Grace is told once', async () => {
    const { addOn, emails } = world({ sent: 2000 });
    const may = await addOn.mayWeSend('org-baridi', NOW);
    expect(may).toEqual({
      send: false,
      why: 'at the limit',
      saying: 'Your organisation has used all its WhatsApp messages for this month, so this check-in stays in the app. WhatsApp starts again on 1 November 2026.',
    });
    await addOn.countHeld('org-baridi', NOW);
    await addOn.countHeld('org-baridi', NOW);
    expect(emails).toEqual([{
      to: 'grace@baridi.test',
      name: 'Grace',
      what: 'Your organisation has used all 2,000 of its WhatsApp messages for October. Nothing more is sent by WhatsApp until 1 November 2026. Check-ins carry on in the app, so nobody misses one.',
    }]);
    const grace: any = await addOn.whatTheyRead('org-baridi', true, NOW);
    expect(grace.says.use).toBe('Your organisation has sent 2,000 of its 2,000 WhatsApp messages this month.');
    expect(grace.says.reachedTheLimit).toMatch(/^Your organisation has used all 2,000 of its WhatsApp messages for October\./);
    expect(await addOn.whatTheyRead('org-baridi', false, NOW)).toEqual({ sending: false, says: may.send ? null : may.saying });
  });

  it('a new month starts again from nothing', async () => {
    const { addOn } = world({ sent: 2000 });
    (addOn as any).prisma.whatsAppMonthlyUse.findUnique = jest.fn(async (q: any) => (q.where.organizationId_month.month === '2026-11' ? null : { sent: 2000 }));
    expect(await addOn.mayWeSend('org-baridi', new Date('2026-11-01T00:00:01Z'))).toEqual({ send: true });
  });
});

/* Rewritten 23 November 2026: there is no old free plan to keep (Hafsah, 22 November). An organisation made before the switch,
   with nothing covering it, is given the free trial once, and its WhatsApp goes with the trial, with nothing charged. */
describe('an organisation made before the switch, with nothing covering it', () => {
  it('is given the free trial once, and keeps WhatsApp, under the trial plan’s limit', async () => {
    const before = {
      createdAt: new Date('2026-08-01T09:00:00Z'), subscriptionPlan: null, subscriptionStatus: null, subscriptionStripeId: null,
      freeUntil: null, freePlan: null, freeTrialStartedAt: null, whatsappAddOnOn: false, whatsappAddOnItemId: null,
    };
    const { addOn } = world({ org: before, sent: 3 });
    expect(await addOn.mayWeSend('org-baridi', NOW)).toEqual({ send: true });
    const s = await addOn.standing('org-baridi', NOW);
    expect(s.plan).toBe('SMALL_TEAM');
    expect(s.limit).toBe(2000);
    const read: any = await addOn.whatTheyRead('org-baridi', true, NOW);
    expect(JSON.stringify(read)).not.toMatch(/free plan/);
  });
});

describe('a lead or a person in a check-in, in a free trial (screens gap, 5 October)', () => {
  /* Hafsah, 10 December 2026: "has not turned on WhatsApp" can no longer be true, so nobody reads it. */
  it('Wairimu and Miriam are told nothing, because WhatsApp is on for everyone', async () => {
    const { addOn } = world({ org: IN_ITS_TRIAL });
    expect(await addOn.whatTheyRead('org-baridi', false, NOW)).toEqual({ sending: true, says: null });
  });

  it('an old add-on flag set to on changes nothing they read', async () => {
    const { addOn } = world({ org: { ...IN_ITS_TRIAL, whatsappAddOnOn: true } });
    expect(await addOn.whatTheyRead('org-baridi', false, NOW)).toEqual({ sending: true, says: null });
  });
});
