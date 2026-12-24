import { PricingService } from '../billing/pricing.service';
import { WhatsAppAddOnService, whatThePersonReads } from '../billing/whatsapp-add-on.service';
import { organisationsWhereWhatsAppIsOn } from './only-where-whatsapp-is-turned-on';

/**
 * WHATSAPP REACHES EVERYONE, AND ONLY THE MONTH'S LIMIT HOLDS A MESSAGE (Hafsah, 10 December 2026: WhatsApp is part of every
 * plan; the add-on, its switch, the $4 per person and the 20-person cap are gone).
 *
 * The whole pattern, through the real limit service and the real pricing service on a stand-in database: whatever state an
 * organisation is in, a message goes, until the plan's monthly limit is reached. And the sweeps that write first ask only the
 * platform's switch, for every organisation at once.
 */
const NOW = new Date('2026-10-15T10:00:00Z');

const PLANS = () => [
  { plan: 'STARTER', amountCents: 5000, memberCap: 5, extraSeatCents: 1000, whatsappMonthlyLimit: 500 },
  { plan: 'SMALL_TEAM', amountCents: 19000, memberCap: 20, extraSeatCents: 1000, whatsappMonthlyLimit: 2000 },
  { plan: 'GROWTH', amountCents: 90000, memberCap: 100, extraSeatCents: 1000, whatsappMonthlyLimit: 10000 },
  { plan: 'BUSINESS', amountCents: 215000, memberCap: 250, extraSeatCents: 1000, whatsappMonthlyLimit: 25000 },
  { plan: 'SCALE', amountCents: 415000, memberCap: 500, extraSeatCents: 1000, whatsappMonthlyLimit: 50000 },
  { plan: 'ENTERPRISE', amountCents: null, memberCap: null, extraSeatCents: null, whatsappMonthlyLimit: null },
];

const IN_ITS_FREE_MONTH = {
  createdAt: new Date('2026-10-01T09:00:00Z'), subscriptionPlan: null, subscriptionStatus: null, subscriptionStripeId: null,
  freeUntil: new Date('2026-11-01T09:00:00Z'), freePlan: 'SMALL_TEAM', freeTrialStartedAt: new Date('2026-10-01T09:00:00Z'),
};
const PAYING = {
  createdAt: new Date('2026-08-01T09:00:00Z'), subscriptionPlan: 'SMALL_TEAM', subscriptionStatus: 'active', subscriptionStripeId: 'sub_test_halden',
  subscriptionPeriodEnd: new Date('2026-11-01T09:00:00Z'),
  freeUntil: new Date('2026-09-01T09:00:00Z'), freePlan: 'SMALL_TEAM', freeTrialStartedAt: new Date('2026-08-01T09:00:00Z'),
};

function aWorld(org: Record<string, unknown>, o: { sent?: number; peopleOnWhatsApp?: number } = {}) {
  const phones = Array.from({ length: o.peopleOnWhatsApp ?? 0 }, (_, i) => ({ phone: `+2547001000${String(i).padStart(2, '0')}`, toPhone: `+2547001000${String(i).padStart(2, '0')}` }));
  const plans = PLANS();
  const prisma: any = {
    organization: {
      findUnique: jest.fn(async () => ({ id: 'org-halden', ...org })),
      updateMany: jest.fn(async () => ({ count: 0 })),
      update: jest.fn(async () => ({})),
    },
    ground: { findFirst: jest.fn(async () => null), findMany: jest.fn(async () => []) },
    pricingPlan: { findMany: jest.fn(async () => plans), findUnique: jest.fn(async (q: any) => plans.find((p) => p.plan === q.where.plan)) },
    platformSetting: {
      findUnique: jest.fn(async (q: any) => {
        if (q.where.key === 'pricing.freeTrial') return { value: { on: true, teamsUnder: 20, months: 1, onSince: '2026-09-01T00:00:00Z' } };
        if (q.where.key === 'pricing.freeMemberLimit') return { value: 5 };
        return null;
      }),
    },
    whatsAppMonthlyUse: {
      findUnique: jest.fn(async () => (o.sent === undefined ? null : { organizationId: 'org-halden', month: '2026-10', sent: o.sent, held: 0, adminToldAt: null })),
      upsert: jest.fn(async () => ({})),
      updateMany: jest.fn(async () => ({ count: 0 })),
    },
    /* The people who have used WhatsApp this month: no longer read by anybody, but there in case a count of people came back. */
    whatsAppSend: { findMany: jest.fn(async () => phones), findFirst: jest.fn(async () => null) },
    user: { findMany: jest.fn(async () => []) },
  };
  const svc = new WhatsAppAddOnService(prisma, new PricingService(prisma, {} as any));
  return { svc, prisma };
}

describe('every organisation is sent its WhatsApp messages, whatever state it is in', () => {
  it.each([
    ['in its free month', IN_ITS_FREE_MONTH, {}],
    ['paying', PAYING, {}],
    ['with more than 20 people on WhatsApp in its free month', IN_ITS_FREE_MONTH, { peopleOnWhatsApp: 35, sent: 400 }],
    ['that never touched any switch', { ...PAYING, whatsappAddOnOn: undefined, whatsappFreeUntil: undefined }, {}],
    ['with the old add-on off and its free WhatsApp month long over', { ...PAYING, whatsappAddOnOn: false, whatsappFreeUntil: new Date('2026-09-01T00:00:00Z') }, {}],
  ])('%s', async (_state, org, o) => {
    const { svc } = aWorld(org, o);
    expect(await svc.mayWeSend('org-halden', NOW)).toEqual({ send: true });
    const s = await svc.standing('org-halden', NOW);
    expect(s).toMatchObject({ plan: 'SMALL_TEAM', limit: 2000, sending: true, heldBecause: null });
  });
});

describe('the plan\'s monthly limit is the one thing that holds a message', () => {
  it('one under the limit, it goes', async () => {
    const { svc } = aWorld(PAYING, { sent: 1999 });
    expect(await svc.mayWeSend('org-halden', NOW)).toEqual({ send: true });
  });
  it('at the limit, it is held, and the person reads why and when WhatsApp starts again', async () => {
    for (const org of [PAYING, IN_ITS_FREE_MONTH]) {
      const { svc } = aWorld(org, { sent: 2000 });
      const said = await svc.mayWeSend('org-halden', NOW);
      expect(said).toEqual({ send: false, why: 'at the limit', saying: whatThePersonReads(NOW) });
      expect(whatThePersonReads(NOW)).toBe('Your organisation has used all its WhatsApp messages for this month, so this check-in stays in the app. WhatsApp starts again on 1 November 2026.');
    }
  });
  it('the sentence names no price, no add-on and nothing to turn on', () => {
    expect(whatThePersonReads(NOW)).not.toMatch(/\$|turn|add-on|per person/i);
  });
});

describe('the sweeps that write first ask only the platform\'s switch', () => {
  it('every organisation asked about has WhatsApp on while the platform switch is on', async () => {
    const ids = ['org-halden', 'org-never-touched', 'org-old-add-on-off'];
    expect([...(await organisationsWhereWhatsAppIsOn({ isEnabled: async () => true }, ids))]).toEqual(ids);
  });
  it('none has it while the platform switch is off, or when the switch cannot be read', async () => {
    expect((await organisationsWhereWhatsAppIsOn({ isEnabled: async () => false }, ['org-halden', 'org-b'])).size).toBe(0);
    expect((await organisationsWhereWhatsAppIsOn({ isEnabled: async () => { throw new Error('down'); } }, ['org-halden'])).size).toBe(0);
  });
});
