/**
 * RE-MAKE THE MEMORY BOOKS NOW (20-day run, day 02, D-355M). Books written before the fix that says each thing once in a person's book
 * (374a43332) stay doubled until they are built again, and opening a book never rebuilds it. The weekly rebuild (MemoryCron) re-makes every
 * book; this runs the same rebuild now, through the one writer, which writes a new version only where the book comes out different.
 * Says what it would do without --yes.
 *
 *   DATABASE_URL=... npx ts-node -P tsconfig.json --transpile-only scripts/remake-the-memory-books.ts                       (counts only)
 *   DATABASE_URL=... npx ts-node -P tsconfig.json --transpile-only scripts/remake-the-memory-books.ts --yes                 (every organisation)
 *   ... --organisation <organisation id> --yes                                                                               (one organisation)
 */
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/modules/prisma/prisma.service';
import { MemoryWriter } from '../src/modules/memory/the-memory-writer';

async function main() {
  const yes = process.argv.includes('--yes');
  const only = process.argv.includes('--organisation') ? process.argv[process.argv.indexOf('--organisation') + 1] : null;
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  try {
    const prisma = app.get(PrismaService) as any;
    const writer = app.get(MemoryWriter);
    const orgs: { id: string; name: string | null }[] = await prisma.organization.findMany({ where: only ? { id: only } : {}, select: { id: true, name: true } });
    console.log(`${orgs.length} organisation(s) to re-make the books of.`);
    for (const o of orgs) {
      if (!yes) { console.log(`Would re-make the books of ${o.name ?? o.id}.`); continue; }
      const t = await writer.rebuildOrganisation(o.id);
      console.log(`${o.name ?? o.id}: ${t.written} book(s) written again, ${t.unchanged} unchanged, ${t.refused} refused.`);
    }
  } finally {
    await app.close();
  }
}

if (require.main === module) void main();
