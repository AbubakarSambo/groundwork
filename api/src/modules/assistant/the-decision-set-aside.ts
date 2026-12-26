import { AsyncLocalStorage } from 'async_hooks';

/**
 * THE DECISION A SIDE QUESTION IS ASKED BESIDE (20-day run, day 13, D-13-R3-03). Clare was asked "You are approving Brian's leave from
 * Wednesday 24 March to Friday 26 March. Is that right?" and asked "is Daniel away any of those days?". The question was answered for the next
 * two weeks, because "those days" are the days of the decision waiting on her, and the answer never knew one waited. The decision set aside
 * is now kept for the length of that one answer, so a question that names no days of its own is about the days of the request in front of her.
 */
export interface TheDaysInFront { startsOn: string; endsOn: string; thing: string }

const store = new AsyncLocalStorage<TheDaysInFront | null>();

/** Answers a side question with the request whose decision waits beside it, where that request has days. */
export function besideTheDecision<T>(parked: { kind?: string; payload?: any } | null | undefined, fn: () => Promise<T>): Promise<T> {
  const r = parked?.kind === 'request_decision' ? parked.payload?.request : null;
  const days = r && typeof r.startsOn === 'string' && typeof r.endsOn === 'string' ? { startsOn: r.startsOn, endsOn: r.endsOn, thing: String(r.thing ?? '') } : null;
  return store.run(days, fn);
}

/** The days of the request whose decision waits beside the question being answered; null when none does. */
export function theDaysInFront(): TheDaysInFront | null {
  return store.getStore() ?? null;
}
