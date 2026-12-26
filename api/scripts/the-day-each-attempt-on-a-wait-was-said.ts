/**
 * THE DAY EACH ATTEMPT ON A WAIT WAS SAID, READ ONCE FROM THE MESSAGE THAT HOLDS IT (fix round 29, CB: D-02-R28-06).
 *
 * Since fix round 28 the waits writer keeps, beside what somebody said they tried (tried_said), the moment of the message the words came from
 * (tried_said_at). A wait written before kept only the words, so every reader said them on the day the wait was first raised: Kevin's
 * "I asked her again on Wednesday", said in his check-in of Friday 22 January, read "Kevin said on Monday 18 January".
 *
 * This finds, for each such wait, the latest of the speaker's own messages that holds those words (theMessageThatSaidIt), and keeps its
 * moment as tried_said_at, only while the words are still the same and no day is kept. No model is called. A wait whose words no message of
 * theirs holds is left without a day, and is listed.
 *
 * A dry run by default. On a database on this machine:
 *
 *   DATABASE_URL=postgresql://localhost/gw_... npx ts-node -P tsconfig.json --transpile-only scripts/the-day-each-attempt-on-a-wait-was-said.ts
 *   DATABASE_URL=postgresql://localhost/gw_... npx ts-node -P tsconfig.json --transpile-only scripts/the-day-each-attempt-on-a-wait-was-said.ts --write
 */
import { PrismaClient } from '@prisma/client';
import { whatThisRunMayDo } from './re-read-existing-check-ins';
import { theMessageThatSaidIt } from '../src/modules/grounds/a-wait-is-the-speakers-account';

async function main() {
  const args = process.argv.slice(2);
  const may = whatThisRunMayDo(process.env.DATABASE_URL ?? '', args);
  if (may.refused) { console.log(may.why); process.exit(1); }
  if (may.mustTypeTheHostBack) { console.log('Writing to a hosted database is not done by this script. Nothing was written.'); process.exit(1); }
  const prisma = new PrismaClient() as any;
  try {
    const waits: any[] = await prisma.groundDependency.findMany({
      where: { triedSaid: { not: null }, triedSaidAt: null },
      select: { id: true, fromParticipantId: true, triedSaid: true },
    });
    console.log(`${waits.length} ${waits.length === 1 ? 'wait keeps' : 'waits keep'} what was tried with no day${may.writes ? '' : ' (a dry run: nothing will be written)'}.`);
    let kept = 0;
    for (const w of waits) {
      if (!String(w.triedSaid ?? '').trim() || !w.fromParticipantId) continue;
      const theirs: any[] = await prisma.conversationTurn.findMany({
        where: { role: 'PERSON', checkIn: { participantId: w.fromParticipantId } },
        select: { content: true, createdAt: true },
      });
      const m = theMessageThatSaidIt(w.triedSaid, theirs);
      if (!m) { console.log(`- ${w.id}: no message of theirs holds the words, so it stays without a day.`); continue; }
      console.log(`- ${w.id}: said at ${new Date(m.createdAt).toISOString()}.${may.writes ? '' : ' Not written (add --write).'}`);
      if (may.writes) kept += (await prisma.groundDependency.updateMany({ where: { id: w.id, triedSaid: w.triedSaid, triedSaidAt: null }, data: { triedSaidAt: m.createdAt } }))?.count ?? 0;
    }
    console.log(may.writes ? `${kept} ${kept === 1 ? 'day was' : 'days were'} kept.` : 'This was a dry run. Nothing was written. Add --write to write it.');
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) void main();
