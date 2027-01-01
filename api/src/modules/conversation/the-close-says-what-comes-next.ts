/**
 * THE LAST THING THE CHECK-IN SAYS, IN THE PROTOTYPE'S WORDS (task 2.7).
 *
 * The prototype's check-in ends (docs/prototype/screens/B3-the-check-in/check-in-end-card.txt):
 * "That’s all for today. Below is what I wrote down from your answers. Is anything wrong?" and the
 * end card follows. Read live instead: "Your report is ready now. Speak soon." and "Understood. This
 * record shows nothing more on that." The first says a report is ready before the card is even
 * built; neither says the card is coming.
 *
 * The goodbye is written by the model from the `system` prompt (PromptVersion key `system`, which
 * asks for "Your report is ready now. Speak soon."). It is put right here, in code, on the turn that
 * closes, so no stored prompt has to change for it: the claim that the report is ready and the
 * promise of another talk come off, and the prototype's sentences go on the end.
 */

export const THE_CLOSE = 'Below is what I wrote down from your answers. Is anything wrong?';

/**
 * AND ONLY WHERE THERE IS A CARD BELOW IT.
 *
 * WhatsApp and the developer API show no end card, so "Below is what I wrote down" was false there.
 * Each door ends on "That’s all for today." and the next thing that really happens on it:
 *  - WhatsApp: the check-in closes when the person replies "finish" (whatsapp-for-an-organisation),
 *    and the report is then sent to the same chat.
 *  - The developer API: the customer's system closes the check-in, and the report is written from it.
 *  - Email (Msingi round 7 review): the email carries no card, so nothing points "below". The check-in finishes on its own when it
 *    closes, so the close says it is finished and what they said is kept, which is true wherever the email is read.
 */
export type Door = 'web' | 'whatsapp' | 'email' | 'api';
/*
 * ONE SENTENCE FOR "WHAT IS STORED NOW", SAID THE MOMENT THE ANSWERS ARE IN (D-03-12, D-375W). "Everything you said is saved" and "complete and
 * on record" were said before the record was written, and sometimes it never was. When the close is said, their words are stored and the
 * record is still to be written, so that is what it says. Every door that closes a check-in reads it from here, and says it once.
 */
export const THE_ANSWERS_ARE_IN = 'Your check-in is finished, and what you said is saved.';
/** Said when somebody finishes a check-in that is finished already, on every door. */
export const alreadyFinished = (label: string): string => `You have already finished "${label}". Anything else you send about it here is added to it until it next asks you.`;
export const THE_CLOSE_ON: Record<Door, string> = {
  web: THE_CLOSE,
  whatsapp: 'Reply "finish" to close this check-in, and your report will come here.',
  email: THE_ANSWERS_ARE_IN,
  api: 'When this check-in is closed, your answers go into the report.',
};

/**
 * THE SAME THREE CLOSES IN THE PLAINER FORM, FOR A CHECK-IN SET TO "USE SIMPLER WORDS".
 *
 * Short sentences, no contractions, no curly apostrophe, and the same next step on each door. Picked
 * only when the lead has switched the setting on; every check-in that has not switched it reads the
 * sentences above, unchanged.
 */
export const THE_CLOSE_ON_IN_SIMPLER_WORDS: Record<Door, string> = {
  web: 'Below is what I wrote down from what you said. Is anything wrong?',
  whatsapp: 'Write "finish" to end this check-in. Your report will come to this chat.',
  email: THE_ANSWERS_ARE_IN,
  api: 'When this check-in is closed, your answers go into the report.',
};

/**
 * THE CLOSE WHEN THE LINE BELOW IT IS NOT TRUE (fix plan 16 November, group 2). "Below is what I wrote down ... Is anything wrong?" is said when
 * a card of lines follows and they have not just been asked. Two times it was said wrongly: after the read-back had already asked "Is anything
 * wrong?" (it asked twice), and when the model could not read the conversation, so nothing was written down and the card was empty (the person
 * was told to look at a box with nothing in it). The close is chosen from what is saved, and nothing here depends on the read.
 */
