/**
 * MAKE EVERY STORED WEEKLY REPORT AGAIN, AND READ EVERY REVIEW'S RECORD AGAIN (20-day run, fix round 3, D1: D-17-R1-01, D-16-04, D-16-R1-01).
 *
 * A weekly report is built when something new comes in, and a review's record is read when the review starts. Opening either never
 * rebuilds it. So a row stored before a fix keeps the old code's lines: Lilian's week still said "You checked in this week, and nothing
 * you said is on the record yet." about a check-in she only manages, and Collins's review still said the record held nothing of his work
 * while his check-in was finished. This makes each of them again with the code as it is now, through the product's own builders.
 *
 *  - Each weekly_reports row is built again by TheWeeklyReportService.build for its own week. A week the builder now finds nothing in
 *    has no report, so its old row is removed rather than left saying something untrue.
 *  - Each performance review's record is read again by theRecordForAReview, over the review's own period: from its first day to the
 *    day it was decided, or to today while it is still open. What Groundwork noticed is written where it was never written. A person's
 *    corrections are kept: they sit in their own rows beside the lines.
 *
 * Without --yes it only says what it would do. Nothing is sent: every email and WhatsApp message is held.
 *
 *   cd api && DATABASE_URL=postgresql://$(whoami)@localhost:5432/gw_sweep_twentyday?schema=public npx ts-node -P tsconfig.json --transpile-only scripts/rebuild-stored-weekly-reports-and-reviews.ts
 *   ... --yes        (does it)
 *
 * On a test bed (a database with a bed_clock row) it runs at the bed's own time, so "this week" and "today" are the bed's, and the
 * bed's clock is not moved.
 */
import { execFileSync, spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

const API = path.resolve(__dirname, '..');

/* The bed's clock, where there is one: start again under it, at the bed's own time. */
if (!process.env.REBUILD_STORED_CHILD) {
  const url = (process.env.DATABASE_URL ?? '').replace(/\?.*$/, '');
  if (!url) { console.error('Set DATABASE_URL to the database to rebuild.'); process.exit(2); }
  let offset: string | null = null;
  try { offset = execFileSync('psql', [url, '-Atc', 'select offset_ms from bed_clock where id = 1'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || null; } catch { offset = null; }
  const preload = offset !== null ? (() => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rebuild-stored-')), 'clock');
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
  const src = (p: string) => require(path.join(API, 'src', p));
  /* Nothing leaves this computer while it runs. */
  src('modules/email/email.service').EmailService.prototype.throughTheDoor = async () => 'held';
  src('modules/whatsapp/whatsapp.service').WhatsAppService.prototype.sendOn = async () => ({ sent: true, status: 'held' });
  const { NestFactory } = require(require.resolve('@nestjs/core', { paths: [API] }));
  const app = await NestFactory.createApplicationContext(src('app.module').AppModule, { logger: ['error', 'warn'] });
  try {
    const db = app.get(src('modules/prisma/prisma.service').PrismaService);
    const weekly = app.get(src('modules/reports/the-weekly-report.service').TheWeeklyReportService);
    const { theRecordForAReview } = src('modules/suites/the-record-read-for-a-review');
    const { whatGroundworkNoticed } = src('modules/suites/the-review-noticed-from-the-record');
    const { withTheirSignIns } = src('modules/suites/a-roster-entry-and-its-sign-in');
    const now = new Date();

    /* THE WEEKLY REPORTS. Built for the Thursday of the week each row is kept for, which is inside that week in every time zone. */
    const weeks: { id: string; groundId: string; weekStart: string; ground: { label: string | null } | null }[] = await db.weeklyReport.findMany({
      select: { id: true, groundId: true, weekStart: true, ground: { select: { label: true } } }, orderBy: [{ groundId: 'asc' }, { weekStart: 'asc' }],
    });
    console.log(`${weeks.length} weekly reports are stored.`);
    let built = 0, removed = 0;
    for (const w of weeks) {
      const name = `${w.ground?.label ?? w.groundId}, the week of ${w.weekStart}`;
      if (!yes) { console.log(`Would make again: ${name}.`); continue; }
      const moment = new Date(`${w.weekStart}T12:00:00Z`);
      moment.setUTCDate(moment.getUTCDate() + 3);
      const row: any = await weekly.build(w.groundId, moment).catch((err: any) => { console.warn(`${name}: ${err?.message ?? err}`); return undefined; });
      if (row === undefined) continue;
      if (row === null) {
        await db.weeklyReport.delete({ where: { id: w.id } }).catch(() => undefined);
        removed += 1;
        console.log(`${name}: nothing came in that week, so its old report is removed.`);
        continue;
      }
      built += 1;
      console.log(`${name}: made again.`);
    }

    /* THE REVIEWS' RECORDS. */
    const reviews: any[] = await db.performanceReview.findMany({
      select: { id: true, organizationId: true, personExternalId: true, startedAt: true, recordFrom: true, decidedAt: true, noticed: true },
      orderBy: { startedAt: 'asc' },
    });
    console.log(`${reviews.length} performance reviews are stored.`);
    let reread = 0;
    for (const r of reviews) {
      const from = new Date(r.recordFrom ?? r.startedAt);
      const until = r.decidedAt ? new Date(r.decidedAt) : now;
      const name = `The review ${r.id.slice(0, 8)} (${r.personExternalId}), ${from.toISOString().slice(0, 10)} to ${until.toISOString().slice(0, 10)}`;
      if (!yes) { console.log(`Would read the record again: ${name}.`); continue; }
      const roster = await db.person.findMany({
        where: { organizationId: r.organizationId, externalId: r.personExternalId },
        select: { externalId: true, linkedUserId: true, email: true, displayName: true, givenName: true, familyName: true, department: true, managerExternalId: true },
      });
      const person = (await withTheirSignIns(db, r.organizationId, roster))[0];
      if (!person) { console.log(`${name}: the person is not on the roster, so it is left as it is.`); continue; }
      const recordRead = await theRecordForAReview(db, { organizationId: r.organizationId, personUserId: person.userId, personExternalId: person.externalId, from, until })
        .catch((err: any) => { console.warn(`${name}: ${err?.message ?? err}`); return null; });
      /* A read that failed is never kept as an empty record (D-16-R1-01). */
      if (!recordRead) continue;
      const noticedNow = Array.isArray(r.noticed) && r.noticed.length ? null : await whatGroundworkNoticed(db, r.organizationId, person.userId).catch(() => null);
      await db.performanceReview.update({
        where: { id: r.id },
        data: { recordRead, recordReadAt: now, ...(noticedNow?.length ? { noticed: noticedNow } : {}) },
      });
      reread += 1;
      console.log(`${name}: ${recordRead.length} line${recordRead.length === 1 ? '' : 's'} read from the record${noticedNow?.length ? ', and what Groundwork noticed written' : ''}.`);
    }

    console.log(yes
      ? `Done. ${built} weekly reports made again, ${removed} removed, and ${reread} reviews read again.`
      : 'Nothing was changed. Run it again with --yes to do it.');
  } finally {
    await app.close();
  }
}

main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
