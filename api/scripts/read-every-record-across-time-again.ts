/**
 * EVERY PERSON'S RECORD ACROSS TIME, READ AGAIN ONCE (fix round 30, DC: D-02-R28-08).
 *
 * A person's patterns are kept on their newest assessment, and read again only when something of theirs changes. When the rule that reads
 * them changes, a record kept before it is never read again: fix round 29's CB set a claim against another person's line only where the
 * account ties both to one item, yet Neema's board and weekly still said "Somebody else in the check-in says otherwise about two of them",
 * her 7 o'clock call set against Musa's "nothing else open on my side", from her record kept on 22 January before the rule. Read now by the
 * rule, that pairing is not made.
 *
 * This reads every person's record across time again by the rule in this build (theirRecordAcrossTimeReadAgain), and writes only those
 * that read differently. No model is asked. No live users: every row may be read again. A dry run by default:
 *
 *   DATABASE_URL=postgresql://localhost/gw_... npx ts-node -P tsconfig.json --transpile-only scripts/read-every-record-across-time-again.ts
 *   DATABASE_URL=postgresql://localhost/gw_... npx ts-node -P tsconfig.json --transpile-only scripts/read-every-record-across-time-again.ts --write
 */
import { whatThisRunMayDo } from './re-read-existing-check-ins';

async function main() {
  const may = whatThisRunMayDo(process.env.DATABASE_URL ?? '', process.argv.slice(2));
  if (may.refused) { console.log(may.why); process.exit(1); }
  if (may.mustTypeTheHostBack) { console.log('Writing to a hosted database is not done by this script. Nothing was written.'); process.exit(1); }
  const { NestFactory } = await import('@nestjs/core');
  const { AppModule } = await import('../src/app.module');
  const { PrismaService } = await import('../src/modules/prisma/prisma.service');
  const { theirRecordAcrossTimeReadAgain } = await import('../src/modules/conversation/assess-the-conversation');
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  try {
    const prisma = app.get(PrismaService) as any;
    const people: { id: string; groundId: string }[] = await prisma.groundParticipant.findMany({ select: { id: true, groundId: true } });
    let changed = 0;
    for (const p of people) {
      const read = await theirRecordAcrossTimeReadAgain(prisma, p.groundId, p.id, { write: may.writes }).catch((err: any) => { console.log(`- ${p.id}: could not be read (${err?.message ?? err}).`); return { changed: false }; });
      if (read.changed) { changed += 1; console.log(`- ${p.id} in ${p.groundId} reads differently now.`); }
    }
    console.log(`${changed} of ${people.length} records across time read differently now. ${may.writes ? 'They were written.' : 'This was a dry run. Nothing was written. Add --write to write them.'}`);
  } finally {
    await app.close();
  }
}

if (require.main === module) void main();
