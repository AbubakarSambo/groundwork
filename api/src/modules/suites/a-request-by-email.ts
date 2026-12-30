import { button, facts, headline, quoted, rows, say, type AWrittenEmail } from '../email/the-email-parts';
import type { AWaitingRequest } from './a-request-in-words';

/** The emails about a request (Hafsah, 30 December 2026): one that waits, one taken back, one decided, and a new direction to agree. */

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const onDay = (day: string) => { const [, m, d] = day.slice(0, 10).split('-').map(Number); return { d, month: MONTHS[m - 1] }; };

/** "4 to 8 January", "30 December to 2 January", "11 January". */
export function theDaysInShort(startsOn: string | Date, endsOn: string | Date): string {
  const [from, to] = [startsOn, endsOn].map((x) => (x instanceof Date ? x.toISOString() : String(x)));
  const [a, z] = [onDay(from), onDay(to)];
  if (from.slice(0, 10) === to.slice(0, 10)) return `${a.d} ${a.month}`;
  return a.month === z.month ? `${a.d} to ${z.d} ${z.month}` : `${a.d} ${a.month} to ${z.d} ${z.month}`;
}

const cap = (s: string) => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;
const daysOf = (r: AWaitingRequest) => (r.startsOn && r.endsOn ? theDaysInShort(r.startsOn, r.endsOn) : null);

export function aDecisionByEmail(r: AWaitingRequest, outcome: 'approved' | 'declined', decider: string | null, reason: string | null): AWrittenEmail {
  const yes = outcome === 'approved';
  const days = daysOf(r);
  const by = decider?.trim() || null;
  return {
    subject: `${yes ? 'Approved' : 'Not approved'}: your ${days ? `leave, ${days}` : r.what}`,
    html: headline(`Your ${days ? 'leave' : 'request'} ${yes ? 'is' : 'was not'} approved`)
      + facts([['What', days ? 'Leave' : cap(r.what)], days ? ['When', days] : null, by ? [yes ? 'Approved by' : 'Decided by', by] : null])
      + (reason?.trim() ? quoted(reason.trim(), by ? `${by}’s reason` : 'The reason') : ''),
  };
}

export function aRequestTakenBackByEmail(r: AWaitingRequest): AWrittenEmail {
  const said = `${r.firstName || 'Somebody'} withdrew their ${daysOf(r) ? 'leave ' : ''}request`;
  return { subject: said, html: headline(said) + say(`${cap(r.what)}. You don’t need to do anything.`) };
}

export interface AWait { name: string; what: string; workingDays: number }

/** What waits for one approver. `beforeTheYes` is what must be read before approving one (over the allowance, who else is off). */
export function whatWaitsByEmail(waits: AWait[], link: string, beforeTheYes?: string | null): AWrittenEmail {
  const said = waits.length === 1 ? `${waits[0].name} is waiting for you` : `${waits.length} requests are waiting for you`;
  return {
    subject: said,
    html: headline(said)
      + rows(waits.map((w) => ({ icon: w.name, title: `${w.name}: ${w.what}`, line: w.workingDays < 1 ? 'Asked today.' : `Waiting ${w.workingDays} working ${w.workingDays === 1 ? 'day' : 'days'}.` })))
      + (beforeTheYes?.trim() ? say(beforeTheYes.trim()) : '')
      + button(link, 'Approve or decline'),
  };
}

export function theDirectionByEmail(setBy: string, team: string | null, direction: string, link: string): AWrittenEmail {
  return {
    subject: 'Do you agree with the new direction?',
    html: headline(`${setBy} set a new direction`) + quoted(direction, 'The direction')
      + say(`Tell me in your own words what it means for ${team ?? 'your work'}, and what ${team ? 'your team' : 'you'} will do about it. I’ll read it back to you before I save anything.`)
      + button(link, 'Read it and answer'),
  };
}
