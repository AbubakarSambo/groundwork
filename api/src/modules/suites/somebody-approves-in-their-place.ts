/**
 * SOMEBODY APPROVES IN ANOTHER PERSON'S PLACE, FOR A FEW DAYS, IN WORDS (Hafsah, 14 December 2026; replaces D-041's "Groundwork cannot do
 * that yet"). The rule is who-holds-each-duty.ts (AStandIn, aStandInChanged) and who-may-decide.ts; this file only says it, the same way in
 * Ask, on Suites and in the two messages that tell the stand-in and the person who is away.
 */

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const parts = (day: string) => { const [y, m, d] = day.split('-').map(Number); return { y, m, d }; };
const dayAndMonth = (day: string) => { const { m, d } = parts(day); return `${d} ${MONTHS[m - 1]}`; };

/** "on 18 January 2027", "from 18 to 22 January 2027", "from 30 January to 3 February 2027", "from 28 December 2026 to 3 January 2027". */
export function theDaysSaid(from: string, until: string): string {
  const a = parts(from), b = parts(until);
  if (from === until) return `on ${dayAndMonth(from)} ${a.y}`;
  if (a.y !== b.y) return `from ${dayAndMonth(from)} ${a.y} to ${dayAndMonth(until)} ${b.y}`;
  if (a.m === b.m) return `from ${a.d} to ${dayAndMonth(until)} ${b.y}`;
  return `from ${dayAndMonth(from)} to ${dayAndMonth(until)} ${b.y}`;
}

/** The kinds of request a stand-in decides: leave, spending and hours, or only those named (D-095). */
export type AStandInsSuite = 'leave' | 'spend' | 'time';
const SUITE_WORDS: Record<AStandInsSuite, string> = { leave: 'leave', spend: 'spending', time: 'hours' };

/** "leave, spending and hours", or only the ones named: "spending", "leave and hours". */
export function theRequestsSaid(suites?: AStandInsSuite[] | null): string {
  const words = (suites?.length ? (['leave', 'spend', 'time'] as const).filter((x) => suites.includes(x)) : (['leave', 'spend', 'time'] as const)).map((x) => SUITE_WORDS[x]);
  return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}

export interface AStandInToSay {
  /** The stand-in's full name. */
  standIn: string;
  /** The full name of the person who is away, or null when it is the reader. */
  away: string | null;
  from: string;
  until: string;
  /** Only these kinds of request; all three when left out. */
  suites?: AStandInsSuite[] | null;
}

const firstOf = (name: string) => name.split(' ')[0] || name;

/** What it will do, said back before anything changes. */
export function aStandInSaidBack(s: AStandInToSay): string {
  const to = s.away ? s.away : 'you';
  const back = s.away ? `go back to ${firstOf(s.away)}` : 'come back to you';
  return `${s.standIn} will approve the requests for ${theRequestsSaid(s.suites)} that would come to ${to}, ${theDaysSaid(s.from, s.until)}, and nothing else. After ${dayAndMonth(s.until)} they ${back} by themselves. I will tell ${firstOf(s.standIn)}${s.away ? ` and ${firstOf(s.away)}` : ''}.`;
}

/** What was done. */
export function aStandInDone(s: AStandInToSay): string {
  const to = s.away ? s.away : 'you';
  const back = s.away ? `go back to ${firstOf(s.away)}` : 'come back to you';
  return `${s.standIn} now approves the requests for ${theRequestsSaid(s.suites)} that would come to ${to}, ${theDaysSaid(s.from, s.until)}. After ${dayAndMonth(s.until)} they ${back} by themselves. I have told ${firstOf(s.standIn)}${s.away ? ` and ${firstOf(s.away)}` : ''}.`;
}

/** The message to the stand-in. `setBy` is who named them, or null when the person who is away did. */
export function whatTheStandInIsTold(s: { standIn: string; away: string; from: string; until: string; setBy: string | null; suites?: AStandInsSuite[] | null }): { subject: string; text: string } {
  const away = firstOf(s.away);
  return {
    subject: `You approve in ${away}’s place ${theDaysSaid(s.from, s.until)}`,
    text: `Hi ${firstOf(s.standIn)}, ${s.setBy ? `${s.setBy} has named you` : `${s.away} has named you`} to approve in ${away}’s place ${theDaysSaid(s.from, s.until)}. The requests for ${theRequestsSaid(s.suites)} that would go to ${away} come to you on those days, and only those. After ${dayAndMonth(s.until)} they go back to ${away} by themselves.`,
  };
}

/** The message to the person who is away, when somebody else named their stand-in. */
export function whatTheAwayPersonIsTold(s: { standIn: string; away: string; from: string; until: string; setBy: string; suites?: AStandInsSuite[] | null }): { subject: string; text: string } {
  return {
    subject: `${s.standIn} approves in your place ${theDaysSaid(s.from, s.until)}`,
    text: `Hi ${firstOf(s.away)}, ${s.setBy} has named ${s.standIn} to approve in your place ${theDaysSaid(s.from, s.until)}. The requests for ${theRequestsSaid(s.suites)} that would come to you go to ${firstOf(s.standIn)} on those days. After ${dayAndMonth(s.until)} they come back to you by themselves.`,
  };
}

/** One stand-in, as the Suites page lists it. */
export function aStandInListed(s: { standIn: string; away: string; from: string; until: string; suites?: AStandInsSuite[] | null }): string {
  return `${s.standIn} approves ${s.suites?.length ? `the requests for ${theRequestsSaid(s.suites)} ` : ''}in ${s.away}’s place ${theDaysSaid(s.from, s.until)}.`;
}