export type TheCloseKind = 'usual' | 'already asked' | 'read still to come';
const THE_CLOSE_ALREADY_ASKED = 'Below is what I wrote down from your answers.';
const THE_CLOSE_ALREADY_ASKED_PLAIN = 'Below is what I wrote down from what you said.';
/* Where the report goes is the chat's own last line on the web, with its link and whether it is ready ("Done. Your report is being written, and
   it will be in My work when it is done."), so the close says only what is saved, and the two never say it twice (D-341W, retest 10). */

/** The close for this door, in the plainer form when the check-in is set to use simpler words. Only the web shows a card, so only the web close varies. */
export function theCloseFor(door: Door, simplerWords?: boolean | null, kind: TheCloseKind = 'usual'): string {
  if (door === 'web' && kind === 'already asked') return simplerWords ? THE_CLOSE_ALREADY_ASKED_PLAIN : THE_CLOSE_ALREADY_ASKED;
  if (door === 'web' && kind === 'read still to come') return THE_ANSWERS_ARE_IN;
  return (simplerWords ? THE_CLOSE_ON_IN_SIMPLER_WORDS : THE_CLOSE_ON)[door] ?? THE_CLOSE;
}

/*
 * THE PRODUCT'S LINE SAYS ONLY WHAT COMES NEXT (D-341W, decided 17 December 2026). The goodbye is the model's, since the conversation stays
 * model-led; the product's line added its own "That’s all for today", so two closes were stacked ("Thank you, Halima, I have everything I need
 * for your offer." then "That’s all for today. Everything you said is saved..."). The closes stored before then are still known, so a turn
 * that holds one is still read as the close and never gets a second.
 */
const CLOSES_SAID_BEFORE = [
  'Your check-in is finished, and your record is being written.',
  'Everything you said is saved. Your report will be in My work once it is written.',
  'That’s all for today. Below is what I wrote down from your answers. Is anything wrong?',
  'That’s all for today. Reply "finish" to close this check-in, and your report will come here.',
  'That’s all for today. Your check-in is finished, and everything you said is kept on your record.',
  'That’s all for today. Thank you for your answers. When this check-in is closed, they go into the report.',
  'That is all for today. Below is what I wrote down from what you said. Is anything wrong?',
  'That is all for today. Write "finish" to end this check-in. Your report will come to this chat.',
  'That is all for today. Your check-in is finished. Everything you said is kept on your record.',
  'That is all for today. Thank you for your answers. When this check-in is closed, your answers go into the report.',
  'That’s all for today. Below is what I wrote down from your answers.',
  'That is all for today. Below is what I wrote down from what you said.',
  'That’s all for today. Everything you said is saved, and your report will be ready as soon as Groundwork has finished reading it.',
  'That is all for today. Everything you said is saved. Your report will be ready as soon as Groundwork has finished reading it.',
  /* Said before 17 December (D-03-12); the shorter ones last, so a longer close that holds one is taken out whole. */
  'Your check-in is finished, and everything you said is kept on your record.',
  'Your check-in is finished. Everything you said is kept on your record.',
  'Everything you said is saved.',
  /* Said before 31 December 2026, up to three times in one ending. */
  'Your check-in is finished, and your answers are in. Your record is being written.',
  'Your check-in is finished. Your answers are in. Your record is being written.',
  'Your answers are in. Your record is being written.',
];
const EVERY_CLOSE = [
  ...CLOSES_SAID_BEFORE,
  ...Object.values(THE_CLOSE_ON), ...Object.values(THE_CLOSE_ON_IN_SIMPLER_WORDS),
  THE_CLOSE_ALREADY_ASKED, THE_CLOSE_ALREADY_ASKED_PLAIN,
];

/**
 * EVERY QUESTION SENTENCE THE MODEL ASKED, TAKEN OUT BEFORE THE CLOSE IS ADDED.
 *
 * Caught on run 20 (24-scenario run, 30 September 2026): the model's own closing reply sometimes still
 * asked something - "...what is the current on-time delivery percentage you are seeing from them? It
 * helps to have the starting point for that 98% target." and "What will you do about getting those
 * bank statements, and by when?" - and the close ("Is anything wrong?") was appended on top of it, so
 * the person was asked something they had no way left to answer. A sentence is found the same way
 * `withoutTheSentencesMarked` (a-quote-is-what-they-said.ts) finds one, and only a sentence ending on
 * a question mark is removed; every other sentence, including a thank-you or a restatement of what
 * they said, is kept exactly as written. Nothing here changes a word that stays.
 */
