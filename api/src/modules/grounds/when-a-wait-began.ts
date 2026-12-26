/**
 * WHEN A WAIT BEGAN, ONE OWNER (D-315A, day 01 retest 16). Pieter said on 13 January that he had been waiting on Harriet since
 * 4 January. The record keeps that day (`waitingSince`), and the switchboard said 4 January, while the glance and the Blockers
 * section read the row's own moment and said "waiting since 13 January". Every reader of a wait's start reads this; the row's
 * moment is only the day it began where nobody said an earlier one.
 */
export function whenAWaitBegan(w: { waitingSince?: Date | string | null; createdAt?: Date | string | number | null } | null | undefined): Date | null {
  const at = w?.waitingSince ?? w?.createdAt ?? null;
  const d = at ? new Date(at) : null;
  return d && Number.isFinite(d.getTime()) ? d : null;
}
