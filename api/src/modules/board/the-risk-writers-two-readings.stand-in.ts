import { THE_TEAM_SENTENCE_PROMPT } from './the-risk-writer';
import { THE_WRITERS_CHECK_SCHEMA } from '../account/the-facts-said';

/**
 * FOR TESTS: A STAND-IN MODEL THAT ANSWERS BOTH READINGS (Msingi round 8, review of group E). The risk writer asks twice: the lead's risks,
 * then the team's sentences from a reading that never holds what is the lead's alone. A spec's stand-in written for the first call gives
 * its team sentences beside the lead's; this hands those back on the second call, for the items the second reading names. What the team's
 * reading holds is proven on its own, in msingi-round-8-the-risk-text-and-the-messages-read-one-store.spec.ts. The writer's check, which
 * reads with the same model, finds nothing unless the spec's own stand-in answers it.
 */
export function answeringBothReadings<M extends { extract: (system: string, messages: any[], schema: any) => Promise<any> }>(model: M): M {
  let last: any[] = [];
  return {
    ...model,
    extract: async (system: string, messages: any[], schema: any) => {
      /* The writer's check finds nothing in the writer's own words, unless the spec's stand-in answers it itself (a stand-in that reads only the writer's content fails on the check's, and finds nothing). */
      if (schema === THE_WRITERS_CHECK_SCHEMA) { const found = await model.extract(system, messages, schema).catch(() => null); return Array.isArray(found?.found) ? found : { found: [] }; }
      if (system === THE_TEAM_SENTENCE_PROMPT) {
        const named = new Set([...String(messages?.[0]?.content ?? '').matchAll(/- on \[([^\]]+)\]/g)].map((m) => m[1]));
        return { risks: last.filter((r) => named.has(String(r?.item ?? ''))).map((r) => ({ item: r.item, says_to_the_team: r.says_to_the_team, rests_on_says_to_the_team: r.rests_on_says_to_the_team })) };
      }
      const answer = await model.extract(system, messages, schema);
      last = Array.isArray(answer?.risks) ? answer.risks : [];
      return answer;
    },
  } as M;
}
