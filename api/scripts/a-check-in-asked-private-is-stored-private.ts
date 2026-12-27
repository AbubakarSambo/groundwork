/**
 * KEEP PRIVATE EVERY CHECK-IN WHOSE LEAD ASKED FOR THE ANSWERS TO BE KEPT APART (D-10-01, retest 1).
 *
 * The save kept the mode set-up handed it before it read the lead's words, so "R10 Studio break-in" ("I don't want them reading each other's
 * answers") was stored SHARED. New saves read her words first (grounds/the-mode-at-the-save.ts). This reads the stored ones through the same
 * rule: her own set-up words, the brief and what the people were told. Only ever SHARED to PRIVATE, never the other way. Says what it would
 * change without --yes.
 *
 *   DATABASE_URL=... npx ts-node -P tsconfig.json --transpile-only scripts/a-check-in-asked-private-is-stored-private.ts         (says only)
 *   DATABASE_URL=... npx ts-node -P tsconfig.json --transpile-only scripts/a-check-in-asked-private-is-stored-private.ts --yes   (keeps them private)
 */
import { PrismaClient } from '@prisma/client';
import { theLeadAskedForPrivacy } from '../src/modules/grounds/the-mode-at-the-save';

async function main() {
  const yes = process.argv.includes('--yes');
  const prisma = new PrismaClient();
  try {
    const shared = await prisma.ground.findMany({ where: { mode: 'SHARED' }, select: { id: true, label: true, brief: true, toldToParticipants: true } as any });
    const words = new Map(((await (prisma as any).leadSetupWords.findMany({ where: { groundId: { in: shared.map((g: any) => g.id) } }, select: { groundId: true, text: true } })) as any[]).map((w) => [w.groundId, w.text]));
    const asked = shared.filter((g: any) => theLeadAskedForPrivacy(words.get(g.id), g.brief, g.toldToParticipants));
    for (const g of asked as any[]) console.log(`${yes ? 'Private now' : 'Would make private'}: ${g.label} (${g.id})`);
    if (yes && asked.length) await prisma.ground.updateMany({ where: { id: { in: asked.map((g: any) => g.id) }, mode: 'SHARED' }, data: { mode: 'PRIVATE' } });
    console.log(`${asked.length} of ${shared.length} shared check-ins asked to be kept private.`);
  } finally {
    await prisma.$disconnect();
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
