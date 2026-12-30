import { Prisma } from '@prisma/client';
import { aDaySaidInFull } from '../board/a-day-said-in-full';
import { theAccountOf, type TheAccount } from './the-account';
import { theSentencesKeptIn, theFactsFilledIn } from './the-facts-said';
import { openingWithASentence, thePrivateSummaryAsRead } from '../conversation/the-private-summary-opens-with-a-sentence';
import type { ASaid } from './a-fact-is-a-pointer';
import { theLinesAKeptTextWasWrittenFrom as theLinesUpTo } from '../conversation/who-may-read-a-line';

/**
 * A TEXT KEPT AS WORDS IS POINTED AT THE LINES IT WAS WRITTEN FROM (retest 33, D-02-R31-03, D-20-R33-01).
 *
 * A round's picture is a copy of the report taken when the round closed, and it is never written again. Its sentences are served only where
 * the record still holds the lines they rest on (thePictureFilledFor), but only when the round kept its parts: a round kept as plain words
 * had nothing pointing at the record, so it said the same words for ever. Round 1 of the D2U2 yard still said "The yard insurance
 * certificate arrived on Friday afternoon" after Achieng took it back, beside its own line that the PDF had not reached anybody; round 1 of
 * S20 still said Omari sent the bank requests "on Monday" after he put it right to Tuesday 12 January. A person's own summary of their
 * check-in ("Here is what you shared") is kept the same way and said Achieng's line too.
 *
 * Each is pointed at its lines once: the model is given the text and the lines it was written from, with their ids, and gives the text
 * back sentence by sentence with the lines each rests on. The words served are the stored words (theSentencesKeptIn lines them up and
 * keeps any word the model did not give back), so nothing is reworded. From then on a sentence is said only while the record holds its
 * lines, by the one rule every sentence is served by.
 */
export type AModel = { extract: <R>(system: string, messages: any[], schema: any, options?: any) => Promise<R | null> };
export interface ALineItRestsOn { id: string; who: string; on: Date; text: string; takenBack: boolean }

export const POINT_THE_TEXT = `Below is a text written earlier from a check-in's lines, and the lines it was written from, each with its id. Give the text back sentence by sentence, in order, each sentence word for word as it stands, leaving nothing out and adding nothing. For each sentence give the id of every line it says something from, copied exactly. A sentence that says nothing from any line, such as how many people answered, gets no ids. A line marked "since put right or taken back" is still given, as the text may have been written from it.`;

export const THE_TEXT_POINTED = {
  name: 'the_text_pointed_at_its_lines',
  description: 'The text, sentence by sentence, with the ids of the lines each sentence rests on.',
  input_schema: {
    type: 'object',
    properties: {
      sentences: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            says: { type: 'string', description: 'The sentence, word for word as it stands in the text.' },
            lines: { type: 'array', items: { type: 'string' }, description: 'The id of every line this sentence says something from, copied exactly from "(line ...)".' },
          },
          required: ['says', 'lines'],
        },
      },
    },
    required: ['sentences'],
  },
} as const;

/** The text as sentences pointing at the lines they rest on, its words unchanged; null where the model gave nothing that lines up. */
export async function theTextPointedAtItsLines(model: AModel, text: string, lines: readonly ALineItRestsOn[], a: TheAccount): Promise<ASaid[] | null> {
  if (!String(text ?? '').trim() || !lines.length) return null;
  const given = lines.map((l) => `(line ${l.id}) ${l.who}, on ${aDaySaidInFull(l.on)}${l.takenBack ? ', since put right or taken back' : ''}: "${String(l.text).trim()}"`).join('\n');
  const read = await model.extract<{ sentences?: { says?: string; lines?: string[] }[] }>(
    POINT_THE_TEXT, [{ role: 'user', content: `THE TEXT\n${text}\n\nTHE LINES\n${given}` }], THE_TEXT_POINTED,
  ).catch(() => null);
  const ids = new Set(lines.map((l) => l.id));
  const written: ASaid[] = (Array.isArray(read?.sentences) ? read!.sentences : [])
    .filter((s) => String(s?.says ?? '').trim())
    .map((s) => ({
      says: String(s.says),
      about: [...new Set((Array.isArray(s.lines) ? s.lines : []).map((id) => String(id).replace(/^\(?line\s+|\)$/g, '').trim()).filter((id) => ids.has(id)))]
        .map((ref) => ({ fact: 'said' as const, ref })),
    }));
  return written.length ? theSentencesKeptIn(text, written, a) : null;
}


