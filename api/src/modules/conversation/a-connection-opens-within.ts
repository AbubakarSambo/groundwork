/*
 * A CONNECTION THAT HAS NOT OPENED IN THREE SECONDS IS DEAD (channels month, run 8). On this network about one connection in fifteen to
 * Google never opens, and normal ones open in 0.01 to 0.25 seconds. Node's fetch waited ten seconds for each (undici's connect timeout),
 * so three tries in a row took half a minute and failed the answer: Kevin's "What is this?" and 21 more in eight events. Now a connection
 * is given three seconds to open, and one that does not is tried again at once on a fresh connection, inside the retries a call already
 * has. Set once, for the process's fetch, which is what the model's client calls (it takes no connection settings of its own); every
 * other host it reaches opens as fast or faster.
 */
export const A_CONNECTION_OPENS_WITHIN_MS = 3_000;

/** Whether the call failed because its connection never opened, so nothing was sent and it can be tried again at once. */
export function neverOpened(err: any): boolean {
  return String(err?.cause?.code ?? err?.code ?? '') === 'UND_ERR_CONNECT_TIMEOUT';
}

/**
 * Node's fetch, given connections that open within `ms`, through the dispatcher it reads (the keys undici's setGlobalDispatcher writes).
 * Its own Agent is taken from the one it made, so nothing is added. False when this Node keeps it somewhere else: fetch is left as it is.
 * Node 20 to 24.16 keeps it under `.1` alone, 24.18 keeps the one Agent under both, and a newer undici keeps a wrapper round it under `.1`: each
 * key it uses is given the new Agent in the same shape (27 December 2026: only `.2` was looked for, so on staging's 24.10 none of this was
 * set, and from 24.18 `.1` was given an Agent built from an Agent, which broke every fetch).
 *
 * AND A STREAM IS WAITED FOR AS LONG AS THE CALL IS (the 20-day rebuild on 3ec7c5025). undici's own body and headers timeouts, 300 seconds,
 * also end an HTTP/2 stream ("stream timeout after 300000"), so the report synthesis, given 480 seconds, was cut at 300 three times and
 * never answered. The transport now waits `theLongestCall`, the longest deadline a model call has (anthropic.service.ts), so the call's
 * own deadline is the one that stops it, never a second clock underneath.
 */
export async function aConnectionOpensWithin(ms: number, theLongestCall: number): Promise<boolean> {
  const now = Symbol.for('undici.globalDispatcher.2');
  const legacy = Symbol.for('undici.globalDispatcher.1');
  await fetch('data:,').catch(() => undefined);
  const g = globalThis as any;
  const its = g[now] ?? g[legacy];
  if (typeof its?.constructor !== 'function') return false;
  const agent = new its.constructor({ connect: { timeout: ms }, bodyTimeout: theLongestCall, headersTimeout: theLongestCall });
  for (const key of [now, legacy]) if (g[key]) g[key] = g[key] === its ? agent : new g[key].constructor(agent);
  return true;
}
