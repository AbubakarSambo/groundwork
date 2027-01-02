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

/** A wait's day, as the reader's page writes a day: `since` where somebody said when it began, `saidOn` where nobody did, which is the day they told us of it. */
export interface AWaitsDay { since?: string | null; saidOn?: string | null }

/** The day a wait is said with. The day we were told of a wait is not the day it began (2 January 2027: every wait first spoken of on 1 January read "since 1 January"). */
export function theDayOfAWait(w: Parameters<typeof whenAWaitBegan>[0], say: (d: Date) => string | null): { since: string | null; saidOn: string | null } {
  const began = whenAWaitBegan(w);
  const day = began && say(began);
  return w?.waitingSince ? { since: day, saidOn: null } : { since: null, saidOn: day };
}

/**
 * THAT DAY IN A SENTENCE: "has been waiting on you for the price list since 4 January." where the day was given, and where it was not "... for the
 * price list. Femi said so on 10 September." (decided for Hafsah, 2 January 2027). `since` goes where the day goes, and `told` after the full stop.
 * `who` is the person waiting, as that same sentence calls them, so a name this reader may not read is never said here either. Every wait is
 * written from the waiting person's own check-in, so it is always they who said it.
 */
export function theDayInItsSentence(d: AWaitsDay, who: string): { since: string; told: string } {
  return { since: d.since ? ` since ${d.since}` : '', told: !d.since && d.saidOn ? ` ${who.charAt(0).toUpperCase()}${who.slice(1)} said so on ${d.saidOn}.` : '' };
}

/** And as a sentence of its own, on the blocker card and behind what a lead needs to do: "This wait began on 4 January." or "Femi told us on 10 September." */
export function theDayOnItsOwn(w: Parameters<typeof whenAWaitBegan>[0], say: (d: Date) => string | null, who: string): string | null {
  const { since, saidOn } = theDayOfAWait(w, say);
  return since ? `This wait began on ${since}.` : saidOn ? `${who} told us on ${saidOn}.` : null;
}

/**
 * THE DAY A MODEL READ AS THE WAIT'S FIRST (YYYY-MM-DD), IN THE YEAR IT WAS. "With the Assistant Director since 17 December", said on
 * 1 January 2027, was read as 17 December 2020, and a lead read that year on her page. A wait has begun by the day it is spoken of
 * (D-315A), so where its own words give no year, it began on the last such day before that. Null for a day after it was said.
 */
export function theDayItBegan(day: string | null | undefined, words: string, saidOn: Date): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(day ?? '').trim());
  if (!m) return null;
  const inTheYear = (y: number) => new Date(Date.UTC(y, Number(m[2]) - 1, Number(m[3])));
  const read = inTheYear(Number(m[1]));
  if (read.toISOString().slice(0, 10) !== m[0] || read > saidOn) return null;
  if (new RegExp(`\\b${m[1]}\\b`).test(words)) return read;
  for (let y = saidOn.getUTCFullYear(); y > Number(m[1]); y--) {
    const then = inTheYear(y);
    if (then <= saidOn && then.getUTCDate() === Number(m[3])) return then;
  }
  return read;
}