/**
 * The rounds of a check-in group kept as plain words, and its people's own summaries kept as plain words, pointed at their lines once.
 * A round is pointed at the lines said by the time it was taken, under the labels its picture uses; a summary at its person's own lines.
 * Run by the story's write, after the round is kept. Never throws; what cannot be pointed stays as it was and is tried at the next write.
 */
export async function theTextsKeptAsWordsPointed(prisma: any, model: AModel, groundId: string, labelOf: (participantId: string) => string): Promise<{ rounds: number; summaries: number }> {
  const done = { rounds: 0, summaries: 0 };
  const rounds: any[] = (await Promise.resolve(prisma?.reportRound?.findMany?.({
    where: { groundId, sharedPictureParts: { equals: Prisma.DbNull } }, select: { id: true, sessionNumber: true, sharedPicture: true, takenAt: true },
  })).catch(() => [])) ?? [];
  const people: any[] = (await Promise.resolve(prisma?.groundParticipant?.findMany?.({
    where: { groundId, soloArtifact: { not: null } }, select: { id: true, soloArtifact: true, soloArtifactAt: true },
  })).catch(() => [])) ?? [];
  const asWords = rounds.filter((r) => String(r.sharedPicture ?? '').trim());
  const summaries = people.map((p) => ({ p, kept: (() => { try { return JSON.parse(p.soloArtifact); } catch { return null; } })() }))
    .filter(({ kept }) => kept && typeof kept.summary === 'string' && kept.summary.trim() && !Array.isArray(kept.summaryParts));
  if (!asWords.length && !summaries.length) return done;
  const a = await theAccountOf(prisma, groundId, new Date());
  for (const r of asWords) {
    const lines = await theLinesUpTo(prisma, groundId, new Date(r.takenAt), labelOf);
    const parts = await theTextPointedAtItsLines(model, String(r.sharedPicture), lines, a).catch(() => null);
    if (!parts) continue;
    await Promise.resolve(prisma.reportRound.update({ where: { id: r.id }, data: { sharedPictureParts: parts as any } })).then(() => { done.rounds += 1; }, () => undefined);
  }
  for (const { p, kept } of summaries) {
    const lines = await theLinesUpTo(prisma, groundId, new Date(p.soloArtifactAt ?? Date.now()), () => 'You', p.id);
    const parts = await theTextPointedAtItsLines(model, String(kept.summary), lines, a).catch(() => null);
    if (!parts) continue;
    /* Only where the summary is still the one pointed: a check-in that closed meanwhile wrote a new one, pointed at the next write. */
    await Promise.resolve(prisma.groundParticipant.updateMany({ where: { id: p.id, soloArtifact: p.soloArtifact }, data: { soloArtifact: JSON.stringify({ ...kept, summaryParts: parts }) } }))
      .then((w: any) => { if (w?.count) done.summaries += 1; }, () => undefined);
  }
  return done;
}

/**
 * A person's own summary as it is served: where it is pointed at their lines, each sentence is said only while the record holds the lines it
 * rests on, so a line they put right or took back is no longer in it. A summary not pointed yet is served as it was written.
 */
export async function thePrivateSummaryServed<T = { summary?: string; whatToCarry?: string }>(prisma: any, groundId: string, stored: string | null | undefined): Promise<T | null> {
  const read = thePrivateSummaryAsRead<T>(stored);
  let parts: unknown = null;
  try { parts = JSON.parse(String(stored)).summaryParts; } catch { parts = null; }
  if (!read || !Array.isArray(parts) || !parts.length) return read;
  const a = await theAccountOf(prisma, groundId, new Date()).catch(() => null);
  return a ? { ...read, summary: openingWithASentence(theFactsFilledIn(parts as ASaid[], a)) } : read;
}
