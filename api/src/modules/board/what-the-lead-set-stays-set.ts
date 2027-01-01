import { DUE_FOR } from './what-is-due-on-a-due-date';

/**
 * WHAT THE LEAD SET ON THE BOARD STAYS SET (fix plan 12, step 0; the first principle: once fixed, it stays fixed).
 *
 * A check-in read again gives its own items whole (board.listener.ts, 877f09be5), so a detail, a due day or an owner the lead changed on the
 * board was taken back to what the check-in's lines first gave. Her edit is a correction, and a correction outranks a re-read.
 *
 * The values stay where they always were, on the item itself. The item only also keeps which of them the lead set, under a key that is never
 * served (plainFields serves only text), as its stages are kept with who put them (a-deals-stages-are-kept). A reading then gives everything
 * else, and what she set stands. Her stage is already kept that way, with `by: 'board'`.
 */
export const THE_LEAD_SET = '_theLeadSet';

/** What the contract said of a milestone, kept on it and never served as a detail. Read by when-a-milestone-is-paid.ts. */
export const THE_CONTRACT = '_contract';

/** The goal of the plan an item is, by its id (the-plan-on-the-items.ts), never served as a detail. */
export const THE_PLAN = '_plan';
/** What somebody said of a planned day moving, a detail kept beside the day until the lead moves it. */
export const MAY_MOVE_TO = 'May move to';
export const whatPlannedItIs = (fields: unknown): string | null => { const g = asObject(fields)[THE_PLAN]; return typeof g === 'string' ? g : null; };
/** Work settled before anybody spoke of it, by a contract or by the plan: its name, its day and its place on record are never a reading's to change. */
export const wasPlanned = (fields: unknown): boolean => aMilestoneOfTheContract(fields) || !!whatPlannedItIs(fields);

export interface WhatTheLeadSet {
  /** The details she changed, added or took off, by label. */
  details: string[];
  due?: true;
  owner?: true;
}

const asObject = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? { ...(v as Record<string, unknown>) } : {});

export function whatTheLeadSet(fields: unknown): WhatTheLeadSet {
  const s = asObject(asObject(fields)[THE_LEAD_SET]);
  return { details: Array.isArray(s.details) ? s.details.filter((d): d is string => typeof d === 'string') : [], ...(s.due ? { due: true as const } : {}), ...(s.owner ? { owner: true as const } : {}) };
}

/**
 * WHAT NO READING OF A CHECK-IN CHANGES: what the lead set, and on a milestone of the contract its day, its share, its amount and its client,
 * which her yes to the contract settled (the Busara demo, B3.3). Amani said she would send the design report by Thursday; her day became the
 * milestone's, her line its source, and the next reading, taking the milestone for one her line had made, took off its share and its amount.
 */
export const aMilestoneOfTheContract = (fields: unknown): boolean => !!asObject(fields)[THE_CONTRACT];
export function whatNoReadingChanges(fields: unknown): WhatTheLeadSet {
  const hers = whatTheLeadSet(fields);
  if (whatPlannedItIs(fields)) return { ...hers, due: true };
  return aMilestoneOfTheContract(fields) ? { ...hers, details: [...new Set([...hers.details, 'Share', 'Amount', 'Client'])], due: true } : hers;
}

/**
 * The item's fields after the lead's edit on the board, with what she changed added to what she set before. `before` is the item as it was,
 * `next` the fields the edit writes, and `data` the due day and the owner it writes. Only what differs from the item is hers (D-02-R13-04,
 * retest 13): the form sent the reefer plugs incident's whole set with one detail in it, so every detail it left out, the due day and the
 * owner, all unchanged, were marked as hers, taken off, and kept off through every re-read.
 */
export function withWhatTheLeadSet(
  before: { fields?: unknown; dueAt?: unknown; ownerParticipantId?: unknown },
  next: Record<string, unknown>,
  data: { dueAt?: unknown; ownerParticipantId?: unknown },
): Record<string, unknown> {
  const was = whatTheLeadSet(before.fields);
  const details = new Set(was.details);
  const old = asObject(before.fields);
  for (const k of new Set([...Object.keys(old), ...Object.keys(next)])) if (!k.startsWith('_') && old[k] !== next[k]) details.add(k);
  const day = (d: unknown) => (d ? new Date(d as string).getTime() : null);
  const dueChanged = data.dueAt !== undefined && day(data.dueAt) !== day(before.dueAt);
  const ownerChanged = data.ownerParticipantId !== undefined && (data.ownerParticipantId ?? null) !== (before.ownerParticipantId ?? null);
  const set: WhatTheLeadSet = { details: [...details], ...(was.due || dueChanged ? { due: true as const } : {}), ...(was.owner || ownerChanged ? { owner: true as const } : {}) };
  return { ...next, [THE_LEAD_SET]: set };
}

/** The fields a reading gives, with every detail it may not change as it was (one she took off stays off), and what is due on the day it may not move. */
export function overWhatTheLeadSet(asSheLeftThem: unknown, read: Record<string, unknown>): Record<string, unknown> {
  const hers = asObject(asSheLeftThem);
  const out = { ...read };
  const settled = whatNoReadingChanges(hers);
  for (const k of [...settled.details, ...(settled.due ? [DUE_FOR] : [])]) {
    if (k in hers) out[k] = hers[k]; else delete out[k];
  }
  if (hers[THE_LEAD_SET]) out[THE_LEAD_SET] = hers[THE_LEAD_SET];
  return out;
}
