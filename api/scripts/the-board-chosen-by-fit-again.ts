/**
 * READ AGAIN, BY FIT, THE BOARD OF EVERY CHECK-IN WHOSE KIND CAME FROM A READ (20-day run, fix round 3: D-08-02, D-09-02, D-02-R1-03, D-11-02,
 * D-12-03).
 *
 * A kind had to be given every time, so a studio's mood check was stored as client delivery, a break-in as distribution operations, and owned,
 * dated targets as an office's open items. And before a sure reading's situation stood, the kind's own situation was stored instead, so a
 * pulse, a handover or a crisis decision became "Build a workplan and budget". New set-ups choose by fit, with the situation's own board as one
 * of the choices (entry/which-situation-this-is.ts). This reads the stored ones again through the same read (GroundsService
 * whatTheReadOfItsBoardSets), from the lead's own words and never the situation stored, which was itself a read (fix round 5). A kind or a
 * board the lead chose is never touched. Says what it would do without --yes; with --yes, writes exactly what it said, where nobody chose
 * it meanwhile. It starts no app, so no timed job runs against the bed while it reads. A check-in given a new kind is named at the end:
 * its finished sessions still need reading for that kind's records (BoardListener.onKindOfWorkRead does it after a read in the API).
 *
 *   DATABASE_URL=... npx ts-node -P tsconfig.json --transpile-only scripts/the-board-chosen-by-fit-again.ts          (says only)
 *   DATABASE_URL=... npx ts-node -P tsconfig.json --transpile-only scripts/the-board-chosen-by-fit-again.ts --yes    (writes it)
 *   ... --label "S2-09 Studio pulse"                                                                                 (one check-in)
 */
import { PrismaClient } from '@prisma/client';
import { ConfigService } from '@nestjs/config';
import { GroundsService } from '../src/modules/grounds/grounds.service';
import { AnthropicService } from '../src/modules/conversation/anthropic.service';

async function main() {
  const yes = process.argv.includes('--yes');
  const only = process.argv.includes('--label') ? process.argv[process.argv.indexOf('--label') + 1] : null;
  const prisma = new PrismaClient();
  try {
    /* Only the read: the model and the database, and nothing that sends, bills or emits. */
    const config = new ConfigService();
    const grounds = new GroundsService(prisma as any, {} as any, {} as any, { emit: () => true } as any, {} as any, config, new AnthropicService(config));
    /* Read, never chosen: a kind the read gave, or none at all. Closed check-ins are left as they ended. */
    const rows = (await (prisma as any).ground.findMany({
      where: { OR: [{ kindOfWorkSetBy: 'read' }, { kindOfWorkSetBy: null }], status: { notIn: ['CLOSED', 'RESOLVED'] }, ...(only ? { label: only } : {}) },
      select: { id: true, label: true, scenario: true, kindOfWork: true, kindOfWorkSetBy: true },
      orderBy: { createdAt: 'asc' },
    })) as { id: string; label: string; scenario: string; kindOfWork: string | null; kindOfWorkSetBy: string | null }[];
    let changes = 0;
    const newKinds: string[] = [];
    for (const g of rows) {
      const sets = await grounds.whatTheReadOfItsBoardSets(g.id).catch(() => null);
      if (!sets) { console.log(`Left as it is: ${g.label} (${g.scenario}, ${g.kindOfWork ?? (g.kindOfWorkSetBy === 'read' ? "the situation's own board" : 'no kind')}).`); continue; }
      const board = sets.kind ?? (sets.ownBoard ? "the situation's own board" : 'no kind');
      const scenario = sets.scenario ?? g.scenario;
      /* A check-in read before, with no kind, holds the situation's own board, so reading it the same way again is no change. */
      const holds = g.kindOfWork ?? (g.kindOfWorkSetBy === 'read' ? "the situation's own board" : 'no kind');
      if (board === holds && scenario === g.scenario && (sets.setBy ?? null) === (g.kindOfWorkSetBy ?? null)) { console.log(`Fits already: ${g.label} (${g.scenario}, ${board}).`); continue; }
      changes++;
      console.log(`${yes ? 'Changed' : 'Would change'}: ${g.label} from ${g.scenario}, ${holds} to ${scenario}, ${board}.`);
      if (!yes) continue;
      const written = await (prisma as any).ground.updateMany({
        where: { id: g.id, OR: [{ kindOfWorkSetBy: null }, { kindOfWorkSetBy: 'read' }] },
        data: { kindOfWork: sets.kind, kindOfWorkSetBy: sets.setBy, ...(sets.scenario ? { scenario: sets.scenario } : {}) },
      });
      if (!written.count) { console.log(`  Not written: somebody chose its board meanwhile.`); continue; }
      if (sets.kind && sets.kind !== sets.had) newKinds.push(`${g.label} (${g.id})`);
    }
    if (newKinds.length) console.log(`Given a new kind, so their finished sessions want reading for its records: ${newKinds.join('; ')}.`);
    console.log(`${rows.length} check-ins read; ${changes} ${yes ? 'changed' : 'would change'}.`);
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) void main().catch((e) => { console.error(e); process.exit(1); });
