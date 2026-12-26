import { theDayZone } from '../../common/the-organisations-own-day';
import { aDayInItsZone } from './a-day-said-in-full';

/** "30 September", in the organisation's own day (common/the-organisations-own-day), with the year only where it is not the year of `now`. The one writer is aDayInItsZone. */
export function theDayInWords(d: Date, now?: Date): string {
  return aDayInItsZone(d, theDayZone(), false, now);
}

/** The day a date-only column holds, "2026-10-30", read as that day wherever the reader is. */
export function aDateOnly(v: Date | string | null | undefined): Date | null {
  if (!v) return null;
  const s = typeof v === 'string' ? v.slice(0, 10) : v.toISOString().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T12:00:00Z`) : null;
}
