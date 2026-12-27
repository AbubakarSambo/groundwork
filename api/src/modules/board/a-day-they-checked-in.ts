import { CLOSED_BY_THE_CLOCK } from '../../common/closed-by-the-clock';
import { isAnAnswer } from '../grounds/an-answer-includes-a-refusal';

/**
 * A DAY THEY CHECKED IN, COUNTED FROM WHAT ACTUALLY HAPPENED (polish round 15, Drop Access and Muchemi & Co).
 *
 * Kevin answered on WhatsApp every working day from Monday 12 to Friday 16 October. On Monday evening he pressed the button in his
 * invitation email, which opened Tuesday's session early; nothing more was said in it, and the clock closed it on Tuesday morning. His
 * Tuesday answer came that afternoon and opened the next session. Every surface counted the closed one as a check-in he missed: his
 * board read "Kevin did five of six check-ins ... On Tuesday 13 October, the check-in was not done", the weekly letter "Kevin missed
 * one of six", his own page "In session 2, you did not check in before it closed", and the morning "on time 4 days running". Peter's
 * own page read "4 of 5 check-ins on time" when he had answered on two days, because sessions closed with nothing from him counted as
 * done.
 *
 * One reading, for every surface:
 *   - A check-in is done when they answered in it: any channel, any time, whatever its status. A session closed with nothing from them
 *     was not done.
 *   - A session they answered is on the day of their first answer. One with no answer is on the day it opened, never the day the clock
 *     closed it.
 *   - On a check-in that opens each working day, a session with no answer, on a day they answered another session of the same check-in,
 *     is not a missed day: they checked in that day. That day counts once, as done. (Once a week or less often, each session is its own
 *     check-in: answering last week's late does not answer this week's.)
 *   - On time: their first answer came before the next session opened, for every kind of check-in (Hafsah, 25 December 2026).
 */
export interface ASessionAsItHappened {
  id?: string;
  sessionNumber?: number | null;
  status: string;
  availableFrom?: Date | string | null;
  createdAt?: Date | string | null;
  completedAt?: Date | string | null;
  closedReason?: string | null;
  /** How many answers of theirs it holds, where that was read. */
  answers?: number | null;
  /** When they first answered in it, where that was read. */
  firstAnsweredAt?: Date | string | null;
  /** The first thing they sent to the check-in in this session's window, on a session with no turn of theirs (did-they-say-anything.ts). */
  sentInItsWindowAt?: Date | string | null;
  /** Their own turns in it, as a row read with its person turns carries them: read where `answers` was not counted. */
  turns?: unknown[] | null;
}

const at = (d: Date | string | null | undefined): Date | null => {
  if (!d) return null;
  const x = new Date(d);
  return Number.isNaN(x.getTime()) ? null : x;
};

/** The day a moment falls on in the zone, as YYYY-MM-DD. */
export const theDayIn = (d: Date | string, zone: string): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(d));

/**
 * They answered in it, by the one rule the session's count reads (reports/how-many-have-answered.ts): finished or declined, and not a
 * session the clock closed with nothing from them. This counted their typed answers instead, so a check-in finished without a typed turn
 * (a document sent in, a record made before the conversation was kept) was "not done" here while the board counted it done: Baraka's
 * morning read "Kito hasn't checked in the last 5 times" while his board said Kito had (release test, 21 November 2026).
 */
export function theyAnsweredIn(s: ASessionAsItHappened): boolean {
  /* They sent something to the check-in while this session was the one to answer: answered, whatever its status (did-they-say-anything.ts). */
  if (at(s.sentInItsWindowAt)) return true;
  /* An answer of theirs in it is an answer while it is still open: Esther Wambui answered by email, and the board said "has not checked in
     yet" beside her own incident line until the session closed (D-12-R2-01). */
  if (anAnswerOfTheirsIn(s)) return true;
  const status = String(s.status ?? '').toUpperCase();
  if (status !== 'COMPLETED' && status !== 'DECLINED') return false;
  if (s.closedReason !== CLOSED_BY_THE_CLOCK) return true;
  /* Closed by the clock: an answer only where something of theirs is in it. */
  return anAnswerOfTheirsIn(s);
}
const anAnswerOfTheirsIn = (s: ASessionAsItHappened): boolean =>
  typeof s.answers === 'number' ? s.answers > 0 : Array.isArray(s.turns) ? s.turns.length > 0 : !!at(s.firstAnsweredAt);

