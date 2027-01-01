import { A_DAY_IN_A_SENTENCE } from './plain-words';
import { whenItWas } from '../../common/a-date-reads-the-same-everywhere';
import { theDayTheyMeant, theDateNamedIn } from '../grounds/when-a-handoff-is-due';

/**
 * EACH EARLIER THING HAS ITS DAY, AND THE MODEL KNOWS WHAT DAY IT IS TODAY (messages test, third run, items 7, 10, 12 and 13).
 *
 * The check-in gave the model a person's earlier words and promises with no day on them, and never said what day it was. So it
 * counted their "yesterday", "tomorrow" and "on Friday" from today:
 *  - Brian said on Monday 12 October "I will send the draft reply to Wanjiru for her review tomorrow." On Tuesday he was asked "Did
 *    you send it to her yesterday?" and then "What made it miss the internal deadline for Wanjiru's review?". Nothing was due yet.
 *  - Aisha said on Tuesday 13 October "I chased the client's HR manager yesterday, on Monday." On Wednesday she was asked why calling
 *    again would work "when chasing them yesterday didn't".
 *  - David said on Monday 12 October he would finish the review "by Friday, October 16th". On Wednesday he was asked "What happened
 *    with that review by Friday, October 16th?". Amos was asked on Wednesday what happened at Westlands Pharmacy on Friday.
 *
 * THE FIX IS FACTS, NOT A SCRIPT. The model is told today's day, the day each earlier line was said, and, for each thing they said
 * they would do, the day it was for, counted from the day it was said, and whether that day has come. It still writes every word.
 */

export const DAY = 86_400_000;
const dayIn = (d: Date, zone?: string) => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: zone || 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  const [y, m, dd] = parts.split('-').map(Number);
  return Date.UTC(y, m - 1, dd);
};
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const days = (n: number) => `${n < NUMBERS.length ? NUMBERS[n] : n} ${n === 1 ? 'day' : 'days'}`;

/** "Wednesday 14 October", in the organisation's own zone. */
export function theDay(d: Date | string, zone?: string): string {
  return whenItWas(new Date(d), 'weekdayAndDay', zone);
}

/** What day it is, with its year: on 1 January 2027 a closing summary was told only "Friday 1 January", and gave December's days as 2020. Every model told the day is told it here. */
export const todayIs = (now: Date, zone?: string): string => `TODAY IS ${theDay(now, zone)} ${new Date(dayIn(now, zone)).getUTCFullYear()}.`;

/**
 * The line that tells the model what day it is, and how to count a day somebody named. `openedOn` is the day this session opened, the period
 * it is for (channels month, run 11, R11-19): Zawadi's Friday spending check-in opened on Friday 5 February, she answered "KES 74,200" on
 * Saturday morning, and was asked "Which Friday does the KES 74,200 spending report cover?", because the model knew only that today was
 * Saturday. The session says which period it is; the model is told so, and still writes every word.
 */
export function todayForTheModel(now: Date, zone?: string, openedOn?: Date | string | null): string {
  const opened = openedOn ? new Date(openedOn) : null;
  const theSession = opened && !Number.isNaN(opened.getTime()) && theDay(opened, zone) !== theDay(now, zone)
    ? `This check-in is the one that opened on ${theDay(opened, zone)}, and what they tell you in it is for that period unless they say it is for another.`
    : null;
  return [
    todayIs(now, zone),
    ...(theSession ? [theSession] : []),
    `Each earlier thing below says the day it was said. ${A_DAY_IN_A_SENTENCE}`,
    'Never ask what happened on a day that has not come yet, and never say something was missed or late before its day has passed.',
  ].join(' ');
}

/**
 * The day a promise was for, from the day it was said: "said on Monday 12 October; "tomorrow" was Tuesday 13 October, which is
 * today". Empty where nothing on record says when it was said.
 */
export function theDayAPromiseWasFor(whenSaid: string | null | undefined, saidOn: Date | string | null | undefined, now: Date, zone?: string): string {
  if (!saidOn) return '';
  const on = new Date(saidOn);
  if (Number.isNaN(on.getTime())) return '';
  const said = ` (said on ${theDay(on, zone)}`;
  const when = String(whenSaid ?? '').trim();
  if (!when) return `${said})`;
  /* Counted from the day it was said, in their zone. */
  const localSaidOn = new Date(dayIn(on, zone));
  const due = theDayTheyMeant(when, localSaidOn);
  if (!due) return `${said}, "${when}")`;
  const gap = Math.round((due.getTime() - dayIn(now, zone)) / DAY);
  const dueDay = whenItWas(due, 'weekdayAndDay', 'UTC');
  const where = gap === 0 ? 'today' : gap < 0 ? `${days(-gap)} ago` : `${days(gap)} from now, so it has not come yet`;
  return `${said}, "${when}", which is ${dueDay}, ${where})`;
}

