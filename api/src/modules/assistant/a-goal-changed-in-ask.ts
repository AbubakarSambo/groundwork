import { theChangeToMake, theGoalAsItWas, whoIsNamed, putTheChangeOnTheGoal, type AChangeToMake, type AGoalChangeSaid, type AGoalOnRecord } from '../grounds/a-goal-changed-by-its-lead';
import { whenItWas } from '../../common/a-date-reads-the-same-everywhere';
import { numbersIn } from '../conversation/a-claim-the-numbers-do-not-support';
import { aTargetSaid } from './a-check-in-set-up-by-talking';

/**
 * A GOAL CHANGED BY ITS LEAD, SAID IN ASK (Drop Access, 22 November 2026).
 *
 * Wairimu told Ask "Freezers are out of stock until January. The team's goal changes now: each agent builds a waitlist of 15 shops.
 * Please change the target and tell the team." and read "Thank you. What you say here in Ask stays between you and Groundwork, so it is
 * not on your record yet." Nothing changed, and nobody was told. A goal change is the lead's to make, by saying so, wherever she says it:
 * her check-in already said the change back and asked her yes (a-goal-changed-by-its-lead). Ask now does the same: the model reads which
 * goals on record she changed and into what, Ask says it back and asks her yes, and on her yes the same writer changes the one goal row.
 * The rules are the ones every goal change keeps: a goal only from the goals on record, a number only from her own words.
 *
 * A MOVE IS NOT A GOAL (channels month, run 11, R11-25). Amani's "Move the Monday check-in to Tuesday from next week." was read as a new goal,
 * because his goal said "a weekly Monday update", and said back as "the goal is now a weekly Tuesday update"; the move itself was never made
 * or mentioned. The model is told that when a check-in runs is its schedule, which the set-up by talking changes, never its goal.
 */
export const GOAL_CHANGE_KIND = 'goal_change';

export const GOAL_CHANGE_PROMPT_KEY = 'ask.read-a-goal-change';
export const GOAL_CHANGE_PROMPT = `Somebody who runs one or more check-ins for their team typed one message into Ask Groundwork. Below it are the goals on record for those check-ins, each with its id. Say whether the message changes any of those goals: the goal is now something else, or its number is now a different number, because they say so. A message that only reports progress, asks a question, or talks about a goal without changing it changes nothing. Moving when a check-in runs, its day, its time or how often, changes when people are asked, not what they are aiming at, so it changes no goal, even where a goal names that day; the goal stays as it is until they say what it is now.

Where it changes goals, give changes as true and, in each, one change for every goal there is once it is made: one for each person who holds a goal of their own, and one for the team where the team holds one. "Aisha 5, Faith 4" is two changes, Aisha's and Faith's, never one goal for the team. Each change has:
- replaces: the ids of the goals on record it takes the place of, from the list only. A person's own goal is replaced by that person's change, and no id is in more than one change.
- aim: the new goal as one plain, full sentence about whoever holds it, by name, or "The team".
- target: the number aimed at, only where they said one.
- whose: the name of the person who holds it, exactly as in the list of people, or "The team".
- because: why it changed, in their words, where they said.
- stopsTheWork: true where the reason stops the work itself (a stock-out, a closed road).
- dueOn: the day it is due as YYYY-MM-DD, worked out from today, where they gave a day or the period it is for ("for January" is due on the last day of January).
- onlyTheDay: true where all they change is the day the goal is due, however they name the goal (moved, put back, brought forward). Give the new day as dueOn, and change no other goal, even one that depends on it, unless they say so.

Where it adds new targets to one of those check-ins rather than changing one on record ("add a target to D2R Tax hours: 140 hours between them, Selorm 80, Nana Ama 60"), give changes as true, no replaces, and adds: one entry for each target she gave, on the check-in she named. A thing she says a person in it must do or deliver by a day is a target too. It has no number and is due on that day, however she says it ("Musa has to send the signed site report by 3 February", "put it on his record"). Where she does not name the check-in, it is the one that person is in; where several are given, the first.
- checkIn: the check-in's name, exactly as on the list.
- aim: what is counted, in a few plain words with no person's name in them, such as "Billable hours for January".
- target: the number aimed at, only where she said one.
- unit: what is counted, in a word or two ("billable hours"), only where she said it.
- whose: the name of the person who holds it, exactly as in the list of people, or "The team" for one total they share, however it is said ("between them", "for the two of them", "in total"). A total shared by the people named is the team's, never one of their names.
- dueOn: the day it is due as YYYY-MM-DD, worked out from today, where she gave a day or the period it is for ("for January" is due on the last day of January). Read "same date", "by then" or "same deadline" as the day she gave just before. For shares of a team target on record, it is the day of that target.
- limit: true where the number is a limit not to go over ("under 20 open tickets"), not a number to reach.
- because: why, in her words, where she said.

A message may give only the reason for a goal on record, or what it rests on, and change nothing in it ("It is the reason Yaw has the bigger share, keep it with his target", "note that Yaw's share is bigger because Volta Cement is his client"). Then give changes as true and one change for that goal. Keep replaces, aim, target and whose as they are on record. Put the reason in because, in their words. A reason is never a new target.

The message may be what she said first and then what she said after, marked "Then she said". Read them as one message. A reason she gives after ("Yes. Nana Ama has more because she did all the PAYE filings last year") is the because of the target it is about, and every other target stays as she first gave it.

Where it changes nothing, give changes as false.`

