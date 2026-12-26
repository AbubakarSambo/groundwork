import { AsyncLocalStorage } from 'async_hooks';
import type { TheReading } from './who-a-message-is-for';

/**
 * THE READING OF THE MESSAGE BEING ANSWERED, KEPT FOR THE LENGTH OF ONE ANSWER (Halden round 3, group 5; M11). A message was read by the door and
 * then again inside Ask, and again when a say-back stepped aside and answered it as itself. Now the reading a door made is handed in, and any
 * part of Ask that needs it for the same message gets that one; only a message with no reading yet is read, once.
 */
const store = new AsyncLocalStorage<{ message: string; reading: Promise<TheReading> | null; written: string }>();

/**
 * Answers one message with the reading the door made of it, where it made one. A door whose reading never reached the model hands it on
 * unread, and it is read again here: that is its retry (channels month, run 7, R7-2).
 */
export function withTheReadingOf<T>(message: string, reading: TheReading | null, fn: () => Promise<T>): Promise<T> {
  return store.run({ message, reading: reading && reading.is !== 'unread' ? Promise.resolve(reading) : null, written: store.getStore()?.written ?? message }, fn);
}

/**
 * WHAT THEY WROTE, WORD FOR WORD: the whole message being answered, never a part of it the model split off or reworded to answer on its own.
 * The one source for "as you wrote it" (D-243: "It is not paid, that is the problem." was split off as "My December commission is not paid,
 * that is the problem.", checked against that split, and sent to Mercy "as you wrote it"). `fallback` outside an answer.
 */
export function theWordsTheyWrote(fallback: string): string {
  return store.getStore()?.written ?? fallback;
}

/** The reading of this message: the one already made, or `read`, once. A different message is read on its own. */
export function theReadingOfThisMessage(message: string, read: () => Promise<TheReading>): Promise<TheReading> {
  const here = store.getStore();
  if (!here || here.message !== message) return read();
  here.reading ??= read();
  return here.reading;
}

/** The reading already made of this message, if a door made one; never a new model call. Null otherwise. */
export function theReadingAlreadyMade(message: string): Promise<TheReading> | null {
  const here = store.getStore();
  return here && here.message === message ? here.reading : null;
}