/** When the session opened for them. */
export const whenItOpened = (s: ASessionAsItHappened): Date | null => at(s.availableFrom) ?? at(s.createdAt);

/** When they answered in it: their first answer, else when it was finished. Null when they did not answer. */
export function whenTheyAnswered(s: ASessionAsItHappened): Date | null {
  if (!theyAnsweredIn(s)) return null;
  return at(s.firstAnsweredAt) ?? at(s.sentInItsWindowAt) ?? at(s.completedAt);
}

/** The day this session is counted on: the day of their first answer, or, with no answer, the day it opened. */
export function theDayItCountsOn(s: ASessionAsItHappened, zone: string): string | null {
  const d = whenTheyAnswered(s) ?? whenItOpened(s) ?? at(s.completedAt);
  return d ? theDayIn(d, zone) : null;
}

/** The days they answered a session on. */
export function theDaysTheyCheckedIn(sessions: readonly ASessionAsItHappened[], zone: string): Set<string> {
  const days = new Set<string>();
  for (const s of sessions) {
    const d = whenTheyAnswered(s);
    if (d) days.add(theDayIn(d, zone));
  }
  return days;
}

/** A session with no answer from them, on a day they answered another session of the same check-in: not a missed day. */
export function aQuietSessionOnADayTheyCheckedIn(s: ASessionAsItHappened, all: readonly ASessionAsItHappened[], zone: string): boolean {
  if (theyAnsweredIn(s)) return false;
  const day = theDayItCountsOn(s, zone);
  return !!day && theDaysTheyCheckedIn(all, zone).has(day);
}

/**
 * ON TIME, ONE RULE FOR EVERY KIND OF CHECK-IN, DAILY INCLUDED (Hafsah, 25 December 2026): answered before the next one opened. With no
 * next one opened yet, an answer is on time. Every count of on time reads this, through the account and through theCheckInsCounted.
 */
export function answeredBeforeTheNextOpened(s: ASessionAsItHappened, next: ASessionAsItHappened | null | undefined): boolean {
  const answered = whenTheyAnswered(s);
  if (!answered) return false;
  const opens = next ? whenItOpened(next) : null;
  return !opens || answered.getTime() < opens.getTime();
}

/** The first answer of theirs in each session, from their own turns. */
export function theFirstAnswerIn(turns: readonly { checkInId?: string | null; at?: Date | string | null; createdAt?: Date | string | null }[]): Map<string, Date> {
  const first = new Map<string, Date>();
  for (const x of turns) {
    const when = at(x.at ?? x.createdAt);
    if (!x.checkInId || !when) continue;
    const had = first.get(x.checkInId);
    if (!had || when < had) first.set(x.checkInId, when);
  }
  return first;
}

/** One check-in, counted: a session of theirs, or, on a check-in that opens each working day, one working day. */
export interface ACheckInCounted {
  /** The session it was answered in, or the one open that day. */
  checkInId: string | null;
  sessionNumber: number | null;
  /** YYYY-MM-DD, in the zone. */
  day: string | null;
  done: boolean;
  /** An answer of theirs is in it and it is not finished: started, by the one count, never done (D-03-R4-02). */
  started: boolean;
  onTime: boolean;
  specific: boolean;
  /** Finished, and no grade of whether it named the item, what changed and the day is written: neither named nor not named (D-12-R3-02). */
  notReadYet: boolean;
  /** Of those, Groundwork is still reading it, by the read's one owner: only this says "Groundwork is still reading it" (one-source audit, R5). */
  beingRead: boolean;
}

export interface ASessionToCount extends ASessionAsItHappened {
  id: string;
  sessionNumber: number;
  /** Its own read of how specific it was, made once it is finished. */
  specificityLevel?: string | null;
  specificityDimensions?: unknown;
}

