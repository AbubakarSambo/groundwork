import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { WhatsAppAddOnService } from './whatsapp-add-on.service';

/**
 * EVERY TEAM GETS THE FREE MONTH, WHATEVER ITS SIZE, WITH WHATSAPP FREE FOR UP TO 20 PEOPLE (Hafsah, 25 November 2026).
 *
 * Rhea's pilot was held to 5 people and its team got no WhatsApp check-ins. The month is now given to every team, and every
 * organisation already here that is not paying is brought up to it by a migration. During the month WhatsApp is free for
 * the trial's number of people: somebody already on it keeps it, and the next new number is told in plain words that the
 * check-in stays in the app.
 *
 * Rewritten 24 December 2026 (Hafsah, 10 December 2026: WhatsApp is part of every plan; the add-on, its switch, the $4 per
 * person and the 20-person cap are gone). The free month is still given to every team; WhatsApp now has no cap of people in it.
 */
const NOW = new Date('2026-12-01T10:00:00Z');

function rhea(numbersAlreadyOnIt: number) {
  const phones = Array.from({ length: numbersAlreadyOnIt }, (_, i) => ({ phone: `+2547000000${String(i).padStart(2, '0')}` }));
  const prisma: any = { whatsAppSend: { findMany: jest.fn(async () => phones) } };
  const svc = new WhatsAppAddOnService(prisma, {} as any);
  jest.spyOn(svc, 'standing').mockResolvedValue({ sending: true, heldBecause: null, plan: 'SMALL_TEAM', limit: 2000, month: '2026-12', sent: numbersAlreadyOnIt } as any);
  return svc;
}

/* Hafsah, 10 December 2026: WhatsApp is part of every plan; the add-on, its switch, the $4 per person and the 20-person cap are gone. */
describe('WhatsApp in the free month', () => {
  it('the twentieth person gets it', async () => {
    expect(await rhea(19).mayWeSend('org-rhea', NOW)).toEqual({ send: true });
  });

  it('the twenty-first and later people get WhatsApp too', async () => {
    expect(await rhea(20).mayWeSend('org-rhea', NOW)).toEqual({ send: true });
    expect(await rhea(60).mayWeSend('org-rhea', NOW)).toEqual({ send: true });
  });

  it('somebody already on WhatsApp keeps it, however many others there are', async () => {
    expect(await rhea(20).mayWeSend('org-rhea', NOW)).toEqual({ send: true });
  });

  it('a paying organisation has nothing held for it either', async () => {
    expect(await rhea(50).mayWeSend('org-paying', NOW)).toEqual({ send: true });
  });

  it('the sender asks only about the organisation, never about who the number is', () => {
    const src = readFileSync(join(__dirname, '../whatsapp/whatsapp.service.ts'), 'utf8');
    expect(src).toContain('this.addOn.mayWeSend(organizationId)');
    expect(src).toContain('this.addOn.mayWeSend(o.id)');
    expect(src).not.toContain('past the free people');
  });
});

describe('the migration that brings every organisation already here up to the month', () => {
  const dir = join(__dirname, '../../../prisma/migrations');
  const name = readdirSync(dir).find((d) => d.endsWith('_every_organisation_gets_the_free_month_for_any_size'));
  const sql = readFileSync(join(dir, name as string, 'migration.sql'), 'utf8').replace(/--.*$/gm, '');

  it('touches only organisations that are not paying', () => {
    expect(sql).toMatch(/WHERE NOT \(o\."subscription_plan" IS NOT NULL AND o\."subscription_status" = 'active'\)/);
  });

  it('gives at least a month from today, never shortens one, and the same for free WhatsApp', () => {
    expect(sql).toContain(`"free_until" = GREATEST(COALESCE(o."free_until", now()), now() + interval '1 month')`);
    expect(sql).toContain(`"whatsapp_free_until" = GREATEST(COALESCE(o."whatsapp_free_until", now()), now() + interval '1 month')`);
  });

  it('puts them on the cheapest plan that holds 20 people, unless the one they have holds 20 already, and counts it as their trial', () => {
    expect(sql).toMatch(/"member_cap" >= 20\)\s+ORDER BY p\."amount_cents" ASC LIMIT 1/);
    expect(sql).toContain(`"free_trial_started_at" = COALESCE(o."free_trial_started_at", now())`);
  });
});
