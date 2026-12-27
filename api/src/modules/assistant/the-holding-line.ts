/**
 * Said on WhatsApp once, before the answer itself, when the answer is not ready by the time WhatsApp's "typing…" sign has gone.
 * Its own file so the test bed can tell it from the answer without loading the assistant.
 */
/* "Looking through the record now." was untrue before a set-up reply, which reads no record (channels run 1, 11 December 2026). */
export const LOOKING_THROUGH_THE_RECORD = 'Give me a moment.';

/*
 * HOW LONG BEFORE IT IS SAID: WHEN "typing…" HAS GONE (the 19 December demo run, issue 14). Every message somebody known writes raises
 * WhatsApp's "typing…" sign at once (weAreReadingThis), and Meta keeps it up until the reply goes or for 25 seconds. The line went at six
 * seconds, while "typing…" was still showing, so in that run 56 of 57 replies were preceded by "Give me a moment." (one of them 150
 * milliseconds before the answer), and 22 of them had a second line at a minute as well. It now goes only when the sign has gone and nothing
 * has been said: once, at 25 seconds, and never a second time. In that run, half the replies came within 25 seconds and got no line.
 */
export const A_HOLDING_LINE_AFTER_MS = 25_000;

/*
 * The clock as it was when this file loaded. On this computer's Node (26) with Jest 30, a test that turns fake timers off deletes the global
 * setTimeout, so later tests in the same file that reached this line threw "setTimeout is not defined". Held here, it is the real one in the
 * product and in those tests; a spec that wants to move it loads this file after turning fake timers on.
 */
const held = { setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout };
/* The clock as it is now where there is one, so a spec that holds the minute can, and the one held above where a test took it away. */
const later = (fn: () => void, ms: number): ReturnType<typeof setTimeout> => (globalThis.setTimeout ?? held.setTimeout)(fn, ms);
const notAnyMore = (t: ReturnType<typeof setTimeout>): void => (globalThis.clearTimeout ?? held.clearTimeout)(t);

/** What WhatsApp says while an answer is slow: a moment, once, when "typing…" has gone. */
export const ON_WHATSAPP: readonly (readonly [number, string])[] = [[A_HOLDING_LINE_AFTER_MS, LOOKING_THROUGH_THE_RECORD]];

/**
 * The holding lines for one message: the one owner of "a reply is late", on every road (20-day run, retest 8, D-12-R8-03: an email that
 * carried a file had no holding note at all, eight to nine minutes of silence, because the email door kept a timer of its own on one road
 * only). `lines` are when each is said and what it says; WhatsApp's by default. `start` arms them once (with the way to say each);
 * `answerGoes` is called before anything else is said, and stops them, or waits for one already on its way, so none is said after the
 * answer. `said` is whether any was.
 */
export function aHoldingLine(lines: readonly (readonly [number, string])[] = ON_WHATSAPP) {
  let timers: ReturnType<typeof later>[] = [];
  let armed = false;
  let said = false;
  /* Once the answer goes, a line whose clock was already running is never said after it. */
  let over = false;
  let holding: Promise<unknown> = Promise.resolve();
  return {
    start(say: (line: string) => Promise<unknown>): void {
      if (armed) return;
      armed = true;
      const at = (ms: number, line: string) => later(() => { if (over) return; said = true; holding = holding.then(() => say(line)).catch(() => undefined); }, ms);
      timers = lines.map(([ms, line]) => at(ms, line));
      for (const t of timers) (t as any)?.unref?.();
    },
    said: () => said,
    async answerGoes(): Promise<void> {
      armed = true;
      over = true;
      for (const t of timers) notAnyMore(t);
      timers = [];
      await holding;
    },
  };
}
