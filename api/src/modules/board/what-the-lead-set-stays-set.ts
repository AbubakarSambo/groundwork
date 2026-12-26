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

/** The fields a reading gives, with every detail the lead set as she set it (one she took off stays off). */
export function overWhatTheLeadSet(asSheLeftThem: unknown, read: Record<string, unknown>): Record<string, unknown> {
  const hers = asObject(asSheLeftThem);
  const out = { ...read };
  for (const k of whatTheLeadSet(hers).details) {
    if (k in hers) out[k] = hers[k]; else delete out[k];
  }
  if (hers[THE_LEAD_SET]) out[THE_LEAD_SET] = hers[THE_LEAD_SET];
  return out;
}
