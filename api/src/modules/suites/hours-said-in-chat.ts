import { whenItWas } from '../../common/a-date-reads-the-same-everywhere';
import { theDayZone } from '../../common/the-organisations-own-day';
import { theDayIn } from '../grounds/when-a-handoff-is-due';

/**
 * HOURS SAID IN CHAT GO TO THE TIME SHEETS SUITE, FOR BILLING ONLY (week 21, request 22, decision 10).
 *
 * "I did 6 hours on Atlas today" is read by rules, never by a model, because a day or a project nobody
 * named is the worst way to be wrong here. It is said back with the real date and the project, and it
 * is written and sent to the approver only after a yes. Nothing about it is a check-in's record, a
 * report, a pattern or a remark on how well or how much anybody works: the say-back repeats the hours
 * the person gave and says nothing about them. Whatever cannot be read for certain is asked again.
 */

export const HOURS_SUITE_OFF = 'Time sheets are not switched on in your organisation, so I have not sent or kept these hours. An admin can switch them on under Suites.';
export const HOURS_NOT_SENT = 'I have not sent it. Nothing was kept.';
export const HOURS_NOTHING_WAITING = 'There are no hours waiting to be sent. Tell me the hours again and I will ask.';

/** `onDay` where one message gives hours on several days: each entry's own day. Without it, the day of the whole. */
export interface HoursEntry { client: string; hours: number; onDay?: string }
export interface HoursSaid {
  onDay: string;
  entries: HoursEntry[];
  /** Billable or not, as the person said of these hours, only when the time sheet rules say what is billable (build step 11). */
  billable?: boolean;
  /** The hours of theirs this corrects, for its one entry: that entry is changed, never a second one added (fix round 25, I: D-15-R25-01). */
  replacesHours?: number;
}

export type HoursRead =
  | { kind: 'none' }
  | { kind: 'ask'; say: string }
  | { kind: 'ok'; said: HoursSaid };

const DAY_MS = 86_400_000;
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTH_RE = `(${MONTHS.join('|')}|${MONTHS.map((m) => m.slice(0, 3)).join('|')})`;
const WEEKDAY_RE = `(${WEEKDAYS.join('|')})`;

const HOURS_UNIT = '(?:hours?|hrs?|h)';
/* The hours as people write them in words, "three hours" (D-15-03). */
const NUMBER_WORDS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const A_NUMBER = `(\\d+(?:[.,]\\d+)?|${NUMBER_WORDS.join('|')})`;
const numberOf = (x: string) => { const i = NUMBER_WORDS.indexOf(x.toLowerCase()); return i >= 0 ? i + 1 : +x.replace(',', '.'); };
/* "6 hours", "1.5 hours", "6 hours 30 minutes", "1h07", "three hours", "half an hour", "an hour". */
const AMOUNT = new RegExp(
  `\\b(?:${A_NUMBER}\\s*${HOURS_UNIT}(?:\\s*(?:and\\s*)?(\\d{1,2})\\s*(?:minutes?|mins?)|(?<=\\dh)(\\d{2}))?\\b|(half an hour)|(an hour)|(\\d{1,3})\\s*(?:minutes?|mins?)\\b)`,
  'gi',
);
/*
 * How hours are said, in the ways people say them (found in the 4 October review): "I did", "I've put in",
 * "I just worked", "Spent 2 hours on Lakeside this morning" with no "I", "Log", "Add" and "Enter".
 */