export const GOAL_CHANGE_SCHEMA = {
  name: 'a_goal_change',
  description: 'Whether the message changes a goal on record, and how.',
  input_schema: {
    type: 'object',
    properties: {
      changes: { type: 'boolean' },
      each: {
        type: 'array',
        items: {
          type: 'object',
          properties: { replaces: { type: 'array', items: { type: 'string' } }, aim: { type: 'string' }, target: { type: ['number', 'null'] }, whose: { type: 'string' }, because: { type: 'string' }, stopsTheWork: { type: 'boolean' }, dueOn: { type: 'string' }, onlyTheDay: { type: 'boolean' } },
          required: ['replaces', 'aim', 'whose'],
        },
      },
      adds: {
        type: 'array',
        items: {
          type: 'object',
          properties: { checkIn: { type: 'string' }, aim: { type: 'string' }, target: { type: ['number', 'null'] }, unit: { type: ['string', 'null'] }, whose: { type: 'string' }, dueOn: { type: 'string' }, limit: { type: 'boolean' }, because: { type: 'string' } },
          required: ['checkIn', 'aim', 'whose'],
        },
      },
    },
    required: ['changes'],
  },
};

export interface ACheckInSheRuns {
  id: string;
  label: string;
  goals: AGoalOnRecord[];
  people: { id: string; firstName: string | null }[];
}

/**
 * The changes she said on one check-in, one for each holder ("Aisha 5, Faith 4" is Aisha's and Faith's, D-251M), each checked against the
 * goals on record. `said` is what is kept for her yes and read again then. `change` is the first of `changes`.
 */
export interface AGoalChangeFound { ground: ACheckInSheRuns; said: { each: AGoalChangeSaid[] }; changes: AChangeToMake[]; change: AChangeToMake }

/** New targets she added to a check-in she runs, by saying so in Ask (D-173, D-209). Each number is one she said; each holder is somebody in it, or the team. */
export interface ATargetToAdd { name: string; target: number | null; unit: string | null; ownerParticipantId: string | null; whose: string; because: string | null; dueOn?: string; limit?: boolean }
export interface TargetsAdded { ground: ACheckInSheRuns; adds: ATargetToAdd[] }

