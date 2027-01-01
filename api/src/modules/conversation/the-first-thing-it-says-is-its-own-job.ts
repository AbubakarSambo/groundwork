/**
 * THE FIRST THING IT SAYS IS ITS OWN JOB.
 *
 * The opener is written from the whole engine prompt - 113,769 characters - plus one line saying
 * "the person has just arrived". Measured on 18 September 2026, across all 22 situations from both
 * sides, that produced the same fault nearly every time:
 *
 *   "This check-in is for getting a clear picture of your workplan and budget for the next 90 days."
 *   "This record is for what you build and deliver."
 *   "This check-in is about getting things back on track."
 *
 * Fifteen of twenty-two lead openers and TWENTY of twenty-two participant openers explained what the
 * check-in was for before asking anything. The engine prompt bans exactly this - "do not say what
 * this record is for, its function is understood" - and the ban is somewhere in the middle of a
 * hundred thousand characters written for a conversation in progress rather than for its first line.
 *
 * IT IS WORSE ON THE SIDE THAT MATTERS MOST. A participant was invited into a colleague's check-in
 * and has never seen this product. The first thing they get is a paragraph about the product.
 *
 * SO THE OPENER GETS ITS OWN INSTRUCTION, SHORT, AT THE END. Not another rule in the middle of the
 * engine: the engine still supplies everything it knows about this person and this situation, and
 * this arrives last, about the one message being written. The same move as the three things that go
 * last on every turn, which is the only change this week that measured clean.
 *
 * AND A FIRST SESSION ASKS FOR THE RECORDS THEY HAVE (the 19 December demo run, F4.D4, F5.D4, F1.8). The first session's rules said to
 * ask "early" for the records people already hold; this last word, which the opener obeys, said only "one question", so Tunde was asked
 * how many requests he had and Ngozi opened on a question about the bills, and nobody was told a photo or a voice note works. The ask now
 * lives here, in the one instruction the first message follows, and the session's rules keep only what follows it. Ngozi was still not asked
 * (the 21 December demo run, F4.D4): the three bills' names were on record, so her opener said them and asked whether any had moved.
 */
/* Said in the opener and in the first reply of a session they opened themselves, from these one copies. */
const NEVER_SAY_WHAT_THE_CHECK_IN_IS_FOR = `NEVER SAY WHAT THE CHECK-IN IS FOR. Not "this check-in is for", not "this record is about", not "this is where you", not "it helps build a picture of". They can see where they are. Explaining the product is what a form does, not a person.`;
const THE_FIRST_SESSION_ASKS_FOR_THE_RECORDS = `IN THEIR FIRST SESSION, ON WORK THAT HAS PAPERS (applications, requests, letters, bills, cases), THE ONE QUESTION ASKS FOR THE RECORDS THEY ALREADY HAVE, and says a photo, a file, a voice note or a forwarded message all work. Ask it first, naming the papers as the work has them ("the applications and the letters on them", not "files"), even when you know their names.`;

export const THE_OPENER_IS_ONE_MESSAGE = `YOU ARE WRITING THE FIRST THING THIS PERSON SEES. Everything above is what you know. This is what to do with it, and it is the last word.

${NEVER_SAY_WHAT_THE_CHECK_IN_IS_FOR}

OPEN ON SOMETHING ONLY THIS SITUATION HAS. A name, a number, a date, a thing that was agreed, the reason somebody set this up, from what you know. If you have nothing specific, open on the question itself, never on what the exercise is.

NAME IT AS THEY WOULD KNOW IT. Say what it is about, who it came from or went to, and the day where you have it ("the invitation the House committee sent on 4 January"), never only the short name it is kept under ("the email invitation"). Where you know it only from somebody else's word, say who told you. Where you know too little of it for them to recognise it, open on something else.

THEN ONE QUESTION. One thing to answer. If what you are asking for is abstract, put two concrete options in it, from their world.

${THE_FIRST_SESSION_ASKS_FOR_THE_RECORDS}

THREE SENTENCES AT MOST, AND TWO IS BETTER.

DO NOT TELL THEM WHAT THEIR ANSWER MEANS BEFORE THEY GIVE IT. "Fine is often code for something not being fine" and "fine is where the real picture hides" both went out live. You have not heard from them yet.

WHAT THEY SAID LAST TIME IS THEIRS. Where you put back something from an earlier session, it is their own answer, so say "Last time you said ...". Never say the person who set this up said it, never put a name in front of their own words, and never write "says" about something said before. "Last time Wairimu Njoroge says the one thing slowing you down was waiting on a decision" went to Juma about his own answer (B-133).`;

/**
 * AND THE ONE THAT LOOKED LIKE A FAULT AND IS NOT.
 *
 * Seven of twenty-two participant openers were "are you the person this check-in is about, or
 * somebody working alongside them?" I scored that down. It is deliberate: WHO_ARE_YOU_IN_THIS is
 * the product's own first question to a non-lead in the seven STARTING situations, and on a new
 * hire's ground with two people the roster genuinely does not say which of them is the new hire.
 * Asking is right. My fixture set nobody's role, so it asked every time, correctly.
 *
 * WHAT IS WORTH FIXING IS THE CASE WHERE THE ROSTER DOES SAY. When somebody was added with a role
 * described - "the new hire", "her manager" - the answer is already on their row, and spending the
 * first message on a question already answered is the same fault as every other re-ask.
 *
 * ONLY THEIR OWN WORDS COUNT, 27 September 2026 (request 36). For somebody the lead invited, the role
 * on the row is the lead's sentence about them, which the model is no longer handed. So the caller
 * passes `aRoleInTheirOwnWords` here, and an invited person is asked, as somebody with no role is.
 */
export function theRosterAlreadySaysWhoTheyAre(roleAsDescribed?: string | null): boolean {
  return !!roleAsDescribed && roleAsDescribed.trim().length > 2;
}

/**
 * AND WHEN THEY WRITE FIRST, THE REPLY IS THE FIRST THING THEY READ (the 20 December demo run, F5.D4). Tunde answered his email
 * invitation with "Hello. I am here and ready to start.", so no opener was written (D-01-R1-01: their words are the first turn), and the
 * reply was an ordinary turn. It began "This daily check-in is to keep a clear picture of the federal requests" and asked how many he was
 * handling, so the records he already had were never asked for. The first reply of a session is held to the opener's own two rules, and
 * where they told it about the work already, it shows it has that and asks only for what is missing: somebody who had just written what two
 * letters said was asked to "send over those two letters" (31 December 2026).
 */
export function theFirstReplyWhenTheyWroteFirst(theirFirstSession: boolean): string {
  return [
    'THEY WROTE FIRST, SO THIS REPLY IS THE FIRST THING THEY READ FROM YOU IN THIS SESSION. This is the last word on what it does.',
    NEVER_SAY_WHAT_THE_CHECK_IN_IS_FOR,
    theirFirstSession
      ? `WHAT THEY JUST SENT IS TAKEN, TYPED OR ATTACHED. Where it tells you anything about their work, show in a few words that you have it, each thing by its name with its date and its value, and ask only for what is still missing about it. Never ask them to send the thing they have just told you about. Only where it tells you nothing about the work, such as a greeting: ${THE_FIRST_SESSION_ASKS_FOR_THE_RECORDS}`
      : '',
  ].filter(Boolean).join('\n\n');
}
