/**
 * A PHONE SEVERAL PEOPLE SHARE (Kestrel, 3 December 2026: "We should ask people; duplicate numbers should not create usage issues").
 *
 * At Kestrel a family phone or a shop phone is the number of everybody who uses it. A message from it went to whoever was found
 * first, so one person's update could land in another person's check-in. Now Groundwork does not guess: it asks who is writing, as a
 * numbered list of first names, and holds the message until they say. The answer is kept for this phone in this organisation while
 * the conversation is live, six hours from the phone's last message, and "switch" asks again at any time. A message Groundwork
 * writes first to a shared phone starts with the first name of the person it is for.
 *
 * A phone with one person on it is never asked anything.
 */
import { A_SWITCH_WORD } from '../public-api/a-whatsapp-message-is-routed';

/** Somebody a shared phone may be, with the names the question uses. */
export interface SomebodyOnThePhone {
  personId: string | null;
  userId: string | null;
  externalId: string | null;
  email: string | null;
  firstName: string;
  fullName: string;
}

/** How the person is kept as the one writing: their sign-in, or their roster entry when they have no sign-in. */
export const thePersonsKey = (p: { userId: string | null; personId: string | null }): string | null => p.userId ?? p.personId;

/** The answer lasts six hours from the phone's last message. */
export const WHO_IS_WRITING_LASTS_MS = 6 * 60 * 60 * 1000;

/** The kind of held message on the thread while the phone is asked who is writing. */
export const WHO_IS_WRITING = 'who';

export function theAnswerStillHolds(seenAt: Date | string | null | undefined, now: Date = new Date()): boolean {
  return !!seenAt && now.getTime() - new Date(seenAt).getTime() <= WHO_IS_WRITING_LASTS_MS;
}

/** Each person by first name, and by full name only where two share a first name. */
export function theNamesOnThePhone(people: SomebodyOnThePhone[]): string[] {
  const first = (p: SomebodyOnThePhone) => p.firstName.trim().toLowerCase();
  return people.map((p) => (people.filter((o) => first(o) === first(p)).length > 1 ? p.fullName : p.firstName));
}

export function whoIsWritingAsText(people: SomebodyOnThePhone[]): string {
  return [
    'This number is saved for more than one person here. Who is writing? Reply with the number next to your name.',
    ...theNamesOnThePhone(people).map((n, i) => `${i + 1}. ${n}`),
  ].join('\n');
}

/** Said once they answer, before their message is handled. */
export const THANK_YOU_FOR_SAYING = (name: string) => `Thank you, ${name}. When somebody else uses this phone, write "switch" first.`;

/** A message Groundwork writes first to a shared phone. */
export const THIS_MESSAGE_IS_FOR = (firstName: string, text: string) => `${firstName}, this message is for you. ${text}`;

/**
 * Who they said they are: the number next to their name, or their name. A name counts when it is the whole name in the list, or
 * written as a word in the reply ("It is Juma"), and only when it points at one person.
 */
export function whoTheySaidTheyAre(text: string, people: SomebodyOnThePhone[]): SomebodyOnThePhone | null {
  const t = (text ?? '').trim();
  if (/^\d{1,2}[.)]?$/.test(t)) {
    const n = parseInt(t, 10);
    return n >= 1 && n <= people.length ? people[n - 1] : null;
  }
  const words = ` ${t.toLowerCase().replace(/[^\p{L}\p{N}' -]+/gu, ' ').replace(/\s+/g, ' ')} `;
  const named = (name: string) => !!name.trim() && words.includes(` ${name.trim().toLowerCase()} `);
  const listed = theNamesOnThePhone(people);
  const byListed = people.filter((p, i) => named(listed[i]));
  if (byListed.length === 1) return byListed[0];
  const byFull = people.filter((p) => named(p.fullName));
  return byFull.length === 1 ? byFull[0] : null;
}

/** A message, as it is held while the phone is asked who is writing. A file's bytes are never kept: it is fetched again by its id. */
export function asHeld(arrived: any): string {
  const { buffer: _left, ...rest } = arrived ?? {};
  return JSON.stringify(rest);
}

export function fromHeld(words: string | null | undefined): any | null {
  if (!words) return null;
  try { const a = JSON.parse(words); return a && typeof a.kind === 'string' ? a : null; } catch { return null; }
}

/** A second message before they answer is kept with the first, when both are words; otherwise, or after "switch", the newest is kept. */
export function heldWithTheNext(held: any | null, arrived: any): any {
  if (held?.kind === 'text' && arrived?.kind === 'text' && held.text.trim() && arrived.text.trim() && !A_SWITCH_WORD.test(held.text)) return { kind: 'text', text: `${held.text}\n\n${arrived.text}` };
  return arrived;
}