/**
 * SPECIFIC, BY ITS OWN READ, AND NEVER JUDGED BEFORE THAT READ (20-day run, D-12-R3-02). A session is read for whether it named the item,
 * what changed and the day when it is finished. Mercy Jeptoo answered by email, naming the bank branch, the Wednesday and the ID copies that
 * came on Tuesday; her session was still open, so it had no read yet, and her record said "It did not name the item, what changed and the
 * day." An answer in a session not finished yet is not judged on this until it is read. One reading for the person's record and My work.
 */
/*
 * THE ONE RULE FOR EVERY READER (20-day run, retest 7, D-12-R3-02). Peter Langat's row said his check-in named the item, what changed and the
 * day, and Ask counted it as not specific, because Ask read the level alone. The level is an average over every turn, and on the night run's
 * 50 read sessions it was 'vague' every time, beside a checkable turn naming the deal, the units and the day; read alone it would tell Kevin
 * and Mercy that none of their check-ins named anything. So the rule stays, and Ask reads it too.
 */
export function aCheckInWasSpecific(s: Pick<ASessionToCount, 'specificityLevel' | 'specificityDimensions'>): boolean {
  return s.specificityLevel === 'specific' || (s.specificityDimensions as any)?.checkable === 'specific';
}

/**
 * STARTED AND NOT FINISHED, OR FINISHED, BY THE ONE COUNT (reports/how-many-have-answered.ts). Grace Kunihira's check-in had been open since
 * 15 January with 4,200 of 6,000 nets in it, and her record said "Grace did one of one check-in, and it was on time. Groundwork is still
 * reading it." while the count said she had started and not finished (D-03-R4-02, D-12-R3-02). A session with an answer of theirs is done
 * once it is finished (isAnAnswer); before that it is started, and said so.
 */
const finished = (s: ASessionAsItHappened): boolean => isAnAnswer({ status: String(s.status ?? '').toUpperCase(), completedAt: s.completedAt ?? null });

/**
 * THE CHECK-INS THAT WERE DUE, AND WHICH WERE DONE, BY THE ACCOUNT'S ONE COUNT (the-account.ts checkIns; fix round 27, AA). Each session is
 * its own check-in, whatever the cadence: those that were due or that they answered, leaving out a quiet one on a day they answered another.
 * Done is finished with an answer of theirs, and on time is answered before the next one opened (Hafsah, 25 December 2026). The count by
 * working day and the on-time rule by the day a session opened are gone: they made the person's record say 5 of 6 where the account said 6.
 */
export function theCheckInsCounted(
  sessions: readonly ASessionToCount[],
  o: {
    now: Date; zone: string; due: (s: ASessionToCount) => boolean;
    /**
     * The check-ins whose answers Groundwork is still reading, by id, from the one owner of that (conversation/the-read-is-owed.ts,
     * `theAnswersStillBeingRead`). "Groundwork is still reading it" is said from this, never from a grade not written yet: a grade that
     * never came is not a read under way (one-source audit, R5).
     */
    beingRead: ReadonlySet<string>;
  },
): ACheckInCounted[] {
  const ordered = [...sessions].sort((a, b) => a.sessionNumber - b.sessionNumber);
  return ordered.map((s, k): ACheckInCounted | null => {
    const answered = theyAnsweredIn(s);
    if ((!o.due(s) && !answered) || aQuietSessionOnADayTheyCheckedIn(s, ordered, o.zone)) return null;
    const done = answered && finished(s);
    return { checkInId: s.id, sessionNumber: s.sessionNumber, day: theDayItCountsOn(s, o.zone), done, started: answered && !done, onTime: done && answeredBeforeTheNextOpened(s, ordered[k + 1]), specific: done && aCheckInWasSpecific(s), notReadYet: done && s.specificityLevel == null && !aCheckInWasSpecific(s), beingRead: done && o.beingRead.has(s.id) };
  }).filter((x): x is ACheckInCounted => !!x);
}

