import { ThreeMonthsOnTheHouseService } from './three-months-on-the-house.service';
import { TheFreeTrialService } from './the-free-trial.service';
import { PricingService } from './pricing.service';
import { BillingService } from './billing.service';

/**
 * A FREE RUN OF ANY KIND IS THE FREE TRIAL (Kestrel, 2 December 2026).
 *
 * Staff gave Kestrel's organisation a free run on Starter. Taking it up wrote the free run and never said the trial had started,
 * so the seat cap read Starter's 5 and her sixth person was refused, and the trial refused itself because "it has a free run of
 * its own". Here the real claim and the real billing gate are asked, one after the other, on the same organisation.
 */
const ROWS = [
  { plan: 'STARTER', amountCents: 2500, memberCap: 5, extraSeatCents: null },
  { plan: 'SMALL_TEAM', amountCents: 5000, memberCap: 20, extraSeatCents: null },
  { plan: 'GROWTH', amountCents: 10000, memberCap: 100, extraSeatCents: null },
];

function kestrelsOrganisation(org: any) {
  const run: any = { id: 'fr-kestrel', email: 'kestrel@pilot.example', months: 1, plan: 'STARTER', claimedAt: null, revokedAt: null };
  const settings: Record<string, any> = { 'pricing.freeTrial': { on: true, teamsUnder: 20, months: 1 } };
  const prisma: any = {
    platformSetting: { findUnique: jest.fn(async ({ where }: any) => (settings[where.key] ? { value: settings[where.key] } : null)) },
    pricingPlan: {
      findMany: jest.fn(async () => ROWS.map((r) => ({ ...r, stripePriceId: null }))),
      findUnique: jest.fn(async ({ where }: any) => ROWS.find((r) => r.plan === where.plan) ?? null),
    },
    freeRun: {
      findUnique: jest.fn(async () => run),
      update: jest.fn(async ({ data }: any) => Object.assign(run, data)),
    },
    organization: {
      findUnique: jest.fn(async () => org),
      update: jest.fn(async ({ data }: any) => Object.assign(org, data)),
      updateMany: jest.fn(async ({ data }: any) => { Object.assign(org, data); return { count: 1 }; }),
    },
    ground: { findFirst: jest.fn(async () => null), findMany: jest.fn(async () => []) },
    $transaction: jest.fn(async (ops: any[]) => Promise.all(ops)),
  };
  const pricing = new PricingService(prisma, {} as any);
  const billing = new BillingService(prisma, {} as any, pricing, {} as any, {} as any, {} as any);
  return { org, prisma, onTheHouse: new ThreeMonthsOnTheHouseService(prisma), trial: new TheFreeTrialService(prisma, pricing), billing };
}

const notPaying = () => ({ subscriptionPlan: null, subscriptionStatus: null, freeUntil: null, freePlan: null, freeTrialStartedAt: null, freeMonthOfReleaseAt: null, careFeeStatus: null });

describe('a free run staff gave is the free trial', () => {
  it('Kestrel, on a staff free run on Starter, has room for 20 people and more, so her sixth person is let in', async () => {
    const { org, onTheHouse, billing } = kestrelsOrganisation(notPaying());
    expect(await onTheHouse.claimFor('kestrel@pilot.example', 'org-kestrel')).not.toBeNull();
    expect(org.freePlan).toBe('STARTER');
    expect(org.freeTrialStartedAt).toBeInstanceOf(Date);

    /* The trial has no seat limit (Hafsah, 25 November 2026): nothing caps it at Starter's 5. */
    expect(await billing.seatsIncludedFor('org-kestrel')).toBeNull();
    (billing as any).seatsTaken = async () => 5;
    expect((await billing.canInviteMember('org-kestrel')).allowed).toBe(true);
    (billing as any).seatsTaken = async () => 20;
    expect((await billing.canInviteMember('org-kestrel')).allowed).toBe(true);
  });

  it('is not given a second trial on top of it', async () => {
    const { onTheHouse, trial } = kestrelsOrganisation(notPaying());
    await onTheHouse.claimFor('kestrel@pilot.example', 'org-kestrel');
    expect(await trial.grantIfItApplies('org-kestrel')).toEqual({ granted: false, why: 'it has had the trial already' });
  });

  it('keeps the day an earlier trial started', async () => {
    const started = new Date('2026-11-20T09:00:00Z');
    const { org, onTheHouse } = kestrelsOrganisation({ ...notPaying(), freeTrialStartedAt: started });
    await onTheHouse.claimFor('kestrel@pilot.example', 'org-kestrel');
    expect(org.freeTrialStartedAt).toBe(started);
  });
});

describe('an organisation that pays for Starter', () => {
  it('keeps Starter\'s 5 people, so the sixth is refused with the plan\'s own sentence', async () => {
    const { billing } = kestrelsOrganisation({ ...notPaying(), subscriptionPlan: 'STARTER', subscriptionStatus: 'active' });
    expect(await billing.seatsIncludedFor('org-payer')).toBe(5);
    (billing as any).seatsTaken = async () => 5;
    const asked = await billing.canInviteMember('org-payer');
    expect(asked.allowed).toBe(false);
    expect(asked.reason).toMatch(/5/);
  });
});
