/*
 * A DATE IS NOT AN INVENTION (month run 11, R11-10, January 2027).
 *
 * The report's fabrication check refuses a capitalised word and a number that appear in nobody's record. In run 11 it sent
 * reports back twelve times, each a full model call, for "Tuesday" in "Tuesday 19 January" and for 14, 27 and 29 in dates such
 * as "Friday 29th". The record held those days: a line said on 19 January, a drawing "due 29th", a promise for "this Friday".
 * The model had only written the record's dates the way people write dates.
 *
 * So the check reads dates as the calendar does, not as words. The record's own dates (written in its text the way people write
 * them, and the days its lines were said) set the stretch of calendar it covers, widened by two weeks either side because people
 * name days relative to when they speak ("by Friday", "next Tuesday"). Inside that stretch, the names of its days and months are
 * not parties, and a day-of-month number is not a figure when it sits in a date that is really on that calendar: "Friday 29th"
 * only if the 29th is a Friday there, "29 January" only if January is there. A date outside the record's time, or a weekday that
 * does not match its number, is still refused, and so is every other number and name.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
/* People name a day relative to when they speak, so the record's calendar runs this far either side of its own dates. */
const ROOM_EITHER_SIDE_DAYS = 14;

const nameOf = (d: Date, part: 'weekday' | 'month', width: 'long' | 'short') =>
  d.toLocaleDateString('en-GB', { [part]: width, timeZone: 'UTC' } as Intl.DateTimeFormatOptions).toLowerCase();

const utcDay = (d: Date) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());

/* A day and a month word, read by the calendar itself: valid only if the word is a month and the day exists in it. */
function aDayOfAMonth(day: number, word: string, year: number): Date | null {
  const parsed = new Date(`${day} ${word} ${year} 12:00 UTC`);
  if (Number.isNaN(parsed.getTime()) || parsed.getUTCDate() !== day) return null;
  return new Date(utcDay(parsed));
}

/* The year that puts a yearless date nearest the record's own time. */
function inTheNearestYear(day: number, word: string, near: Date): Date | null {
  const y = near.getUTCFullYear();
  const options = [y - 1, y, y + 1].map((year) => aDayOfAMonth(day, word, year)).filter((d): d is Date => d != null);
  if (!options.length) return null;
  return options.sort((a, b) => Math.abs(a.getTime() - near.getTime()) - Math.abs(b.getTime() - near.getTime()))[0];
}

/** The calendar dates a text writes the way people write them: "19 January", "January 19, 2027", "29th of January", "2027-01-19". */
export function theDatesWritten(text: string, near: Date): Date[] {
  const out: Date[] = [];
  for (const m of text.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) {
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    if (!Number.isNaN(d.getTime())) out.push(d);
  }
  const withYear = (day: string, word: string, year?: string) =>
    year ? aDayOfAMonth(+day, word, +year) : inTheNearestYear(+day, word, near);
  for (const m of text.matchAll(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?([A-Za-z]{3,})\.?(?:,?\s+(\d{4}))?/g)) {
    const d = withYear(m[1], m[2], m[3]);
    if (d) out.push(d);
  }
  for (const m of text.matchAll(/\b([A-Za-z]{3,})\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b(?:,?\s+(\d{4}))?/g)) {
    const d = withYear(m[2], m[1], m[3]);
    if (d) out.push(d);
  }
  return out;
}

export interface TheRecordsCalendar {
  days: Date[];
  /** The names of its weekdays and months, in lower case: a weekday or a month is never an invented party. */
  names: Set<string>;
}

/** The stretch of calendar the record covers: its written dates and the days its lines were said, two weeks either side. */
export function theRecordsCalendar(text: string, daysSaid: Date[], now: Date = new Date()): TheRecordsCalendar {
  const said = daysSaid.filter((d) => d && !Number.isNaN(d.getTime()));
  const near = said.length ? new Date(Math.max(...said.map((d) => d.getTime()))) : now;
  const held = [...said, ...theDatesWritten(text, near)].map(utcDay);
  if (!held.length) held.push(utcDay(now));
  const from = Math.min(...held) - ROOM_EITHER_SIDE_DAYS * DAY_MS;
  const to = Math.max(...held) + ROOM_EITHER_SIDE_DAYS * DAY_MS;
  const days: Date[] = [];
  for (let t = from; t <= to; t += DAY_MS) days.push(new Date(t));
  const names = new Set<string>();
  for (const d of days) {
    for (const part of ['weekday', 'month'] as const) for (const width of ['long', 'short'] as const) names.add(nameOf(d, part, width));
  }
  return { days, names };
}

