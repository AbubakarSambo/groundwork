/**
 * NO GUARD'S CUT EVER LEAVES A FRAGMENT TO SEND.
 *
 * Twice in two days a guard cut a reply and what was left was sent as the whole turn:
 *
 *   run-7, crisis     "Speak soon."        the promise guard cut the sentence in front of it
 *   fix7-2, project   "Before we close,"   the homework budget cut the question that followed it
 *
 * Each guard was right about what it cut and none of them looked at what it left. So this looks,
 * once, for all of them. A cut that leaves fewer than five words and no question, or that ends on a
 * lead-in ("Before we close,", "One more thing:"), is a fragment, and a fragment is never sent.
 *
 * WHAT HAPPENS INSTEAD depends on why the guard cut.
 *   A cut for length or budget (homework, a question asked again) took out something true. The
 *   text as it was before the cut is sent instead: one question over budget is a smaller fault
 *   than a turn that stops mid-sentence.
 *   A cut for something untrue (a promise or a number nobody gave) cannot be undone, because the
 *   text before it is the invention. On the closing turn the plain close is sent; otherwise the
 *   turn is asked for once more (R9-24); it used to send what was left.
 * And on the closing turn, if even the text before the cut is a fragment, the plain close is sent.
 */

/*
 * THE PLAIN CLOSE, sent where a closing turn has nothing usable left. It is the prototype's own
 * wording from the done screen ("Your check-in is saved."), it claims nothing about a report or
 * another conversation, so the report-promise guard that runs after it leaves it alone, and it is
 * true: every turn is stored as it is written. Written for the run-7 close (38223cfe) and moved
 * here so every cut can reach it.
 */
export const A_CLOSE_THAT_CLAIMS_NOTHING = 'Thank you. Your check-in is saved.';

/** A turn that ends on its own introduction. */
const A_LEAD_IN = /[,:;–—-]\s*$/;
const ONLY_A_LEAD_IN = /^(?:before we (?:close|finish|go|wrap up|end)|one (?:more|last) thing|finally|lastly|also|and|so|then|just one more)[\s.,:;!]*$/i;

export function isAFragment(text: string): boolean {
  const t = (text ?? '').trim();
  if (!t) return true;
  if (A_LEAD_IN.test(t) || ONLY_A_LEAD_IN.test(t)) return true;
  /* It starts mid-sentence (real-model run, 25 October): the cut of an opening that said Peter's words back left "hasn't confirmed receiving it, or do you have a read receipt for the email?". */
  if (/^[a-z]/.test(t)) return true;
  const words = t.split(/\s+/).filter(Boolean).length;
  return words < 5 && !t.includes('?');
}

/* What is left points back at something: "move that forward since then", "is it back?". */
const POINTS_BACK = /\b(?:that|it|those|them|since then)\b/i;
const firstSentenceOf = (text: string) => ((text ?? '').trim().split(/(?<=[.!?])\s+/)[0] ?? '').trim();

/**
 * True where a guard's cut turned a reply into a fragment. Each cut is used only when this is false.
 *
 * A QUESTION WHOSE SUBJECT WAS CUT AWAY IS A FRAGMENT TOO (R9-24, run 9). The date check cut "On 22 January the courier invoice was still with
 * another person." and Zawadi read "What have you done to move that forward since then?". Where the cut took what came before the first
 * sentence left, and that sentence points back at something, what it pointed at is gone.
 */
export function aCutThatLeavesAFragment(before: string, after: string): boolean {
  if ((after ?? '') === (before ?? '')) return false;
  if (isAFragment(after)) return true;
  const first = firstSentenceOf(after);
  return first !== firstSentenceOf(before) && POINTS_BACK.test(first);
}

/**
 * What to send after a cut. `mayRestore` is false where the cut took out something untrue, so the
 * text before it must never go back.
 */
export function afterTheCut(before: string, after: string, opts: { closing: boolean; mayRestore: boolean }): string {
  if (!aCutThatLeavesAFragment(before, after)) return after;
  if (opts.mayRestore && !isAFragment(before)) return before;
  if (opts.closing) return A_CLOSE_THAT_CLAIMS_NOTHING;
  /* An untrue cut that leaves a fragment sends nothing: the turn is asked for once more, with the reason, where it is decided
     (conversation.service.ts, "A TURN THAT NEITHER ASKS NOR CLOSES IS NEVER SENT"). It used to send the fragment, or put the untrue text back. */
  return opts.mayRestore ? before : '';
}
