/**
 * WHEN A HANDOFF IS DUE, AND WHERE IT STANDS, READ FROM THE RECORD (request 18, D3).
 *
 * `dueSaid` is the person's own words, kept word for word. Everything else here is written by the
 * product from the record and invents nothing: a day is named only when the words name one, and the
 * standing sentence says only what the handoff already holds.
 */

const DAY = 86_400_000;
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'];
const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const dayOf = (d: Date) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());

/** The calendar day in the organisation's own time (boards are dated in Africa/Lagos). */
export function theDayIn(zone: string, at: Date): Date {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at);
  const [y, m, d] = parts.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/**
 * The day a person's words mean, given the day they said it, and never today: everything relative is counted from `saidOn`, so reading an old
 * check-in again cannot move its days. Null unless the words name a day: a date ("30 Sept", "September 30 2027", "2026-11-20", "Tuesday the
 * 12th"), the end of a month or year ("end of October", "end of the month", "end of the year", "end of 2027"), "yesterday", "today",
 * "tomorrow", or a weekday, whole or short ("by Friday", "fri", "tues"). "Soon", "after the audit" and "next week" are not days, so they stay
 * words. This is the product's one reader of a day said in words.
 *
 * A weekday alone is the next one after the day said, never that day; "next Monday" is the Monday of the week after; "last Monday" is the one
 * before. `looking: 'back'` is for words about something that has already happened ("since Wednesday", "we met on Tuesday"): a weekday alone
 * is then the one before the day said.
 */
export function theDayTheyMeant(said: string | null | undefined, saidOn: Date, looking: 'ahead' | 'back' = 'ahead'): Date | null {
  const t = (said ?? '').toLowerCase().replace(/[.,]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t) return null;
  const today = dayOf(saidOn);
  /*
   * A DATE SAID WITH ITS DAY OF THE MONTH IS THAT DATE (20-day run, retest 12, D-02-R12-02). Wairimu wrote on Saturday 16 January "The genset
   * service by Powerline was Tuesday the 12th" and was told it was "Tuesday 19 January the 12th": the weekday was counted forward and her date
   * was left beside it. A date she gives is read first, before any weekday or "today" beside it.
   */
  const dated = theDateNamedIn(t, saidOn);
  if (dated !== undefined) return dated;
  const ended = theEndOfAPeriodNamedIn(t, saidOn);
  if (ended) return ended;
  if (/\byesterday\b/.test(t)) return new Date(today - DAY);
  if (/\b(today|tonight)\b/.test(t)) return new Date(today);
  if (/\btomorrow\b/.test(t)) return new Date(today + DAY);
  /*
   * "BY END OF DAY TOMORROW" IS TOMORROW, AND "BY END OF DAY WEDNESDAY" IS WEDNESDAY (Drop Access, second night run: Kevin's "I'll call
   * them by end of day tomorrow" on Monday 19 October, and Mercy's "by end of day Wednesday" on Monday 12 October, were both read as the
   * day they were said). "End of day" on its own is the day it was said.
   */
  const endOfTheDay = /\b(end of (the )?day|eod)\b/.test(t);
  const weekday = theWeekdayNamedIn(t);
  if (weekday >= 0) {
    const now = new Date(today).getUTCDay();
    if (looking === 'back' || /\blast\b/.test(t)) return new Date(today - (((now - weekday + 7) % 7) || 7) * DAY);
    let ahead = ((weekday - now + 7) % 7) || 7;
    if (/\bnext\b/.test(t) && ahead < 7) ahead += 7;
    return new Date(today + ahead * DAY);
  }
  return endOfTheDay ? new Date(today) : null;
}

/** The weekday a word in the words names, whole or short ("friday", "fri", "tues", "thurs"), Sunday 0; -1 where none does. */
function theWeekdayNamedIn(t: string): number {
  for (const w of t.split(/[^a-z]+/)) {
    if (w.length < 3) continue;
    const i = WEEKDAYS.findIndex((d) => d.startsWith(w));
    if (i >= 0) return i;
  }
  return -1;
}

/**
 * The last day of the month or year the words end on: "end of October" (the next October whose end has not gone by more than a fortnight, as
 * a date is), "end of the month" (the month they said it in), "end of the year", "year-end" and "end of 2027". Null otherwise; "end of the
 * quarter" needs a financial year nobody has told us, so it is asked about instead.
 */
function theEndOfAPeriodNamedIn(t: string, saidOn: Date): Date | null {
  const y = saidOn.getUTCFullYear();
  const year = /\bend of (?:the |this )?year\b|\byear[- ]end\b|\bend of (\d{4})\b/.exec(t);
  if (year) return new Date(Date.UTC(year[1] ? +year[1] : y, 11, 31));
  if (/\bend of (?:the |this )?month\b/.test(t)) return new Date(Date.UTC(y, saidOn.getUTCMonth() + 1, 0));
  const month = /\bend of ([a-z]+)\b/.exec(t);
  const m = month ? MONTHS.indexOf(month[1]) : -1;
  if (m < 0) return null;
  const end = Date.UTC(y, m + 1, 0);
  return new Date(end < dayOf(saidOn) - 14 * DAY ? Date.UTC(y + 1, m + 1, 0) : end);
}

/**
 * The date the words name with its day of the month: "30 Sept", "September 30", "20 November 2026", "2026-11-20", or "Tuesday the 12th" and
 * "the 12th" with no month, which is the nearest 12th to the day said that falls on that weekday (or the nearest 12th, where no weekday is
 * named). A date with no year that has gone by more than a fortnight is next year's. Undefined where the words name no date; null where the
 * date cannot be (31 February).
 */
