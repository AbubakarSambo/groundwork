import { theDayItEnded } from '../conversation/what-happened-to-what-they-said';
import { theDayInWords } from '../board/the-day-in-words';
import { thePromisesNow } from '../board/where-each-thing-stands-now';

/**
 * A PROMISE THAT HAS ENDED REACHES THE REPORT WITH ITS END (retest 20, D-02-R14-07).
 *
 * Wairimu promised in the cold room check-in "I'll tell her myself" (the Powerline genset service date), and later told Achieng in
 * another check-in. The promise row was settled DONE, and the cold room's report was written again after that, yet its summary still
 * said "so Wairimu needs to give you that service date" and her row "promised to give you the service date directly". The report is
 * written from the lines, and the line of a promise says only that it was made. The promise row is the one owner of whether it is still
 * owed, so the line it was read from reaches the synthesis with that end beside it, in the same string, the way a disputed line carries
 * its dispute (a-disputed-line-is-shown-as-disputed.ts). Nobody's words move between check-ins: only that it was done, or not done, and
 * on which day.
 */
export interface APromiseThatEnded { recordEntryId?: string | null; status?: string | null; settledAt?: Date | string | null }

/**
 * HOW THE PROMISE A LINE MADE ENDED, AS ITS OWN SENTENCE (retest 22, D-02-R14-07). Kept in the line's text as a bracket, it was taken off
 * again by every cleaner of a line's words (cleanText reads a bracket as the extraction's own insertion), so the picture writer, which
 * writes In short and each person's paragraph, read "I'll tell her myself" bare, beside the assessment's reading "Wairimu will tell
 * Achieng ... herself", and wrote "should give you that service date" of a promise done on 16 January. A writer that keeps a line's words
 * apart from what is said about them reads this sentence beside the words, after the reading.
 */
export function howEachPromiseEnded(promises: readonly APromiseThatEnded[]): (lineId: string | null | undefined) => string | null {
  const ended = new Map<string, APromiseThatEnded>();
  for (const p of promises) if (p.recordEntryId && (p.status === 'DONE' || p.status === 'NOT_DONE')) ended.set(String(p.recordEntryId), p);
  return (lineId) => {
    const p = lineId ? ended.get(String(lineId)) : undefined;
    if (!p) return null;
    const day = theDayItEnded(p.settledAt);
    const on = day ? ` on ${theDayInWords(day)}` : '';
    return p.status === 'DONE' ? `This promise has since been done${on}, so it is no longer owed.` : `This promise was settled as not done${on}.`;
  };
}

/** A line as the synthesis reads it: their words, the assessment's reading of them, and last how the promise they made ended, so the reading
 *  ("Wairimu will tell Achieng the date herself") is never the last word on a promise done. */
export function theLineThenItsReadingThenItsEnd(text: string, reading: string, end: string | null): string {
  const words = end ? text.replace(` [${end}]`, '') : text;
  return `${words}${reading}${end ? ` [${end}]` : ''}`;
}

export function withHowItsPromiseEnded<T extends { id?: string; text: string }>(promises: readonly APromiseThatEnded[]): (row: T) => T {
  const endOf = howEachPromiseEnded(promises);
  return (row) => {
    const end = endOf(row.id);
    return end ? { ...row, text: `${row.text} [${end}]` } : row;
  };
}

/**
 * AN ITEM'S NEXT STEP ENDS WITH THE PROMISE IT WAS READ FROM (retest 22, D-02-R14-07). The genset incident was read from Wairimu's "I'll
 * tell her myself", and kept "Next step: Wairimu Kamau will tell Achieng Oduya the exact date of the genset service". The promise was done
 * on 16 January, and the board's Next column and both report writers still read that step as what happens next. The promise row is the
 * one owner of whether it is still owed, so where the line an item came from made a promise that has ended, the step kept from it is no
 * longer the item's next step, and every reader of the item reads it without one.
 */
export function withoutANextStepThatEnded<T extends { sourceEntryId?: string | null; fields?: unknown }>(promises: readonly APromiseThatEnded[]): (item: T) => T {
  const endOf = howEachPromiseEnded(promises);
  return (item) => {
    const f = item.fields as Record<string, unknown> | null | undefined;
    if (!f || typeof f !== 'object' || !('Next step' in f) || !endOf(item.sourceEntryId)) return item;
    const { ['Next step']: _step, ['Next step by']: _by, ...rest } = f as Record<string, unknown>;
    return { ...item, fields: rest };
  };
}

/**
 * THE ONE PLACE A WRITER READS HOW A CHECK-IN'S PROMISES ENDED (retest 21, D-02-R14-07). The report read it; the risk writer, which writes an
 * incident's Next step, read the same promise line bare, and said "Wairimu Kamau will tell Achieng Oduya the exact date ... directly" of a
 * promise that was done. Every writer that reads a check-in's lines reads them through this, from the promise's own row.
 */
export async function howTheseLinesPromisesEnded<T extends { id?: string; text: string }>(prisma: any, groundId: string): Promise<(row: T) => T> {
  const ended = await thePromisesNow(prisma, { groundId, status: { in: ['DONE', 'NOT_DONE'] } }, { select: { recordEntryId: true, settledAt: true } }).catch(() => [] as any[]);
  return withHowItsPromiseEnded<T>(ended as APromiseThatEnded[]);
}

/** The same, for the items of a check-in: the board reads each item's next step through this (withoutANextStepThatEnded). */
export async function theNextStepsThesePromisesEnded<T extends { sourceEntryId?: string | null; fields?: unknown }>(prisma: any, groundId: string): Promise<(item: T) => T> {
  const ended = await thePromisesNow(prisma, { groundId, status: { in: ['DONE', 'NOT_DONE'] } }, { select: { recordEntryId: true, settledAt: true } }).catch(() => [] as any[]);
  return withoutANextStepThatEnded<T>(ended as APromiseThatEnded[]);
}