/** The change she said, read by the model against the goals on record and checked by the same rules as in her check-in. Null where there is none. */
export async function theGoalChangeSheSaid(
  engine: { extract: (p: string, h: { role: 'user' | 'assistant'; content: string }[], t: any, o?: any) => Promise<any> } | null | undefined,
  prompts: { getActive: (key: string) => Promise<{ content: string } | null> } | null | undefined,
  message: string,
  grounds: readonly ACheckInSheRuns[],
  today: Date = new Date(),
  /** The one reading already said they are moving a day, so what is asked here is only which goal, and nothing new is added (31 December 2026). */
  movesADay = false,
): Promise<AGoalChangeFound | TargetsAdded | null> {
  /* Every check-in she runs, also one with no goal yet: a target is added to it here, never sent to a goal draft (D-209). */
  if (!grounds.length || typeof engine?.extract !== 'function') return null;
  const version = await prompts?.getActive(GOAL_CHANGE_PROMPT_KEY).catch(() => null);
  const list = grounds.flatMap((g) => g.goals.length
    ? g.goals.map((o) => `${o.id}: on "${g.label}", ${theGoalAsItWas(o, g.people)}${o.target != null ? `, number ${o.target}` : ''}${o.dueOn ? `, due ${new Date(o.dueOn).toISOString().slice(0, 10)}` : ''}`)
    : [`on "${g.label}", no goal yet`]);
  const content = `Today is ${today.toISOString().slice(0, 10)}.\n\n${movesADay ? 'They are moving the day something is due. Say which goal on record it is, with onlyTheDay true and the new day in dueOn, and add nothing new. Where it is none of these goals, give changes as false.\n\n' : ''}Their message: ${String(message ?? '')}\n\nThe goals on record:\n${list.join('\n')}\n\nThe people in each check-in:\n${grounds.map((g) => `"${g.label}": ${g.people.map((p) => p.firstName).filter(Boolean).join(', ')}`).join('\n')}`;
  const raw = await engine.extract(version?.content ?? GOAL_CHANGE_PROMPT, [{ role: 'user', content }], GOAL_CHANGE_SCHEMA, { fast: true }).catch(() => null);
  return (movesADay ? null : theTargetsAddedFrom(raw, message, grounds)) ?? theChangeFrom(raw, message, grounds, movesADay);
}

/** The targets the model read as added, made safe: on one check-in she runs, each number in her words, each holder in it or the team. */
export function theTargetsAddedFrom(raw: any, message: string, grounds: readonly ACheckInSheRuns[]): TargetsAdded | null {
  if (!raw || raw.changes !== true || !Array.isArray(raw.adds) || !raw.adds.length) return null;
  /* Read in one check-in, only that one is given, so a target the model left unnamed is on it (D-273W: Achieng's deadline for Musa in D2R Loads weekly). */
  const named = String(raw.adds[0]?.checkIn ?? '').trim().toLowerCase() || (grounds.length === 1 ? grounds[0].label.trim().toLowerCase() : '');
  const ground = grounds.find((g) => g.label.trim().toLowerCase() === named);
  if (!ground) return null;
  const herNumbers = new Set(numbersIn(message).flatMap((n) => [n, Math.round(n)]));
  const adds: ATargetToAdd[] = [];
  for (const a of raw.adds) {
    if ((String(a?.checkIn ?? '').trim().toLowerCase() || named) !== named) continue;
    const name = clean(String(a?.aim ?? '')).replace(/\s+/g, ' ').slice(0, 160);
    const n = typeof a?.target === 'number' && Number.isFinite(a.target) && a.target > 0 && herNumbers.has(a.target) ? a.target : null;
    const whose = String(a?.whose ?? '').trim();
    const team = !whose || /^the team$/i.test(whose);
    /* The holder is somebody in the check-in, by the name on the record or the first word of it ("Nana" for Nana Ama), where only one person has it. */
    const person = team ? null : whoIsNamed(ground.people, whose);
    if (!name || (!team && !person)) return null;
    const dueOn = typeof a?.dueOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(a.dueOn.trim()) ? a.dueOn.trim() : undefined;
    adds.push({ name, target: n, unit: typeof a?.unit === 'string' && a.unit.trim() ? a.unit.trim() : null, ownerParticipantId: person?.id ?? null, whose: team ? 'The team' : person!.firstName!, because: typeof a?.because === 'string' && a.because.trim() ? a.because.trim() : null, ...(dueOn ? { dueOn } : {}), ...(a?.limit === true && n !== null ? { limit: true } : {}) });
  }
  return adds.length ? { ground, adds } : null;
}

