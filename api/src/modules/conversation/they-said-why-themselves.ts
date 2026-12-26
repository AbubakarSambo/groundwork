/**
 * TWO REASONS A PERSON CAN ONLY GIVE THEMSELVES.
 *
 * The four explanations could not tell apart somebody who does not know how to do a thing from
 * somebody who knows exactly how and is avoiding it, and both landed in EXECUTION - the branch that
 * reads as "the agreed thing is not being done". They need opposite responses. One is taught. The
 * other is a conversation about what is uncomfortable, and teaching at it is insulting.
 *
 * NEITHER IS EVER INFERRED. There is no behavioural signal for "afraid" and anything claiming to be
 * one is a product guessing at somebody's inner life from their calendar. These fire ONLY on the
 * person's own words in their own account, and the words are quoted back so a lead reads what was
 * actually said rather than this file's summary of it.
 *
 * WHAT SOMEBODY ELSE SAID ABOUT THEM NEVER COUNTS. "He is not confident on pricing" is a colleague's
 * opinion, and turning that into a recorded explanation of somebody is how a product ends up
 * carrying a label its subject never agreed to and cannot see.
 */

/*
 * WHO DECIDES THAT THEY SAID IT (fix round 25, cause D: D-09-R25-01). A word match read Neema's "I do not know how long the sunset sail
 * lasts", a question for Amani, as her saying she does not know how to do her work, and Wambui, in no check-in with her, was told so. The
 * match is deleted. CheckIn.saidWhy is now set by no writer: no model reading of it exists yet, so nothing new is said until one does, and
 * what is stored is read only by whoever runs that check-in (BoardService.whoNeedsYouThisWeek).
 */

/**
 * THE QUOTE DOES NOT GO IN THE SHARED REPORT, and finding that out is the most useful thing that
 * happened while building this.
 *
 * The whole design of these two explanations was "quote them rather than describe them" - a lead
 * should read what somebody actually said, not this file's summary of it. That is right. It is also
 * how "I have been putting it off" ends up in a document the person's colleagues read, and the
 * marketing site promises in as many words that the product never shows anyone's raw answers. A
 * guard on that promise is what stopped it, which is the argument for having written the guard.
 *
 * So the explanation travels and the sentence does not. What reaches a shared surface is that they
 * said it themselves, which is the part that changes what a lead should do; the words stay in the
 * conversation they were said in. Off by default, because a surface that has not thought about who
 * reads it is a surface that should not be quoting anybody.
 */
export const SAYS_SKILL = (quote: string, mayQuote = false) =>
  `They have said themselves that they do not know how${mayQuote ? `: "${quote}"` : ''}. That is `
  + 'something to show them, not something to ask them to try harder at.';

export const SAYS_CONFIDENCE = (quote: string, mayQuote = false) =>
  `They have said themselves that they have been putting it off${mayQuote ? `: "${quote}"` : ''}. `
  + 'They know what to do, so the useful conversation is about what makes it hard rather than about '
  + 'the task.';
