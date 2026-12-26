import { theDayZone } from '../../common/the-organisations-own-day';
import { theQuietHoursNow } from '../../common/the-clock';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/**
 * "Friday 16 October": a day with its weekday, as the kit writes a day a person has to act on ("Delivery Friday 16 October;
 * Greenfield pays on delivery"). A date-only value (midnight UTC, from theDayTheyMeant) is read as that calendar day; any other
 * moment is read in the organisation's own day.
 */
export function aDaySaidInFull(d: Date): string {
  const midnight = d.getUTCHours() === 0 && d.getUTCMinutes() === 0 && d.getUTCSeconds() === 0;
  const key = midnight
    ? d.toISOString().slice(0, 10)
    : new Intl.DateTimeFormat('en-CA', { timeZone: theDayZone(), year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  const [y, m, day] = key.split('-').map(Number);
  return `${WEEKDAYS[new Date(Date.UTC(y, m - 1, day, 12)).getUTCDay()]} ${day} ${MONTHS[m - 1]}${theYearIfNotThisOne(y)}`;
}

/*
 * AND THE YEAR, WHEN IT IS NOT THIS ONE (fix plan, pattern 4; quarter test). People and setup said "until 12 October" for a check-in that
 * runs to 12 October 2027, read in November 2026, so it read as a date long past. A day in another year says its year.
 * "This year" is the server's year, by the one clock (retest 16: Ask said "Saturday 23 January 2027" on a server whose year was 2027).
 */
export function theYearIfNotThisOne(year: number, now: Date = theQuietHoursNow()): string {
  const thisYear = Number(new Intl.DateTimeFormat('en-CA', { timeZone: theDayZone(), year: 'numeric' }).format(now));
  return year && year !== thisYear ? ` ${year}` : '';
}

/** A day as "12 October", or "12 October 2027" in another year, in a zone; with its weekday when asked. The one way a day is written. */
export function aDayInItsZone(d: Date, zone: string, weekday = false, now: Date = theQuietHoursNow()): string {
  const said = new Intl.DateTimeFormat('en-GB', { ...(weekday ? { weekday: 'long' } : {}), day: 'numeric', month: 'long', timeZone: zone }).format(d).replace(',', '');
  const year = Number(new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric' }).format(d));
  return `${said}${theYearIfNotThisOne(year, now)}`;
}

/**
 * A WEEKDAY SAID WITH ITS DATE (D-216). "I will check the papers on Wednesday" read back weeks later, or on a Wednesday, does not say
 * which Wednesday. A bare "on Wednesday" in words somebody said on a given day is the next such day on or after that day, and is said
 * in full: "on Wednesday 13 January". A weekday that already has its date beside it ("on Tuesday 12 January", "on Tuesday the 12th") is left as
 * it is: a date said with its day of the month is that date (D-02-R12-02).
 */
export function aWeekdayWithItsDate(text: string, saidOn: Date | string | null | undefined): string {
  const from = saidOn ? new Date(saidOn as any) : null;
  if (!text || !from || Number.isNaN(from.getTime())) return text;
  const key = new Intl.DateTimeFormat('en-CA', { timeZone: theDayZone(), year: 'numeric', month: '2-digit', day: '2-digit' }).format(from);
  const [y, m, d] = key.split('-').map(Number);
  const start = new Date(Date.UTC(y, m - 1, d));
  return text.replace(new RegExp(`\\bon (${WEEKDAYS.join('|')})\\b(?!,? (?:the )?\\d)`, 'gi'), (whole, day: string) => {
    const want = WEEKDAYS.findIndex((w) => w.toLowerCase() === day.toLowerCase());
    const on = new Date(start.getTime() + (((want - start.getUTCDay()) + 7) % 7) * 86400000);
    return `${whole.slice(0, 3)}${aDaySaidInFull(on)}`;
  });
}