/**
 * The targets said back for her yes, each with its reason where she gave one, in the sentence every set-up says a target in (aTargetSaid). Each
 * holder is named as the check-in's record names them, never in the model's words: "Nana is aiming for 60" was said back and kept, and his
 * "It is Nana Ama, not Nana." was answered as a correction that changed nothing (D-242M).
 */
export function theTargetsSaidBack(f: TargetsAdded): string {
  const names = f.ground.people.map((p) => p.firstName ?? '').filter(Boolean);
  const each = f.adds.map((a) => `${clean(aTargetSaid({ name: a.name, ...(a.target !== null ? { target: a.target } : {}), ...(a.unit ? { unit: a.unit } : {}), whose: a.ownerParticipantId ? a.whose : 'team', ...(a.dueOn ? { dueOn: a.dueOn } : {}), ...(a.limit ? { limit: true } : {}) }))}${a.because ? `, because ${lowerFirst(clean(a.because), names)}` : ''}.`);
  const many = f.adds.length === 1 ? 'this target' : `these ${f.adds.length} targets`;
  return `I will add ${many} to “${f.ground.label}”, and the board will track ${f.adds.length === 1 ? 'it' : 'them'}. ${each.join(' ')} Is that right?`;
}

/** What she reads once they are kept, from how many the writer kept. */
export function theTargetsKept(label: string, kept: number, of: number): string {
  if (!kept) return `I could not add the targets to “${label}”. Nothing was changed.`;
  return kept === of
    ? `Done. I have added ${kept === 1 ? 'the target' : `the ${kept} targets`} to “${label}”, and the board now tracks ${kept === 1 ? 'it' : 'them'}.`
    : `I added ${kept} of the ${of} targets to “${label}”. The others could not be kept, so please say them again.`;
}

/**
 * What the model said, made safe: every change is on the one check-in she runs whose goals it replaces, each goal it replaces is a row on record
 * and is replaced once, each holder is somebody in the check-in or the team, and each number is in her words. A reading from before changes
 * came one per holder (a single change, with no each) is read as one.
 */
export function theChangeFrom(raw: any, message: string, grounds: readonly ACheckInSheRuns[], movesADay = false): AGoalChangeFound | null {
  if (!raw || raw.changes !== true) return null;
  const each: any[] = Array.isArray(raw.each) && raw.each.length ? raw.each : [raw];
  const idsOf = (c: any): string[] => (Array.isArray(c?.replaces) ? c.replaces.map((x: unknown) => String(x)) : []);
  const ground = grounds.find((g) => g.goals.some((o) => each.some((c) => idsOf(c).includes(o.id))));
  if (!ground) return null;
  const herNumbers = new Set(numbersIn(message).flatMap((n) => [n, Math.round(n)]));
  const taken = new Set<string>();
  const kept: { said: AGoalChangeSaid; change: AChangeToMake }[] = [];
  for (const c of each) {
    const replaces = idsOf(c).filter((id) => !taken.has(id) && ground.goals.some((o) => o.id === id));
    const aNewNumber = typeof c?.target === 'number' && !ground.goals.some((o) => replaces.includes(o.id) && o.target === c.target);
    const said: AGoalChangeSaid = { replaces, aim: c?.aim, target: c?.target, whose: c?.whose, because: c?.because, stopsTheWork: c?.stopsTheWork, dueOn: c?.dueOn, onlyTheDay: c?.onlyTheDay || (movesADay && !aNewNumber) };
    const made = theChangeToMake(said, ground.goals, ground.people, (n) => herNumbers.has(n));
    if (!made) continue;
    const change = onlyTheReasonWhenTheNameSaysItAgain(made);
    replaces.forEach((id) => taken.add(id));
    kept.push({ said, change });
  }
  if (!kept.length) return null;
  return { ground, said: { each: kept.map((k) => k.said) }, changes: kept.map((k) => k.change), change: kept[0].change };
}

/**
 * Her yes to the changes: each made by the one writer of a goal change, in turn. What she reads is said from the rows it handed back
 * (what-was-done.ts), so a change that could not be made is never said done.
 */
