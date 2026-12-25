import { AsyncLocalStorage } from 'async_hooks';
import type { TheReading } from './who-a-message-is-for';

/**
 * THE READING OF THE MESSAGE BEING ANSWERED, KEPT FOR THE LENGTH OF ONE ANSWER (Halden round 3, group 5; M11). A message was read by the door and
 * then again inside Ask, and again when a say-back stepped aside and answered it as itself. Now the reading a door made is handed in, and any
 * part of Ask that needs it for the same message gets that one; only a message with no reading yet is read, once.
 */
const store = new AsyncLocalStorage<{ message: string; reading: Promise<TheReading> | null }>();

/** Answers one message with the reading the door made of it, where it made one. */
export function withTheReadingOf<T>(message: string, reading: TheReading | null, fn: () => Promise<T>): Promise<T> {
  return store.run({ message, reading: reading ? Promise.resolve(reading) : null }, fn);
}

/** The reading of this message: the one already made, or `read`, once. A different message is read on its own. */
export function theReadingOfThisMessage(message: string, read: () => Promise<TheReading>): Promise<TheReading> {
  const here = store.getStore();
  if (!here || here.message !== message) return read();
  here.reading ??= read();
  return here.reading;
}
