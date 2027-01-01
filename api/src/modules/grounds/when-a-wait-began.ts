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

/**
 * THAT DAY IN A SENTENCE: "since 4 January" where somebody said it, and "since at least 1 January" where nobody did, because the day we were
 * told of a wait is not the day it began (2 January 2027: every wait first spoken of on 1 January read "since 1 January"). `say` is how the
 * reader's page writes a day.
 */
export function theDayOfAWait(w: Parameters<typeof whenAWaitBegan>[0], say: (d: Date) => string | null): string | null {
  const began = whenAWaitBegan(w);
  const day = began && say(began);
  return day ? (w?.waitingSince ? day : `at least ${day}`) : null;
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
