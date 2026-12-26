/**
 * A DATE READS THE SAME EVERYWHERE. The client mirror of api/src/common/a-date-reads-the-same-everywhere.ts:
 * one formatter, one language, and a guard that fails any date formatted anywhere else (fix plan
 * B10). The purpose names what the reader is looking at, so a change of house style is one line.
 *
 * The zone is the reader's own browser unless a surface sets one - the back office sets the
 * company's display timezone once it knows it, so a board dated there says the same day to
 * everybody who opens it.
 */
export type DatePurpose = 'day' | 'dayAndMonth' | 'dayAndMonthLong' | 'full' | 'monthAndYear' | 'dayAndTime' | 'time' | 'weekdayAndDay' | 'weekday' | 'hourOfDay' | 'shortWeekdayAndDay' | 'shortWeekday' | 'dayOfMonth' | 'month'

export const THE_LANGUAGE = 'en-GB'

const OPTIONS: Record<DatePurpose, Intl.DateTimeFormatOptions> = {
  day: { day: 'numeric', month: 'short', year: 'numeric' },
  dayAndMonth: { day: 'numeric', month: 'short' },
  dayAndMonthLong: { day: 'numeric', month: 'long' },
  full: { day: 'numeric', month: 'long', year: 'numeric' },
  monthAndYear: { month: 'short', year: 'numeric' },
  dayAndTime: { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' },
  time: { hour: '2-digit', minute: '2-digit' },
  weekdayAndDay: { weekday: 'long', day: 'numeric', month: 'long' },
  weekday: { weekday: 'long' },
  hourOfDay: { hour: 'numeric', minute: '2-digit', hour12: true },
  /* "Wed 23 Sept", a session's row on the list of every session (U.9, sessions.txt). */
  shortWeekdayAndDay: { weekday: 'short', day: 'numeric', month: 'short' },
  /* The parts of a stretch of days on the leave board (U.17, suite-leave.txt): "Thursday 1 and Friday
     2 October", "Thu 8 to Fri 9 Oct". */
  shortWeekday: { weekday: 'short' },
  dayOfMonth: { day: 'numeric' },
  month: { month: 'long' },
}

let theDisplayTimezone: string | undefined

/** The zone dates are said in: the one a surface set, or else the product's own (West Africa), for the few that always named one. */
export function theZoneDatesAreIn(): string {
  return theDisplayTimezone ?? 'Africa/Lagos'
}

export function setDisplayTimezone(tz: string | null | undefined): void {
  if (!tz) return
  try {
    new Intl.DateTimeFormat(THE_LANGUAGE, { timeZone: tz })
    theDisplayTimezone = tz
  } catch {
    /* Not a zone this browser knows; the reader's own stands. */
  }
}

/**
 * TODAY, AS THE ORGANISATION COUNTS IT (Halden quarter test, R94). The setup card worked out "today", "tomorrow" and the dates its
 * check-ins open on from the browser's own day, so a lead whose computer is in another zone, or near midnight, read a preview a
 * day out from the check-in the server makes. Today is the day in the organisation's own zone, which the server names
 * (`organizationTimeZone`, set by who-the-server-says-you-are; before sign-in, the product's own zone, as the server uses), given as
 * the start of that day so every preview counts whole days from it.
 */
/*
 * AND COUNTED FROM THE SERVER'S CLOCK, NOT THE BROWSER'S (Msingi round 6, R6-9). The setup card said the first check-in opens on "Friday 11
 * December" for one the server opens on 6 November: the browser's own date was used. The server says its now with who you are (GET
 * /auth/me), and the difference from this browser's clock is kept, so today is the server's today, in the organisation's zone.
 */
let theServersClockIsAhead = 0

export function theServerSaysNowIs(serverNow: string | null | undefined, heardAt: number = Date.now()): void {
  const t = serverNow ? Date.parse(serverNow) : NaN
  if (Number.isFinite(t)) theServersClockIsAhead = t - heardAt
}

/** Now, by the server's clock. */
export function theServersNow(): Date {
  return new Date(Date.now() + theServersClockIsAhead)
}

export function theOrganisationsToday(now: Date = theServersNow()): Date {
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: theZoneDatesAreIn(), year: 'numeric', month: '2-digit', day: '2-digit' }).format(now).split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function whenItWas(d: Date | string | number | null | undefined, purpose: DatePurpose, timeZone?: string): string {
  if (d === null || d === undefined || d === '') return ''
  const date = d instanceof Date ? d : new Date(d)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString(THE_LANGUAGE, { ...OPTIONS[purpose], timeZone: timeZone ?? theDisplayTimezone })
}

/**
 * THE LAST DAY OF SOMETHING, WITH ITS YEAR WHEN THE YEAR IS NOT THE ONE IT IS COUNTED FROM (journey
 * test, 12 October 2026). A check-in made on 11 October 2026 to run a year said "until 11 October" on
 * its invitation and in setup, which reads as the day it was made. The year is said only when it
 * differs, so "until 30 September" stays as the prototype has it. Counted from the server's now, never the browser's: the invitation
 * page said "until 26 March 2027" on a server whose year is 2027 (retest 16).
 */
export function theLastDay(end: Date | string | number | null | undefined, from: Date | string | number = theServersNow(), timeZone?: string): string {
  if (end === null || end === undefined || end === '') return ''
  const e = end instanceof Date ? end : new Date(end)
  const f = from instanceof Date ? from : new Date(from)
  if (Number.isNaN(e.getTime())) return ''
  const year = (d: Date) => Number(d.toLocaleString(THE_LANGUAGE, { year: 'numeric', timeZone: timeZone ?? theDisplayTimezone }))
  return whenItWas(e, Number.isNaN(f.getTime()) || year(e) === year(f) ? 'dayAndMonthLong' : 'full', timeZone)
}
