import { saidAsADay } from '../suites/who-is-away';
import { theDaysAskedAbout, type AwayRow } from './your-own-requests-asked-about';

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const NAMES = MONTHS.map((m) => m.charAt(0).toUpperCase() + m.slice(1));

/**
 * THE PERIOD ASKED ABOUT, A MONTH INCLUDED (D-13-09). "Who is off in February, and are there any clashes?" was answered for the next two
 * weeks, in January, because only "this week", "next week", "today" and "tomorrow" were read. A month named is that month, the next one of
 * that name from today (this month when it is now); anything else is read as before. Only the reader of the question's words: who is off is
 * still the leave board's.
 */
export function thePeriodAskedAbout(message: string, today: Date): ReturnType<typeof theDaysAskedAbout> {
  const s = String(message ?? '').toLowerCase();
  /* Every month named, from the first to the last, so "June and July" reads both (D-13-R27-01: only June was read). */
  const named = MONTHS.map((m, i) => (new RegExp(`\\b${m}\\b`).test(s) && !(m === 'may' && !/\bin\s+may\b|\bmay\s+\d|\b\d+\s+may\b/.test(s)) ? i : -1)).filter((i) => i >= 0);
  if (!named.length) return theDaysAskedAbout(message, today);
  const yearOf = (i: number) => today.getUTCFullYear() + (i < today.getUTCMonth() ? 1 : 0);
  const at = (i: number) => yearOf(i) * 12 + i;
  const [i, j] = [named.reduce((a, b) => (at(b) < at(a) ? b : a)), named.reduce((a, b) => (at(b) > at(a) ? b : a))];
  const from = new Date(Date.UTC(yearOf(i), i, 1));
  const to = new Date(Date.UTC(yearOf(j), j + 1, 0));
  const start = from < today && i === today.getUTCMonth() ? new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())) : from;
  const said = named.length === 1 ? `in ${NAMES[i]}` : `in ${named.sort((a, b) => at(a) - at(b)).map((k) => NAMES[k]).join(', ').replace(/, ([^,]*)$/, ' and $1')}`;
  return { from: start, to, said } as ReturnType<typeof theDaysAskedAbout>;
}

/**
 * WHO IS OFF AT THE SAME TIME, WITH THE DAYS (D-13-R3-01, D-13-R4-03). Said whenever two or more requests are in the period, however the
 * question was put ("any clashes?", "will I have two people out at once on any day?"), so it is never tied to particular words. Empty when
 * fewer than two are.
 *
 * READ BY THE DAY, NOT BY THE PAIR OF REQUESTS (D-13-R5-01). Brian held two approved requests, 1 to 3 March and 3 to 4 March, and Clare read
 * "Brian Mugisha S13 and Daniel Ochieng S13 are both off from Tuesday 2 March to Wednesday 3 March and on Wednesday 3 March", with nothing
 * about Brian being booked off twice on 3 March. Each person's days are now one set, the days two people share are said as one span, and a
 * person whose own requests cover the same day is said too.
 */
export function theClashesSaid(rows: AwayRow[]): string {
  if (rows.length < 2) return '';
  /* Each person's days off, with how many of their requests cover each one. */
  const days = new Map<string, Map<string, number>>();
  for (const r of rows) {
    const mine = days.get(r.name) ?? new Map<string, number>();
    for (const d of theDaysFrom(r.startsOn, r.endsOn)) mine.set(d, (mine.get(d) ?? 0) + 1);
    days.set(r.name, mine);
  }
  /* The reader, when one of them, is said first: "You and Baraka are both off". */
  const names = [...days.keys()].sort((p, q) => Number(q === 'You') - Number(p === 'You') || p.localeCompare(q));
  const out: string[] = [];
  for (let a = 0; a < names.length; a++) for (let b = a + 1; b < names.length; b++) {
    const shared = [...days.get(names[a])!.keys()].filter((d) => days.get(names[b])!.has(d)).sort();
    if (shared.length) out.push(`${names[a]} and ${names[b]} are both off ${listed(theSpans(shared))}.`);
  }
  for (const n of names) {
    const twice = [...days.get(n)!].filter(([, c]) => c > 1).map(([d]) => d).sort();
    if (twice.length) out.push(`${n === 'You' ? 'You have' : `${n} has`} two leave requests that both cover ${listed(theSpans(twice).map((s) => s.replace(/^on /, '')))}.`);
  }
  return out.length ? out.join(' ') : 'Nobody’s leave overlaps with anybody else’s.';
}

const aDay = (d: string) => new Date(`${d}T00:00:00.000Z`);
const theDayAfter = (d: string) => new Date(aDay(d).getTime() + 86_400_000).toISOString().slice(0, 10);

/** Every day from the first to the last, as YYYY-MM-DD. */
function theDaysFrom(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from.slice(0, 10); d <= to.slice(0, 10) && out.length < 400; d = theDayAfter(d)) out.push(d);
  return out;
}

/** Days in order, said as spans: "from Tuesday 2 March to Wednesday 3 March", "on Friday 5 March". */
function theSpans(sorted: string[]): string[] {
  const spans: [string, string][] = [];
  for (const d of sorted) {
    const last = spans[spans.length - 1];
    if (last && theDayAfter(last[1]) === d) last[1] = d;
    else spans.push([d, d]);
  }
  return spans.map(([f, t]) => (f === t ? `on ${saidAsADay(f)}` : `from ${saidAsADay(f)} to ${saidAsADay(t)}`));
}

const listed = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
