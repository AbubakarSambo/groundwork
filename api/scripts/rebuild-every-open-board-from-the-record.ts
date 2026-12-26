/**
 * MAKE EVERY OPEN CHECK-IN'S STORED BOARD AND REPORT AGAIN FROM THE RECORD (20-day run, fix round 6, G1: D-02-R4-01, D-03-R4-02,
 * D-03-R5-03, and the data step of fix-plan-6).
 *
 * A board's figures, its What needs you and its report are written when something new comes in; opening a board never rebuilds it. So a
 * check-in written before round 6 keeps what the old code wrote: Brian's 5 of 14 read and never landed, Grace's 4,200 of 6,000 nets at 0,
 * and Achieng's "Nothing on the record shows the plug point has been repaired" after she said the socket was replaced. This reads each
 * open check-in again, in the order the product does after a check-in, through the product's own code:
 *
 *  0. the items and deadlines, read again from every finished check-in (BoardListener.onKindOfWorkRead);
 *  1. the figures people said, read off the record onto the targets (BoardListener.readTheNumbersOffTheRecord, latest session);
 *  2. What needs you, the risks on its items, read against today's record (the-risk-writer.ts writeTheRisks);
 *  3. the report, written again from the counts as they are now (ReportsService.synthesize).
 *
 * The weekly reports are made again by rebuild-stored-weekly-reports-and-reviews.ts; run it after this one.
 *
 * Without --yes it only lists what it would read again. Nothing is sent: every email and WhatsApp message is held. On a test bed (a
 * database with a bed_clock row) it runs at the bed's own time, and the bed's clock is not moved.
 *
 *   cd api && DATABASE_URL=postgresql://$(whoami)@localhost:5432/gw_sweep_twentyday?schema=public npx ts-node -P tsconfig.json --transpile-only scripts/rebuild-every-open-board-from-the-record.ts
 *   ... --yes                 (does it)
 *   ... --yes --only <id>     (one check-in)
 */
import { execFileSync, spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

const API = path.resolve(__dirname, '..');

/* The bed's clock, where there is one: start again under it, at the bed's own time (as rebuild-stored-weekly-reports-and-reviews.ts). */
if (!process.env.REBUILD_STORED_CHILD) {
  const url = (process.env.DATABASE_URL ?? '').replace(/\?.*$/, '');
  if (!url) { console.error('Set DATABASE_URL to the database to rebuild.'); process.exit(2); }
  let offset: string | null = null;
  try { offset = execFileSync('psql', [url, '-Atc', 'select offset_ms from bed_clock where id = 1'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || null; } catch { offset = null; }
  const preload = offset !== null ? (() => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rebuild-boards-')), 'clock');
    fs.writeFileSync(file, offset as string);
    return { args: ['-r', './journey/sweep/clock.preload.js'], env: { SWEEP_CLOCK_FILE: file, SWEEP_CLOCK_PORT: String(40000 + Math.floor(Math.random() * 9000)), SWEEP_REAL_SCHEDULER: 'off' } };
  })() : { args: [], env: {} };
  const r = spawnSync(process.execPath, [...preload.args, '-r', 'ts-node/register/transpile-only', __filename, ...process.argv.slice(2)], {
    cwd: API, stdio: 'inherit', env: { ...process.env, ...preload.env, REBUILD_STORED_CHILD: '1', TS_NODE_PROJECT: path.join(API, 'tsconfig.json') },
  });
  process.exit(r.status ?? 1);
}

async function main() {
  const yes = process.argv.includes('--yes');
  const only = (() => { const i = process.argv.indexOf('--only'); return i > 0 ? process.argv[i + 1] : null; })();
  const src = (p: string) => require(path.join(API, 'src', p));
  /* Nothing leaves this computer while it runs. */
  src('modules/email/email.service').EmailService.prototype.throughTheDoor = async () => 'held';
  src('modules/whatsapp/whatsapp.service').WhatsAppService.prototype.sendOn = async () => ({ sent: true, status: 'held' });
  const { NestFactory } = require(require.resolve('@nestjs/core', { paths: [API] }));
  const app = await NestFactory.createApplicationContext(src('app.module').AppModule, { logger: ['error', 'warn'] });
  try {
    const db = app.get(src('modules/prisma/prisma.service').PrismaService);
    const listener: any = app.get(src('modules/board/board.listener').BoardListener);
    const reports = app.get(src('modules/reports/reports.service').ReportsService);
    const { writeTheRisks } = src('modules/board/the-risk-writer');

    const grounds: { id: string; label: string; checkIns: { sessionNumber: number }[] }[] = await db.ground.findMany({
      where: { closedAt: null, ...(only ? { id: only } : {}) },
      select: { id: true, label: true, checkIns: { where: { isSetup: false, OR: [{ completedAt: { not: null } }, { turns: { some: { role: 'PERSON' } } }] }, select: { sessionNumber: true } } },
      orderBy: { createdAt: 'asc' },
    });
    const answered = grounds.filter((g) => g.checkIns.length);
    console.log(`${grounds.length} open check-ins; ${answered.length} have answers on the record.`);
    let done = 0;
    for (const g of answered) {
      const latest = Math.max(...g.checkIns.map((c) => c.sessionNumber));
      const name = `${g.label} (${g.id}), up to session ${latest}`;
      if (!yes) { console.log(`Would read again: ${name}.`); continue; }
      try {
        /* 0. The items and deadlines, read again from every finished check-in by the product's own reader (BoardListener.onKindOfWorkRead),
           so a reader that changed, or a kind read since, reaches the items already on record (fix plan 9, L2: "--only does not read items
           again", D-03-R7-02, D-08-R4-02, D-03-R9-02). */
        await listener.onKindOfWorkRead({ groundId: g.id });
        const fromTheDeals = await listener.theAimsCountedFromTheRecords(g.id);
        await listener.readTheNumbersOffTheRecord({ groundId: g.id, sessionNumber: latest }, fromTheDeals);
        await listener.keepWhatPeopleSaid(g.id, latest);
        const risks = await writeTheRisks({ prisma: db, anthropic: listener.anthropic }, g.id, new Date(), null);
        await reports.synthesize(g.id, latest);
        done += 1;
        console.log(`${name}: figures read, ${risks ?? 0} thing(s) on What needs you, report written again.`);
      } catch (err: any) {
        console.warn(`${name}: ${err?.message ?? err}`);
      }
    }
    console.log(yes ? `Read again: ${done} of ${answered.length}.` : 'Nothing was changed. Add --yes to do it.');
  } finally {
    await app.close();
  }
}

main().then(() => process.exit(0), (err) => { console.error(err); process.exit(1); });