export async function putTheChangesOnTheGoals(
  prisma: any,
  found: AGoalChangeFound,
  by: { participantId: string; said: string | null; sessionNumber: number | null },
): Promise<{ objectiveIds: string[]; names: string[] }> {
  const objectiveIds: string[] = [];
  const names: string[] = [];
  for (const change of found.changes) {
    const r = await putTheChangeOnTheGoal(prisma, found.ground.id, change, by, found.ground.people);
    objectiveIds.push(r.objectiveId);
    names.push(change.name);
    /*
     * THE REASON IS KEPT WITH EVERY CHANGE (20-day retest 2, D-02-R2-01). Bashir gave the reason for a target, read "Done", and the reason was
     * stored nowhere: only a change that was nothing but the reason kept it. The reason is now kept with the goal, as what it rests on (assumes,
     * which the board reads), on every change that gives one.
     */
    if (change.because && !change.onlyTheReason) {
      const row: any = await prisma.groundObjective.findUnique({ where: { id: r.objectiveId }, select: { assumes: true } }).catch(() => null);
      const before: string[] = Array.isArray(row?.assumes) ? row.assumes : [];
      if (!before.includes(change.because)) await prisma.groundObjective.update({ where: { id: r.objectiveId }, data: { assumes: [...before, change.because] } });
    }
  }
  return { objectiveIds, names };
}

/**
 * A NEW NAME THAT ONLY SAYS THE GOAL AGAIN WITH ITS REASON IS THE REASON (D-02-R2-01). "Sell 20 units, because the client asked for it" for the
 * goal "Sell 20 units" changes nothing in the goal: its name stays as it was, and the reason is kept with it.
 */
export function onlyTheReasonWhenTheNameSaysItAgain<T extends { keep: AGoalOnRecord; drop: AGoalOnRecord[]; name: string; target: number | null; ownerParticipantId: string | null; because: string | null; dueOn: string | null; onlyTheReason: boolean }>(change: T): T {
  if (change.onlyTheReason || !change.because || change.drop.length) return change;
  const words = (x: string) => x.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const was = words(change.keep.name);
  const now = words(change.name);
  const same = was && now.startsWith(was) && (change.target === null || change.target === change.keep.target) && change.ownerParticipantId === change.keep.ownerParticipantId && !change.dueOn;
  return same ? { ...change, name: change.keep.name, onlyTheReason: true } : change;
}

const clean = (s: string) => s.trim().replace(/[.!?\s]+$/, '');
/* A reason that opens with a person's name keeps it as written. Names are full names now (D-290M), so each word of one is a name: "Faith is
   taking the results page off Aisha" was said "because faith is taking" beside "Faith Chepkoech" (D-343M). */
const lowerFirst = (s: string, names: readonly string[]) => {
  /* "Yaw's share" keeps its capital: a name with 's is still the name (D-347M: "because yaw's share is bigger"). */
  const first = (s.split(/\s+/)[0] ?? '').replace(/[^\w'’-]/g, '').replace(/['’]s$/i, '').toLowerCase();
  if (!/^[A-Z][a-z]/.test(s) || names.some((n) => n.toLowerCase().split(/\s+/).includes(first))) return s;
  return s.charAt(0).toLowerCase() + s.slice(1);
};
const aDay = (d: Date | string): string => whenItWas(new Date(d), 'weekdayAndDay', 'UTC');
/** What she reads once a day is moved. */
export function theGoalsDayMoved(f: AGoalChangeFound): string {
  return `Done. ${andJoined(f.changes.map((c) => { const g = theGoalAsItWas(c.keep, f.ground.people); return `${g} is now due on ${aDay(c.dueOn!)}`; }))}. Nothing else moved.`.replace('Done. the', 'Done. The');
}
const andJoined = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0] ?? '');

/**
 * The changes said back for her yes, in plain sentences with no colons. What each takes the place of is named from the rows on record it
 * replaces, never from the model's words: "Aisha 5, Faith 4" was said back as taking the place of four goals, all four said as one (D-251M).
 */
