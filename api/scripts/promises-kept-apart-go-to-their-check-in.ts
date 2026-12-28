/**
 * ONE TIME: A PROMISE THE OLD WRITER KEPT APART GOES TO THE CHECK-IN IT BELONGS TO (retest 37, D-03-R37-01).
 *
 * Until 8e9865e4d a promise said in passing in Chat or on WhatsApp, and one said yes to in Ask, went to the organisation's own list
 * (commitments) even when the person had a running check-in, and no check-in page reads that list. Since then the one keeper
 * (assistant/a-commitment-has-one-writer.ts, keepAPromise) writes it into the check-in. The rows it wrote before stayed behind:
 * Moses's "fix the Birembo drip on Monday" was named by Patrick's Ask and missing from Moses's own list.
 *
 * This moves each such row, still open, into the check-in it belongs to, where its person is in exactly one running check-in of that
 * organisation, as the same kind of promise keepAPromise writes, with its words and the day it was said. Where that check-in already holds
 * the same promise for them, nothing is added. The organisation-list row is then removed, so no reader counts it twice. A row whose
 * person is in no running check-in, or in more than one, is left where it is and listed, since which one it belongs to is not known here.
 *
 * A dry run by default: it says what it would move.
 *
 *   DATABASE_URL=postgresql://localhost/gw_... npx ts-node -P tsconfig.json --transpile-only scripts/promises-kept-apart-go-to-their-check-in.ts
 *   DATABASE_URL=postgresql://localhost/gw_... npx ts-node -P tsconfig.json --transpile-only scripts/promises-kept-apart-go-to-their-check-in.ts --write
 */
import { PrismaClient } from '@prisma/client';
import { whatThisRunMayDo } from './re-read-existing-check-ins';
import { readTheDay, theDay } from '../src/modules/assistant/a-change-said-back-first';
import { theSameMeasure } from '../src/modules/grounds/a-dump-is-many-things';
import { A_GROUND_IS_OVER } from '../src/modules/grounds/a-ground-that-has-ended';

/** Kept apart by the old writer: said in a message, or said yes to in Ask. A promise made from an objective or a check-in is not one. */
const KEPT_APART = ['said_in_a_message', 'assistant'];

async function main() {
  const may = whatThisRunMayDo(process.env.DATABASE_URL ?? '', process.argv.slice(2));
  if (may.refused) { console.log(may.why); process.exit(1); }
  if (may.mustTypeTheHostBack) { console.log('Writing to a hosted database is not done by this script. Nothing was written.'); process.exit(1); }
  const prisma = new PrismaClient();
  try {
    const rows = await prisma.commitment.findMany({
      where: { state: 'OPEN', source: { in: KEPT_APART }, sourceGroundId: null },
      orderBy: { statedAt: 'asc' },
    });
    let moved = 0, already = 0;
    const left: string[] = [];
    for (const c of rows) {
      const person = await prisma.person.findFirst({ where: { organizationId: c.organizationId, externalId: c.personExternalId }, select: { linkedUserId: true } });
      const places = person?.linkedUserId ? await prisma.groundParticipant.findMany({
        where: { userId: person.linkedUserId, leftAt: null, ground: { organizationId: c.organizationId, status: { notIn: A_GROUND_IS_OVER as any } } },
        select: { id: true, groundId: true, ground: { select: { label: true } } },
      }) : [];
      if (places.length !== 1) { left.push(`"${c.text}" (${c.id}): in ${places.length} running check-ins, left on the organisation's list`); continue; }
      const place = places[0];
      const day = c.dueAt ?? (c.dueSaid ? ('date' in readTheDay(c.dueSaid, c.statedAt) ? (readTheDay(c.dueSaid, c.statedAt) as any).date as Date : null) : null);
      const whenSaid = day ? `by ${theDay(day, c.statedAt)}` : c.dueSaid;
      const theirs = await prisma.groundCommitment.findMany({ where: { groundId: place.groundId, participantId: place.id }, select: { text: true } });
      const isAlreadyThere = theirs.some((h) => theSameMeasure(h.text ?? '', c.text));
      console.log(`${isAlreadyThere ? 'Already in' : 'Moves to'} "${place.ground.label}": "${c.text}"${whenSaid ? `, ${whenSaid}` : ''} (${c.id})`);
      if (isAlreadyThere) already += 1; else moved += 1;
      if (!may.writes) continue;
      await prisma.$transaction([
        ...(isAlreadyThere ? [] : [prisma.groundCommitment.create({ data: { groundId: place.groundId, participantId: place.id, text: c.text, whenSaid, explicit: true, status: 'UNKNOWN', source: 'CHECK_IN', createdAt: c.statedAt } })]),
        prisma.commitment.delete({ where: { id: c.id } }),
      ]);
    }
    for (const l of left) console.log(l);
    console.log(`${may.writes ? '' : 'Dry run. '}${moved} moved, ${already} already in their check-in, ${left.length} left where they are.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
