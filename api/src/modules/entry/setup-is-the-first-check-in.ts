
/**
 * THE LEAD'S SETUP IS THEIR FIRST CHECK-IN (Hafsah, 26 October 2026).
 *
 * One conversation gathers what the board needs (what it is for, the kind of work, who is in it, the targets, how often) and the lead's
 * own first update: where things stand today and what is open. It asks only what is missing, never repeats, and ends the way every
 * check-in ends: it offers to wrap up in its own words, says back what it set up and asks whether anything is wrong (HOW_SETUP_ENDS in
 * conversation/a-short-day.ts), then one line saying what happens next. There is no separate
 * first check-in after it. Said to the model in code on every turn, so it holds whichever stored prompt is active.
 */
/*
 * THE LEAD'S UPDATE IS WHAT THE LEAD KNOWS (round 6, the law firm lead, 1 November 2026). This asked for "each open deal, task or problem,
 * its next step and its day", and the board's turn said to ask it "if they have not yet said where things stand". She said, again and again,
 * that her team holds those details, which is the whole reason the team checks in; that was not "where things stand", so it was asked
 * again, and she started over three times. What she knows, including that the team holds the rest, is her update.
 */
export const THE_FIRST_UPDATE_TOO = [
  'THIS CONVERSATION IS ALSO THE LEAD\'S FIRST CHECK-IN.',
  'Besides what the board needs, find out where things stand today and what is open, as far as the lead knows it.',
  'Ask for that once you know what the work is, unless they have already told you, in these words or close to them: "Where do things stand today, as far as you know? If your team knows better, say so and their first check-in will ask them."',
  'If they say the details are their team\'s, or they do not know, that is their answer: their team\'s check-ins will ask for those details, so say that in a few words and move on.',
  'What they set this up to find out is never asked of them: when they want to know what is owed, what is about to slip or who is on what, that is what their team\'s check-ins will find, so do not ask them for the list.',
  'When they set this up to hear from their team what is happening ("tell me what\'s happening and what needs my attention"), the team\'s picture is what they want to find out, so do not ask them for it; ask instead about their own part, in your own words: what they themselves are carrying or deciding in this work right now, because this is their first check-in too.',
  'Never ask what they have already said.',
  'Their own part is asked before setup has what it needs: do not offer to wrap up until you have asked it once, unless they have already told you. A yes to what you said back is not their own part.',
].join(' ');

/*
 * THE LEAD'S OWN PART IS STILL ASKED (20-day run, D-158). "Weekly update from my tax team on billable hours" was read as setting it up to
 * hear from the team, and the line above said not to ask the lead anything about where things stand, so Kwabena was never asked about his
 * own work and setup offered to wrap up after two turns. The team's picture is still not asked of the lead; their own part is.
 */
/**
 * The last line of setup, written by the product (F5, stage 5). Nothing is saved yet, so it says only what is true: setup has what it
 * needs, and the invitations go when the lead sends them. It no longer says the board is ready or points at a box "below" (round 7:
 * "It says the board is ready, but then I have to set everything up").
 */
/*
 * AND IT SAYS THE BUTTON THAT IS THERE (20-day run, D-158). Kwabena read "Send the invitations when you are ready." above a button that
 * sends it to an admin, because his organisation holds new check-ins for an admin. Whether it waits is the server's one answer
 * (GroundsService.mayOpenHere), the same one the screen's button reads, so the line and the button say the same thing.
 */
/* Only the facts, who it goes to and what happens next: the model's own words close the conversation, so a second close of the product's
   ("That’s everything I need to start") stacked two (D-341W, retest 9). */
export const SETUP_IS_DONE = 'Send the invitations when you are ready.';
export const SETUP_IS_DONE_AND_WAITS = 'Send it to an admin to approve when you are ready, and the invitations go once they say yes.';
/*
 * AND FOR A CHECK-IN SOMEBODY ELSE RUNS, IT GOES TO THEM (D-343W). Baraka read "Send the invitations when you are ready." above the panel's
 * "It goes to Thabo to look over and confirm" and its button "Send it to Thabo". Who runs it is what setup knows (leadName), the one the
 * panel reads, so the line says the panel's words.
 */
export function theLastLineOfSetup(waitsForAnAdmin: boolean, leadName?: string | null): string {
  const lead = String(leadName ?? '').trim().split(/\s+/)[0];
  if (lead) return `Send it to ${lead} when you are ready. It goes to ${lead} to look over and confirm${waitsForAnAdmin ? '. An admin has to say yes too' : ''}, and nobody else is invited until ${lead} does.`;
  return waitsForAnAdmin ? SETUP_IS_DONE_AND_WAITS : SETUP_IS_DONE;
}

