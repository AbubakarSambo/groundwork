/**
 * A FINDING COMES FROM THE ITEMS AND THEIR HISTORY, AND SAYS WHEN THINGS WERE SAID (Halden round 3, group 15; R76, scoring-c).
 *
 * The IDEC report on 30 November said 029 was unpaid. Musa had said so on 9 November; on 28 November the bank's receipt moved 029 to
 * Paid. The finding was written from the latest thing each person said with a number in it (the latest stand), and nothing set that line
 * against where the item stands now. The same report quoted old words as if they were said in the week of 16 November, because a line's
 * week was read from the day its check-in closed, not the day it was said.
 *
 * Where an item stands is given to the writer as the check-in's account says it to every reader (one-source plan, step 4, part 6: its
 * own wording of a stage and its history went); what a person said about it is given as what they said, on the day they said it, and so
 * is everything else they said and sent (Msingi round 5), because a stage is a reading of their words and the words are the record.
 * Nothing here is a fact of its own: where it stands is the account's, and the days are the record's.
 */
import { theDayZone } from '../../common/the-organisations-own-day';

/** "9 November", the day a line was said, in the organisation's own zone (Imani's 11 November words, written after midnight UTC, read "12 November"). */
export function theDaySaid(on: Date | string | null | undefined): string | null {
  if (!on) return null;
  const d = new Date(on);
  return isNaN(d.getTime()) ? null : new Intl.DateTimeFormat('en-GB', { timeZone: theDayZone(), day: 'numeric', month: 'long' }).format(d);
}

/** When a line was said: its createdAt, which is the moment of the message it came from (whenItWasSaid, written so by the record's writer). */
export const whenALineWasSaid = (r: { createdAt?: Date | string | null; checkIn?: { completedAt?: Date | string | null } | null }): Date =>
  new Date(r.createdAt ?? r.checkIn?.completedAt ?? Date.now());

/** An item as the report reads it: its name, and where it stands as the account's one renderer says it (theFactSaid, 'stands'). */
export interface AnItemAsTheReportReadsIt {
  name: string;
  stands: string | null;
}

/* The words that name an item in a line: its whole name, or a part of it with a figure in it that is not a year ("029", "IDEC-2026-029"). */
function itsHandles(name: string): string[] {
  const whole = name.toLowerCase();
  const parts = name.split(/[^A-Za-z0-9]+/).filter((p) => /\d/.test(p) && p.length >= 3 && !/^(?:19|20)\d\d$/.test(p)).map((p) => p.toLowerCase());
  return [...new Set([whole, ...parts])].filter(Boolean);
}

/** The items a line names. */
export function theItemsALineNames<T extends { name: string }>(text: string, items: T[]): T[] {
  const t = String(text ?? '').toLowerCase();
  return items.filter((i) => itsHandles(i.name).some((h) => new RegExp(`(?<![a-z0-9])${h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9])`).test(t)));
}
