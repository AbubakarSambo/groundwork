import { LANGUAGES_WE_CONVERSE_IN } from './a-whatsapp-message-is-routed';

/**
 * THE LANGUAGE A PERSON IS ANSWERED IN IS THE LANGUAGE OF THEIR OWN WORDS, READ BY THE MODEL EVERY TIME (WhatsApp test, 20 November 2026, C1).
 *
 * Chidi wrote, in English, "closed kilele 450k on tues, still chasing naivas PO". A word list (plainly-english.ts) found only two of its nine
 * words among the commonest English ones, so one model call read the single message on its own, answered Swahili, and the answer was stored on
 * him. Every turn after that carried "THIS PERSON WRITES IN SWAHILI. Ask and answer in Swahili", so the reply came in Swahili, and "on tues"
 * came back as "Juma" (Jumanne, Tuesday, cut short), which reads as the teammate Juma closing the deal. The word list, the one-time read and
 * the stored language are gone. The conversation model, which reads every message whole, is told on every turn to answer in the language of
 * the person's latest message; names and short forms belong to no language. Only a message that shows no language of its own takes the one
 * kept on them (theLanguageToAnswerIn, R11-12), so a message that shows one always wins and nothing goes stale.
 */
export const WRITE_IN_THEIR_LANGUAGE = [
  'WRITE IN THE LANGUAGE OF THEIR LATEST MESSAGE.',
  'Work it out from their own words, never from the names in them: shop, customer, person and place names, and short forms such as PO, 450k or tues, belong to no language.',
  'If they write in English, answer in English. If they write in another language, answer in it, and follow them if they switch.',
  'Keep every name, number, day and place exactly as they wrote it. Never translate a day, and never put a name in that they did not say.',
].join(' ');

type Extract = (system: string, messages: { role: 'user'; content: string }[], tool: any, opts?: any) => Promise<{ language?: string } | null>;

/**
 * The language of everything a person wrote in one check-in, taken together, for a message sent to them afterwards (their report on the phone).
 * Read by the model from all their words at once, never from one short message. English when they wrote English, when the model is unsure,
 * or when it cannot be asked.
 */
export async function theLanguageTheyWroteIn(extract: Extract | undefined, theirWords: string[]): Promise<string> {
  const all = theirWords.map((w) => (w ?? '').trim()).filter(Boolean).join('\n');
  if (!all || typeof extract !== 'function') return 'en';
  const read = await extract(
    'Say which language these messages are written in, taken together. Names of shops, customers, people and places, and short forms (PO, 450k, tues), belong to no language. Answer with the ISO 639-1 code only (en, ha, sw, yo, ig, fr, pt, ar, am, es). Unsure: en.',
    [{ role: 'user', content: all.slice(0, 4000) }],
    { name: 'language_of', description: 'The language of the messages', input_schema: { type: 'object', properties: { language: { type: 'string' } }, required: ['language'] } },
    { thinkingBudget: 128 },
  ).catch(() => null);
  const code = String(read?.language ?? 'en').toLowerCase().slice(0, 2);
  return LANGUAGES_WE_CONVERSE_IN[code] ? code : 'en';
}

type Respond = (system: string, history: { role: 'user'; content: string }[], options?: { temperature?: number }) => Promise<string>;

/**
 * THE ONE INSTRUCTION FOR PUTTING A LINE GROUNDWORK WROTE INTO ANOTHER LANGUAGE (channels month, run 10, R10-1). Rehema wrote in Swahili and
 * was sent "Hupo kwenye ufuatiliaji unaoendelea" ("you ARE in a running follow-up") for "You are not in a check-in that is running". The line
 * was sent to the model as a chat turn, at the model's own temperature, asked only for "plain everyday words"; a word that turns a sentence
 * around could be dropped, and "check-in" was rewritten. A translation says exactly what the line says, and is asked for with no sampling,
 * so the same line comes back the same way every time.
 */
export const TRANSLATE_A_FIXED_LINE = (name: string) => [
  `Translate the message into ${name}, in plain everyday words. It must say exactly what the message says, no more and no less.`,
  'Keep the meaning of every sentence: what it says is not so, is nothing or is only something stays that way, and nothing is reversed, added or left out. Say what is not so in the form people use every day, which nobody could read the other way.',
  `Any part already in ${name} stays exactly as it is. Keep every name, number, date, place and link exactly as written.`,
  'Keep the word check-in as it is, because that is the word people use for it.',
  'Keep every word inside quotation marks, and every word in capitals such as END, in English as written, because the person types them. Return only the message.',
].join(' ');

/**
 * A LINE GROUNDWORK WROTE, PUT INTO THE LANGUAGE A PERSON WRITES IN (run 6, R6-27): the one translator for everything sent to them on WhatsApp,
 * the lines of a conversation there and the lines of a report they asked for. English, or a language we do not converse in, is sent as it is,
 * with no call to the model. The words they type ("ask", "back", "switch", END) stay as written. Nothing is kept: each line is translated
 * when it is sent.
 */
export async function inTheirLanguage(respond: Respond | undefined, text: string, code: string | null | undefined): Promise<string> {
  const name = code && code !== 'en' ? LANGUAGES_WE_CONVERSE_IN[code] : null;
  if (!name || typeof respond !== 'function' || !String(text ?? '').trim()) return text;
  const out = await respond(TRANSLATE_A_FIXED_LINE(name), [{ role: 'user', content: text }], { temperature: 0 }).catch(() => '');
  return out?.trim() || text;
}

/**
 * THE LANGUAGE A PERSON WRITES IN, KEPT ON THEM, FOR A MESSAGE THAT DOES NOT SHOW ONE (channels month, run 11, R11-12). Rehema writes Swahili and
 * English mixed, and was answered in Swahili; "shanzu done", a place and one word, was read as English, and she read the pass-on line in
 * English. The one reading still says the language of each message, and follows them when they switch; where a message shows its language it
 * is kept on the person (one value, one writer, this), and where it shows none, the one kept is used. Nothing private is read for it: only
 * what the reading said about their own messages. Undefined where neither says, which is English.
 */
export async function theLanguageToAnswerIn(prisma: any, organizationId: string, personId: string | null, read: string | null | undefined): Promise<string | undefined> {
  const code = read && LANGUAGES_WE_CONVERSE_IN[read] ? read : null;
  if (!personId) return code ?? undefined;
  const kept: string | null = (await Promise.resolve(prisma?.person?.findFirst?.({ where: { id: personId, organizationId }, select: { language: true } })).catch(() => null))?.language ?? null;
  if (code && code !== kept) await Promise.resolve(prisma?.person?.updateMany?.({ where: { id: personId, organizationId }, data: { language: code } })).catch(() => undefined);
  return code ?? (kept && LANGUAGES_WE_CONVERSE_IN[kept] ? kept : undefined);
}
