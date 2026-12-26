import { PLAIN_WORDS } from '../conversation/plain-words';
import type { ThePersonsRecord, AThingToCoach } from './the-persons-record';

/**
 * THE COACHING, WRITTEN BY THE MODEL FROM THE PATTERN AND THE RECORD (channels month, run 12, R12-19; decisions 55, 57 and 67).
 *
 * Joseph answered "All good on our side" and "Fine" week after week. The coaching the record chose for him was a fixed phrase, "Name the
 * item, what changed and the day, every time.", and the lead's plan suggestion said "checking in on time" of somebody who was on time. A
 * fixed phrase cannot say what Joseph actually wrote, or what Amani should ask him for next Monday. Now, when a new check-in of theirs has
 * finished and the record holds one thing to coach (theOneThingToCoach, unchanged: the pattern is still found by counting), the model
 * writes it from that pattern and their own words, once, and it is kept on that coaching in the person's record (PersonRecord.coaching).
 * Everything reads that one stored line: the lead's board, Ask, the risk writer (so the morning), and the person's own check-in.
 *
 * Four sentences: what happened (for the lead, with their words and days), what to coach the person towards (for the lead), one small
 * step the lead can take next, and one sentence for the person themselves, which never carries the lead's judgement.
 */
export interface TheCoachingWorded {
  happened: string;
  towards: string;
  step: string;
  forThem: string;
  /** The check-in of theirs it was written after. */
  afterSession: number;
}

export type AnEngineThatWrites = { extract: <T>(system: string, messages: any[], schema: any) => Promise<T | null> } | null | undefined;

let theEngine: AnEngineThatWrites = null;
/** The board listener hands its engine over when it starts, as it does for the risk writer. Without one, nothing is written and the fixed line stands. */
export function theCoachingIsWordedWith(engine: AnEngineThatWrites): void {
  if (engine?.extract) theEngine = engine;
}
export const theCoachingEngine = (): AnEngineThatWrites => theEngine;

export const THE_COACHING_PROMPT = `You are an excellent, fair team manager. A lead runs a check-in, and one person in it keeps falling short on one thing. You are given what the record counted, each of their check-ins with its day and their own words, and the work on record that is theirs. Write four sentences about that one thing.

- happened: for the lead, one or two sentences on what actually happened, with the days and, where it helps, their own words in quotation marks exactly as they wrote them, such as "Joseph's answers on 18 January and 8 February were 'All good on our side' and 'Fine', with no figure or day in them." Only what the record shows. Never say something fell short that the record says went well: if every check-in was on time, never mention being on time.
- towards: for the lead, one sentence on the good behaviour to coach the person towards, about their own work, starting with "Coach" and their first name, such as "Coach Joseph towards giving one figure and one day in each answer, such as how many routes are done and when the rest will be."
- step: for the lead, one small, concrete step the lead can take at the next check-in or before it, drawn from their real work on record, such as "Next Monday, ask Joseph for the one route that is still left and the day it will be done." Never a meeting about performance, a warning, a plan or anything about their job: those are the lead's own decisions.
- forThem: one short sentence spoken to the person as "you", which Groundwork can say to them in their own check-in, kind and practical, about their own work, such as "When you tell me how the routes are going, give me the number done and the day the rest will be finished." Never what the lead thinks of them, never that the lead was told, never a pattern name.

Never a label or a score on the person, never "vague", "lazy", "poor" or "at risk". Never the words "item", "specific" or "check-in quality".

${PLAIN_WORDS}`;

export const THE_COACHING_SCHEMA = {
  name: 'emit_the_coaching',
  description: 'Emit the four sentences of coaching for one person on one thing.',
  input_schema: {
    type: 'object',
    properties: { happened: { type: 'string' }, towards: { type: 'string' }, step: { type: 'string' }, forThem: { type: 'string' } },
    required: ['happened', 'towards', 'step', 'forThem'],
  },
};

const WHAT_THE_RECORD_COUNTS: Record<AThingToCoach, string> = {
  proof: 'They said things were sold, paid or done, and nothing on file shows most of them.',
  changes: 'A figure they gave changed later, and they did not say so themselves.',
  promises: 'More of their promises slipped than were kept.',
  focus: 'Their time went on work that cannot move now.',
  'check-ins': 'Their check-ins fell short: missed, answered late, or answered without saying what was done, with a figure or a day.',
};

/** What the model is given: the thing, the counts, each check-in with their own words, and their work on record. */
export function whatTheCoachingIsWrittenFrom(o: {
  first: string; label: string; about: AThingToCoach; record: ThePersonsRecord;
  theirWords: { content: string; checkInId?: string | null }[];
  theirWork: string[];
}): string {
  const s = o.record.summary;
  const checkIns = o.record.checkIns.map((c) => {
    const said = o.theirWords.filter((w) => w.checkInId === c.checkInId).map((w) => `"${String(w.content ?? '').replace(/\s+/g, ' ').trim().slice(0, 300)}"`).slice(0, 4);
    const how = !c.done ? 'not done' : `done${c.onTime ? ' on the day it opened' : ' after the day it opened'}${c.specific ? ', saying what was done with a figure or a day' : ', without saying what was done with a figure or a day'}`;
    return `- ${c.on ?? `Check-in ${c.sessionNumber}`}: ${how}.${said.length ? ` Their words: ${said.join(' ')}` : ''}`;
  });
  return [
    `THE PERSON: ${o.first}, in the check-in "${o.label}".`,
    `THE ONE THING: ${WHAT_THE_RECORD_COUNTS[o.about]}`,
    `WHAT THE RECORD COUNTED: ${s.checkInsDone} of ${s.checkInsDue} check-ins done, ${s.checkInsOnTime} on the day they opened, ${s.checkInsSpecific} saying what was done with a figure or a day; ${s.claims} things said sold, paid or done, ${s.proven} with proof; ${s.keptOnTime + s.keptLate} promises kept, ${s.late + s.notDone} slipped.`,
    'EACH CHECK-IN, oldest first:',
    ...checkIns,
    'THEIR WORK ON RECORD:',
    ...(o.theirWork.length ? o.theirWork.map((w) => `- ${w}`) : ['None recorded.']),
  ].join('\n');
}

/** The four sentences, or null where there is no engine or the model gave nothing whole. Never throws. */
export async function theCoachingWorded(
  engine: AnEngineThatWrites,
  o: Parameters<typeof whatTheCoachingIsWrittenFrom>[0] & { afterSession: number },
): Promise<TheCoachingWorded | null> {
  if (!engine?.extract) return null;
  try {
    const a = await engine.extract<Partial<TheCoachingWorded>>(THE_COACHING_PROMPT, [{ role: 'user', content: whatTheCoachingIsWrittenFrom(o) }], THE_COACHING_SCHEMA);
    const whole = (x: unknown) => typeof x === 'string' && x.trim().length > 10 ? x.trim() : null;
    const happened = whole(a?.happened), towards = whole(a?.towards), step = whole(a?.step), forThem = whole(a?.forThem);
    return happened && towards && step && forThem ? { happened, towards, step, forThem, afterSession: o.afterSession } : null;
  } catch {
    return null;
  }
}
