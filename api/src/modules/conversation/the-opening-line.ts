import { ABOUT_HOW_LONG } from '../../common/how-long-a-check-in-takes';

/**
 * THE OPENING LINE, IN THE CHAT ITSELF, EVERY TIME (Hafsah, 26 October 2026). Nobody was told how long a check-in takes or how to stop.
 * The first message stays exactly as it was; this line is added to it, in front. WhatsApp has its own.
 * The length is the one owner's (common/how-long-a-check-in-takes.ts). Setup's opening line is the client's (EntryChatPage.tsx).
 *
 * The web line names no button (release test, 21 November 2026, bug 8): it said "with End check-in", and the check-in's header has no
 * such button. It reads "Skip this one" before anything is answered and "Pause" after (TheCheckInHeader.tsx), so the line says only
 * what is true under either.
 */
export const THE_CHECK_IN_LINE = `This takes ${ABOUT_HOW_LONG}. You can stop any time.`;
/*
 * On WhatsApp the length is said once, by the message that announced the check-in, and not again here: the approved template said "about five
 * minutes" and the opening after its Start said "about ten" (31 December 2026). It is the one instruction said there: "ask", "back",
 * "switch" and END still work, and people say what they want in their own words, so they are no longer taught.
 */
export const THE_CHECK_IN_LINE_ON_WHATSAPP = 'You can stop at any time, or ask me something else, in your own words.';

/** The first message of a check-in with the line in front of it, once. */
export function withTheOpeningLine(first: string): string {
  const t = String(first ?? '');
  return t.startsWith(THE_CHECK_IN_LINE) ? t : `${THE_CHECK_IN_LINE}\n\n${t}`;
}

/** The same message as it reads on WhatsApp. */
export function asItReadsOnWhatsApp(text: string): string {
  return String(text ?? '').split(THE_CHECK_IN_LINE).join(THE_CHECK_IN_LINE_ON_WHATSAPP);
}

/** The same message without the line, where the conversation is already under way and goes on to another check-in. */
export function withoutTheOpeningLine(text: string): string {
  return [THE_CHECK_IN_LINE, THE_CHECK_IN_LINE_ON_WHATSAPP].reduce((t, line) => (t.startsWith(line) ? t.slice(line.length).trim() : t), String(text ?? '').trim());
}
