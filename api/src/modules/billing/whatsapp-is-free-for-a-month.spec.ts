import { readFileSync } from 'fs';
import { join } from 'path';
import { WhatsAppAddOnService } from './whatsapp-add-on.service';
import { organisationsWhereWhatsAppIsOn } from '../whatsapp/only-where-whatsapp-is-turned-on';

/* Comments are taken out before anything is matched, so a sentence in a comment cannot satisfy a check (a-guard-that-a-comment-satisfies-is-not-a-guard). */
const withoutComments = (t: string): string => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');


/**
 * HAFSAH'S DECISION D1, 13 OCTOBER 2026, EVENING: "You don't turn on WhatsApp ... This is turned on automatically but
 * also for only a one month trial like your other trials; you pay for it when you add it on your subscription. This
 * screen is meant to be there."
 *
 * Read as the admin of a paying organisation that never added WhatsApp, and as a person in it: in the free month, and
 * after it. Nothing here is charged; Stripe is not reached.
 *
 * Rewritten 24 December 2026 (Hafsah, 10 December 2026: WhatsApp is part of every plan; the add-on, its switch, the $4 per
 * person and the 20-person cap are gone). The free month no longer decides anything: WhatsApp is on before it, in it and after it.
 */
const NOW = new Date('2026-10-15T10:00:00Z');
const PLANS = [{ plan: 'SMALL_TEAM', amountCents: 9000, memberCap: 20, whatsappAddOnCents: 7200, whatsappMonthlyLimit: 2000, whatsappAddOnStripePriceId: null, whatsappPersonCents: 400 }];
const PAYING = {
  id: 'org-baridi', createdAt: new Date('2026-09-01T09:00:00Z'), subscriptionPlan: 'SMALL_TEAM', subscriptionStatus: 'active', subscriptionStripeId: 'sub_test_baridi',
  freeUntil: new Date('2026-10-01T09:00:00Z'), freePlan: 'SMALL_TEAM', freeTrialStartedAt: new Date('2026-09-01T09:00:00Z'),
  whatsappAddOnOn: false, whatsappAddOnItemId: null,
};
function addOnFor(org: any) {
  const prisma: any = {
    organization: { findUnique: jest.fn(async () => ({ ...org })) },
    pricingPlan: { findMany: jest.fn(async () => PLANS) },
    platformSetting: { findUnique: jest.fn(async (q: any) => (q.where.key === 'pricing.freeTrial' ? { value: { on: true, teamsUnder: 20, months: 1, onSince: '2026-09-01T00:00:00Z' } } : q.where.key === 'pricing.freeMemberLimit' ? { value: 5 } : null)) },
    whatsAppMonthlyUse: { findUnique: jest.fn(async () => null) },
  };
  const pricing: any = { getFreeTrial: async () => ({ on: true, teamsUnder: 20, months: 1, onSince: '2026-09-01T00:00:00Z' }), getFreeMemberLimit: async () => 5 };
  return new WhatsAppAddOnService(prisma, pricing);
}

describe('every organisation has WhatsApp on, in its free month and after it', () => {
  it('in its free month, WhatsApp goes without anybody turning it on', async () => {
    const addOn = addOnFor({ ...PAYING, whatsappFreeUntil: new Date('2026-11-13T00:00:00Z') });
    const s = await addOn.standing('org-baridi', NOW);
    expect(s.sending).toBe(true);
    expect(s.heldBecause).toBeNull();
    expect(await organisationsWhereWhatsAppIsOn({ isEnabled: async () => true }, ['org-baridi'])).toEqual(new Set(['org-baridi']));
  });

  /* Hafsah, 10 December 2026: WhatsApp is in the plan's price, so the free month ending changes nothing and nothing reaches Stripe. */
  it('when the free month ends nothing changes: it still goes, and the service has nothing that writes to Stripe', async () => {
    const org = { ...PAYING, whatsappAddOnOn: true, whatsappFreeUntil: new Date('2026-11-13T00:00:00Z') };
    const addOn = addOnFor(org);
    expect((await addOn.standing('org-baridi', NOW)).sending).toBe(true);
    expect((await addOn.standing('org-baridi', new Date('2026-11-14T10:00:00Z'))).sending).toBe(true);
    expect((addOn as any).syncTheStripeLine).toBeUndefined();
    const read: any = await addOn.whatTheyRead('org-baridi', true, NOW);
    expect(JSON.stringify(read)).not.toMatch(/free month|charged|subscription/);
  });

  it('the admin reads that WhatsApp is included, with nothing about a free month or a switch', async () => {
    const addOn = addOnFor({ ...PAYING, whatsappFreeUntil: new Date('2026-11-13T00:00:00Z') });
    const read: any = await addOn.whatTheyRead('org-baridi', true, NOW);
    expect(read.says.included).toBe('WhatsApp is included in your plan.');
    expect(read.says).not.toHaveProperty('freeMonth');
    expect(read).not.toHaveProperty('on');
    expect(read).not.toHaveProperty('onForTheOrganisation');
  });

  it('a person in it is not told WhatsApp is off', async () => {
    const addOn = addOnFor({ ...PAYING, whatsappFreeUntil: new Date('2026-11-13T00:00:00Z') });
    const read: any = await addOn.whatTheyRead('org-baridi', false, NOW);
    expect(read).toEqual({ sending: true, says: null });
  });

  it('after the month, it is still on without being added to anything, and the admin is told nothing is off', async () => {
    const addOn = addOnFor({ ...PAYING, whatsappFreeUntil: new Date('2026-10-14T00:00:00Z') });
    const s = await addOn.standing('org-baridi', NOW);
    expect(s.sending).toBe(true);
    expect(s.heldBecause).toBeNull();
    const read: any = await addOn.whatTheyRead('org-baridi', true, NOW);
    expect(JSON.stringify(read)).not.toMatch(/off for your organisation|stay in the app/);
  });

  /* The column stays for one release in case of a rollback; nothing reads it any more. */
  it('organisations already here get the month from the day it came in, and new ones from when they are made', () => {
    const sql = withoutComments(readFileSync(join(__dirname, '..', '..', '..', 'prisma', 'migrations', '20261014090000_whatsapp_is_free_for_a_month', 'migration.sql'), 'utf8'));
    expect(sql).toContain(`ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "whatsapp_free_until" TIMESTAMP(3);`);
    expect(sql).toContain(`SET DEFAULT (now() + '1 mon'::interval)`);
    expect(sql).toContain(`UPDATE "organizations" SET "whatsapp_free_until" = now() + '1 mon'::interval WHERE "whatsapp_free_until" IS NULL;`);
  });
});
