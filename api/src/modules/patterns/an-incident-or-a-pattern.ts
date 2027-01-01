/**
 * AN INCIDENT OR A PATTERN (Hafsah, 31 December 2026: "behavioural pattern or incidence, and we look over time for it to be called a
 * pattern, and the relevant recommended response is important").
 *
 * What layer 2 saw of a person (patterns-across-the-assessments.ts) is one of two things and never a third. Seen in three separate periods
 * or more it is a pattern; seen in fewer it is an incident, kept with its days so the next one can be set beside it. The three is the one
 * rule every other pattern is counted by (who-reads-a-pattern.ts, period-of.ts), read from there and never written down again.
 */
import { periodOf, type GroundForPeriod } from './period-of';
import { hasBeenSeenInThreePeriods } from './who-reads-a-pattern';
import type { APatternAcrossAssessments, APatternKey } from './patterns-across-the-assessments';

export type IncidentOrPattern = 'incident' | 'pattern';

export function anIncidentOrAPattern(p: Pick<APatternAcrossAssessments, 'instances'>, schedule?: GroundForPeriod | null): IncidentOrPattern {
  const seenInSessions = [...new Set(p.instances.map((i) => periodOf({ sessionNumber: i.sessionNumber, when: i.on }, schedule)))];
  return hasBeenSeenInThreePeriods({ seenInSessions }) ? 'pattern' : 'incident';
}

/**
 * THE SAME THING SAID OF NOBODY, for what keeps happening across people and what a kind of role needs. `seen` completes "More than one
 * person here has"; `helps` completes "it helps to", and is what a person reads in their own check-in: the help, never what was seen.
 * A strength has nothing to put right, so nothing helps it. The lead's bias is about one lead, so it is never counted across people.
 */
export const SAID_OF_NOBODY: Record<Exclude<APatternKey, 'the-leads-bias'>, { seen: string; helps: string | null }> = {
  'slipping-promises': { seen: 'let a promised day pass without the work done', helps: 'promise only what can be finished, and say early when a date will move' },
  'claims-rarely-proved': { seen: 'called work done before anything showed it', helps: 'add the photo, the slip or the link when saying that something is done' },
  'role-differs-from-given': { seen: 'spent time on work outside the role they were given', helps: 'say which work is part of the role, and raise the rest with whoever leads the work' },
  'focus-away-from-the-priorities': { seen: 'worked mostly on things that are not one of the priorities', helps: 'say which priority each piece of work serves' },
  overload: { seen: 'described having too much on', helps: 'say so when there is too much on, and agree what can wait' },
  'quiet-excellence': { seen: 'kept promises and shown the proof', helps: null },
  ownership: { seen: 'said what had already been tried before raising a problem', helps: null },
};
