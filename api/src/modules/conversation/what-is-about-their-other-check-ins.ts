/**
 * ONE ANSWER, SPLIT INTO THE CHECK-INS IT IS ABOUT (Hafsah, the Busara brief, "The burden test": "It asks only what changed, and splits their
 * answers into the right check-ins").
 *
 * Somebody in a team check-in and a project check-in answers once, in one voice note. What is said in a check-in can be read word for word by
 * the people in it, so each part goes only into the check-in it is about, and the part about another one is never kept in the one that asked.
 *
 * THE MODEL READS IT, AND A FIXED RULE DECIDES WHAT MOVES, because where words are filed decides who sees them (fix rule 4). A part moves only
 * where all four hold; otherwise it stays in the check-in it was asked for:
 *   1. the model names one other check-in and says it is sure;
 *   2. the part is in the message word for word;
 *   3. the part carries a word from that check-in's own name, brief or open items that no other of their check-ins has, the asking one included;
 *   4. nothing else claims the same words.
 */

export const THEIR_OTHER_CHECK_INS_PROMPT_KEY = 'conversation.what-is-about-their-other-check-ins';

export const THEIR_OTHER_CHECK_INS_PROMPT = `Somebody is in more than one check-in. One of them asked a question, and they answered it. People often answer once and speak about several pieces of their work in the same message. Say which parts of the message are about one of their other check-ins, and not about the one that asked, or answer a question that other check-in asks.

What is said in a check-in is read by the people in it, so a part put in the wrong one is seen by the wrong people. Be careful:

- Give a part only when it is plainly about the work of one of the other check-ins: it names that work, or it carries straight on from words that do.
- Copy each part from the message exactly as it is written, word for word, whole. Take in every sentence that belongs with it, and leave out what is about the check-in that asked.
- Any other part that could be about two check-ins, or about the one that asked, is not a part. Leave it out, and it stays where it was asked for.
- Another check-in may have questions of its own. The sentences in which this person says of their own work what one of those questions asks are a part for that check-in, even where they name the work of the check-in that asked: "I am on one project, the clinic study, where I run the interviews" answers "Which projects are you working on, and what is your part in each?". Give only those sentences. The news of the work itself stays with the check-in that asked. What they say about somebody else is never such an answer.
- What they feel about a person, a complaint about somebody, and anything said in confidence are never parts.
- Greetings, thanks, being busy, asking to stop or finish, questions, leave, hours and requests for money are not parts.
- Say sure as true only when a colleague who knows all of this person's work would put it in that check-in without asking.

When all of it is about the check-in that asked, give no parts.`;

export const THEIR_OTHER_CHECK_INS_SCHEMA = {
  name: 'the_parts_about_other_check_ins',
  description: 'The parts of the message that are about one of their other check-ins, word for word.',
  input_schema: {
    type: 'object',
    properties: {
      parts: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            check_in: { type: 'integer', description: 'The number of the other check-in this part is about.' },
            words: { type: 'string', description: 'The part, copied from the message exactly as it is written.' },
            sure: { type: 'boolean', description: 'True only when there is no doubt which check-in it is about.' },
          },
          required: ['check_in', 'words', 'sure'],
        },
      },
    },
    required: ['parts'],
  },
};

/** One check-in, with the words that say what its work is, and the questions it asks this person. They only help the model read; they never decide what moves. */
export type ACheckInOfTheirs = { id: string; label: string; about?: string | null; items?: string[]; asks?: string[] };

export type TheSplit = { here: string; elsewhere: { checkInId: string; words: string }[] };

type Engine = { extract?: (p: string, h: { role: 'user' | 'assistant'; content: string }[], t: any, o?: any) => Promise<any> } | null | undefined;
type Prompts = { getActive: (key: string) => Promise<{ content: string } | null> } | null | undefined;

const itsWords = (c: ACheckInOfTheirs): Set<string> => new Set(
  [c.label, c.about ?? '', ...(c.items ?? [])].join(' ').toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) ?? [],
);

/** Where the part sits in the message, however its spaces and line breaks were copied; null when it is not there word for word. */
function whereItIs(message: string, part: string): { from: number; to: number } | null {
  const words = part.trim().split(/\s+/).filter(Boolean).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!words.length) return null;
  const m = new RegExp(`(?<![\\p{L}\\p{N}])${words.join('\\s+')}(?![\\p{L}\\p{N}])`, 'iu').exec(message);
  return m ? { from: m.index, to: m.index + m[0].length } : null;
}

