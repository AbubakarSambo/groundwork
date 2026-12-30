/**
 * A YES THAT MOVES MONEY IS A FIXED RULE (Hafsah, 14 December 2026; fix rule 4: fixed rules only where something is approved, paid or sent).
 *
 * Every other say-back is read for what the person means (theirAnswerToWhatWasAsked, 20-day run D-031), so "Yes, send it." still sends a
 * message, asks for leave or logs hours. Where the yes approves, declines or pays money, only these words act: a plain yes, "approve it",
 * "go ahead", "mark it paid" and the close equivalents below, alone or after a yes ("Yes, approve it."). A yes in other words is not guessed
 * at: the question is asked once more in plainer words, and nothing is done. A no moves nothing, so it is read for what it means like any
 * other no ("No, not yet." is a no; 20-day run, D-097). This file is the one owner of both the list and which say-backs move money.
 *
 * A REQUEST TO SPEND, SENT, MOVES NO MONEY (retest 4, D-125). Mercy's "Yeah send it to her. Also Tomas still hasn't paid my December
 * commission" was a clear yes to "Shall I send it to Wanjiru to approve?", and she read "Please answer yes or no.", because sending her
 * request was counted as moving money and "to her" is not in the list. Sending it moves nothing: Wanjiru still decides, and only her yes
 * is on the fixed words. So her yes is read like every other say-back's.
 */

const AGREE = String.raw`(?:yes|yeah|yep|yup|ok|okay|sure|correct|that'?s right|that is right|right)`;
const ACT = String.raw`(?:approve(?: it| that| this| the request)?|approved|send(?: it| that| this| the request)?|go ahead|do it|pay(?: it| that| this)?|mark it(?: as)? paid|confirm(?:ed)?)`;
const POLITE = String.raw`(?:please|thanks|thank you)`;

/**
 * The one list: a yes or an action, then more of the same words ("Yes, that is right.", "OK, yes that's right, go ahead and approve it."),
 * with "please" or "thanks" before or after. Only these words, however many of them (20-day run, D-13-06): nothing else may sit among them.
 */
const ONE = String.raw`(?:${AGREE}|${ACT})`;
export const A_YES_THAT_MOVES_MONEY = new RegExp(
  String.raw`^(?:${POLITE}[,\s]+)?${ONE}(?:[,.!\s]+(?:and\s+)?(?:${POLITE}[,\s]+)?${ONE}){0,5}(?:[,.!\s]+${POLITE})?[.!\s]*$`,
  'i',
);

/** Whether this say-back approves, declines or pays money: a decision on a request to spend (approve, decline or mark paid). */
export function itMovesMoney(parked: { kind?: string | null; payload?: any } | null | undefined): boolean {
  if (!parked) return false;
  return parked.kind === 'request_decision' && parked.payload?.request?.kind === 'spend';
}

/** Whether the words are the fixed yes that moves money. Never read by the model. */
export const theFixedYes = (message: string): boolean => A_YES_THAT_MOVES_MONEY.test(String(message ?? '').trim());

/**
 * A YES IN LONGER WORDS STILL OPENS WITH THE YES (20-day retest 2, D-14-R2-01). Felix's "Yes, that's the one." to "Is that right?" got the
 * question again, then a bare "yes" worked. The fixed rule stays: the message must open with one of the fixed words. What follows is not
 * matched to a longer list; the model reads the whole answer against the question asked, and only its yes, after the fixed opening, acts.
 * "Yes, but make it 12,000." opens with yes and is not a yes, so the model's reading decides it, and nothing moves on a guess.
 */
const OPENS_WITH_A_YES = new RegExp(String.raw`^(?:${POLITE}[,\s]+)?${ONE}\b`, 'i');
export const opensWithTheFixedYes = (message: string): boolean => OPENS_WITH_A_YES.test(String(message ?? '').trim());

/**
 * The same question once more, in plainer words: what has not been done, what a yes would do, and how to answer. Made from the say-back's own
 * payload, so it names the same request.
 */
export function theMoneyQuestionAgain(parked: { kind?: string | null; payload?: any }): string {
  const p = parked.payload ?? {};
  const how = 'Please answer yes or no.';
  const thing = String(p.request?.thing ?? p.request?.what ?? 'the request').trim();
  if (p.outcome === 'paid') return `I have not marked anything paid yet. Do you want me to mark ${thing} as paid? ${how}`;
  if (p.outcome === 'declined') return `I have not declined anything yet. Do you want me to decline ${thing}? ${how}`;
  return `I have not approved anything yet. Do you want me to approve ${thing}? ${how}`;
}
