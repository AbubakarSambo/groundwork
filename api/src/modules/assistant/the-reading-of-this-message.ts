import { AsyncLocalStorage } from 'async_hooks';
import type { TheReading } from './who-a-message-is-for';
import type { ThePoliciesRead } from './the-policies-pasted';

/**
 * THE READING OF THE MESSAGE BEING ANSWERED, KEPT FOR THE LENGTH OF ONE ANSWER (Halden round 3, group 5; M11). A message was read by the door and
 * then again inside Ask, and again when a say-back stepped aside and answered it as itself. Now the reading a door made is handed in, and any
 * part of Ask that needs it for the same message gets that one; only a message with no reading yet is read, once.
 */
const store = new AsyncLocalStorage<{ message: string; reading: Promise<TheReading> | null; written: string; /** What the same reply already says, shown under the answer being written. */ beside?: string; policies?: Promise<ThePoliciesRead | null> }>();

/**
 * Answers one message with the reading the door made of it, where it made one. A door whose reading never reached the model hands it on
 * unread, and it is read again here: that is its retry (channels month, run 7, R7-2).
 */
export function withTheReadingOf<T>(message: string, reading: TheReading | null, fn: () => Promise<T>): Promise<T> {
  return store.run({ message, reading: reading && reading.is !== 'unread' ? Promise.resolve(reading) : null, written: store.getStore()?.written ?? message, beside: store.getStore()?.beside }, fn);
}

/**
 * WHAT THEY WROTE, WORD FOR WORD: the whole message being answered, never a part of it the model split off or reworded to answer on its own.
 * The one source for "as you wrote it" (D-243: "It is not paid, that is the problem." was split off as "My December commission is not paid,
 * that is the problem.", checked against that split, and sent to Mercy "as you wrote it"). `fallback` outside an answer.
 */
export function theWordsTheyWrote(fallback: string): string {
  return store.getStore()?.written ?? fallback;
}

/**
 * ONE REPLY FROM ONE READING (31 December 2026). "why hasnt Yusuf done his check in. warn him" got an answer and then a second one that
 * contradicted it, because neither writer knew of the other. What is already written for the reply is given to whoever answers the rest.
 */
export function besideWhatIsAlreadySaid<T>(said: string, fn: () => Promise<T>): Promise<T> {
  const here = store.getStore();
  return here && said ? store.run({ ...here, beside: said }, fn) : fn();
}
export const whatTheReplyAlreadySays = (): string => store.getStore()?.beside ?? '';

/** The reading of this message: the one already made, or `read`, once. A different message is read on its own. */
export function theReadingOfThisMessage(message: string, read: () => Promise<TheReading>): Promise<TheReading> {
  const here = store.getStore();
  if (!here || here.message !== message) return read();
  here.reading ??= read();
  return here.reading;
}

/** The policies this message holds, read once for the message, however many suites and waiting steps look for them in it. */
export function thePoliciesInThisMessage(message: string, read: () => Promise<ThePoliciesRead | null>): Promise<ThePoliciesRead | null> {
  const here = store.getStore();
  if (!here || here.message !== message) return read();
  here.policies ??= read();
  return here.policies;
}

/** The reading already made of this message, if a door made one; never a new model call. Null otherwise. */
export function theReadingAlreadyMade(message: string): Promise<TheReading> | null {
  const here = store.getStore();
  return here && here.message === message ? here.reading : null;
}

/**
 * A PART OF WHAT THEY WROTE, ANSWERED AS A MESSAGE OF ITS OWN: one answer split between two of their check-ins
 * (conversation/what-is-about-their-other-check-ins.ts). "As you wrote it" is then this part alone, so the words for one check-in are never
 * quoted in the other.
 */
export function asAMessageOfItsOwn<T>(part: string, fn: () => Promise<T>): Promise<T> {
  return store.run({ message: part, reading: null, written: part }, fn);
}

/**
 * A MESSAGE THAT CAME WITH A FILE, ANSWERED FOR ITS WORDS (Busara demo, B8.1: a strategy document sent with "Please set our direction for the
 * year from it."). What they wrote decides what is done; the file's words are given to the thing that does it, as if pasted under theirs, so
 * no lane is ever chosen by what a document happens to say.
 */
const theFile = new AsyncLocalStorage<{ fileName: string; words: string }>();
export function withTheFileTheySent<T>(file: { fileName: string; words: string }, fn: () => Promise<T>): Promise<T> {
  return theFile.run(file, fn);
}
export function withTheWordsOfItsFile(message: string): string {
  const f = theFile.getStore();
  return f ? theirWordsAndTheFile(message, f) : message;
}
/** Their words, and the file under them, as the same words pasted. */
export function theirWordsAndTheFile(message: string, f: { fileName: string; words: string }): string {
  return [message.trim(), `The file I sent, ${f.fileName}:`, f.words.trim()].filter(Boolean).join('\n\n');
}
