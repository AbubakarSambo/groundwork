import type { DependencyStatus, Prisma } from '@prisma/client';
import { STAGE_DONE } from '../board/an-offices-open-items';

/**
 * WHETHER A WAIT IS STILL OPEN, ONE OWNER (one-source plan, step 1, 23 December 2026).
 *
 * About twelve readers each asked their own question: the status alone ("not CLEARED"), the status and the day it was cleared, or the
 * status and the item it is on. Only the last knew that a wait on an item somebody has since said is done is over, so the morning said
 * "No reply has arrived" while the board said done (F5.E5), and the risk writer asked the lead to decide about the spare parts after the wait
 * had ended (F2.3). A wait is open while nobody has ended it (its status and the day it ended) and the item it is about is not done. Every
 * reader asks here: `aWaitIsStillWaitedFor` over rows already read, `theOpenWaits` for a query, and `whenAWaitEnded` for how it ended.
 */

/** The two states a wait stands open in. */
export const THE_STATES_A_WAIT_IS_OPEN_IN: DependencyStatus[] = ['WAITING', 'BLOCKING'];

export interface AWaitToRead {
  status?: string | null;
  clearedAt?: unknown;
  updatedAt?: unknown;
  workItem?: { stage?: string | null } | null;
}

/** Whether a wait is still waited for. A row read without its item is read by its own status and day. */
export const aWaitIsStillWaitedFor = (d: AWaitToRead): boolean =>
  String(d.status ?? '').toUpperCase() !== 'CLEARED' && !d.clearedAt && d.workItem?.stage !== STAGE_DONE;

/** The item a wait is read with: ask for it in a select so the stage part of the rule is read too. */
export const THE_WAITS_ITEM = { workItem: { select: { stage: true } } } as const;

/**
 * The same rule as a where-clause on ground_dependencies, around the reader's own: the reader's `where` narrows whose waits and which, and
 * this decides which stand. An item's stage that is empty stands open (a SQL "not Done" would drop it), so it is asked for by name.
 */
export function theOpenWaits(where: Prisma.GroundDependencyWhereInput = {}): Prisma.GroundDependencyWhereInput {
  const and = Array.isArray(where.AND) ? where.AND : where.AND ? [where.AND] : [];
  return {
    ...where,
    status: { in: [...THE_STATES_A_WAIT_IS_OPEN_IN] },
    clearedAt: null,
    AND: [...and, { OR: [{ workItemId: null }, { workItem: { is: { stage: null } } }, { workItem: { is: { stage: { not: STAGE_DONE } } } }] }],
  };
}

/** How a wait ended and on what day: with its item, said done (whose word, and what shows it, are the item's; F4.E4), or cleared. Null while open. */
export function whenAWaitEnded(d: AWaitToRead): { on: Date | null; how: 'it was cleared' | 'its item was said to be done' } | null {
  if (aWaitIsStillWaitedFor(d)) return null;
  const at = (d.clearedAt ?? d.updatedAt ?? null) as Date | string | null;
  const on = at ? new Date(at) : null;
  return { on: on && Number.isFinite(on.getTime()) ? on : null, how: d.workItem?.stage === STAGE_DONE ? 'its item was said to be done' : 'it was cleared' };
}

/**
 * The waits that ended after `from` (and up to `to`, where given), newest first, read by the same rule: what stopped being in somebody's way
 * since they last answered, since a report went out or in a week. `where` narrows whose; `select` is the reader's, with what the rule needs.
 */
export async function theWaitsEndedBetween<T = any>(prisma: any, where: Record<string, unknown>, from: Date, to: Date | null = null, select: Record<string, unknown> = {}): Promise<(T & { endedOn: Date })[]> {
  const rows: any[] = (await Promise.resolve(prisma?.groundDependency?.findMany?.({
    where: { ...where, AND: [{ OR: [{ clearedAt: { gt: from } }, { status: { not: 'CLEARED' }, workItem: { is: { stage: STAGE_DONE } }, updatedAt: { gt: from } }] }] },
    select: { ...select, status: true, clearedAt: true, updatedAt: true, ...THE_WAITS_ITEM },
  })).catch(() => [])) ?? [];
  return rows
    .map((d) => ({ ...d, endedOn: whenAWaitEnded(d)?.on ?? null }))
    .filter((d) => d.endedOn && d.endedOn.getTime() > from.getTime() && (!to || d.endedOn.getTime() <= to.getTime()))
    .sort((a, b) => b.endedOn.getTime() - a.endedOn.getTime());
}
