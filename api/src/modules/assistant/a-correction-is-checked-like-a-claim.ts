/**
 * A CORRECTION, IN ANY WORDS, IS CHECKED LIKE A CLAIM (the first principle, 22 October; Hafsah, 27 October 2026; fix plan, pattern 2).
 *
 * "That's not right, I sent the Kilele proof on Monday." Groundwork checks the record and the proof, asks for the proof naturally when it
 * is not there, never accuses, and when it holds up says plainly what it changed. What changes is the record itself, not a line kept
 * beside it: a promise it holds is marked done or not done, or a line of theirs is taken off, and every page reads the record, so the
 * board, the lead's morning, My work and Ask all say the new thing, and it is never said again. A number Groundwork worked out is
 * answered with how it was counted and from what; where the person is right, the thing it was counted from is corrected, and the
 * count follows. Nothing they type in Ask is written to the record as their words (Ask is private, always).
 *
 * The model reads; the product writes. Only an id from the list the model was handed can be changed, and only on a verdict of "backed".
 *
 * A CORRECTION THAT HOLDS CLOSES EVERYTHING IT SETTLES (Halden round 3, group 8; "errors get fixed in the conversation", point 3; "once
 * fixed stays fixed"). It could close one promise, one line or one wait, the one the check named, so a disagreement it settled was said
 * again and an item it showed done stayed waiting. It now names every promise, line, wait and item it settles, and each is written.
 */

export interface APromiseTheyMade { id: string; table: 'commitment' | 'todo'; text: string; status: 'DONE' | 'NOT_DONE' | 'UNKNOWN'; checkIn: string; madeOn: string }
export interface ALineOfTheirs { id: string; text: string; checkIn: string; on: string; proof: boolean }
export interface ANumberShownThem { name: string; says: string; howItIsCounted: string }
/** A wait the person is in: somebody waiting on them, or them waiting on somebody. */
export interface AWaitOfTheirs { id: string; says: string; since: string }

/** A line from an assessment: id is "<checkInId>#<itemId>". */
export interface ALineShown { id: string; says: string; who: string; on: string }
/** An item on a board that is theirs, where it stands, and the stages it may be put at. */
export interface AnItemOfTheirs { id: string; name: string; stage: string | null; stages: string[]; checkIn: string }

export interface WhatTheRecordHolds {
  promises: APromiseTheyMade[];
  lines: ALineOfTheirs[];
  numbers: ANumberShownThem[];
  /** Waits still open that they are in (two-week check: "Aisha is waiting on you for FN-007" months after it was paid). */
  waits?: AWaitOfTheirs[];
  /** Lines Groundwork showed them from the assessments, that they may read: the line a "That's not right" is about is among these. */
  facts?: ALineShown[];
  /** Items on the boards that are theirs, with where each stands. */
  items?: AnItemOfTheirs[];
  /** Documents they added recently, by name and day. */
  documents: { name: string; on: string }[];
  firstName: string;
}

export type AVerdict = 'backed' | 'contradicted' | 'needs_proof' | 'unclear';

export interface TheCorrectionChecked {
  verdict: AVerdict;
  /** What Ask says back to them, in plain full sentences, as "you". */
  reply: string;
  /** Only on "backed": every promise of theirs whose state the correction shows. */
  promises: { id: string; nowIs: 'DONE' | 'NOT_DONE' }[];
  /** Only on "backed": every line of theirs that is not true and comes off the record. */
  linesOff: string[];
  /** Only on "backed": every wait that is over. */
  waitsOver: string[];
  /** Only on "backed": every item of theirs whose stage the correction shows, at one of its own stages. */
  items: { id: string; stage: string }[];
  /** Each line Groundwork showed that this is about, and what it should say: kept on that line as held up (backed) or unproven. */
  lines: { id: string; nowSays: string }[];
}

export const CORRECTION_PROMPT_KEY = 'ask.check-a-correction';
export const CORRECTION_PROMPT = `Somebody has told Groundwork, a work assistant, that something it showed them is wrong, or given the true fact or figure instead. You check it against their own record, the way a good manager would: calmly, without accusing anybody, and only from what the record holds.

Decide one verdict:
- backed: the record or a document they added already shows what they say. Say plainly what you found and what changes.
- needs_proof: nothing on record shows it yet. Ask, naturally and in one sentence, for the thing that would show it (the payment message, the signed order, the email, the photo), and say it will be put right once that is in.
- contradicted: the record clearly says otherwise. Quote where and when it says so, kindly, and ask what is true now.
- unclear: you cannot tell what they mean is wrong. Ask which line or number they mean.

When they question a number, say how it was counted and from what (you are given this), then decide as above.

When the message is about lines Groundwork showed (they may quote them), name each line's id and what it should say, on any verdict: each is kept as unproven unless the verdict is backed. A disagreement the correction settles is one of these lines.

Only on "backed", name everything the correction settles, from the lists you are given, never only the first: each promise of theirs whose state is now known (its id, and DONE or NOT_DONE), each line of theirs that is not true (its id), each wait that is over (its id), and each item of theirs whose stage it shows (its id, and one of that item's own stages). Never any other id.

Write the reply to them as "you", in short, plain, full sentences that people with basic English understand. Use names. No lists, no colons, no work jargon. Never more than four sentences.`;

