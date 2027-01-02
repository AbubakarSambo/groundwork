/**
 * WHAT WAS SAID OF A PROMISE SINCE IT WAS MADE (Msingi rounds 5 to 7, U7; fix plan before round 8, group D: a later update changes the
 * record).
 *
 * Imani said on 4 November, "I will run it after each depot count, Nakuru first." On 11 November she said, "Nakuru variance after the
 * first week is 0.8 percent, good." Her board's work plan still read "It has been open for 1 check-in, and nobody has said whether it
 * happened", while the risk on the same board quoted her 0.8 percent. Only a line by somebody else, with one of a list of verbs and a word
 * of the promise in it, ever counted (somebody-said-it-happened.ts, deleted with this): her own update, in her own words, never did.
 *
 * So the model reads it. When a check-in's records are kept, every promise still open on the check-in is read against the lines said
 * after it, by anybody, its maker included, and the latest line that says where it stands is kept on the promise. It settles nothing:
 * only its maker settles a promise. The code keeps only a line that is on record, said after the promise, in the same check-in.
 */

/** `means`: the promise as a clear action, kept on its row, which is what every card says it is (GroundCommitment.action). */
export interface AnOpenPromiseToRead { id: string; participantId: string | null; text: string; createdAt: Date | string; means?: string | null }
/** `answers`: the question Groundwork had just put; `means`: what the check-in's own reading took the line to mean (RecordEntry.summary). */
export interface ALineSaidSince { id: string; participantId: string | null; text: string; createdAt: Date | string; answers?: string | null; means?: string | null }

export const WHAT_WAS_SAID_OF_A_PROMISE_PROMPT = `You are reading a team's check-in record to find, for each promise somebody made, the latest thing anybody said about where it stands.

You will be given the promises still open, each with its id, who made it, when, their words, and, where it is known, what the promise is in full; and the lines people said, each with its id, who said it, when, their words, and, where there are any, the question the line answered and what it was read to mean.

For each promise, give the id of the latest line, said after the promise, that says what has happened to it: that it was done, or part of it was done, or what came of it, or that it has not happened or is stuck. The line may be by the person who made the promise or by anybody else.
- "I will call each supplier after the price review, the bakery first" and, later, "The bakery will hold its price until March" is that promise: the call to the bakery happened, and this is what came of it.
- "I will draft the reply and file it by Friday" and, later, "The reply was filed today" is that promise.
- Read the promise as what it is in full, never by its words alone: "I'll send it on Friday", which is sending the signed lease to the landlord, is not answered by a line about an invoice.
- Read a line with the question it answered: "It prints on both sides now", answering "Did you get the printer set up for double-sided?", is that promise, done, and this is what came of it.
- A line about something else, or one that only makes the promise again, or a new promise, is not. "It should be filed this week" says it has not happened yet only if it is about the same thing.
- Where no line says anything about where it stands, leave the promise out. An empty answer is correct.

Only from what is given. Never make up a line.`;

export const WHAT_WAS_SAID_OF_A_PROMISE_SCHEMA = {
  name: 'emit_what_was_said_of_each_promise',
  description: 'Emit, for each promise, the latest line said after it that says where it stands.',
  input_schema: {
    type: 'object',
    properties: {
      said: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            promiseId: { type: 'string', description: 'The id of the promise.' },
            lineId: { type: 'string', description: 'The id of the latest line that says where it stands.' },
          },
          required: ['promiseId', 'lineId'],
        },
      },
    },
    required: ['said'],
  },
};

const day = (d: Date | string) => new Date(d).toISOString().slice(0, 16).replace('T', ' ');

/** The promises and the lines, as the model is given them, each with who said it by name. */
export function theQuestionAboutWhatWasSaid(promises: AnOpenPromiseToRead[], lines: ALineSaidSince[], nameOf: (participantId: string | null) => string): string {
  return [
    'PROMISES STILL OPEN',
    ...promises.map((p) => `- id ${p.id}: ${nameOf(p.participantId)}, ${day(p.createdAt)}: "${p.text}"${String(p.means ?? '').trim() ? `, which is: ${String(p.means).trim()}` : ''}`),
    '',
    'LINES',
    ...lines.map((l) => `- id ${l.id}: ${nameOf(l.participantId)}, ${day(l.createdAt)}: "${l.text}"${l.answers ? ` (answering: "${l.answers}")` : ''}${l.means && l.means !== l.text ? ` (read to mean: ${l.means})` : ''}`),
  ].join('\n');
}

/** What holds: an open promise given, a line given, said after the promise was made. One line per promise, the first answer for it. */
export function onlyALineSaidSince(
  answer: { said?: { promiseId?: string; lineId?: string }[] } | null | undefined,
  promises: AnOpenPromiseToRead[],
  lines: ALineSaidSince[],
): Map<string, string> {
  const out = new Map<string, string>();
  for (const r of answer?.said ?? []) {
    const p = promises.find((x) => x.id === r?.promiseId);
    const l = lines.find((x) => x.id === r?.lineId);
    if (!p || !l || out.has(p.id)) continue;
    if (new Date(l.createdAt).getTime() <= new Date(p.createdAt).getTime()) continue;
    out.set(p.id, l.id);
  }
  return out;
}
