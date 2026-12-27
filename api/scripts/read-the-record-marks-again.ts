/**
 * EVERY KEPT CLAIM MARK READ AGAIN BY THE RULE AS IT IS NOW, ONCE (retest 32, D-02-R28-08).
 *
 * Fix round 31 (E) said that "says otherwise" applies only where two lines cannot both be true at once. New reads follow it; an assessment
 * kept before it keeps the mark it was read with, and each person's record across time is read from those marks. So Neema's board and weekly
 * still set her "Mercy runs the drivers' hours" against Mercy's "I don't keep the overtime, Joy has those sheets".
 *
 * This reads each kept claim mark again by the same rule (theMarksReadAgain, one model call for an assessment with marks), keeps the mark it
 * gives, and then reads the record across time again for each person whose marks changed (theirRecordAcrossTimeReadAgain). Nothing else in
 * an assessment is touched. No live users: every row may be read again. A dry run by default, which asks the model and prints what would
 * change, and writes nothing. It refuses a hosted database.
 *
 *   DATABASE_URL=postgresql://localhost/gw_... npx ts-node -P tsconfig.json --transpile-only scripts/read-the-record-marks-again.ts
 *   DATABASE_URL=postgresql://localhost/gw_... npx ts-node -P tsconfig.json --transpile-only scripts/read-the-record-marks-again.ts --write
 *
 * --ground <id> reads only that check-in.
 */
import { whatThisRunMayDo } from './re-read-existing-check-ins';

async function main() {
  const args = process.argv.slice(2);
  const may = whatThisRunMayDo(process.env.DATABASE_URL ?? '', args);
  if (may.refused) { console.log(may.why); process.exit(1); }
  if (may.hosted) { console.log('Reading the marks again on a hosted database is not done by this script. Nothing was read or written.'); process.exit(1); }
  const at = args.indexOf('--ground');
  const only = at >= 0 ? (args[at + 1] ?? null) : null;
  const { NestFactory } = await import('@nestjs/core');
  const { AppModule } = await import('../src/app.module');
  const { PrismaService } = await import('../src/modules/prisma/prisma.service');
  const { AnthropicService } = await import('../src/modules/conversation/anthropic.service');
  const { theAssessmentIn } = await import('../src/modules/conversation/the-assessment');
  const { theMarksReadAgain } = await import('../src/modules/conversation/the-record-marks-read-again');
  const { theirRecordAcrossTimeReadAgain } = await import('../src/modules/conversation/assess-the-conversation');
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  try {
    const prisma = app.get(PrismaService) as any;
    const model = app.get(AnthropicService) as any;
    const rows: any[] = await prisma.checkIn.findMany({
      where: { sessionReport: { not: null }, ...(only ? { groundId: only } : {}) },
      select: { id: true, groundId: true, participantId: true, sessionNumber: true, completedAt: true, sessionReport: true },
      orderBy: { createdAt: 'asc' },
    });
    const people = new Map<string, string>();
    let read = 0;
    let marks = 0;
    for (const row of rows) {
      const stored = theAssessmentIn(row.sessionReport) as any;
      if (!stored || !(stored.claims ?? []).some((c: any) => c?.theRecord)) continue;
      read += 1;
      const saidOn = row.completedAt ? new Date(row.completedAt).toISOString().slice(0, 10) : null;
      const again = await theMarksReadAgain(stored, saidOn, model).catch((err: any) => { console.log(`- ${row.id}: could not be read (${err?.message ?? err}).`); return null; });
      if (!again?.changed.length) continue;
      marks += again.changed.length;
      for (const m of again.changed) console.log(`- check-in ${row.id} (${row.groundId}), ${m.id}: "${m.claim}" against "${m.other}" was "${m.was}", now "${m.now}".`);
      if (may.writes) await prisma.checkIn.update({ where: { id: row.id }, data: { sessionReport: { ...row.sessionReport, claims: again.assessment.claims } } });
      people.set(row.participantId, row.groundId);
    }
    let records = 0;
    if (may.writes) {
      for (const [participantId, groundId] of people) {
        const r = await theirRecordAcrossTimeReadAgain(prisma, groundId, participantId, { write: true }).catch((err: any) => { console.log(`- ${participantId}: their record across time could not be read again (${err?.message ?? err}).`); return { changed: false }; });
        if (r.changed) records += 1;
      }
    }
    console.log(`${marks} mark(s) in ${read} assessment(s) with marks read differently now, for ${people.size} person(s).`);
    console.log(may.writes
      ? `They were written, and ${records} record(s) across time read differently and were written. Build the boards and the weekly reports again so they read them.`
      : 'This was a dry run. Nothing was written. Add --write to write them.');
  } finally {
    await app.close();
  }
}

if (require.main === module) void main();