/** What is left of the message once the parts are taken out. Joining words and marks with nothing after them go too. */
function theRest(message: string, taken: { from: number; to: number }[]): string {
  let at = 0;
  const left: string[] = [];
  for (const t of [...taken].sort((a, b) => a.from - b.from)) { left.push(message.slice(at, t.from)); at = t.to; }
  left.push(message.slice(at));
  return left.map((p) => p.replace(/^[\s.,;:!?-]+/, '').trim()).filter((p) => /[\p{L}\p{N}]/u.test(p)).join(' ');
}

/** The fixed rule: which of the parts the model gave really move. */
export function whatReallyMoves(message: string, asked: ACheckInOfTheirs, others: ACheckInOfTheirs[], parts: unknown): TheSplit {
  const stays: TheSplit = { here: message, elsewhere: [] };
  if (!Array.isArray(parts) || !parts.length) return stays;
  const words = new Map([asked, ...others].map((c) => [c.id, itsWords(c)]));
  const onlyIts = (c: ACheckInOfTheirs) => [...words.get(c.id)!].filter((w) => ![...words].some(([id, set]) => id !== c.id && set.has(w)));
  const taken: { from: number; to: number; checkInId: string }[] = [];
  for (const p of parts as any[]) {
    const to = Number.isInteger(p?.check_in) ? others[p.check_in - 1] : undefined;
    if (!to || p.sure !== true) continue;
    const place = whereItIs(message, String(p.words ?? ''));
    if (!place) continue;
    const said = new Set(message.slice(place.from, place.to).toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) ?? []);
    if (!onlyIts(to).some((w) => said.has(w))) continue;
    taken.push({ ...place, checkInId: to.id });
  }
  /* Two parts over the same words: which one is right is not known, so neither moves. */
  const clear = taken.filter((a) => !taken.some((b) => a !== b && a.from < b.to && b.from < a.to));
  if (!clear.length) return stays;
  const elsewhere = new Map<string, string[]>();
  for (const t of clear.sort((a, b) => a.from - b.from)) elsewhere.set(t.checkInId, [...(elsewhere.get(t.checkInId) ?? []), message.slice(t.from, t.to).trim()]);
  return { here: theRest(message, clear), elsewhere: [...elsewhere].map(([checkInId, w]) => ({ checkInId, words: w.join(' ') })) };
}

/** The one reading. With no other check-in, or no model, everything stays where it was asked for. */
export async function whatIsAboutTheirOtherCheckIns(
  engine: Engine, prompts: Prompts,
  input: { message: string; asked: ACheckInOfTheirs; question: string | null; others: ACheckInOfTheirs[] },
): Promise<TheSplit> {
  const stays: TheSplit = { here: input.message, elsewhere: [] };
  if (!input.others.length || typeof engine?.extract !== 'function' || !/[\p{L}\p{N}]/u.test(input.message)) return stays;
  const version = await Promise.resolve(prompts?.getActive?.(THEIR_OTHER_CHECK_INS_PROMPT_KEY)).catch(() => null);
  const said = (c: ACheckInOfTheirs) => `${c.label}${c.about ? `. What it is about: "${c.about.slice(0, 400)}"` : ''}${c.items?.length ? `. Its open items: ${c.items.slice(0, 12).map((i) => `"${i.slice(0, 120)}"`).join(', ')}` : ''}${c.asks?.length ? `. Its questions: ${c.asks.map((q) => `"${q.slice(-400)}"`).join(', ')}` : ''}`;
  const content = [
    `The check-in that asked: ${said(input.asked)}`,
    ...(input.question ? [`Its question: "${input.question.slice(-400)}"`] : []),
    '', 'Their other check-ins:', ...input.others.map((c, i) => `${i + 1}. ${said(c)}`),
    '', `Their message: ${input.message.slice(0, 6000)}`,
  ].join('\n');
  const read: any = await engine.extract(version?.content ?? THEIR_OTHER_CHECK_INS_PROMPT, [{ role: 'user', content }], THEIR_OTHER_CHECK_INS_SCHEMA, { fast: true }).catch(() => null);
  return whatReallyMoves(input.message, input.asked, input.others, read?.parts);
}

const listed = (labels: string[]) => (labels.length < 2 ? labels[0] ?? '' : `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}`);

/** What the person reads, so they know where their words went. Said to them only, and never kept in either check-in. */
export function whereTheRestWent(labels: string[]): string {
  return `I have put what you said about ${listed(labels.map((l) => `"${l}"`))} in ${labels.length === 1 ? 'that check-in' : 'those check-ins'}.`;
}

/** The one question that check-in still has, asked in the conversation they are in. */
export function stillMissingFor(label: string, question: string): string {
  return `One thing is still missing for "${label}". ${question}`;
}

/** A part about a check-in that could not take it: it is not kept here either, so they are asked to say it there. */
export function theRestWasNotKept(label: string): string {
  return `What you said about "${label}" is not kept, because I could not put it in that check-in just now. Please say it again when "${label}" asks you.`;
}
