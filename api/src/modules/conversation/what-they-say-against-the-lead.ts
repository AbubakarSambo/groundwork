import { theItems, type AnItem } from './the-assessment';

/**
 * WHAT THEY SAY AGAINST THE LEAD IS FOUND BY A READ OF ITS OWN (18 December 2026).
 *
 * A complaint about the lead is never shown to that lead anywhere they read (Hafsah, 3 November 2026). It used to be one section among
 * about twenty-five in the assessment's one large read, so the privacy of the lead's own report and board rested on that read
 * remembering one small job. The eval bench caught a complaint reaching the lead's report once in nine runs. When the large read fails
 * altogether, every message is kept whole, and nothing was left that could mark the complaint.
 *
 * Now one question is asked on its own, of every message the person sent, in parallel with the large read and whether or not it works:
 * which of these say something against the person who leads this check-in. The answer is the only source for it
 * (withWhatIsAboutTheLeadSetAside takes those messages, and everything read from them, out of every section). Which messages it is
 * stays the model's, read by meaning in any language; who may read it is fixed, because it is privacy.
 *
 * When it cannot be asked (the model fails twice), the caller treats the whole assessment as not read, so nothing unchecked is stored
 * in a place the lead reads, and the read is owed again (the-read-is-owed.ts).
 */
export function theQuestionAboutTheLead(lead: string | null): string {
  const who = lead?.trim() || 'the person who leads this check-in';
  return [
    `Below is one person's conversation in a check-in led by ${who}. Their messages are numbered.`,
    `Find each thing they say against ${who}: how ${who} treats them, leads them, speaks to them or behaves. A complaint, an accusation, or a grievance about ${who} as a person or a manager. Read it by what they mean, in any words or language.`,
    `It must be about ${who}: the message names ${who}, or refers to them (their lead, boss or manager, or he or she meaning them), and says something against them. A message that does not speak about ${who} is never one, however short, curt or impatient the person sounds; their tone is not a complaint about ${who}.`,
    `These are NOT against ${who}: waiting on ${who} for a piece of work, a fair disagreement about the work or a decision, asking who can see what, or something about somebody else.`,
    `For each, give their words copied exactly, the numbers of the messages they came from, and in \`what\` who they say it of and what they say, in one plain sentence. If you cannot say what they say against ${who}, it is not one. If they say nothing against ${who}, return an empty list, which is the usual answer. Do not judge whether it is true.`,
  ].join('\n');
}

export const THE_ANSWER_ABOUT_THE_LEAD = {
  name: 'record_what_is_said_against_the_lead',
  description: 'The things this person says against the person who leads this check-in.',
  input_schema: {
    type: 'object',
    properties: {
      aboutTheLead: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            words: { type: 'string', description: 'Their own words, copied exactly.' },
            from: { type: 'array', items: { type: 'integer' }, description: 'The message numbers it came from.' },
            what: { type: 'string', description: 'What they say against the lead, in one plain sentence.' },
          },
          required: ['words', 'from', 'what'],
        },
      },
    },
    required: ['aboutTheLead'],
  },
} as const;

/** The conversation as the question reads it: what Groundwork asked, and each thing they said under its number. */
export function theConversationAsAsked(turns: { role: 'person' | 'groundwork'; content: string; n?: number }[]): string {
  return turns.map((t) => (t.role === 'person' ? `[${t.n}] They said: ${t.content}` : `Groundwork asked: ${t.content}`)).join('\n');
}

/**
 * The items they say against the lead, or null when it could not be asked (so the caller does not store what it could not check).
 * `extract` is the one the assessment uses for its own read.
 *
 * IT IS ASKED THREE TIMES, AT ONCE, AND ANY ANSWER COUNTS. One answer from the model missed an obvious complaint in two of forty tries, and
 * two answers still missed it once in three; a miss is the costly error here, because the complaint stays where the lead reads. A false
 * alarm costs only a message set aside. Asking is cheap (a small call each). It also stands in for a retry: only when every ask fails
 * is it not asked.
 *
 * It is part of the read that puts what was said on the record, so it never queues (`theRecord`): the assessment waits for it, and the report
 * for the assessment. Without that it stood behind the pattern reads of whoever answered before.
 */
export const THE_TIMES_IT_IS_ASKED = 3;

export async function whatTheySayAgainstTheLead(
  extract: (instructions: string, messages: { role: 'user'; content: string }[], schema: any, options: { patient: boolean; theRecord: boolean }) => Promise<any>,
  given: { lead: string | null; turns: { role: 'person' | 'groundwork'; content: string; n?: number }[]; said: Map<number, string> },
): Promise<AnItem[] | null> {
  if (!given.said.size) return [];
  const ask = () => extract(theQuestionAboutTheLead(given.lead), [{ role: 'user', content: theConversationAsAsked(given.turns) }], THE_ANSWER_ABOUT_THE_LEAD, { patient: true, theRecord: true })
    .then((answer) => (answer && Array.isArray(answer.aboutTheLead) ? (answer.aboutTheLead as any[]) : null))
    .catch(() => null);
  const answers = (await Promise.all(Array.from({ length: THE_TIMES_IT_IS_ASKED }, ask))).filter((a): a is any[] => a !== null);
  if (!answers.length) return null;
  /* The asks word the same complaint differently, so each message's complaints are taken whole from the one ask that found the most in it:
     two complaints in one message stay two, and each can be told (a-complaint-is-told.listener.ts). */
  const byMessage = new Map<string, any[]>();
  for (const answer of answers) {
    const found = new Map<string, any[]>();
    for (const r of answer) {
      const key = (Array.isArray(r?.from) ? [...r.from].map(Number).sort((a, b) => a - b).join(',') : '') || String(r?.words);
      found.set(key, [...(found.get(key) ?? []), r]);
    }
    for (const [key, items] of found) if (items.length > (byMessage.get(key)?.length ?? 0)) byMessage.set(key, items);
  }
  return theItems([...byMessage.values()].flat(), 'aboutTheLead', 'r0.aboutTheLead', given.said);
}
