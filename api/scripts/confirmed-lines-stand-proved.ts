/**
 * EVERY LINE CONFIRMED BEFORE confirmTheLine EXISTED STANDS PROVED (20-day run, D-04-R3-01, data). Lines confirmed by who received them
 * before fix round 4 kept the standing "said", so Ask said "backed" and "only his word" in one answer. This passes each such line once
 * through confirmTheLine, the one owner, with the stamp it already has. Says what it would do without --yes.
 *
 *   DATABASE_URL=... npx ts-node -P tsconfig.json --transpile-only scripts/confirmed-lines-stand-proved.ts [--yes]
 */
import { PrismaClient } from '@prisma/client';
import { confirmTheLine } from '../src/modules/conversation/confirmed-by-who-received-it';

async function main() {
  const yes = process.argv.includes('--yes');
  const prisma = new PrismaClient();
  try {
    const lines = await (prisma as any).recordEntry.findMany({
      where: { confirmedAt: { not: null }, confirmedByParticipantId: { not: null }, NOT: { standing: 'proved' } },
      select: { id: true, text: true, confirmedAt: true, confirmedByParticipantId: true },
    });
    for (const l of lines) {
      console.log(`${yes ? 'Proved' : 'Would prove'}: ${String(l.text).slice(0, 100)}`);
      if (yes) await confirmTheLine(prisma, { lineId: l.id, byParticipantId: l.confirmedByParticipantId, on: l.confirmedAt });
    }
    console.log(`${lines.length} confirmed lines ${yes ? 'now stand proved' : 'would stand proved'}.`);
  } finally {
    await prisma.$disconnect();
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
