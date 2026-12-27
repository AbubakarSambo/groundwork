/**
 * ONE DATE WHATSAPP IS FREE UNTIL, FOR ORGANISATIONS ALREADY HERE (D-18-03, 20-day run). `whatsapp_free_until` was set by the database's
 * own default (a month from its clock), while the free trial ran to `free_until`, so WhatsApp's section said one date and the trial another,
 * and the sending gate, which reads the column, would stop WhatsApp before the free run ended. New trials now write both together
 * (billing/the-free-trial.service.ts). This brings the rows already there into line by the same rule the WhatsApp status reads: where an
 * organisation has a free WhatsApp month on record and its free run ends later, the free run's end is the date. Nothing else changes.
 *
 * Dry run by default; `--apply` writes. Idempotent.
 *   DATABASE_URL=... AS_OF=<the product's now> npx ts-node scripts/whatsapp-free-until-is-the-free-runs.ts [--apply]
 */
import { PrismaClient } from '@prisma/client';
import { whatCoversThem } from '../src/common/subscription';
import { theGraceInForce } from '../src/modules/billing/the-trial-grace';

async function main() {
  const apply = process.argv.includes('--apply');
  const prisma = new PrismaClient();
  const grace = await theGraceInForce(prisma).catch(() => null);
  const now = new Date(process.env.AS_OF ?? Date.now());
  const rows = await prisma.organization.findMany({
    where: { whatsappFreeUntil: { not: null } },
    select: { id: true, name: true, whatsappFreeUntil: true, freeUntil: true, freePlan: true, freeTrialStartedAt: true, freeMonthOfReleaseAt: true, subscriptionPlan: true, subscriptionStatus: true, careFeeStatus: true },
  });
  /* The free run's end as the WhatsApp status reads it (whatsapp-add-on.service.ts): what covers them says, while it is a free run. */
  const ends = (o: (typeof rows)[number]) => {
    const c = whatCoversThem(o as any, now, grace);
    return c.covers === 'on the house' && !!o.freePlan && c.until ? new Date(c.until) : null;
  };
  const behind = rows.filter((o) => { const e = ends(o); return !!e && e.getTime() > o.whatsappFreeUntil!.getTime(); });
  for (const o of behind) {
    const to = ends(o)!;
    console.log(`${apply ? 'moved' : 'would move'} ${o.name} (${o.id}) from ${o.whatsappFreeUntil!.toISOString()} to ${to.toISOString()}`);
    if (apply) await prisma.organization.update({ where: { id: o.id }, data: { whatsappFreeUntil: to } });
  }
  console.log(`${behind.length} of ${rows.length} organisations ${apply ? 'moved' : 'would move'}.`);
  await prisma.$disconnect();
}
main().catch((e) => { console.error(e); process.exit(1); });
