import { route } from './the-router-is-deterministic';
import { NOTHING_FLAGGED, whoNeedsYou } from '../detectors/who-needs-you-this-week';

/**
 * TWO QUESTIONS ABOUT THE SAME HANDOFFS, WANTING DIFFERENT ANSWERS.
 *
 * "What am I waiting on" is a list somebody chases. "Where am I needed" is a week grouped by what it
 * asks of the person asking.
 *
 * The lane it genuinely collides with is `how_am_i_doing`, not the handoff lane I expected: "what
 * should I focus on this week" is the same words as somebody asking after their own standing, and
 * the two want opposite answers - one is that person's own record, the other is four lists of other
 * people. Driving the assembled router is what said so; with this lane removed, every other phrasing
 * simply falls through unplaced. Which is why this file calls `route` rather than testing patterns.
 */
/*
 * CHANGED 1 December 2026 (Halden round 3, group 5): the where_am_i_needed and what_is_stuck lanes are gone. No rule on the words places these
 * questions any more: the one reading reads them as questions, and Ask's one road answers them from the record, with the week in its
 * 'WHERE YOU ARE NEEDED THIS WEEK' block. What stays true is that none of them is mistaken for a lane that does something else.
 */
describe('a manager asking where they are needed', () => {
  for (const asked of [
    'where am I needed?',
    'who needs me this week',
    'who needs my attention',
    'what should I focus on this week',
    'where do I start?',
    'how is my week looking',
    'what am I waiting on?',
    'who is waiting on me',
    "what's blocked",
    'how am I doing?',
  ]) {
    it(`no rule on the words places "${asked}": the one reading does`, () => {
      expect(['unplaced', 'who_is']).toContain(route(asked).lane);
    });
  }
});

describe('what the answer refuses to mean', () => {
  it('an empty week never reads as everybody being fine', () => {
    expect(NOTHING_FLAGGED).toContain('does not tell you how anybody is');
  });

  it('and the list carries no disclaimer: the standards forbid one in a message (Halden quarter test, run 2)', () => {
    expect(whoNeedsYou([])).toEqual({ buckets: [] });
  });
});