const capital = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);

/**
 * THE DAYS AN EARLIER LINE NAMES, COUNTED FROM THE DAY IT WAS SAID (D-02-R7-01, 20-day run, retest 7). Achieng wrote on Friday 15 January
 * "The insurer emailed Musa on Thursday". Told only that and today's day, the model counted the Thursday forward and asked her on Saturday 16
 * January what had been done "since the insurer's email on Thursday 21 January". The product counts the calendar; the model reads the line.
 * A weekday on its own can be either side of the day it was said, so both are given and the model reads from their words which one they
 * meant; "yesterday", "today", "tomorrow", "next" and "last" name one day. Empty where the line names no day.
 */
export function theDaysALineNames(text: string, saidOn: Date | string, zone?: string, now?: Date): string {
  const said = dayIn(new Date(saidOn), zone);
  /*
   * AND WHETHER EACH DAY HAS COME YET (20-day run, retest 12, D-02-R12-02). Achieng wrote on Saturday 16 January "the electrician is coming
   * Monday morning"; that Saturday Wairimu was asked whether the visit "happened as booked". A day still to come is said to be still to come.
   */
  const today = now ? dayIn(now, zone) : null;
  const day = (offset: number) => whenItWas(new Date(said + offset * DAY), 'weekdayAndDay', 'UTC');
  const toCome = (offset: number) => (today !== null && said + offset * DAY > today ? ', a day that has not come yet' : '');
  const notes: string[] = [];
  const seen = new Set<string>();
  const t = String(text ?? '');
  for (const m of t.matchAll(/\b(?:(next|last|this coming)\s+)?(yesterday|today|tonight|tomorrow|sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b(?:,?\s+(?:the\s+)?\d{1,2}(?:st|nd|rd|th)?(?:\s+(?:of\s+)?[a-z]+)?)?/gi)) {
    const words = m[0].replace(/\s+/g, ' ');
    const key = words.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    /* A day said with its date is that date (theDayTheyMeant reads the date before the weekday). */
    const dated = theDateNamedIn(words, new Date(said));
    if (dated) { const offset = Math.round((dated.getTime() - said) / DAY); notes.push(`"${words}" there is ${day(offset)}${toCome(offset)}`); continue; }
    const which = (m[1] ?? '').toLowerCase();
    const named = m[1] ? `${m[1]} ${m[2]}` : m[2];
    /* The one day reader counts each day; a weekday alone can be either side of the day it was said, so both of its readings are given. */
    const offsetOf = (looking: 'ahead' | 'back') => Math.round((theDayTheyMeant(named, new Date(said), looking)!.getTime() - said) / DAY);
    const before = offsetOf('back');
    const after = offsetOf('ahead');
    if (which || before === after) { notes.push(`"${named}" there is ${day(after)}${after < 0 ? '' : toCome(after)}`); continue; }
    if (after === 7) notes.push(`"${named}" there is the day they said it, ${day(0)}, unless they meant the one before, ${day(before)}, or the one after, ${day(after)}${toCome(after)}`);
    else notes.push(`"${capital(named)}" there is ${day(before)} if it came before they said it, or ${day(after)} if after${toCome(after)}`);
  }
  return notes.length ? ` (${notes.join('; ')}.)` : '';
}

/**
 * An earlier line, with the day it was said and the days it names. Where the line was read when it was said (`readBack`, the assessment's
 * own sentence for it, which holds the date it was read as), that reading is given and the weekday is not counted again (20-day run, retest
 * 9, D-02-R7-01: "the Wednesday night KPLC outage", said on Saturday 16 January and read then as Wednesday 13 January, was asked about in the
 * next check-in's opening as "Wednesday 20 January night", because the model was given both Wednesdays and picked the wrong one).
 */
export function aLineWithItsDay(text: string, saidOn: Date | string | null | undefined, zone?: string, readBack?: string | null, now?: Date): string {
  const read = String(readBack ?? '').trim();
  /* The days the reading names, each with whether it has come yet, so a day still to come is never asked about as past. */
  if (read) return `- ${saidOn ? `On ${theDay(saidOn, zone)} they said` : 'They said'} "${text}", which was read back to them then as "${read}" Say any day in it as that reading gives it.${saidOn ? theDaysALineNames(read, saidOn, zone, now) : ''}`;
  return saidOn ? `- On ${theDay(saidOn, zone)} they said "${text}"${theDaysALineNames(text, saidOn, zone, now)}` : `- "${text}"`;
}
