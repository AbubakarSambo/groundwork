/**
 * WHAT THEY JUST SAID COMES FIRST, AND A QUESTION SAYS WHAT IT IS ABOUT (Msingi round 9, R9-6 and R9-7).
 *
 * On 11 November Imani wrote "Nakuru variance after the first week is 0.8 percent, good. Kisumu report next week, I am waiting for
 * the count file from Lerato." The reply was "That leaves Nairobi and Mombasa from the four depots. Are you running the variance report
 * for both of those too". The figure and the wait went unused, and the wait was the second sign that nobody had seen the Kisumu count.
 * The same day Lerato was asked "Where are they now?", which names nothing.
 *
 * THE QUESTION CAME FROM asking-for-what-they-left-out (the brief names four depots, two were spoken about), found by asking the real
 * model on 10 December with journey/live/round-10-conversation-live.ts. A first version of this rule sat beside the turn's plan, above
 * that block, and changed nothing in six turns of six: the block read last is the one that is asked. So this is read after every block
 * that hands the turn a question, and covers all of them.
 *
 * THE MODEL DECIDES WHAT IS NEWS, NOT A WORD LIST, and no question is dropped: it waits a turn.
 */
export const WHAT_THEY_JUST_SAID_COMES_FIRST = [
  'WHAT THEY HAVE JUST TOLD YOU COMES BEFORE EVERY QUESTION YOU WERE HANDED ABOVE, WHERE IT IS NEWS.',
  'Read their last message again. If it holds something new about the work, such as a figure, something they are waiting on from somebody, or a problem, this turn is about that. Take up the one that matters most to the work, a wait or a problem before a figure that is fine, and ask the one question it raises, with the name of the person or the thing in it. Do not ask about places, people or subjects they left out in this turn, and never ask both in one message: those questions wait for a later turn.',
  'Where their last message holds nothing new, ask the question you were handed.',
  'Every question names the thing it asks about, because it is read on a phone, on its own. Ask "When will the new shelves arrive?", never "When will they arrive?".',
].join('\n');

/** The rule, where any block has handed this turn a question. Nothing where none has. */
export function newsComesBeforeTheQuestionsHanded(questionsHanded: (string | null | undefined)[]): string {
  return questionsHanded.some((q) => (q ?? '').trim()) ? WHAT_THEY_JUST_SAID_COMES_FIRST : '';
}
