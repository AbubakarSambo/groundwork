import { overTimeAsServed } from './what-the-record-shows-over-time';

/**
 * WHO HAS NOT ANSWERED IS SAID FROM THE BOARD'S ONE NUMBER STILL TO ANSWER (retest 26, D-04-R26-02). Harriet's R04 board read "2 of 2 people have
 * not answered yet" in Over time beside "1 person has still to answer": Daniel had answered and his answer was being read. Over time was said
 * from who had answered; the board's sentence from who is still to answer. Both read the one number now.
 */
const STORED = { sessions: 1, commitments: [], dependencies: [], patterns: [], gaps: [], stillOpen: [], toSettleFirst: [],
  cannotTellYou: ['2 of 2 people have not answered yet, so anything about them is missing rather than absent.'] } as any;

describe('Over time on the R04 board, as Harriet reads it', () => {
  it('says the one still to answer, never Daniel, whose answer is being read', () => {
    expect(overTimeAsServed(STORED, { stillToAnswer: 1, ofPeople: 2 })!.cannotTellYou)
      .toEqual(['1 of 2 people has not answered yet, so anything about them is missing rather than absent.']);
  });
});