const SAYS_HOURS = /\b(?:i|we)(?:['’]ve|\s+have)?\s+(?:(?:just|also|then|already)\s+)?(?:did|done|worked|spent|put in|logged|clocked)\b|^\s*(?:spent|worked|did|done|logged|clocked|put in)\s+(?:\d|half an hour|an hour)|\b(?:log|record|put down|add|enter)\s+(?:\d|half an hour|an hour|(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+hours?)/i;

export function soundsLikeHours(message: string): boolean {
  const t = message ?? '';
  const hasAmount = new RegExp(AMOUNT.source, 'i').test(t);
  return hasAmount && SAYS_HOURS.test(t);
}

const iso = (d: Date) => d.toISOString().slice(0, 10);
/* Today is the organisation's own day (theDayZone), never the UTC one: Nia's 2am Saturday hours in Nairobi went on Friday (D-15-R30-01). */
const midnight = (d: Date) => theDayIn(theDayZone(), d);
const monthNo = (m: string) => MONTHS.findIndex((x) => x === m || x.slice(0, 3) === m.slice(0, 3));
const longDay = (d: string) => whenItWas(new Date(`${d}T00:00:00.000Z`), 'weekdayAndDay', 'UTC');

/** "6 hours", "1 hour", "6 hours 30 minutes", "45 minutes". */
export function hoursAsRead(hours: number): string {
  const total = Math.round(hours * 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  const hp = `${h} ${h === 1 ? 'hour' : 'hours'}`;
  const mp = `${m} ${m === 1 ? 'minute' : 'minutes'}`;
  return h && m ? `${hp} ${mp}` : h ? hp : mp;
}

/** The days the hours were on: said by name, never guessed, each once, in the order they were said. */
function readTheDays(t: string, today: Date): string[] {
  const found: { at: number; day: string }[] = [];
  const add = (m: RegExpMatchArray, day: string) => found.push({ at: m.index ?? 0, day });
  const now = midnight(today);
  for (const m of t.matchAll(/\btoday\b|\bthis (?:morning|afternoon|evening)\b|\bjust now\b|\bearlier\b/g)) add(m, iso(now));
  for (const m of t.matchAll(/\byesterday\b/g)) add(m, iso(new Date(now.getTime() - DAY_MS)));
  for (const m of t.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) add(m, `${m[1]}-${m[2]}-${m[3]}`);
  for (const m of t.matchAll(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${MONTH_RE}(?:\\s+(\\d{4}))?|\\b${MONTH_RE}\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:\\s+(\\d{4}))?`, 'g'))) {
    const day = +(m[1] ?? m[5]);
    const month = monthNo(m[2] ?? m[4]);
    const given = m[3] ?? m[6];
    const y = given ? +given : now.getUTCFullYear();
    const d = new Date(Date.UTC(y, month, day));
    if (d.getUTCMonth() !== month) continue;
    /* No year said: this year, so a date still to come is refused rather than moved back a year. */
    add(m, iso(d));
  }
  for (const m of t.matchAll(new RegExp(`\\b(?:(last|on)\\s+)?${WEEKDAY_RE}\\b`, 'g'))) {
    const want = WEEKDAYS.indexOf(m[2]);
    let back = (now.getUTCDay() - want + 7) % 7;
    if (m[1] === 'last' && back === 0) back = 7;
    add(m, iso(new Date(now.getTime() - back * DAY_MS)));
  }
  return [...new Set(found.sort((a, b) => a.at - b.at).map((x) => x.day))];
}

/** Nothing is said after an amount but its day, or nothing at all: "and 5 hours on Tuesday". A name we do not know there is asked about. */
const ONLY_ITS_DAY = new RegExp(`^[\\s,.;]*(?:(?:on|for|and)\\s+)*(?:last\\s+)?(?:$|(?:today|yesterday|this|${WEEKDAY_RE}|${MONTH_RE}|\\d+(?:st|nd|rd|th)?)\\b)`, 'i');

const ASK_DAY = 'Which day was that? Tell me the day, for example today, yesterday or a date, and I will ask again.';
const ASK_HOURS = 'I could not tell how many hours that was. Tell me the number of hours and the project, for example 6 hours on Atlas, and I will ask again.';

/**
 * What a message says about hours: the project from the admin's list, the hours and the day. Anything
 * that is not certain becomes a question, never a guess.
 */
/** `corrects`: the entry of theirs a correction changes, whose client and day stand where the words do not say them (D-15-R29-01). */
export function readHours(message: string, clients: string[], today: Date = new Date(), told?: number | null, replaces?: number | null, corrects?: { client: string; onDay: string } | null): HoursRead {
  const raw = (message ?? '').trim();
  /* An amount of time is all this needs: whether the message gives hours at all is the model's reading, or the rule before it (D-15-03:
     "Put 13 hours on Volta Cement Ltd for Tuesday 12 January" holds no word on the rule's list, so it was drafted from the week instead). */
  /* The time as the model read it, however it was written ("an hour and a quarter", "two and a half hours"), when one amount is given
     (D-15-R4-01, D-15-03). The say-back still repeats it before anything is kept. */
  /* A correction says two amounts of one entry ("1 hour 15, not 1 hour 45"); the model's reading says which is the time and which it replaces
     (retest 26, D-15-R25-01: the two were read as two entries, and Nia was asked "Which project or client was 1 hour on?"). */
  const oneAmount = told && (replaces || [...raw.matchAll(AMOUNT)].length <= 1) ? told : null;
  if (!oneAmount && !new RegExp(AMOUNT.source, 'i').test(raw)) return { kind: 'none' };
  const shown = clients.map((c) => c.trim()).filter(Boolean);
  const list = [...shown].sort((a, b) => b.length - a.length);
  const listed = shown.length ? ` The ones I have are ${shown.slice(0, -1).join(', ')}${shown.length > 1 ? ' and ' : ''}${shown[shown.length - 1]}.` : '';

  const matched = [...raw.matchAll(AMOUNT)];
  /* With the model's amount and no amount the rules can find, the whole message is read for the client. */
  const found: RegExpMatchArray[] = oneAmount && (!matched.length || replaces) ? [Object.assign([''], { index: raw.length }) as unknown as RegExpMatchArray] : matched;
  const entries: HoursEntry[] = [];
  for (let i = 0; i < found.length; i++) {
    const m = found[i];
    let hours: number;
    if (oneAmount) hours = oneAmount;
    else if (m[1] !== undefined) hours = numberOf(m[1]) + ((m[2] ?? m[3]) ? +(m[2] ?? m[3]) / 60 : 0);
    else if (m[4]) hours = 0.5;
    else if (m[5]) hours = 1;
    else hours = +m[6] / 60;
    if (!Number.isFinite(hours) || hours < 0.25 || hours > 24) return { kind: 'ask', say: ASK_HOURS };

    const after = raw.slice((m.index ?? 0) + m[0].length, found[i + 1]?.index ?? raw.length);
    const tail = /^\s*(?:on|at|for|with|in|of|to)\s+(?:the\s+)?(.*)$/i.exec(after);
    /*
     * THE CLIENT IS THE ONE THE MESSAGE NAMES (D-15-03, D-15-R1-01, 20-day run). Read where it follows the hours, else, with one amount,
     * anywhere in the message: "1 hour 45 minutes today on Ashanti Cocoa", "Volta Cement Ltd, 13 hours, yesterday", or the hours said
     * again with the answer to "which client?". A client is named by its whole name or by its own first word ("Volta project"), when
     * that names only one; the say-back still asks before anything is kept.
     */
    const named = tail ? theClientNamedAt(tail[1], list) : null;
    /* Of several amounts, one with only its day after it is on the one client the message names (the Brightwater demo: "6 hours on the Cold
       Storage Market Study on Monday and 5 hours on Tuesday" was asked which project the 5 hours were on). */
    const anywhere = named ? null : found.length === 1 || ONLY_ITS_DAY.test(after) ? theClientsNamedIn(raw, list) : [];
    const client = named ?? (anywhere?.length === 1 ? anywhere[0] : null) ?? corrects?.client;
    /* No client on the list is named: ask, and never guess one from the words after "for" ("for me" is nobody, D-15-R2-01). */
    if (!client) return { kind: 'ask', say: `Which project or client was ${hoursAsRead(hours)} on? Tell me which one and I will ask again.${listed}` };
    entries.push({ client, hours });
  }

  /* A project called "March campaign" is not a day. */
  let forTheDay = raw.toLowerCase();
  for (const c of list) forTheDay = forTheDay.split(c.toLowerCase()).join(' ');
  const said = readTheDays(forTheDay, today);
  const days = said.length ? said : corrects?.onDay ? [corrects.onDay] : [];
  /* One day is every amount's; a day for each amount is taken in the order said; anything else is asked. */
  if (days.length !== 1 && (!days.length || days.length !== entries.length)) return { kind: 'ask', say: ASK_DAY };
  const toCome = days.find((d) => d > iso(midnight(today)));
  if (toCome) return { kind: 'ask', say: `${longDay(toCome)} has not come yet. Tell me the day the hours were on, and I will ask again.` };

  /* One line per project and day, and a day never holds more than a day. */
  const merged: HoursEntry[] = [];
  entries.forEach((e, i) => {
    const one = { ...e, ...(days.length > 1 ? { onDay: days[i] } : {}) };
    const same = merged.find((x) => x.client === one.client && x.onDay === one.onDay);
    if (same) same.hours += one.hours; else merged.push(one);
  });
  if (days.some((d) => merged.filter((e) => (e.onDay ?? d) === d).reduce((n, e) => n + e.hours, 0) > 24)) return { kind: 'ask', say: ASK_HOURS };
  return { kind: 'ok', said: { onDay: days[0], entries: merged } };
}

const firstWordOf = (c: string) => c.toLowerCase().split(/\s+/)[0] ?? '';
/** A client's own first word names it only when no other client on the list starts with that word, and it is a real word. */
const theFirstWordNames = (c: string, list: string[]) => firstWordOf(c).length >= 4 && list.filter((x) => firstWordOf(x) === firstWordOf(c)).length === 1;
const escape = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The client the words begin with: its whole name, or its own first word. */
function theClientNamedAt(words: string, list: string[]): string | null {
  const w = words.toLowerCase();
  const startsWith = (x: string) => w.startsWith(x) && !/[a-z0-9]/i.test(w.charAt(x.length) || ' ');
  return list.find((c) => startsWith(c.toLowerCase())) ?? list.find((c) => theFirstWordNames(c, list) && startsWith(firstWordOf(c))) ?? null;
}

/** Every client the message names anywhere, by its whole name or its own first word. */
function theClientsNamedIn(message: string, list: string[]): string[] {
  const has = (x: string) => new RegExp(`(?:^|[^a-z0-9])${escape(x.toLowerCase())}(?![a-z0-9])`, 'i').test(message);
  const whole = list.filter((c) => has(c));
  if (whole.length) return whole;
  return list.filter((c) => theFirstWordNames(c, list) && has(firstWordOf(c)));
}

const theHours = (entries: HoursEntry[]) => {
  const parts = entries.map((e) => `${hoursAsRead(e.hours)} on ${e.client}${e.onDay ? ` for ${longDay(e.onDay)}` : ''}`);
  return parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
};

/**
 * The say-back. It repeats what the person gave and says nothing about it. `notes` are the sentences
 * about billable hours under the time sheet rules ("The hours on Internal are not billable."), only
 * when the rules say what is billable; with none, the say-back is exactly as it was.
 */
/** What is done with the hours: logged, or the one entry they correct changed to them. */
const theChange = (said: HoursSaid) => (said.replacesHours && said.entries.length === 1
  ? `change the ${hoursAsRead(said.replacesHours)} on ${said.entries[0].client} for ${longDay(said.onDay)} to ${hoursAsRead(said.entries[0].hours)}`
  : `log ${theHours(said.entries)}${said.entries.some((e) => e.onDay) ? '' : ` for ${longDay(said.onDay)}`}`);

export function hoursSaidBack(said: HoursSaid, approverFirstName: string | null, notes: string[] = []): string {
  return [`Shall I ${theChange(said)} and send it to ${approverFirstName ?? 'an admin'} to approve?`, ...notes].join(' ');
}

export function hoursSent(said: HoursSaid, approverFirstName: string | null): string {
  const done = theChange(said).replace(/^log /, 'logged ').replace(/^change /, 'changed ');
  return `I have ${done} and sent it to ${approverFirstName ?? 'an admin'} to approve. It is not approved until they decide, and you will see it under your hours.`;
}
