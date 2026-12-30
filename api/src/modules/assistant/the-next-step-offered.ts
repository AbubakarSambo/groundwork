/**
 * THE NEXT STEP OF SETTING UP, IN ONE SENTENCE AT THE END OF THE REPLY THAT CONFIRMS ONE (Hafsah, 26 December 2026, the Busara brief, item 1).
 *
 * The one owner of what comes next. What is left is read from what is on record now, and it is only ever the first thing that is not set up
 * yet, that this person may do and that was not offered to them already in this conversation: the team, who holds the duties, whether each
 * head may open a check-in, each suite with rules, then their own check-in. A step they passed over is not asked for again and again.
 * With nothing left it says nothing. It says the words to type, so nothing waits for an answer and a later "yes" is never read against it.
 */
import { SUITE_IN_WORDS, type SetUpSuite } from './a-suite-set-up-by-talking';

/** The suites whose rules are set up by talking, in the order they are offered. */
const IN_ORDER: SetUpSuite[] = ['leave', 'time', 'spend', 'reviews'];
/** Each duty held for the whole organisation, as a question inside the sentence. */
const WHO: Record<string, string> = { finance: 'who looks after finance', hr: 'who looks after HR', chiefExecutive: 'who the chief executive is' };

export interface WhatIsSetUpHere {
  isAdmin: boolean;
  /** The people here besides guests, whether or not they have signed in yet. */
  people: number;
  /** The duties as the Suites page serves them to this person; null when they may not read them. */
  duties: { organisation: { key: string; holder: unknown }[]; teams: { team: string; head: unknown }[] } | null;
  /** Everybody who heads a team and may not open a check-in yet, so their team would have none. */
  headsWhoCannotOpenOne?: string[];
  /** The suites this person may set up that are switched off. */
  suitesOff: SetUpSuite[];
  mayOpenACheckIn: boolean;
  runsACheckIn: boolean;
}

const listed = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/** How every next step begins, so what was offered before is found among what was said. */
export const NEXT_YOU_CAN = 'Next, you can ';

/** The one sentence, or null when there is nothing left to offer this person. `said` is what they were told in this conversation. */
export function theNextStep(h: WhatIsSetUpHere, said: string[] = []): string | null {
  /* A step is the same one when it begins the same way, though the names after that have changed. */
  const step = (begins: string, rest: string) => (said.some((s) => s.includes(`${NEXT_YOU_CAN}${begins}`)) ? null : `${NEXT_YOU_CAN}${begins}${rest}`);
  return theStepsLeft(h).map(([begins, rest]) => step(begins, rest)).find((s) => s) ?? null;
}

/** Everything this person could still set up, in order, each as how it begins and the rest of it. */
function theStepsLeft(h: WhatIsSetUpHere): [string, string][] {
  const steps: [string, string][] = [];
  if (h.isAdmin && h.people < 2) {
    return [['paste your team list here', ', with each person’s name, email address, title, team and manager, and I will invite them.']];
  }
  if (h.isAdmin && h.duties) {
    const nobody = h.duties.organisation.filter((d) => !d.holder && WHO[d.key]).map((d) => WHO[d.key]);
    const teams = h.duties.teams.filter((t) => !t.head).map((t) => t.team);
    const missing = [...nobody, ...(teams.length ? [teams.length > 3 ? 'who heads each team' : `who heads ${listed(teams)}`] : [])];
    if (missing.length) steps.push(['tell me who ', `${listed(missing).slice('who '.length)}.`]);
  }
  if (h.isAdmin && h.headsWhoCannotOpenOne?.length) {
    const heads = h.headsWhoCannotOpenOne;
    steps.push(['say “Let ', `${listed(heads)} open check-ins”, so that ${heads.length > 1 ? 'each of them can open one with their team' : `${heads[0].split(' ')[0]} can open one with the team`}.`]);
  }
  for (const suite of IN_ORDER.filter((s) => h.suitesOff.includes(s))) steps.push([`say “Set up ${SUITE_IN_WORDS[suite]}”`, ', and we will go through the rules together.']);
  if (h.mayOpenACheckIn && !h.runsACheckIn) steps.push(['say “Open a weekly check-in with my team”', ', and I will set it up with you.']);
  return steps;
}
