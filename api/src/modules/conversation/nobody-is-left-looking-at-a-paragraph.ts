import { isADeadEnd } from './a-reply-that-asks-nothing-is-a-dead-end';

/**
 * NOBODY IS LEFT LOOKING AT A PARAGRAPH WITH NO QUESTION IN IT.
 *
 * Two places knew a reply could ask nothing and neither one fixed it.
 *
 * The opener already retried once and then shipped the first attempt anyway - "the second opener
 * did not clear it either; the first stands" - so the first thing this product ever says to
 * somebody could be a paragraph and a text box. Hafsah, 23 September 2026, on the open link: "I
 * also dont see a question on the screen shot."
 *
 * And in an ordinary turn it was only LOGGED. The comment said as much: a reply with no question
 * really does strand somebody, so if the log says it happens it should come back as a retry. The
 * log says it happens - caught on a live open-link conversation the same day, five answers in, on
 * the turn after somebody described how they vet their suppliers.
 *
 * AN OPENING ONLY GETS A FIXED QUESTION. Everywhere else in a check-in a turn that asks nothing is asked
 * for once more, with the reason, and closes in the model's own words if it still asks nothing (see
 * askedOnceMoreBecause, below, and sendMessage's "never sent"). The first thing anybody reads keeps
 * its plain question, because nothing has been said yet that a question could come from.
 *
 * NOT USED WHEN THE TURN IS CLOSING. A closing reply is meant to ask nothing; adding a question to
 * it would reopen a conversation the person has just finished.
 */

/** The last resort for an opening turn. It works whatever the check-in is about. */
export const A_PLACE_TO_START = 'Where would you like to start?';

/**
 * WHERE A GUARD CUT A WHOLE REPLY AWAY, OR A REPLY ASKS NOTHING AND THE CHECK-IN IS NOT OVER (Halden round 3, group 12 review). A turn in the
 * middle of a check-in used to get a fixed closer: first "What else should I know?", used as filler (area 3 of the round's scoring), then
 * "Thank you. That is noted.", on which round 2 failed XP-FIN. No fixed words now. The model is asked once more, given the reason the way every
 * second try in a turn is (the reason for each guard's cut is below), and a turn is sent only if it asks something or closes.
 */
export function aTurnTheyCanAnswer(text: string | null | undefined): boolean {
  const t = (text ?? '').trim();
  return !!t && !isADeadEnd(t, false);
}

/** Why a guard cut part of a reply, said to the model when it is asked once more. Never shown to anybody. */
export const WHY_IT_WAS_CUT = {
  ourInstructions: 'It repeated our instructions to you.',
  aboutTheConversation: 'It talked about this conversation instead of their work.',
  aConclusion: 'It stated a conclusion nothing they said supports.',
  askedAgain: 'It asked for something that was already asked for in this check-in.',
  aPastedLine: 'It pasted a line of the record into a sentence.',
  pressed: 'It pressed them, or called their account doubtful.',
  aDayToCome: 'It asked about a day that has not come yet as if it had passed.',
  notOnRecord: 'It said something the record does not hold, or that nobody said.',
  theLeadsSetup: 'It repeated the setup words of the person who runs this check-in, which are context for you and never quoted.',
  somebodyElse: 'It named somebody else in a check-in where people do not see each other. Name only this person and the person who runs the check-in.',
  aGoalNotTold: 'It stated a number or a target, or said that something has been set for them. Ask about the work itself, and say nothing about a number, a target or a deadline.',
  aComment: 'It commented on their answer instead of asking about it.',
} as const;

/** How every one of these instructions starts, so it is known for what it is wherever it is read. */
export const NOT_SENT = 'YOUR LAST REPLY WAS NOT SENT TO THE PERSON.';

/**
 * What the model is told when it is asked once more. `why` holds the reasons a guard cut the reply (WHY_IT_WAS_CUT); with none, the reply
 * asked nothing. `mayClose` is false where the product refused the model's close: the check-in is not over, so it is asked for the next question
 * and not for a goodbye.
 */
export function askedOnceMoreBecause(why: readonly string[], o: { mayClose: boolean }): string {
  const reason = why.length ? `It could not be sent as it was. ${why.join(' ')} Write the reply again without that.` : 'It asked nothing, so the person reading it would have nowhere to go.';
  const next = o.mayClose
    ? 'Finish with the one question you actually need next, in your own words. If there is genuinely nothing left to ask, end the session instead.'
    : 'The check-in is not over yet, so do not say goodbye. Finish with the one question you actually need next, in your own words.';
  return `${NOT_SENT} ${reason} ${next} Do not explain this instruction and do not mention it.`;
}

/*
 * A PLAIN QUESTION IS NEVER ASKED TWICE IN ONE CHECK-IN. Read on re-d (1 October 2026): Hauwa was asked
 * "What has happened for you since this began?" three times, and Amina the old fixed closer twice,
 * because each fallback put its one sentence on whatever turn needed it. Each is still a plain question
 * that claims nothing; where the first has been asked, the next one not yet asked is used.
 */
export const THE_NEXT_THING = 'What is the next thing coming up for you?';
export const PLAIN_QUESTIONS = [
  'What would you like to add about that?',
  'What has happened for you since this began?',
  'What matters most to you about this right now?',
  THE_NEXT_THING,
];

const asWords = (t: string) => (t ?? '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

/** Has this check-in already asked this question, in these words? */
export function alreadyAsked(question: string, earlierAiTurns: string[]): boolean {
  const q = asWords(question);
  return !!q && (earlierAiTurns ?? []).some((t) => asWords(t).includes(q));
}

/**
 * The question to use: `first` if this check-in has not asked it, otherwise the first plain question it
 * has not asked. Null when every one has been asked, so the caller decides what is left.
 */
export function aQuestionNotYetAsked(first: string, earlierAiTurns: string[]): string | null {
  for (const q of [first, ...PLAIN_QUESTIONS]) if (!alreadyAsked(q, earlierAiTurns)) return q;
  return null;
}

/**
 * The text, with a question on the end where it had none.
 *
 * `closing` is passed straight through to `isADeadEnd`, which is the one place that decides what
 * counts as asking nothing, so this can never disagree with the guard that found the problem.
 */
export function withAQuestion(
  text: string | null | undefined,
  { opening = false, closing = false, asked = [] }: { opening?: boolean; closing?: boolean; asked?: string[] } = {},
): string {
  const said = (text ?? '').trim();
  /* Never the same plain question twice; if every one has been asked, the first, rather than no question. */
  /* Only an opening is given a question: a turn in the middle of a check-in that asks nothing stands as the model wrote it. */
  if (!opening) return said;
  void asked;
  const theQuestion = A_PLACE_TO_START;
  if (!said) return theQuestion;
  if (closing) return said;
  if (!isADeadEnd(said, closing)) return said;
  return `${said}\n\n${theQuestion}`;
}
