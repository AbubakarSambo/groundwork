import { theDayZone } from '../../common/the-organisations-own-day';
import { theQuietHoursNow } from '../../common/the-clock';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAY = '(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday) ';
/* A sentence that tells somebody what to do: a next step, or what a person needs to or should do. "It was due by 30 September" reports
   a day and is never touched. */
const AN_ADVICE = /\bThe next step is\b|\b(?:needs?|has|have) to\b|\bshould\b/;
const A_DEADLINE = new RegExp(`,? (?:before|by) (?:${WEEKDAY})?(\\d{1,2}) (${MONTHS.join('|')})(?: (\\d{4}))?`, 'g');
/* The day the advice says to do it on: "Musa needs to confirm the vessel on Tuesday 5 January" (retest 16). Read only after the advice,
   and never a day that says what something is ("the vessels arriving on 6 January", "due on 8 January"), which reports a day. */
const A_DAY_TO_DO_IT = new RegExp(`(?<!ing|ed|due),? on (?:${WEEKDAY})?(\\d{1,2}) (${MONTHS.join('|')})(?: (\\d{4}))?`, 'g');
/* Any day a sentence names, with or without its weekday or year. */
const A_DAY = new RegExp(`(\\d{1,2}) (${MONTHS.join('|')})(?: (\\d{4}))?`, 'g');
/* A question that asks what happened: "Did the 6 January vessel leave?" */
const ASKS_WHAT_HAPPENED = /^\s*(?:Did|Was|Were|Has|Have|Had)\b/;

/**
 * ADVICE NEVER POINTS AT A DAY ALREADY PAST (D-216, day 02 retest 7). A report written on 4 January said "The next step is for Musa
 * Kiprono to check papers for both vessels before Wednesday 6 January", and on 13 January it still did: a stored report is not rebuilt by
 * opening it. Where the report and the board are served, a sentence of advice keeps what is to be done and loses a deadline that has passed:
 * the board story's "Thabo needs to resend both signed quotes by Wednesday 6 January" read on 13 January (retest 8) as much as a next
 * step. Only "before" or "by" a day: what happened on a day is never touched. Today is the clock the rest of the product asks (the-clock).
 */
export function aPastDayIsNeverAdvised<T>(value: T, now: Date = theQuietHoursNow()): T {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: theDayZone(), year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  const [ty, tm, td] = today.split('-').map(Number);
  const start = Date.UTC(ty, tm - 1, td);
  const past = (d: string, month: string, year?: string) => {
    const m = MONTHS.indexOf(month);
    let y = year ? Number(year) : ty;
    /* With no year, the day nearest today: "6 January" read in December is next January. */
    if (!year && Date.UTC(y, m, Number(d)) - start > 183 * 86400000) y -= 1;
    if (!year && start - Date.UTC(y, m, Number(d)) > 183 * 86400000) y += 1;
    return Date.UTC(y, m, Number(d)) < start;
  };
  const walk = (v: any): any => {
    if (typeof v === 'string') return v.replace(/[^.?!]+[.?!]?/g, (part) => {
      /*
       * A QUESTION ASKS WHAT HAPPENED ON A PAST DAY, OR IT IS NOT ASKED (retest 16). "Will 40 be sold by 30 October?" asks about a day to
       * come and keeps it, as a question about a target's own day does; "Did the 6 January vessel leave?" asks what happened and keeps it. "Which of the 6 or 8 January vessels will
       * clear first?", read on 14 January, plans around days already gone, so it is not served.
       */
      /* A target's own day stays in a question asked of it ("Will 40 be sold by 30 October?"): that is the aim as it was set. */
      if (part.trim().endsWith('?')) return ASKS_WHAT_HAPPENED.test(part) || ![...part.replace(A_DEADLINE, '').matchAll(A_DAY)].some((m) => past(m[1], m[2], m[3])) ? part : '';
      const advice = AN_ADVICE.exec(part);
      if (!advice) return part;
      const gone = (whole: string, d: string, month: string, year?: string) => (past(d, month, year) ? '' : whole);
      /* A deadline anywhere in it goes; a day to do it on goes only after the advice, so "On 4 January she said she needs to" keeps its day. */
      return part.slice(0, advice.index).replace(A_DEADLINE, gone) + part.slice(advice.index).replace(A_DAY_TO_DO_IT, gone).replace(A_DEADLINE, gone);
    });
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object' && !(v instanceof Date)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    return v;
  };
  return walk(value);
}
