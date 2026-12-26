/**
 * THE DAY EACH SETTLED PROMISE ENDED, READ ONCE FROM ITS OWN WORDS (fix round 29, CA: D-02-R28-02, D-12-R29-03).
 *
 * Since fix round 28 a promise settled from somebody's words is kept on the day those words give: the check-in's reading and the
 * correction's check both give it, and the one writer keeps it. A promise settled before that kept the time the words were heard, so
 * Neema's "I called him at 7", said on Friday 22 January about a call for Tuesday 19 January, read as kept late, and Grace's "I took that
 * back on Tuesday" read as called off on the Friday.
 *
 * This reads each of those promises once, by the same rule (theDayTheWordsGive), and writes only the day, through the one writer
 * (theDayASettledPromiseEnded), only while it still ended as it was read. A promise whose day was already read from words (kept at noon
 * UTC, as theDayTheReadingGave keeps it), one settled with no words, and one settled by a button or by proof are left as they are. No
 * live users: every row may be read again.
 *
 * AND WHETHER EACH ONE COUNTS, AND WHOSE WORDS SETTLED IT (fix round 30, DF). Before round 29's rule, a check-in settled a promise on words its
 * own reading held as a claim the record says otherwise about: George's payment (D-17-R29-02) is done on "they paid the supplier yesterday",
 * which the same check-in told him stays unconfirmed. Each promise settled in a check-in is read again against that check-in's one reading
 * (theWordsStandIn, the rule whatHappenedToTheirOpenPromises settles by): one settled done on words it holds as a claim the record says
 * otherwise about is open again. A promise settled before whose words settled it was
 * kept (Ruth's called-off promise, D-12-R23-04) is given the person who said them: the person of the check-in it was settled in, or whoever
 * said its words in a check-in or in Ask.
 *
 * A dry run by default. On a database on this machine:
 *
 *   DATABASE_URL=postgresql://localhost/gw_... npx ts-node -P tsconfig.json --transpile-only scripts/re-read-the-day-each-settled-promise-ended.ts
 *   DATABASE_URL=postgresql://localhost/gw_... npx ts-node -P tsconfig.json --transpile-only scripts/re-read-the-day-each-settled-promise-ended.ts --write
 *
 * On a hosted database, --hosted-database as for re-read-existing-check-ins.ts. The model is Gemini, so the shell needs the API's model
 * settings.
 */
import { whatThisRunMayDo } from './re-read-existing-check-ins';