export function withoutQuestionSentences(text: string): string {
  return withoutTheSentences(text, (p) => /\?["”’)\]]*\s*$/.test(p));
}

/** The text without each whole sentence `drop` picks; every other sentence stays exactly as written. */
function withoutTheSentences(text: string, drop: (sentence: string) => boolean): string {
  const pieces: string[] = [];
  let at = 0;
  for (const m of text.matchAll(/[.!?]["”’)\]]*(?:\s+|$)|\n+/g)) {
    pieces.push(text.slice(at, m.index! + m[0].length));
    at = m.index! + m[0].length;
  }
  if (at < text.length) pieces.push(text.slice(at));
  return pieces.filter((p) => !drop(p)).join('');
}

/*
 * A GOODBYE OR "YOUR REPORT IS READY" BEFORE THE CARD GOES AS A WHOLE SENTENCE, NEVER AS WORDS CUT FROM ONE (20-day run, retest 13,
 * D-12-R13-03). These were cut out of the sentence they were in, and Mercy's closing email read "Thank you, Mercy, I have everything you
 * shared for this check-in, and I will." where the model wrote "... and I will speak to you soon."
 */
const NOT_BEFORE_THE_CARD = /\b(?:your|the)\s+(?:session\s+)?report\s+is\s+(?:ready|done|finished|complete)\b|\b(?:speak|talk|chat)\s+(?:to you\s+)?(?:soon|again|next time)\b|\b(?:see|catch)\s+you\s+(?:soon|again|next time|then)\b|\buntil (?:next time|then)\b/i;

/** The closing turn, ending on the prototype's sentences. Said once, however often it is run. */
export function endingOnTheClose(text: string, door: Door = 'web', simplerWords?: boolean | null, kind: TheCloseKind = 'usual'): string {
  const close = theCloseFor(door, simplerWords, kind);
  let out = String(text ?? '');
  for (const c of EVERY_CLOSE) if (out.includes(c)) out = out.split(c).join(' ');
  out = withoutTheSentences(out, (p) => NOT_BEFORE_THE_CARD.test(p) || /\?["”’)\]]*\s*$/.test(p));
  out = out
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([.,;!?])/g, '$1')
    .replace(/[\s,;]+(?:and|but|so)\s*$/i, '')
    .replace(/^[\s,;.]+|[\s,;]+$/g, '')
    .trim();
  /* What is left ends as a sentence: Neema's closing email read "Thank you  Your check-in is finished" once the question after her thanks
     was taken out (D-01-R7-03). The trailing comma was stripped above, so the line that made it a full stop never ran. */
  if (out && !/[.!?]["”’)\]]*$/.test(out)) out = `${out}.`;
  return out ? `${out}\n\n${close}` : close;
}

/**
 * "BELOW IS WHAT I WROTE DOWN" ONLY WHERE SOMETHING IS BELOW IT (20-day run, D-306A and D-332W). Halima and Achieng finished, and their
 * transcripts still read "Below is what I wrote down from your answers." above "Done. Your report is being written", with nothing between.
 * What was said is kept as it was said; when the transcript is served, the sentence goes from a closing turn that no card stands on and
 * none is being written for.
 */
/* With no card, the question about it goes too: it would ask about nothing (D-341W). */
const POINTS_BELOW = /[ \t]*Below is what I wrote down from (?:your answers|what you said)\.(?:[ \t]*Is anything wrong\?)?[ \t]*/g;
export function theCloseAsServed(text: string, aCardFollows: boolean): string {
  if (aCardFollows) return text;
  return String(text ?? '').replace(POINTS_BELOW, '').trim();
}

/** Whether a stored turn is the one that closed: it ends on the close of any door. */
export function endsOnTheClose(text: string): boolean {
  const t = String(text ?? '').trim();
  return EVERY_CLOSE.some((c) => t.endsWith(c));
}

/** The closing turn without its close, for a door that says itself that the check-in is finished: WhatsApp, and Ask on the web. */
export function endingWithoutTheFinishLine(text: string): string {
  let out = String(text ?? '');
  for (const c of EVERY_CLOSE) out = out.split(c).join('');
  return out.trim();
}