/**
 * Where a text writes a day of the record's calendar: the character ranges of "Friday 29th", "Tuesday 19 January",
 * "29 January 2027", "January 29" and "the 29th", each only if that day is really on the calendar with that weekday and month.
 */
export function whereItWritesTheRecordsDates(text: string, calendar: TheRecordsCalendar): Array<[number, number]> {
  const isName = (w?: string) => !!w && calendar.names.has(w.toLowerCase().replace(/\.$/, ''));
  const matches = (d: Date, w?: string) => {
    if (!w) return true;
    const word = w.toLowerCase().replace(/\.$/, '');
    return [nameOf(d, 'weekday', 'long'), nameOf(d, 'weekday', 'short'), nameOf(d, 'month', 'long'), nameOf(d, 'month', 'short')].includes(word);
  };
  const out: Array<[number, number]> = [];
  const A_DATE = /\b(?:([A-Za-z]{3,}\.?),?\s+)?(?:the\s+)?(\d{1,2})(st|nd|rd|th)?\b(?:\s+(?:of\s+)?([A-Za-z]{3,}\.?))?(?:,?\s+(\d{4}))?/g;
  for (const m of text.matchAll(A_DATE)) {
    const before = isName(m[1]) ? m[1] : undefined;
    const after = isName(m[4]) ? m[4] : undefined;
    /* A bare number is a count, not a date: it is a date only beside a weekday or month, or written as a day ("29th"). */
    if (!before && !after && !m[3]) continue;
    const day = +m[2];
    const year = m[5] && after ? +m[5] : undefined;
    const onTheCalendar = calendar.days.some(
      (d) => d.getUTCDate() === day && matches(d, before) && matches(d, after) && (year == null || d.getUTCFullYear() === year),
    );
    if (!onTheCalendar) continue;
    const start = m.index! + (before ? 0 : m[0].indexOf(m[2]));
    const end = m.index! + (after ? m[0].length : m[0].indexOf(m[2]) + m[2].length + (m[3]?.length ?? 0));
    out.push([start, end]);
  }
  return out;
}

/**
 * The report's fabrication check, computed and never asked of the model: a number, or a capitalised word mid-sentence, that is
 * in none of what the model read and is not a party label. A day written in a date on the record's calendar is neither.
 * Returns a checker for one picture at a time, saying each invention in a sentence the re-ask can carry.
 */
export function whatItInventedAgainst(whatItRead: string, partyLabels: string[], daysSaid: Date[], now: Date = new Date()) {
  const numbersItRead = new Set(whatItRead.match(/\d+/g) ?? []);
  const calendar = theRecordsCalendar(whatItRead, daysSaid, now);
  const wordsItRead = new Set(
    [...partyLabels, ...(whatItRead.match(/\b[A-Z][a-zA-Z]+\b/g) ?? []), ...calendar.names]
      .flatMap((w) => w.split(/\s+/))
      .map((w) => w.toLowerCase()),
  );
  return (picture: string): string[] => {
    const out: string[] = [];
    const itsDates = whereItWritesTheRecordsDates(picture, calendar);
    for (const m of picture.matchAll(/\d+/g)) {
      if (itsDates.some(([from, to]) => m.index! >= from && m.index! < to)) continue;
      if (!numbersItRead.has(m[0])) out.push(`it used the number ${m[0]}, which appears in nobody's record`);
    }
    const midSentence = picture.replace(/(^|[.!?]\s+)[A-Z][a-zA-Z]+/g, (m) => m.toLowerCase());
    for (const w of midSentence.match(/\b[A-Z][a-zA-Z]{2,}\b/g) ?? []) {
      if (!wordsItRead.has(w.toLowerCase()) && !/^(I|You|Your)$/.test(w)) out.push(`it named "${w}", which is not a party here and appears in nobody's record`);
    }
    return out;
  };
}
