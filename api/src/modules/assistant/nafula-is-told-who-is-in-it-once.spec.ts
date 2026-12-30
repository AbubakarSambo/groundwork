import { UNDERSTAND_PROMPT, WHAT_THEY_MEAN_PART } from './ask-understands-with-the-model';

/**
 * WHO IS IN IT, SAID ONCE (channels month, run 12, R12-10; event m-r-stopped-1).
 *
 * Nafula wrote "Who is in it now? One of my supervisors has left and I want him off." and read, in one reply, "Wanjiku Kamau, Ochieng Otieno,
 * and Muthoni Wambui are in the "Site supervisors, weekly" check-in, which you run." and then "Right now Site supervisors, weekly has you,
 * Wanjiku Kamau, Ochieng Otieno and Muthoni Wambui in it ... Which of them do you want taken off it?". The reading split her message into two
 * asks, the question and the change, and each was answered on its own road (eachAskAnswered) and joined, so two writers each said who is in
 * it. Her question is asked so she can make the change: it is one ask, and the one writer of the change says who is in it once.
 */
describe('a question asked for the sake of a change is one ask with it', () => {
  it('the reading is told so, with her own words, in the part every reading uses', () => {
    /* Changed in fix round 29 (D-17-R29-01): the rule also covers what they say of how the thing is to be done, so Rose's wants stay with adding her. */
    const rule = 'A question asked so they can do the other thing, or what they say of how it is to be done, is part of that thing and not an ask of its own, because one answer says it once: "Who is in it now? One of my supervisors has left and I want him off." asks one thing, to take a supervisor off the check-in, and its answer says who is in it; "Please add Hon. Rose Chepkemoi as a principal. She wants a 2026 year-end summary and a list of every 2026 matter still open." asks one thing, to add her with what she wants kept for her.';
    expect(WHAT_THEY_MEAN_PART).toContain(rule);
    expect(UNDERSTAND_PROMPT).toContain(rule);
  });

  it('separate things are still separate asks', () => {
    expect(WHAT_THEY_MEAN_PART).toContain('"Three things. Move the Monday check-in to Tuesday from next week. Faith\'s waiver is settled so no need to keep asking about it. And who hasn\'t answered this week?" asks');
  });
});
