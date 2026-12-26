import { theNewWordsOnly } from './the-new-words-only';

/**
 * WHAT SOMEBODY SAID BY EMAIL IS THEIR MESSAGE, NOT THE EMAIL'S GREETING AND SIGNATURE (channels month, run 14, R14-14).
 *
 * Joseph's 8 February reply was kept as his words as "Fine.\n\nJoseph", and his 18 January one as "All good on our side. Progress is fine.\n\n
 * Joseph\nSent from my phone". Every reader of what he said then read his signature as something he said: the coaching line quoted "Fine.
 * Joseph", Ask told Amani that "Joseph wrote Fine. Joseph.", and a correction's old fallback quoted Halima's "Hello," back to her. Where an
 * email becomes somebody's words, the model reads which part is the message and which is the greeting on a line of its own, the sign-off,
 * the name they signed with and any signature, and only the message is kept as what they said. No list of words: a sign-off is whatever
 * closes the email, in any language and any form.
 *
 * The model only chooses; it never writes. What it gives back must be one unbroken passage of what they wrote, or nothing changes: their
 * words are never reworded, and a message is never lost to a model that could not be reached. One line has nothing to sign off from, so it
 * is not read. The mail they were replying to, under their words, stays as it was.
 */

export const THE_MESSAGE_PROMPT = `Somebody wrote an email. Give back their message exactly as they wrote it, word for word, and leave out only what is not part of it: a greeting on a line of its own at the top (such as "Hi," or "Hello Amani,"), and at the end the sign-off, the name they signed with, their title or contact details, and any signature or "sent from" line. Never change, add, reorder or leave out any word of the message itself. When there is nothing to leave out, give it back whole.`;

export const THE_MESSAGE_SCHEMA = {
  name: 'the_message_itself',
  description: 'Their message, word for word, without the greeting line and the sign-off or signature.',
  input_schema: { type: 'object', properties: { message: { type: 'string' } }, required: ['message'] },
};

type AnEngine = { extract: (system: string, history: { role: 'user' | 'assistant'; content: string }[], tool: any, options?: any) => Promise<any> } | null | undefined;

const flat = (t: string) => t.replace(/\s+/g, ' ').trim();

/** Their new words without the greeting and sign-off, or the new words as they are where the model cannot say or says something else. */
export async function theMessageItself(engine: AnEngine, newWords: string): Promise<string> {
  const words = String(newWords ?? '').trim();
  if (!words.includes('\n') || !engine?.extract) return words;
  const raw = await Promise.resolve(engine.extract(THE_MESSAGE_PROMPT, [{ role: 'user', content: words }], THE_MESSAGE_SCHEMA, { fast: true })).catch(() => null);
  const message = typeof raw?.message === 'string' ? raw.message.trim() : '';
  /* Only a passage of what they wrote, never a rewording, and never nothing. */
  if (!message || !flat(words).includes(flat(message))) return words;
  return message;
}

/** The whole body with their own words read as above, and the mail they replied to under them left exactly as it came. */
export async function theBodyWithoutItsSignOff(engine: AnEngine, body: string | null): Promise<string | null> {
  if (!body) return body;
  const newWords = theNewWordsOnly(body);
  const message = await theMessageItself(engine, newWords);
  if (message === newWords) return body;
  const at = body.indexOf(newWords);
  return at >= 0 ? `${body.slice(0, at)}${message}${body.slice(at + newWords.length)}` : body;
}