/* ------------------------------------------------------------------------------------------------------------------------- */
/* How a person's check-ins are said: one writer for My work, their record in words, the lead's line about them and Ask        */
/* ------------------------------------------------------------------------------------------------------------------------- */

export interface TheCheckInsCounted { done: number; due: number; onTime: number; specific: number; notReadYet?: number; beingRead?: number; started?: number }

/** Of the check-ins read, the share that named the item, what changed and the day; 1 where none is read yet, so nobody is coached on an answer not read. */
export function theShareNamed(c: { done: number; specific: number; notReadYet?: number }): number {
  const read = c.done - (c.notReadYet ?? 0);
  return read > 0 ? c.specific / read : 1;
}
const checkInsOf = (n: number, say: (n: number) => string) => `${say(n)} ${n === 1 ? 'check-in' : 'check-ins'}`;

/** "Amani did 2 of 3 check-ins": the count alone, for a sentence that lists several things. `who` is "You", "you" or a name. */
export function theCheckInsDone(who: string, c: Pick<TheCheckInsCounted, 'done' | 'due'>, say: (n: number) => string = String): string {
  return `${who} did ${say(c.done)} of ${checkInsOf(c.due, say)}`;
}

/**
 * ONE SENTENCE FOR A PERSON'S CHECK-INS (release test, 21 November 2026). My work said "You did 1 of 3 check-ins on time", which reads as
 * two late; the person's record said "You did one of three check-ins, all on time."; the lead's line "Amani did 1 of 3 check-ins, 1 of
 * them on time, and 0 named the item...". Three writers of one fact. This is the one: "Amani did 2 of 3 check-ins, all on time. One of
 * them named the item, what changed and the day." Where on time and specific are not read (`judged: false`), only the count is said.
 */
export function theCheckInsSaid(who: string, c: TheCheckInsCounted, o: { say?: (n: number) => string; judged?: boolean } = {}): string {
  const say = o.say ?? String;
  const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  const count = theCheckInsDone(who, c, say);
  /* Started and not finished, in the one count's words (D-03-R4-02): "Grace has started one check-in and not finished it yet." */
  const has = who.toLowerCase() === 'you' ? `${who} have` : `${who} has`;
  const started = c.started ?? 0;
  if (started && !c.done) return `${has} started ${started === 1 ? 'one check-in' : checkInsOf(started, say)} and not finished ${started === 1 ? 'it' : 'them'} yet.`;
  const alsoStarted = started ? ` ${has.charAt(0).toUpperCase()}${has.slice(1)} also started ${started === 1 ? 'one more' : `${say(started)} more`} and not finished ${started === 1 ? 'it' : 'them'} yet.` : '';
  if (o.judged === false || !c.done) return `${count}.${alsoStarted}`;
  const timing = c.onTime === c.done ? (c.done === 1 ? 'and it was on time' : 'all on time') : c.onTime === 0 ? 'none of them on time' : `${say(c.onTime)} of them on time`;
  /* An answer with no grade yet is said as neither named nor not named (D-12-R3-02, follow-up), and as being read only where the read's one
     owner says Groundwork is still reading it (one-source audit, R5): a grade that never came is not a read under way. */
  const notRead = Math.min(c.notReadYet ?? 0, c.done);
  const reading = Math.min(c.beingRead ?? 0, notRead);
  const stillReading = reading === 0 ? '' : reading === c.done ? `Groundwork is still reading ${c.done === 1 ? 'it' : 'them'}.` : `Groundwork is still reading ${reading === 1 ? 'one more' : `${say(reading)} more`}.`;
  const specific = notRead === c.done
    ? stillReading
    : c.done === 1
      ? (c.specific ? 'It named the item, what changed and the day.' : 'It did not name the item, what changed and the day.')
      : [`${cap(c.specific === 0 ? 'none' : say(c.specific))} of them named the item, what changed and the day.`, stillReading].filter(Boolean).join(' ');
  return `${count}, ${timing}.${specific ? ` ${specific}` : ''}${alsoStarted}`;
}
