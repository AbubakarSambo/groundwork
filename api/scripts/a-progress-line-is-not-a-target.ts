/**
 * TWO PROGRESS LINES KEPT AS TARGETS ON S3-03, TAKEN OFF (D-03-R4-02).
 *
 * Grace said "Kizirangfumbi sub-county has handed out 4,200 of its 6,000 nets." and "Buseruka is at 2,900 of 3,500." Before the assessment
 * read a count against a total as how far the work has got (reportsWhatIsDone, 463743057), each line was kept as a target with her sentence
 * as its name, and the board said "Grace Kunihira set this aim. Grace Kunihira said, ..." with a count of 0. New check-ins no longer make
 * these. This takes off the two already stored on ground ed451253, by their exact names, and only where nothing hangs on them: no count,
 * no count suggested, nothing said against them, no snapshot and no goal version. Any other row is left as it is and named.
 * Says what it would do without --yes.
 *
 *   DATABASE_URL=... npx ts-node -P tsconfig.json --transpile-only scripts/a-progress-line-is-not-a-target.ts         (says only)
 *   DATABASE_URL=... npx ts-node -P tsconfig.json --transpile-only scripts/a-progress-line-is-not-a-target.ts --yes   (takes them off)
 */
import { PrismaClient } from '@prisma/client';

const THE_CHECK_IN = 'ed451253';
const THE_LINES = [
  'Kizirangfumbi sub-county has handed out 4,200 of its 6,000 nets.',
  'Buseruka is at 2,900 of 3,500.',
];

/** What hangs on a target: a count, a count waiting for a yes, something said against it, a snapshot, or a goal version. Empty when nothing does. */
export function whatHangsOnIt(t: { count: number; prevCount: number; suggestedCount: number | null; said: number; snapshots: number; versions: number }): string[] {
  return [
    ...(t.count || t.prevCount ? ['a count'] : []),
    ...(t.suggestedCount != null ? ['a count waiting for a yes'] : []),
    ...(t.said ? ['something said against it'] : []),
    ...(t.snapshots ? ['a snapshot'] : []),
    ...(t.versions ? ['a goal version'] : []),
  ];
}

async function main() {
  const yes = process.argv.includes('--yes');
  const prisma = new PrismaClient();
  try {
    const rows = await prisma.groundObjective.findMany({
      where: { groundId: { startsWith: THE_CHECK_IN }, name: { in: THE_LINES } },
      select: { id: true, groundId: true, name: true, count: true, prevCount: true, suggestedCount: true, _count: { select: { said: true, snapshots: true } } } as any,
    }) as any[];
    let gone = 0;
    for (const r of rows) {
      const versions = await (prisma as any).goalVersion.count({ where: { objectiveId: r.id } });
      const hangs = whatHangsOnIt({ count: r.count, prevCount: r.prevCount, suggestedCount: r.suggestedCount, said: r._count?.said ?? 0, snapshots: r._count?.snapshots ?? 0, versions });
      if (hangs.length) {
        console.log(`Left "${r.name}" (${r.id}), because it has ${hangs.join(', ')}.`);
        continue;
      }
      gone++;
      console.log(`${yes ? 'Took off' : 'Would take off'} "${r.name}" (${r.id}) from ${r.groundId}.`);
      if (yes) await prisma.groundObjective.delete({ where: { id: r.id } });
    }
    console.log(`${rows.length} of ${THE_LINES.length} lines found. ${gone} ${yes ? 'were' : 'would be'} taken off.`);
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) main().catch((err) => { console.error(err); process.exit(1); });
