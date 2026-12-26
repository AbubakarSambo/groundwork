import { THE_WRITERS_CHECK_SCHEMA } from './the-facts-said';
import { IS_IT_THEIRS_TO_HEAR } from '../assistant/asking-for-what-is-not-theirs-to-hear';

/**
 * Whether a stand-in is being asked one of the checks beside a writer (what the record refuses, and whether a question asks Ask for what is not
 * theirs to hear), and the answer where neither finds anything.
 */
export const isTheCheck = (schema: any): boolean => schema?.name === THE_WRITERS_CHECK_SCHEMA.name || schema?.name === IS_IT_THEIRS_TO_HEAR.name;
export const NOTHING_FOUND = { found: [], notTheirs: false } as const;

/**
 * FOR TESTS: THE WRITER'S CHECK FINDS NOTHING IN THE WRITER'S OWN WORDS (one-source plan, step 4). Every writer's check reads with the writer's
 * own model (whatTheRecordRefuses). A spec's stand-in written for the writer is wrapped in this, so the check is answered "nothing found" and the
 * stand-in sees only the writer's own calls, as before. A spec that proves the check itself answers it in its own stand-in.
 */
export function theCheckFindsNothing<F extends (...args: any[]) => any>(extract: F): F {
  return (async (system: string, messages: any[], schema: any, ...rest: any[]) =>
    isTheCheck(schema) ? NOTHING_FOUND : extract(system, messages, schema, ...rest)) as unknown as F;
}

/** The same for a model object: its extract wrapped, every other door kept. */
export function aModelWhoseCheckFindsNothing<M extends { extract: (...args: any[]) => any }>(model: M): M {
  return Object.assign(Object.create(Object.getPrototypeOf(model)), model, { extract: theCheckFindsNothing(model.extract.bind(model)) });
}
