import { calendarWeekNumber } from './period-of';
import { PERIODS_BEFORE_A_PATTERN_IS_SHOWN } from './who-reads-a-pattern';

/**
 * SEVERAL PEOPLE WAITING ON THE SAME PERSON, READ FROM WHAT THEY SAY (Halden round 3, group 13; R1, Dependency Bottleneck).
 *
 * R1's signal is "multiple people name this person as a blocker without resolution". The detector reads one person's own check-in, and
 * nobody names themselves as somebody else's blocker, so R1 never ran for anybody, and least of all for a lead who checks in only when she
 * chooses. Ebele's officers said, week after week and in all four of her check-ins, that a letter or a decision was waiting on her. Nothing
 * saw it.
 *
 * Now it is read from the one record of who waits on whom: each check-in's assessment keeps the waits a person names on a colleague as a
 * work mention (BLOCKED_BY, conversation.service.ts extractWorkMentions). Across every check-in the person is in, in the organisation, the
 * people who said they were waiting on them and the weeks they said it are counted. Two or more people is the signal; three separate weeks
 * is the three-period rule, counted in calendar weeks because different check-ins keep different schedules.
 *
 * The line says how many people, weeks and check-ins, in the product's words. The waiting people's own words are never in it: a work
 * mention is "never shown to the person it is about", and the person this pattern is about reads it first.
 */

export const PEOPLE_FOR_A_BOTTLENECK = 2;

export type AWaitNamed = { sourceUserId: string | null; sourceParticipantId: string; groundId: string; on: Date | string };

export type ABottleneck = { people: number; checkIns: number; weeks: number[] };

/** Who waited, in how many check-ins, and in which weeks. Null when fewer than two people named them. */
export function theBottleneckIn(waits: AWaitNamed[]): ABottleneck | null {
  const people = new Set(waits.map((w) => w.sourceUserId ?? w.sourceParticipantId));
  if (people.size < PEOPLE_FOR_A_BOTTLENECK) return null;
  const weeks = [...new Set(waits.map((w) => calendarWeekNumber(new Date(w.on))))].sort((a, b) => a - b);
  return { people: people.size, checkIns: new Set(waits.map((w) => w.groundId)).size, weeks };
}

const SMALL = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const inWords = (n: number) => SMALL[n] ?? String(n);

/** The observation, in plain words, never naming anybody. */
export function aBottleneckLine(b: ABottleneck): string {
  const who = `${inWords(b.people).replace(/^./, (c) => c.toUpperCase())} people said they were waiting on this person`;
  const when = b.weeks.length === 1 ? 'in one week' : `in ${inWords(b.weeks.length)} separate weeks`;
  const where = b.checkIns === 1 ? 'in one check-in' : `across ${inWords(b.checkIns)} check-ins`;
  return `${who}, ${when}, ${where}, and it was still waiting when they said it.`;
}

/** Whether it has been seen in enough periods to be shown, by the same rule as every other pattern. */
export const aBottleneckIsShown = (b: ABottleneck) => b.weeks.length >= PERIODS_BEFORE_A_PATTERN_IS_SHOWN;