export const CORRECTION_SCHEMA = {
  name: 'the_correction_checked',
  description: 'The verdict on a correction, the reply to the person, and everything on record it settles, if backed.',
  input_schema: {
    type: 'object',
    properties: {
      verdict: { type: 'string', enum: ['backed', 'contradicted', 'needs_proof', 'unclear'] },
      reply: { type: 'string' },
      promises: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, is: { type: 'string', enum: ['DONE', 'NOT_DONE'] } }, required: ['id', 'is'] } },
      linesOff: { type: 'array', items: { type: 'string' } },
      waitsOver: { type: 'array', items: { type: 'string' } },
      items: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, stage: { type: 'string' } }, required: ['id', 'stage'] } },
      lines: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, nowSays: { type: 'string' } }, required: ['id', 'nowSays'] } },
    },
    required: ['verdict', 'reply'],
  },
};

/** What the model is handed: the message, and their own record, numbered by id. */
export function theCorrectionAsked(message: string, r: WhatTheRecordHolds): string {
  const promises = r.promises.map((p) => `- ${p.id}: "${p.text}", said in ${p.checkIn} on ${p.madeOn}, now ${p.status === 'DONE' ? 'done' : p.status === 'NOT_DONE' ? 'not done' : 'open'}`).join('\n') || '- none';
  const lines = r.lines.map((l) => `- ${l.id}: "${l.text}", in ${l.checkIn} on ${l.on}${l.proof ? ', with a document' : ''}`).join('\n') || '- none';
  const numbers = r.numbers.map((n) => `- ${n.name}: ${n.says} Counted from ${n.howItIsCounted}`).join('\n') || '- none';
  const docs = r.documents.map((d) => `- ${d.name}, added on ${d.on}`).join('\n') || '- none';
  const waits = (r.waits ?? []).map((w) => `- ${w.id}: ${w.says}, since ${w.since}`).join('\n') || '- none';
  const facts = (r.facts ?? []).map((f) => `- ${f.id}: ${f.who} said "${f.says}" on ${f.on}`).join('\n') || '- none';
  const items = (r.items ?? []).map((i) => `- ${i.id}: ${i.name}, in ${i.checkIn}, ${i.stage ? `now at ${i.stage}` : 'at no stage yet'}. Its stages are ${i.stages.join(', ')}.`).join('\n') || '- none';
  return `${r.firstName} wrote: "${String(message).slice(0, 1200)}"

Their promises:
${promises}

What they said in their check-ins:
${lines}

Numbers Groundwork showed them, and how each was counted:
${numbers}

Documents they added:
${docs}

Waits still open that they are in:
${waits}

Lines Groundwork showed them:
${facts}

Items on the boards that are theirs:
${items}`;
}

/** What the model said, made safe: an id it was not handed is dropped, and nothing changes unless the verdict is "backed". */
export function theVerdictMadeSafe(raw: any, r: WhatTheRecordHolds): TheCorrectionChecked | null {
  if (!raw || typeof raw !== 'object' || typeof raw.reply !== 'string' || !raw.reply.trim()) return null;
  const verdicts: AVerdict[] = ['backed', 'contradicted', 'needs_proof', 'unclear'];
  const verdict = verdicts.includes(raw.verdict) ? (raw.verdict as AVerdict) : 'unclear';
  const reply = raw.reply.replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s+/).slice(0, 4).join(' ');
  const backed = verdict === 'backed';
  const list = (x: unknown): any[] => (backed && Array.isArray(x) ? x : []);
  const once = <T extends { id: string }>(xs: T[]): T[] => xs.filter((x, i) => xs.findIndex((y) => y.id === x.id) === i);
  const promises = once(list(raw.promises)
    .filter((p) => typeof p?.id === 'string' && r.promises.some((x) => x.id === p.id) && (p.is === 'DONE' || p.is === 'NOT_DONE'))
    .map((p) => ({ id: p.id as string, nowIs: p.is as 'DONE' | 'NOT_DONE' })));
  const linesOff = [...new Set(list(raw.linesOff).filter((id) => typeof id === 'string' && r.lines.some((l) => l.id === id)) as string[])];
  const waitsOver = [...new Set(list(raw.waitsOver).filter((id) => typeof id === 'string' && (r.waits ?? []).some((w) => w.id === id)) as string[])];
  const items = once(list(raw.items)
    .map((i) => ({ i, mine: (r.items ?? []).find((x) => x.id === i?.id) }))
    .filter(({ i, mine }) => !!mine && typeof i?.stage === 'string' && mine.stages.includes(i.stage.trim()) && i.stage.trim() !== mine.stage)
    .map(({ i }) => ({ id: i.id as string, stage: (i.stage as string).trim() })));
  const lines: { id: string; nowSays: string }[] = verdict === 'unclear' ? [] : once<{ id: string; nowSays: string }>((Array.isArray(raw.lines) ? raw.lines : [])
    .filter((l: any) => typeof l?.id === 'string' && (r.facts ?? []).some((f) => f.id === l.id) && typeof l?.nowSays === 'string' && l.nowSays.trim())
    .map((l: any) => ({ id: l.id as string, nowSays: (l.nowSays as string).trim().slice(0, 600) })));
  return { verdict, reply, promises, linesOff, waitsOver, items, lines };
}

export async function checkTheCorrection(
  engine: { extract: (p: string, h: { role: 'user' | 'assistant'; content: string }[], t: any, o?: any) => Promise<any> },
  prompts: { getActive: (key: string) => Promise<{ content: string } | null> } | null | undefined,
  message: string,
  record: WhatTheRecordHolds,
): Promise<TheCorrectionChecked | null> {
  const version = await prompts?.getActive(CORRECTION_PROMPT_KEY).catch(() => null);
  const raw = await engine.extract(version?.content ?? CORRECTION_PROMPT, [{ role: 'user', content: theCorrectionAsked(message, record) }], CORRECTION_SCHEMA).catch(() => null);
  return theVerdictMadeSafe(raw, record);
}
