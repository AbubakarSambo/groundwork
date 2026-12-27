/**
 * READ EVERY OPEN CHECK-IN'S PERSON RECORDS AGAIN, AND MERGE THE AIMS WRITTEN TWICE (20-day run, fix round 5, F2: D-12-R3-02, D-02-R4-02,
 * D-03-R4-02).
 *
 * A person's record is rebuilt when something new comes in, never on opening a page. So a record stored before `checkInsNotReadYet` still
 * says "It did not name the item, what changed and the day" about Mercy, who did. This rebuilds every person's record in every check-in
 * that is not closed, through the product's own rebuildThePersonsRecords.
 *
 * And the aims. The aim writer now keeps one aim per holder and figure (theAimItIs): "Seal 60 containers" (60) is Hamid's "Containers
 * stuffed and sealed at Kitengela" (60), and Achieng's "overtime under 900 dollars a week" is the team's "Yard overtime a week" (900). The
 * copies written before the fix are merged here, under the same rule and only where that writer wrote them (a row with somebody who set
 * it, from a check-in or a chat; never a row set up at set-up):
 *  - the first aim of that holder and figure is kept, and the copy is removed;
 *  - where the copy was counted later than the aim it copies, its count is the aim's count (Hamid's 47, not the 39 from before);
 *  - what people said against the copy moves to the aim, where they have said nothing against the aim yet;
 *  - a day the copy has and the aim has not is kept on the aim.
 * A progress line kept as an aim with its own figure (Grace's "4,200 of its 6,000 nets") has no other aim to merge into, so it is listed
 * and left for a person to decide.
 *
 * Without --yes it only says what it would do. Nothing is sent: every email and WhatsApp message is held.
 *
 *   cd api && DATABASE_URL=postgresql://$(whoami)@localhost:5432/gw_sweep_twentyday?schema=public npx ts-node -P tsconfig.json --transpile-only scripts/rebuild-person-records-and-merge-aims-said-twice.ts
 *   ... --yes        (does it)
 *
 * On a test bed (a database with a bed_clock row) it runs at the bed's own time, and the bed's clock is not moved.
 */
import { execFileSync, spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

const API = path.resolve(__dirname, '..');

/* The bed's clock, where there is one: start again under it, at the bed's own time. */
if (require.main === module && !process.env.REBUILD_STORED_CHILD) {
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

type AnAimRow = { id: string; name: string; target: number | null; unit: string | null; count: number; prevCount: number; ownerParticipantId: string | null; setByParticipantId: string | null; dueOn: Date | null; createdAt: Date; updatedAt: Date };

/** Each aim the writer would not have written, with the aim it copies: the same holder (or the team), the same figure and the same thing counted. */
export function theAimsWrittenTwice(aims: AnAimRow[], theAimItIs: (aim: { name: string; target: number | null }, held: AnAimRow[]) => AnAimRow | undefined): { copy: AnAimRow; aim: AnAimRow }[] {
  const inOrder = [...aims].sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt));
  const out: { copy: AnAimRow; aim: AnAimRow }[] = [];
  const kept: AnAimRow[] = [];
  for (const a of inOrder) {
    /* Only what the aim writer wrote: a row with somebody who set it, and a figure. */
    const byTheWriter = !!a.setByParticipantId && a.ownerParticipantId != null && a.target != null;
    const same = byTheWriter
      ? theAimItIs(a, kept.filter((k) => k.ownerParticipantId === a.ownerParticipantId)) ?? theAimItIs(a, kept.filter((k) => !k.ownerParticipantId))
      : undefined;
    if (same) { out.push({ copy: a, aim: same }); continue; }
    kept.push(a);
  }
  return out;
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
    const { rebuildThePersonsRecords } = src('modules/board/the-persons-record-store');
    const { theAimItIs } = src('modules/conversation/an-aim-said-twice-is-one-aim');
    const now = new Date();

    const grounds: { id: string; label: string | null }[] = await db.ground.findMany({ where: { status: { not: 'CLOSED' } }, select: { id: true, label: true }, orderBy: { createdAt: 'asc' } });
    console.log(`${grounds.length} check-ins are open.`);
    let merged = 0, rebuilt = 0;
    for (const g of grounds) {
      const name = g.label ?? g.id;

      /* THE AIMS WRITTEN TWICE, first, so the records are read against one aim each. */
      const aims: AnAimRow[] = await db.groundObjective.findMany({
        where: { groundId: g.id },
        select: { id: true, name: true, target: true, unit: true, count: true, prevCount: true, ownerParticipantId: true, setByParticipantId: true, dueOn: true, createdAt: true, updatedAt: true },
      });
      for (const { copy, aim } of theAimsWrittenTwice(aims, theAimItIs)) {
        const takesItsCount = copy.count > 0 && +new Date(copy.updatedAt) > +new Date(aim.updatedAt);
        const says = `${name}: "${copy.name}" (${copy.target}) is "${aim.name}" (${aim.target})${takesItsCount ? `, and its count of ${copy.count} becomes the aim's (was ${aim.count})` : ''}.`;
        if (!yes) { console.log(`Would merge. ${says}`); continue; }
        await db.$transaction(async (tx: any) => {
          const theirs = await tx.groundObjectiveSaid.findMany({ where: { objectiveId: copy.id }, select: { id: true, participantId: true } });
          const already = new Set((await tx.groundObjectiveSaid.findMany({ where: { objectiveId: aim.id }, select: { participantId: true } })).map((s: any) => s.participantId));
          for (const s of theirs) if (!already.has(s.participantId)) await tx.groundObjectiveSaid.update({ where: { id: s.id }, data: { objectiveId: aim.id } });
          await tx.groundObjective.update({
            where: { id: aim.id },
            data: { ...(takesItsCount ? { count: copy.count, prevCount: copy.prevCount } : {}), ...(!aim.dueOn && copy.dueOn ? { dueOn: copy.dueOn } : {}) },
          });
          await tx.groundObjective.delete({ where: { id: copy.id } });
        });
        merged += 1;
        console.log(`Merged. ${says}`);
      }
      /* A progress line kept as an aim: a sentence that reports "N of M" as its name, nothing counted. Listed, never changed here. */
      for (const a of aims.filter((x) => x.setByParticipantId && x.count === 0 && /\b\d[\d,]*\s+of\s+(?:its\s+|the\s+)?\d[\d,]*\b/i.test(x.name))) {
        console.log(`${name}: "${a.name}" (${a.target}, id ${a.id}) reads as progress kept as an aim. Left for a person to decide.`);
      }

      /* THE PERSON RECORDS. */
      if (!yes) { console.log(`Would read the person records again: ${name}.`); continue; }
      const wrote = await rebuildThePersonsRecords(db, g.id, now).catch((err: any) => { console.warn(`${name}: ${err?.message ?? err}`); return 0; });
      rebuilt += wrote;
      if (wrote) console.log(`${name}: ${wrote} person record${wrote === 1 ? '' : 's'} read again.`);
    }

    console.log(yes
      ? `Done. ${merged} aims written twice merged, and ${rebuilt} person records read again.`
      : 'Nothing was changed. Run it again with --yes to do it.');
  } finally {
    await app.close();
  }
}

if (require.main === module) main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
