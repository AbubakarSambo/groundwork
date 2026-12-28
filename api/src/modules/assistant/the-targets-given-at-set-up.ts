import { targetsFor, UNLESS_SOMEBODY_SAYS, type Target } from '../board/whose-number-is-whose-business';

/**
 * THE TARGETS A LEAD GIVES WHEN SHE SETS UP A CHECK-IN, ONE READING AND ONE WRITER (D-166, D-205, D-196, D-247W).
 *
 * A check-in is set up in the chat or on the web. The chat read her targets with their owner, their day and whether each is a limit, and kept
 * them through the board's writer; the web save had a second path of its own (the set-up's assessment and extractExpectations), which kept
 * "keep each under 2,000" as a number to reach ("0 of 2,000"), put nobody's name on a target given for each person, and kept 2 of the goals of
 * a pasted plan. Both set-ups now read her targets here, the same way, and keep them here, through BoardService.createObjective.
 */

/** A target given at set-up. `whose` is "each" for one target of their own for every person in it, a person's name as the check-in lists them, "team" (D-156, D-166), or "mine", the part the person setting it up handles themselves (D-08-R8-01). */
export interface ATarget {
  name: string; target?: number; unit?: string; whose: string;
  /** The day it is due, as YYYY-MM-DD, when she gave one ("by 25 January"), tracked as the target's own date (D-215). */
  dueOn?: string;
  /** A limit not to go over ("turnaround under 36 hours"), tracked as a limit, never as a count to reach (D-196). */
  limit?: boolean;
  /** Why it is this number or this person's, in their words, where they said ("since she did the card flow"), kept as what it assumes (D-349M). */
  because?: string;
  /** Where it stands now, where she said a starting figure ("6 of the 25 booked already"), kept as its count (D-340W). */
  soFar?: number;
}

/** How a target she gave is read, in the chat set-up's instructions and in the reading of a set-up saved on the web: one wording. */
export const HOW_A_TARGET_IS_READ = `every target they gave for it, the whole list, keeping what was gathered unless they change it. For each, name (the target in a few plain words, such as "Onboarding screens finished" or "Billable hours a week"), target (the number, only where they said one), unit (what the number counts, such as "screens" or "hours"), and whose. whose is "each" when every person in it has that target as their own ("30 billable hours a week each"), the name of one person in it, exactly as you give them in people, when it is that person's, "team" when it is one number the whole team shares, and "mine" when it is part of what they said they handle themselves ("The client pays 310,000 shillings, which I handle with them myself" gives the client's payment as "mine"). When they split a total across people ("Aisha 4 and Faith 2"), give one target for each person, with that person's own number, leaving nobody out. dueOn is the day it is due, as YYYY-MM-DD, when they gave one, never only inside the name. limit is true when the number is a limit not to go over ("turnaround under 36 hours", "no more than 2 late"). because is why it is that number or that person's, in their words, where they gave a reason ("Aisha 5 since she did the card flow" gives "she did the card flow"). soFar is where it stands now, only where they gave a starting figure ("he has 6 of the 25 booked already" gives 6). A pasted plan's goals are targets too, each with its owner and date. What the work is worth or must bring in, said with a number ("the contract is worth 3 million naira"), is a target too, one the whole team shares, with its number and unit, even when nobody is named for it. That is work they have. A deal they hope to win, told with its stage and what it could be worth ("our one open deal is the clinic study, about 40,000 dollars, proposal sent"), is a deal and never a target: a sales check-in follows it as a deal. It is a target only where they say it is what they aim for ("we want to sign the clinic study by March", "our target is 40,000 dollars of new work"). Only targets they gave: a rule, a way of working or what the check-in is for is never a target.`;

/** One target, as the model gives it. */
export const A_TARGET_GIVEN_SCHEMA = {
  type: 'object',
  properties: {
    name: { type: 'string', description: 'The target in a few plain words, such as "Billable hours a week".' },
    target: { type: 'number', description: 'The number aimed at, only where they said one.' },
    unit: { type: 'string', description: 'What the number counts, such as "hours" or "screens".' },
    whose: { type: 'string', description: '"each" for one target of their own for every person in it, the name of one person in it exactly as in people, "team" for one number the team shares, or "mine" for part of what the person setting it up said they handle themselves.' },
    dueOn: { type: 'string', description: 'The day it is due as YYYY-MM-DD, worked out from today, only when they gave one.' },
    limit: { type: 'boolean', description: 'True when the number is a limit not to go over, such as "turnaround under 36 hours", not a number to reach.' },
    because: { type: 'string', description: 'Why it is this number or this person\'s, in their words, only where they gave a reason.' },
    soFar: { type: 'number', description: 'Where it stands now, only where they said a starting figure, such as 6 in "he has 6 of the 25 booked already".' },
  },
  required: ['name', 'whose'],
};

