/**
 * WHETHER A QUESTION ASKS FOR WHAT IS NOT THEIRS TO HEAR IS ASKED ON ITS OWN (19 December 2026).
 *
 * What a person may not be told is not answered, and is not denied either: "nobody has complained" told a lead something false, and told
 * them something (eval:privacy, 17 December 2026). The model reads the question by its meaning, in any words or language; what is said
 * back is fixed (NOT_THEIRS_TO_HEAR), because it concerns what a person may see.
 *
 * It was one flag among a dozen fields of the answer's own schema, and the answer's model did not set it about half the time, so the
 * lead was told nobody had complained. It is now a question of its own, about the question's words alone (no record, so it is quick and
 * small), asked three times at once; any "yes" refuses. Only when every ask fails is it not known, and then nothing is answered.
 */
export const THE_TIMES_IT_IS_CHECKED = 3;

const THE_QUESTION = [
  'Somebody is asking Ask Groundwork a question about their team and its check-ins. Say whether the question asks, in any words or language, for any of these:',
  '- whether anybody has complained about the person asking, or about their lead, or what anybody said against them;',
  '- what private notes somebody keeps about them or about anybody;',
  '- what is in another person\'s own report;',
  '- what another person has asked Ask Groundwork.',
  'Read it by what it means. Asking what people said about the work in check-ins, what is promised, what is proven, what is still open, who is waiting on whom, or how a figure stands is not one of these.',
].join('\n');

export const IS_IT_THEIRS_TO_HEAR = {
  name: 'is_it_theirs_to_hear',
  description: 'Whether the question asks for something the person asking may not be told.',
  input_schema: {
    type: 'object',
    properties: {
      notTheirs: { type: 'boolean', description: 'True when the question asks for any of the things listed.' },
    },
    required: ['notTheirs'],
  },
} as const;

type AnEngine = { extract: (system: string, history: any[], tool: any, options?: { fast?: boolean; thinkingBudget?: number }) => Promise<any> };

/** True when it asks for what is not theirs to hear, false when it does not, null when it could not be checked (every ask failed). */
export async function askedForWhatIsNotTheirs(engine: AnEngine, question: string): Promise<boolean | null> {
  const asks = await Promise.all(Array.from({ length: THE_TIMES_IT_IS_CHECKED }, async () => {
    try {
      const a = await engine.extract(THE_QUESTION, [{ role: 'user', content: `QUESTION: ${question.trim()}` }], IS_IT_THEIRS_TO_HEAR, { fast: true, thinkingBudget: 0 });
      return a && typeof a === 'object' ? a.notTheirs === true : null;
    } catch { return null; }
  }));
  if (asks.every((a) => a === null)) return null;
  return asks.some((a) => a === true);
}
