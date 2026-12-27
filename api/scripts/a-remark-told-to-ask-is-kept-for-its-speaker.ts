/**
 * ONE TIME: A REMARK ABOUT A PERSON THAT THE CORRECTION CHECK STORED AS NEWS IS KEPT FOR ITS SPEAKER ALONE (fix round 31, cause A: D-03-R31-01).
 *
 * Patrick told Ask "Moses is sloppy with his paperwork and I do not fully trust his tank counts until I see the signed job cards". The
 * correction check wrote it as news, and news is about nobody, so the line, and the "Verification" detail of "the six" read from it, went to
 * every reader of the board, Moses included. Since 5c7b81c7f the check reads a remark about a person by the assessment's own meaning
 * (A_REMARK_ABOUT_A_PERSON, A_FACT_ABOUT_THE_WORK) and never writes it. This reads the lines it wrote before, by that same meaning, and keeps
 * each remark for the person who said it, as the lead's lines about a named person that could not be given to one person were kept
 * (scripts/the-leads-lines-about-a-named-person.ts: marked as about the speaker, which only they and the lead read). Nothing is deleted:
 * the line stays on the record. Every detail written from it keeps the line as its source, so the reader's cut now gives it to nobody else.
 * Then the items, the risks and the story of each check-in touched are read again, as after a correction.
 *
 * A dry run by default: it says which lines it would keep for their speaker, and which items' details rest on them.
 *
 *   DATABASE_URL=postgresql://localhost/gw_... npx ts-node -P tsconfig.json --transpile-only scripts/a-remark-told-to-ask-is-kept-for-its-speaker.ts
 *   DATABASE_URL=postgresql://localhost/gw_... npx ts-node -P tsconfig.json --transpile-only scripts/a-remark-told-to-ask-is-kept-for-its-speaker.ts --write
 */
import { whatThisRunMayDo } from './re-read-existing-check-ins';

const THE_READ = {
  name: 'the_remarks',
  description: 'The lines that are a remark about somebody other than the person who said them.',
  input_schema: {
    type: 'object',
    properties: {
      remarks: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, about: { type: 'string' } }, required: ['id', 'about'] } },
    },
    required: ['remarks'],
  },
};

