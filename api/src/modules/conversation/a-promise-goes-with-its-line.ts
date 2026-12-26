/**
 * A PROMISE GOES WITH ITS LINE (fix plan 18, X3: D-02-R18-02).
 *
 * A promise is written from the assessment's promises, beside the record line of the same words. On D2U2 Wairimu's "I'll send you
 * Powerline's written explanation for the genset once they give it to me." was replaced by her later "I've already sent you Powerline's
 * explanation for the genset.", but the promise had no link to its line, so it stayed open and the lead read "You committed to send you
 * Powerline's written explanation". The promise now keeps the line it was written from (recordEntryId), and this is the one owner of what a
 * replaced line does to it: a promise still open whose line a later word replaced goes, as the line is no longer read as now. Whatever the
 * later word says is on the record in its own line, and a promise it makes is written from it. A promise somebody already settled stays as
 * they settled it.
 */

import { THE_LINES_TAKEN_BACK } from './who-may-read-a-line';
import { thePromisesNow } from '../board/where-each-thing-stands-now';

const squash = (s: string) => String(s ?? '').toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[.!?\s]+$/, '').replace(/\s+/g, ' ').trim();

/**
 * The check-in's line a promise was written from: the line of the promise's own words, or the one promise line that holds its action. Both
 * are read from the same item of the same assessment, so this only finds the line the record's writer already wrote for it.
 */
export function theLineAPromiseCameFrom(lines: { id: string; text: string | null; type?: string | null }[], promise: { words?: string | null; action: string }): string | null {
  const words = squash(promise.words ?? '');
  const byWords = words ? lines.find((l) => squash(l.text ?? '') === words) : null;
  if (byWords) return byWords.id;
  const action = squash(promise.action);
  const holding = action ? lines.filter((l) => (l.type == null || l.type === 'COMMITMENT') && squash(l.text ?? '').includes(action)) : [];
  return holding.length === 1 ? holding[0].id : null;
}

/**
 * Every promise still open whose line a later word replaced, or its person took back, goes (wasTakenBack, the one owner; retest 22,
 * D-12-R22-04: Grace's "I can forward it later", the 11,200 quote she withdrew, stayed open on the pump board). Run after lines are stamped
 * replaced or taken back; running it twice changes nothing.
 */
export async function thePromisesOfReplacedLinesGo(prisma: any, where: { participantId?: string; groundId?: string } = {}): Promise<{ id: string; text: string }[]> {
  const replaced: { id: string }[] = (await prisma.recordEntry?.findMany?.({ where: { OR: THE_LINES_TAKEN_BACK, ...(where.participantId ? { participantId: where.participantId } : {}) }, select: { id: true } }).catch(() => [])) ?? [];
  if (!replaced.length) return [];
  /* The promises that go, each with its words, so whoever said it can say exactly which went (the-reply-to-a-correction.ts). */
  const open = { status: 'UNKNOWN', recordEntryId: { in: replaced.map((r) => r.id) }, ...(where.groundId ? { groundId: where.groundId } : {}), ...(where.participantId ? { participantId: where.participantId } : {}) };
  const going: { id: string; text: string }[] = await thePromisesNow(prisma, open as any, { select: { id: true, text: true } }).catch(() => []);
  if (!going.length) return [];
  const gone = await prisma.groundCommitment?.deleteMany?.({ where: { ...open, id: { in: going.map((p) => p.id) } } }).catch(() => null);
  return gone?.count ? going.map((p) => ({ id: String(p.id), text: String(p.text ?? '') })) : [];
}
