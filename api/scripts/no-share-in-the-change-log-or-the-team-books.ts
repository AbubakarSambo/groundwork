/**
 * NOBODY'S SHARE IN THE LOG OF TARGET CHANGES OR THE TEAM'S BOOK (20-day run, D-344M and D-383M, release blockers).
 *
 * A team target's name once held each person's share ("The team ships 12 screens by 26 February, split with Aisha taking 8 and Faith
 * taking 4."). The rows were re-named (a-team-targets-name-names-nobody.ts), but the same name lived on in two stored places:
 *   1. the check-in's log of target changes (groundAuditLog.targetChanges, "toName"), which now keeps the name the row was written with;
 *   2. the team's memory book, which held every target and now holds none (the goal rows are their one owner).
 * This puts the stored rows right through the same rules: each logged team name through aTeamTargetsName, and each team book that still
 * holds a target written again by the one memory writer. Says what it would change without --yes.
 *
 *   DATABASE_URL=... npx ts-node -P tsconfig.json --transpile-only scripts/no-share-in-the-change-log-or-the-team-books.ts         (says only)
 *   DATABASE_URL=... npx ts-node -P tsconfig.json --transpile-only scripts/no-share-in-the-change-log-or-the-team-books.ts --yes   (changes them)
 */
import { PrismaClient } from '@prisma/client';
import { aTeamTargetsName, theNamesInTheCheckIn } from '../src/modules/prisma/a-team-target-names-nobody';
import { MemoryWriter } from '../src/modules/memory/the-memory-writer';

async function main() {
  const yes = process.argv.includes('--yes');
  const prisma = new PrismaClient();
  try {
    /* 1. The log of target changes. Only a change to a goal nobody holds (the team's) is re-named; a person's own goal names them. */
    const grounds: any[] = await prisma.ground.findMany({ select: { id: true, label: true, organizationId: true, groundAuditLog: true } });
    let logs = 0;
    for (const g of grounds) {
      const log: any = g.groundAuditLog;
      const rows: any[] = log && typeof log === 'object' && !Array.isArray(log) && Array.isArray(log.targetChanges) ? log.targetChanges : [];
      if (!rows.length) continue;
      const people = await prisma.groundParticipant.findMany({ where: { groundId: g.id }, select: { nameGiven: true, user: { select: { firstName: true, lastName: true } } } });
      const names = theNamesInTheCheckIn(people);
      const owners = new Map((await prisma.groundObjective.findMany({ where: { groundId: g.id }, select: { id: true, ownerParticipantId: true } })).map((o) => [o.id, o.ownerParticipantId]));
      let changed = false;
      const next = rows.map((r) => {
        if (typeof r?.toName !== 'string' || owners.get(r.objectiveId)) return r;
        const now = aTeamTargetsName(r.toName, names);
        if (now === r.toName) return r;
        changed = true;
        console.log(`${yes ? 'Re-named' : 'Would re-name'} the logged "${r.toName}" to "${now}" (${g.label}, ${g.id}).`);
        return { ...r, toName: now };
      });
      if (!changed) continue;
      logs++;
      if (yes) await prisma.ground.update({ where: { id: g.id }, data: { groundAuditLog: { ...log, targetChanges: next } } });
    }
    console.log(`${grounds.length} check-ins read. ${logs} logs of target changes ${yes ? 'were' : 'would be'} changed.`);

    /* 2. The team books whose newest version still holds a target, written again by the one writer (a new version; the old ones stay as history). */
    const books: any[] = await prisma.$queryRawUnsafe(`
      SELECT DISTINCT ON (path) organization_id AS "organizationId", path, version, sections::text LIKE '%r:objective:%' AS "holdsATarget"
      FROM memory_files WHERE kind = 'team' ORDER BY path, version DESC`);
    const stale = books.filter((b) => b.holdsATarget);
    const writer = new MemoryWriter(prisma as any);
    let written = 0;
    for (const b of stale) {
      const groundId = String(b.path).replace(/^team\//, '').replace(/\.md$/, '');
      if (!yes) { console.log(`Would write the team book ${b.path} again (version ${b.version} holds a target).`); continue; }
      const out = await writer.rebuildGround(b.organizationId, groundId);
      written += out.filter((x) => x === 'written').length;
      console.log(`Wrote ${b.path} again: ${out.join(', ')}.`);
    }
    console.log(`${books.length} team books read. ${stale.length} still hold a target${yes ? `; ${written} book(s) written again` : ''}.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
