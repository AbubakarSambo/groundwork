/**
 * RE-NAME EVERY STORED TEAM TARGET THROUGH THE ONE RULE THE WRITER KEEPS (D-344M, reopened in retest 10, a release blocker).
 *
 * A team target's name could hold each person's share ("The team ships 12 screens by 26 February, split with Aisha taking 8 and Faith
 * taking 4."), which everybody in the check-in reads through Ask. New writes are kept by prisma/a-team-target-names-nobody. This puts
 * the rows already stored through the same rule (aTeamTargetsName with the names of the people in each check-in). Only team targets
 * (no owner); a person's own target is never touched. Says what it would change without --yes.
 *
 *   DATABASE_URL=... npx ts-node -P tsconfig.json --transpile-only scripts/a-team-targets-name-names-nobody.ts         (says only)
 *   DATABASE_URL=... npx ts-node -P tsconfig.json --transpile-only scripts/a-team-targets-name-names-nobody.ts --yes   (re-names them)
 */
import { PrismaClient } from '@prisma/client';
import { aTeamTargetsName, theNamesInTheCheckIn } from '../src/modules/prisma/a-team-target-names-nobody';

async function main() {
  const yes = process.argv.includes('--yes');
  /* A plain client: the rows are re-named here, by the same rule, and written as they are. */
  const prisma = new PrismaClient();
  try {
    const teams = await prisma.groundObjective.findMany({ where: { ownerParticipantId: null }, select: { id: true, groundId: true, name: true } });
    const names = new Map<string, string[]>();
    let changed = 0;
    for (const t of teams) {
      if (!names.has(t.groundId)) {
        const people = await prisma.groundParticipant.findMany({ where: { groundId: t.groundId }, select: { nameGiven: true, user: { select: { firstName: true, lastName: true } } } });
        names.set(t.groundId, theNamesInTheCheckIn(people));
      }
      const now = aTeamTargetsName(t.name, names.get(t.groundId)!);
      if (now === t.name) continue;
      changed++;
      console.log(`${yes ? 'Re-named' : 'Would re-name'} "${t.name}" to "${now}" (${t.groundId}).`);
      if (yes) await prisma.groundObjective.update({ where: { id: t.id }, data: { name: now } });
    }
    console.log(`${teams.length} team targets read. ${changed} ${yes ? 'were' : 'would be'} re-named.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