async function main() {
  const args = process.argv.slice(2);
  const may = whatThisRunMayDo(process.env.DATABASE_URL ?? '', args);
  if (may.refused) { console.log(may.why); process.exit(1); }
  if (may.mustTypeTheHostBack) { console.log('Writing to a hosted database is not done by this script. Nothing was written.'); process.exit(1); }

  /* Loaded only after the checks above, so a refused run never opens the database. */
  const { NestFactory } = await import('@nestjs/core');
  const { AppModule } = await import('../src/app.module');
  const { PrismaService } = await import('../src/modules/prisma/prisma.service');
  const { AnthropicService } = await import('../src/modules/conversation/anthropic.service');
  const { theDayTheWordsGive, aDayReadFromWords } = await import('../src/modules/conversation/what-happened-to-what-they-said');
  const { theDayASettledPromiseEnded, aPromiseSettledOnWordsThatDoNotStand, whoseWordsSettledAPromise } = await import('../src/modules/assistant/a-commitment-has-one-writer');
  const { theAssessmentIn, theWordsStandIn } = await import('../src/modules/conversation/the-assessment');

  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  try {
    const prisma = app.get(PrismaService) as any;
    const model = app.get(AnthropicService);
    const settled: any[] = await prisma.groundCommitment.findMany({
      where: { status: { in: ['DONE', 'NOT_DONE', 'DROPPED'] }, settledBy: 'SAID', settledWords: { not: null }, settledAt: { not: null } },
      select: { id: true, groundId: true, text: true, status: true, settledAt: true, settledWords: true, settledInCheckInId: true, settledByParticipantId: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    });
    /* Whether each counts: a promise settled done in a check-in whose one reading no longer lets its words stand is open again. */
    let reopened = 0;
    const theyCount: any[] = [];
    for (const p of settled) {
      const checkIn = p.settledInCheckInId ? await prisma.checkIn.findUnique({ where: { id: p.settledInCheckInId }, select: { participantId: true, sessionReport: true } }).catch(() => null) : null;
      /* By its own settling words against that check-in's reading, the rule the check-in now settles by (theWordsStandIn): a reading written
         again after it was settled no longer lists it among the open promises, so its list says nothing of it (9d8e5400). */
      const reading = checkIn ? theAssessmentIn(checkIn.sessionReport) as any : null;
      if (p.status === 'DONE' && reading && String(p.settledWords ?? '').trim() && !theWordsStandIn(reading, p.settledWords)) {
        console.log(`- ${p.id}: done on words its check-in held as a claim the record says otherwise about, so it is open again. ${may.writes ? '' : 'Not written (add --write).'}`);
        if (may.writes) reopened += await aPromiseSettledOnWordsThatDoNotStand(prisma, p);
        continue;
      }
      theyCount.push({ ...p, saidBy: checkIn?.participantId ?? null });
    }
    /* Whose words settled it, where that was not kept. */
    let named = 0;
    for (const p of theyCount.filter((x) => !x.settledByParticipantId)) {
      const by = p.saidBy ?? await whoSaid(prisma, p.groundId, String(p.settledWords ?? '').trim());
      if (!by) { console.log(`- ${p.id}: nobody's words on record match "${String(p.settledWords ?? '').slice(0, 80)}", so who settled it stays unknown.`); continue; }
      console.log(`- ${p.id}: settled by the words of ${by}. ${may.writes ? '' : 'Not written (add --write).'}`);
      if (may.writes) named += await whoseWordsSettledAPromise(prisma, p.id, by);
    }
    const toRead = theyCount.filter((p) => String(p.settledWords ?? '').trim() && !aDayReadFromWords(p.settledAt));
    console.log(`${toRead.length} of ${settled.length} settled ${settled.length === 1 ? 'promise' : 'promises'} kept the time ${toRead.length === 1 ? 'its' : 'their'} words were heard${may.writes ? '' : ' (a dry run: nothing will be written)'}.`);
    let moved = 0;
    for (const p of toRead) {
      const on = await theDayTheWordsGive(model as any, { text: p.text, madeOn: new Date(p.createdAt), status: p.status, words: String(p.settledWords).trim(), heardAt: new Date(p.settledAt) });
      const from = new Date(p.settledAt).toISOString().slice(0, 10);
      if (!on || on.toISOString().slice(0, 10) === from) { console.log(`- ${p.id}: the words give ${on ? 'the same day' : 'no day'}, so it stays on ${from}.`); continue; }
      console.log(`- ${p.id}: ${from} would be ${on.toISOString().slice(0, 10)}. ${may.writes ? '' : 'Not written (add --write).'}`);
      if (may.writes) moved += await theDayASettledPromiseEnded(prisma, { id: p.id, status: p.status, settledAt: p.settledAt }, on);
    }
    console.log(may.writes ? `${reopened} opened again, ${named} given whose words settled them, and ${moved} ${moved === 1 ? 'day was' : 'days were'} written.` : 'This was a dry run. Nothing was written. Add --write to write it.');
  } finally {
    await app.close();
  }
}

/** The person of the check-in whose words these are: said in one of its check-ins, or in Ask by somebody who is in it. */
async function whoSaid(prisma: any, groundId: string, words: string): Promise<string | null> {
  const part = words.slice(0, 120);
  if (!part) return null;
  const turn = await prisma.conversationTurn.findFirst({ where: { role: 'PERSON', content: { contains: part, mode: 'insensitive' }, checkIn: { groundId } }, orderBy: { createdAt: 'desc' }, select: { checkIn: { select: { participantId: true } } } }).catch(() => null);
  if (turn?.checkIn?.participantId) return turn.checkIn.participantId;
  const ground = await prisma.ground.findUnique({ where: { id: groundId }, select: { organizationId: true } }).catch(() => null);
  const asked = ground ? await prisma.assistantTurn.findFirst({ where: { organizationId: ground.organizationId, role: 'person', content: { contains: part, mode: 'insensitive' } }, orderBy: { createdAt: 'desc' }, select: { personExternalId: true } }).catch(() => null) : null;
  const person = asked ? await prisma.person.findFirst({ where: { organizationId: ground.organizationId, externalId: asked.personExternalId }, select: { linkedUserId: true } }).catch(() => null) : null;
  const them = person?.linkedUserId ? await prisma.groundParticipant.findFirst({ where: { groundId, userId: person.linkedUserId }, select: { id: true } }).catch(() => null) : null;
  return them?.id ?? null;
}

if (require.main === module) void main();
