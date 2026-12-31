import { numbersIn } from './what-the-record-says-a-number-is';
import { theirWordsAsSaid } from '../conversation/their-words-as-said';
import { aDayInItsZone } from './a-day-said-in-full';
import { theDayZone } from '../../common/the-organisations-own-day';
import type { AFigureReported } from '../account/the-account';

/**
 * WHAT A PERSON REPORTED, BESIDE THE TARGET, WHILE IT IS NOT THE COUNT (D-03-R5-03, D-03-R4-02; fix round 27, AA: D-03-R27-01). A person's
 * own word is offered to the lead, not counted (Hafsah, 12 October), and proof given counts. Brian said 5 of the 14 fridges were in; the
 * target stayed at 0 with nothing beside it, and Ask said 5 of 14. So their word is said where the target is read, as theirs and not yet
 * counted.
 *
 * ONE OWNER OF WHAT THEY REPORTED. A model read of its own used to keep a number per person beside the target, and it kept Moses's "6 of
 * the 15" while the work record read his "ten of the fifteen tanks are now done". What is said now is the account's: each person's latest
 * line on the work the target counts (AFigureReported), in their words, with its day. Once the count is the number in those words (proof
 * filed, or the lead set it), there is nothing to say.
 */
export function whatTheyReportedBesideTheTarget(r: AFigureReported, who: { name: string | null; isYou: boolean }, count: number, now: Date): string | null {
  const words = theirWordsAsSaid(r.text, r.wordForWord);
  /* Nothing to say where the figure the account read in their line is the count. Where it read one, any other number in their words is not
     it (D-02-R28-14: Hamid's "this week we are at 52 so far, last week was 60" was not said beside a count of 60, because 60 was in it). */
  if (!words || r.counted || (count > 0 && (r.figure != null ? r.figure === count : numbersIn(r.text).has(count)))) return null;
  /* A line that is the record's sentence about what they said ("Moses says the count remains ten"), not their own words, is never quoted as
     theirs: where the figure in it was read, the figure is said (retest 37, D-03-R30-01: "You said on Sunday 24 January, Moses says ..."). */
  if (!r.wordForWord && r.figure != null) return `${who.isYou ? 'You said' : `${who.name || 'A colleague'} said`} on ${aDayInItsZone(r.on, theDayZone(), true, now)} that the count was ${r.figure}. It is not counted until it is shown.`;
  return `${asTheySaidIt(r, words, who, now)} It is not counted until it is shown.`;
}

/** The line the count was last read from, beside it, so what came of the last session is read whole: how many ran, who came and who was booked. */
export function theLineTheCountCameFrom(r: Pick<AFigureReported, 'text' | 'on' | 'wordForWord'>, who: { name: string | null; isYou: boolean }, now: Date): string | null {
  const words = theirWordsAsSaid(r.text, r.wordForWord);
  return words ? asTheySaidIt(r, words, who, now) : null;
}

function asTheySaidIt(r: Pick<AFigureReported, 'on' | 'wordForWord'>, words: string, who: { name: string | null; isYou: boolean }, now: Date): string {
  const said = who.isYou ? 'You said' : `${who.name || 'A colleague'} said`;
  /* In quotation marks only where they typed it word for word (their-words-as-said); otherwise said plainly. */
  return `${said} on ${aDayInItsZone(r.on, theDayZone(), true, now)}, ${r.wordForWord ? words.replace(/”$/, '.”') : `${words}.`}`;
}

/**
 * THE FIGURE SAID AND NOT COUNTED YET, IN ONE SHORT SENTENCE, for the goal and for a person's own row: "Blessing said 11 lamps on Monday 4
 * January, with no proof yet." A target read "0 of 400" after Hauwa said 38 interviews were done, and a field team's board had nothing of
 * the day's sales against each person's target. Where several people each gave a figure it is theirs added up, as the lead's morning says it
 * ("That is 81 between them", engagement/the-direct-morning.ts).
 */
export function theFigureSaidSoFar(reported: readonly AFigureReported[], unit: string | null, count: number, who: (participantId: string) => { name: string | null; isYou: boolean }, now: Date): { figure: number; says: string } | null {
  const theirs = reported.filter((x) => x.figure != null && !x.counted);
  const figure = theirs.reduce((sum, x) => sum + x.figure!, 0);
  if (!theirs.length || figure <= count) return null;
  const n = figure.toLocaleString('en-GB');
  const howMany = unit === '%' ? `${n}%` : [n, unit].filter(Boolean).join(' ');
  if (theirs.length > 1) return unit === '%' ? null : { figure, says: `${theirs.length} people said ${howMany} between them, with no proof yet.` };
  const { name, isYou } = who(theirs[0].participantId);
  return { figure, says: `${isYou ? 'You' : name || 'A colleague'} said ${howMany} on ${aDayInItsZone(theirs[0].on, theDayZone(), true, now)}, with no proof yet.` };
}