async function main() {
  const may = whatThisRunMayDo(process.env.DATABASE_URL ?? '', process.argv.slice(2));
  if (may.refused) { console.log(may.why); process.exit(1); }
  if (may.mustTypeTheHostBack) { console.log('Writing to a hosted database is not done by this script. Nothing was written.'); process.exit(1); }
  const { NestFactory } = await import('@nestjs/core');
  const { EventEmitter2 } = await import('@nestjs/event-emitter');
  const { AppModule } = await import('../src/app.module');
  const { PrismaService } = await import('../src/modules/prisma/prisma.service');
  const { AnthropicService } = await import('../src/modules/conversation/anthropic.service');
  const { A_REMARK_ABOUT_A_PERSON, A_FACT_ABOUT_THE_WORK } = await import('../src/modules/conversation/the-assessment');
  const { DETAILS_FROM } = await import('../src/modules/account/a-detail-keeps-its-source');
  const { GroundworkEvents } = await import('../src/common/events');
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  try {
    const prisma = app.get(PrismaService) as any;
    const model = app.get(AnthropicService);
    const events = app.get(EventEmitter2);
    /* The lines said on no check-in that are about nobody and still stand: what the correction check wrote as news. */
    const said: any[] = await prisma.recordEntry.findMany({
      where: { checkInId: null, aboutParticipantId: null, replacedAt: null, disputedAt: null },
      orderBy: { createdAt: 'asc' },
      select: { id: true, text: true, participantId: true, participant: { select: { groundId: true, nameGiven: true, user: { select: { firstName: true, lastName: true } } } } },
    });
    const nameOf = (p: any) => [p?.user?.firstName, p?.user?.lastName].filter(Boolean).join(' ') || p?.nameGiven || 'Somebody';
    const byGround = new Map<string, any[]>();
    for (const l of said) byGround.set(l.participant.groundId, [...(byGround.get(l.participant.groundId) ?? []), l]);
    const kept: { id: string; groundId: string; speaker: string; text: string; about: string }[] = [];
    for (const [groundId, lines] of byGround) {
      const prompt = `Each line below is on Groundwork's record, written from what one person told Groundwork's assistant outside any check-in. Read what each line means. A line is a remark about a person when it is about somebody other than the person who said it, and it is about ${A_REMARK_ABOUT_A_PERSON}. A fact about the work is not a remark about a person, even when it names them or it is their work: ${A_FACT_ABOUT_THE_WORK}. A line about the speaker's own work, the team as a whole, or a customer is not one either. Give every line that is a remark about a person, by its id, with the name of the person it is about. Give nothing for any other line.`;
      const asked = lines.map((l) => `${l.id}: said by ${nameOf(l.participant)}: "${String(l.text).trim()}"`).join('\n');
      const read: any = await model.extract(prompt, [{ role: 'user', content: asked }], THE_READ, { patient: true, temperature: 0 }).catch(() => null);
      if (!read) { console.log(`- ${groundId}: the lines could not be read. Nothing was changed here.`); continue; }
      for (const r of (read.remarks ?? []) as { id: string; about: string }[]) {
        const l = lines.find((x) => x.id === r.id);
        if (l) kept.push({ id: l.id, groundId, speaker: nameOf(l.participant), text: String(l.text).trim(), about: String(r.about ?? '').trim() });
      }
    }
    const ids = new Set(kept.map((k) => k.id));
    const grounds = [...new Set(kept.map((k) => k.groundId))];
    /* The items whose details rest on them, by each detail's source (withTheirSources). */
    const items: any[] = grounds.length ? await prisma.workItem.findMany({ where: { groundId: { in: grounds } }, select: { id: true, name: true, groundId: true, fields: true } }) : [];
    const resting = items.flatMap((i) => Object.entries((i.fields?.[DETAILS_FROM] ?? {}) as Record<string, any[]>)
      .filter(([, list]) => Array.isArray(list) && list.some((x) => ids.has(String(x?.from?.entryId))))
      .map(([label]) => ({ item: i, label })));
    for (const k of kept) {
      console.log(`- Line ${k.id}, said by ${k.speaker} about ${k.about}: "${k.text}"`);
      for (const r of resting.filter((x) => x.item.groundId === k.groundId && (x.item.fields?.[DETAILS_FROM]?.[x.label] ?? []).some((s: any) => s?.from?.entryId === k.id))) {
        console.log(`    The detail "${r.label}" of "${r.item.name}" (${r.item.id}) rests on it.`);
      }
    }
    if (may.writes && kept.length) {
      for (const k of kept) {
        const line: any = await prisma.recordEntry.findUnique({ where: { id: k.id }, select: { participantId: true } });
        await prisma.recordEntry.update({ where: { id: k.id }, data: { aboutParticipantId: line.participantId } });
      }
      /* Read again as after a correction: the items on no check-in, what follows from them, then every risk and the story. */
      for (const g of grounds) {
        const read: any[] = await events.emitAsync(GroundworkEvents.RECORD_WRITTEN, { groundId: g, checkInId: null }).catch(() => []);
        await Promise.all(read.map((r) => r?.follows)).catch(() => undefined);
        await events.emitAsync(GroundworkEvents.RECORD_CHANGED, { groundId: g, heard: null, everything: true }).catch(() => undefined);
        console.log(`- ${g}: the items, the risks and the story were read again.`);
      }
    }
    console.log(`${kept.length} of ${said.length} lines said on no check-in are a remark about a person, and ${resting.length} item details rest on them. ${may.writes ? 'Each is now kept for its speaker alone. Nothing was deleted.' : 'This was a dry run. Nothing was written. Add --write to keep each for its speaker alone.'}`);
  } finally {
    await app.close();
  }
}

if (require.main === module) void main();