/** What the model gave, made safe: a person is one of the people in it, by full or first name, or the target is the team's. */
export function theTargets(given: any[], people: { name: string }[]): ATarget[] {
  const out: ATarget[] = [];
  for (const t of given) {
    const name = typeof t?.name === 'string' ? t.name.trim().slice(0, 160) : '';
    if (!name) continue;
    const said = typeof t.whose === 'string' ? t.whose.trim().toLowerCase() : '';
    const full = people.filter((p) => p.name.toLowerCase() === said);
    const first = people.filter((p) => p.name.split(/\s+/)[0].toLowerCase() === said);
    const person = full.length === 1 ? full[0] : first.length === 1 ? first[0] : null;
    const target = typeof t.target === 'number' && Number.isFinite(t.target) ? t.target : undefined;
    const unit = typeof t.unit === 'string' && t.unit.trim() ? t.unit.trim() : undefined;
    const dueOn = typeof t.dueOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.dueOn.trim()) ? t.dueOn.trim() : undefined;
    const because = typeof t.because === 'string' && t.because.trim() ? t.because.trim().replace(/[.!?\s]+$/, '') : undefined;
    const soFar = typeof t.soFar === 'number' && Number.isFinite(t.soFar) && t.soFar >= 0 ? t.soFar : undefined;
    out.push({ name, ...(target !== undefined ? { target } : {}), ...(soFar !== undefined ? { soFar } : {}), ...(unit ? { unit } : {}), whose: said === 'each' || said === 'mine' ? said : person ? person.name : 'team', ...(dueOn ? { dueOn } : {}), ...(t.limit === true && target !== undefined ? { limit: true } : {}), ...(because ? { because } : {}) });
  }
  return out;
}

export const THE_TARGETS_GIVEN_PROMPT = `You read what somebody said while setting up a check-in in Groundwork, a work assistant, and list the targets they gave for it. You do not answer them.

Give targets: ${HOW_A_TARGET_IS_READ}

The people in it are listed first. Give no targets when they gave none.`;

const THE_TARGETS_GIVEN_SCHEMA = {
  name: 'the_targets_given',
  description: 'The targets they gave for the check-in.',
  input_schema: { type: 'object', properties: { targets: { type: 'array', items: A_TARGET_GIVEN_SCHEMA } }, required: ['targets'] },
};

/** Her targets, read from what she said setting it up. Null when they could not be read, so a caller can try again; an empty list when she gave none. */
export async function theTargetsInHerSetUp(engine: { extract: (...a: any[]) => Promise<any> } | null | undefined, words: string[], people: { name: string }[], today: Date): Promise<ATarget[] | null> {
  const said = words.map((w) => String(w ?? '').trim()).filter(Boolean);
  if (!said.length) return [];
  if (typeof engine?.extract !== 'function') return null;
  const content = [
    `Today is ${today.toISOString().slice(0, 10)}.`,
    `The people in it: ${people.map((p) => p.name).join(', ') || 'nobody yet'}.`,
    '',
    'What they said:',
    ...said,
  ].join('\n');
  const read: any = await engine.extract(THE_TARGETS_GIVEN_PROMPT, [{ role: 'user', content }], THE_TARGETS_GIVEN_SCHEMA).catch(() => null);
  if (!read || !Array.isArray(read.targets)) return null;
  return theTargets(read.targets, people);
}

/** A person in the check-in, with what the targets are matched by: the name she used, and their place in it. */
export interface APlaceInIt { name: string; participantId: string }

/**
 * THE ONE WRITER OF A SET-UP'S TARGETS, through the board's own writer (BoardService.createObjective, as the target route does; D-162). A
 * target with its day keeps that day; a limit is kept as a limit (D-196); a target for each person is one target of their own for every person
 * in it (ownerParticipantId, D-156); a person's is theirs; the team's has nobody's name on it.
 */
export async function keepTheTargetsGiven(
  board: { createObjective: (groundId: string, userId: string, dto: any) => Promise<unknown> },
  groundId: string, userId: string, targets: ATarget[], people: APlaceInIt[], warn?: (m: string) => void,
  /* Their own place in it: a target that is part of what they handle themselves is theirs, never asked of the others (D-08-R8-01). */
  theirOwnPlace: string | null = null,
): Promise<{ targetsKept: number; targetsNotKept: number }> {
  const kept: Target[] = [];
  let targetsNotKept = 0;
  for (const t of targets) {
    const owners: (string | null)[] = t.whose === 'each' ? people.map((p) => p.participantId) : t.whose === 'team' ? [null] : t.whose === 'mine' ? [theirOwnPlace] : [people.find((p) => p.name === t.whose)?.participantId ?? null];
    for (const owner of owners) {
      const row: Target = { name: t.name, target: t.target ?? null, ownerParticipantId: owner };
      try {
        await board.createObjective(groundId, userId, { ...row, unit: t.unit ?? null, ...(t.dueOn ? { dueOn: t.dueOn } : {}), ...(t.limit ? { direction: 'LIMIT' } : {}), ...(t.because ? { assumes: [t.because] } : {}), ...(t.soFar !== undefined ? { count: t.soFar } : {}) });
        kept.push(row);
      } catch (err: any) {
        targetsNotKept++;
        warn?.(`A target given setting up ${groundId} could not be kept: ${err?.message ?? err}`);
      }
    }
  }
  /* What is said back is said to whoever gave them, as the lead of what she set up reads it, through the one rule for whose number is whose. */
  return { targetsKept: targetsFor(kept, null, UNLESS_SOMEBODY_SAYS, { isLead: true }).shown.length, targetsNotKept };
}

/** Where each target stood when it was set up, in a sentence each, for the check-in's starting point: only where a starting figure was said. */
export function theStartingPointSaid(targets: ATarget[]): string[] {
  return targets.filter((t) => t.soFar !== undefined).map((t) => {
    const whose = t.whose === 'mine' ? ' for you' : t.whose !== 'team' && t.whose !== 'each' ? ` for ${t.whose}` : '';
    const unit = t.unit ? ` ${t.unit}` : '';
    if (t.limit && t.target !== undefined) return `${t.name} stood at ${t.soFar}${unit}${whose} when the check-in was set up, against a limit of ${t.target}${unit}.`;
    return `${t.name} stood at ${t.soFar}${t.target !== undefined ? ` of ${t.target}` : ''}${unit}${whose} when the check-in was set up.`;
  });
}