export function theDateNamedIn(said: string, saidOn: Date): Date | null | undefined {
  const t = said.toLowerCase().replace(/[.,]/g, ' ').replace(/\s+/g, ' ').trim();
  const today = dayOf(saidOn);
  const iso = t.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (iso) {
    const at = Date.UTC(+iso[1], +iso[2] - 1, +iso[3]);
    return new Date(at).getUTCDate() === +iso[3] && new Date(at).getUTCMonth() === +iso[2] - 1 ? new Date(at) : null;
  }
  const monthAt = (name: string) => MONTHS.findIndex((m) => m === name || (name.length >= 3 && m.startsWith(name) && (name === 'sept' || name.length === 3)));
  const dayFirst = t.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?([a-z]{3,9})\b(?:\s+(?:of\s+)?(\d{4})\b)?/);
  const monthFirst = t.match(/\b([a-z]{3,9})\s+(\d{1,2})(?:st|nd|rd|th)?\b(?:\s+(\d{4})\b)?/);
  const hit = dayFirst && monthAt(dayFirst[2]) >= 0
    ? { d: +dayFirst[1], m: monthAt(dayFirst[2]), y: dayFirst[3] ? +dayFirst[3] : null }
    : monthFirst && monthAt(monthFirst[1]) >= 0 ? { d: +monthFirst[2], m: monthAt(monthFirst[1]), y: monthFirst[3] ? +monthFirst[3] : null } : null;
  if (hit) {
    if (hit.d < 1 || hit.d > 31) return null;
    const y = hit.y ?? new Date(today).getUTCFullYear();
    let candidate = Date.UTC(y, hit.m, hit.d);
    if (new Date(candidate).getUTCMonth() !== hit.m) return null;
    /* A date with no year, already gone by more than a fortnight, means next year's. */
    if (hit.y === null && candidate < today - 14 * DAY) candidate = Date.UTC(y + 1, hit.m, hit.d);
    return new Date(candidate);
  }
  const wd = WEEKDAYS.join('|');
  const ofTheMonth = t.match(new RegExp(`\\b(${wd})\\s+the\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b|\\b(${wd})\\s+(\\d{1,2})(?:st|nd|rd|th)\\b|\\bthe\\s+(\\d{1,2})(?:st|nd|rd|th)\\b`));
  if (!ofTheMonth) return undefined;
  const weekday = ofTheMonth[1] ?? ofTheMonth[3] ?? null;
  const d = +(ofTheMonth[2] ?? ofTheMonth[4] ?? ofTheMonth[5]);
  if (d < 1 || d > 31) return null;
  const at = new Date(today);
  const candidates = [-1, 0, 1]
    .map((k) => Date.UTC(at.getUTCFullYear(), at.getUTCMonth() + k, d))
    .filter((c) => new Date(c).getUTCDate() === d);
  const onTheDay = weekday ? candidates.filter((c) => new Date(c).getUTCDay() === WEEKDAYS.indexOf(weekday)) : [];
  const from = onTheDay.length ? onTheDay : candidates;
  if (!from.length) return null;
  return new Date(from.reduce((a, b) => (Math.abs(b - today) < Math.abs(a - today) ? b : a)));
}

/** "Overdue", "Today", a short weekday through the week ahead ("Fri"), or a short date ("30 Sept"). Null when no day is known. */
export function theDueWord(dueOn: Date | string | null | undefined, today: Date): string | null {
  if (!dueOn) return null;
  const due = dayOf(new Date(dueOn));
  const now = dayOf(today);
  if (due < now) return 'Overdue';
  if (due === now) return 'Today';
  const d = new Date(due);
  if (due - now < 7 * DAY) return WEEKDAY_SHORT[d.getUTCDay()];
  return `${d.getUTCDate()} ${MONTH_SHORT[d.getUTCMonth()]}`;
}

/** "references" are due, "count" is due. A plain guess from the last word, which only ever picks between two correct verbs. */
const isPlural = (what: string): boolean => {
  const last = (what.trim().split(/\s+/).pop() ?? '').toLowerCase().replace(/[^a-z]/g, '');
  return /[^su]s$/.test(last) && !/(ss|us|is|ics|ness)$/.test(last) && last !== 'sales' && last !== 'news';
};

export interface WhatTheRecordHolds {
  what: string;
  dueSaid?: string | null;
  blockerKind?: string | null;
}

/**
 * ONE SHORT PLAIN SENTENCE OF WHERE IT STANDS, from what the handoff holds.
 *   "The Mombasa depot's count is due Friday."  (they gave a time)
 *   "Not decided yet."                          (it is a decision nobody has made)
 *   "No date has been given yet."               (otherwise)
 */
export function whereItStands(h: WhatTheRecordHolds): string {
  const due = (h.dueSaid ?? '').trim().replace(/^due\s+/i, '').replace(/[.]+$/, '');
  const what = (h.what ?? '').trim().replace(/[.]+$/, '');
  if (due && what) return `${what.charAt(0).toUpperCase()}${what.slice(1)} ${isPlural(what) ? 'are' : 'is'} due ${due}.`;
  if (h.blockerKind === 'DECISION') return 'Not decided yet.';
  return 'No date has been given yet.';
}

/** What is added to each handoff a reader is served: their own words, the day, the word for it, and where it stands. */
export function theDueFields(
  h: { what: string; dueSaid?: string | null; dueOn?: Date | string | null; blockerKind?: string | null },
  today: Date,
) {
  return {
    dueSaid: (h.dueSaid ?? '').trim() || null,
    dueOn: h.dueOn ? new Date(h.dueOn).toISOString().slice(0, 10) : null,
    dueWord: theDueWord(h.dueOn, today),
    standing: whereItStands(h),
  };
}