export function theChangeSaidBack(f: AGoalChangeFound): string {
  const names = f.ground.people.map((p) => p.firstName ?? '').filter(Boolean);
  const why = (c: AChangeToMake) => (c.because ? `, because ${lowerFirst(clean(c.because), names)}` : '');
  const was = (c: AChangeToMake) => andJoined([c.keep, ...c.drop].map((o) => theGoalAsItWas(o, f.ground.people)));
  const yes = (one: boolean) => `Is that right? When you say yes, I change ${one ? 'it' : 'them'}, and each person in the check-in is told the new ${one ? 'goal' : 'goals'} in their next check-in.`;
  /* Only a reason for goals as they stand: said as that, once, never as a goal taking the place of itself (D-347M). */
  if (f.changes.every((c) => c.onlyTheReason)) {
    const goals = andJoined(f.changes.map((c) => theGoalAsItWas(c.keep, f.ground.people)));
    return `I will keep this with ${goals} as the reason for it. ${(() => { const r = clean(f.changes[0].because ?? ''); return `${r.charAt(0).toUpperCase()}${r.slice(1)}.`; })()} Nothing else about ${f.changes.length === 1 ? 'the goal' : 'the goals'} changes. Is that right? When you say yes, I keep it.`;
  }
  /* A day moved, said as that: the goal as it stands, from which day to which, and nothing about its words (31 December 2026). */
  if (f.changes.every((c) => c.onlyTheDay)) {
    return `I will move ${andJoined(f.changes.map((c) => `${theGoalAsItWas(c.keep, f.ground.people)}${c.keep.dueOn ? ` from ${aDay(c.keep.dueOn)}` : ''} to ${aDay(c.dueOn!)}`))} on “${f.ground.label}”${why(f.changes[0])}. Nothing else moves. Shall I?`;
  }
  if (f.changes.length === 1) {
    const c = f.changes[0];
    return `I have that the goal on “${f.ground.label}” is now “${clean(c.name)}”${why(c)}. It takes the place of ${was(c)}. ${yes(true)}`;
  }
  /* One reason given for the whole split is said once, not on each line (D-343M). */
  const reasons = new Set(f.changes.map((c) => clean(c.because ?? '')));
  const once = reasons.size === 1 && f.changes[0].because ? f.changes[0] : null;
  const each = f.changes.map((c) => `“${clean(c.name)}” takes the place of ${was(c)}${once ? '' : why(c)}.`);
  return `I have ${f.changes.length} changes to the goals on “${f.ground.label}”${once ? why(once) : ''}. ${each.join(' ')} ${yes(false)}`;
}

/** What she reads once a reason is kept with goals as they stand. */
export function theReasonKept(label: string, goals: string[], reasons: string[] = []): string {
  const said = [...new Set(reasons.map((r) => clean(r)).filter(Boolean))];
  const theReason = said.length === 1 ? `the reason you gave, “${said[0]}”,` : 'the reason';
  return `Done. I have kept ${theReason} with ${andJoined(goals)} on “${label}”, and nothing else about ${goals.length === 1 ? 'it' : 'them'} changed.`;
}

/** What she reads once the changes are made, from the names of the goals the writer kept. */
export function theChangeMade(label: string, name: string | string[], reasons: string[] = []): string {
  const goals = (Array.isArray(name) ? name : [name]).map((n) => `“${clean(n)}”`);
  /* The reason she gave is kept with the goal and said as kept (D-02-R2-01). */
  const said = [...new Set(reasons.map((r) => clean(r)).filter(Boolean))];
  const kept = said.length === 1 ? ` I have kept the reason you gave with it, “${said[0]}”.` : said.length > 1 ? ' I have kept the reasons you gave with them.' : '';
  return goals.length === 1
    ? `Done. The goal on “${label}” is now ${goals[0]}.${kept} Each person in the check-in is told the new goal, and asked how they are doing on it, in their next check-in.`
    : `Done. The goals on “${label}” are now ${andJoined(goals)}.${kept} Each person in the check-in is told the new goals, and asked how they are doing on them, in their next check-in.`;
}

export const THE_GOAL_LEFT_AS_IT_WAS = 'All right. I have left the goal as it was.';
