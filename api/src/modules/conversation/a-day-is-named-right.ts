/**
 * A DAY IS NAMED RIGHT (polish round 1, 26 October 2026).
 *
 * Aisha read, on Tuesday 13 October, "What did you do about those witness statements for Jamii Clinics by the end of yesterday,
 * Tuesday?" Yesterday was Monday. The calendar is not the model's to guess: the product knows what day it is. A weekday said with
 * "yesterday", "today" or "tomorrow", or with a date, is put right from the calendar. Nothing else in the sentence changes.
 */
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const A_DAY = `(${DAYS.join('|')})`;

/** The weekday of a calendar day, counted in the given time zone. */
function weekdayOf(d: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone }).format(d);
}

export function aDayIsNamedRight(text: string, now: Date, timeZone = 'Africa/Nairobi'): { text: string; changed: boolean } {
  if (!text || !new RegExp(A_DAY).test(text)) return { text, changed: false };
  const DAY = 86_400_000;
  const near: Record<string, string> = {
    yesterday: weekdayOf(new Date(now.getTime() - DAY), timeZone),
    today: weekdayOf(now, timeZone),
    tomorrow: weekdayOf(new Date(now.getTime() + DAY), timeZone),
  };
  /* "Wednesday 13 October": the date is what was meant, so the weekday follows it, in the year said with it, or the year that puts the date
     nearest today. Its own year was not read, so Tunde's "Monday 30 November 2026", said on 8 January 2027, was put "right" to 2027's Tuesday
     (recording 14, F4.E1). With no year said it was taken as this one, so on 31 December "Thursday 21 January" was put "right" to Wednesday. */
  const theDate = (day: number, month: number, year?: string) => (year ? [Number(year)] : [-1, 0, 1].map((k) => now.getUTCFullYear() + k))
    .map((y) => new Date(Date.UTC(y, month, day, 12)))
    .reduce((a, b) => (Math.abs(b.getTime() - now.getTime()) < Math.abs(a.getTime() - now.getTime()) ? b : a));
  const putRight = (part: string) => part
    .replace(new RegExp(`\\b(yesterday|today|tomorrow)(,?\\s+\\(?)${A_DAY}\\b`, 'gi'), (m, word: string, between: string) => `${word}${between}${near[word.toLowerCase()]}`)
    .replace(new RegExp(`\\b${A_DAY}(,?\\s+)(yesterday|today|tomorrow)\\b`, 'gi'), (m, _d: string, between: string, word: string) => `${near[word.toLowerCase()]}${between}${word}`)
    .replace(new RegExp(`\\b${A_DAY}(,?\\s+)(\\d{1,2})(?:st|nd|rd|th)?(\\s+)(${MONTHS.join('|')})\\b(,?\\s+(\\d{4})\\b)?`, 'g'), (m, _d: string, a: string, day: string, b: string, month: string, said = '', year?: string) => {
      const at = theDate(Number(day), MONTHS.indexOf(month), year);
      return `${weekdayOf(at, 'UTC')}${a}${day}${b}${month}${said ?? ''}`;
    });
  const [out] = outsideTheirQuotes(text, false, putRight);
  return { text: out, changed: out !== text };
}

/** The same for everything written in a report: each text in it, at any depth. */
export function everyDayNamedRight<T>(value: T, now: Date): T {
  if (typeof value === 'string') return aDayIsNamedRight(value, now).text as T;
  if (Array.isArray(value)) return value.map((v) => everyDayNamedRight(v, now)) as T;
  if (value && typeof value === 'object' && !(value instanceof Date)) return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, everyDayNamedRight(v, now)])) as T;
  return value;
}

/**
 * NOTHING INSIDE QUOTATION MARKS IS CHANGED (20-day run, retest 3, D-02-R3-01): a quotation is their words as they wrote them. `change` is
 * run on each stretch of `text` outside quotation marks only. A turn is read sentence by sentence and a quotation can run across two, so
 * whether `text` starts inside one is given, and whether it ends inside one is returned.
 */
export function outsideTheirQuotes(text: string, startsInside: boolean, change: (part: string) => string): [string, boolean] {
  let out = '';
  let part = '';
  let inside = startsInside;
  for (const ch of text) {
    if (!inside && (ch === '“' || ch === '"')) { out += change(part); part = ch; inside = true; continue; }
    if (inside && (ch === '”' || ch === '"')) { out += part + ch; part = ''; inside = false; continue; }
    part += ch;
  }
  return [out + (inside ? part : change(part)), inside];
}
