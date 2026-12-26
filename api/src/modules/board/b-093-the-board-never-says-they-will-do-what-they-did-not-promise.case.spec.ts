import { whatItIsHoldingUp } from './the-blockers';

/**
 * B-093. Halima said "Nobody tells the shop. I don't have the shop numbers, and I assumed the drivers or sales would call them." The board
 * turned it into a blocker and a promise she never made: "Once it is cleared, Halima Yusuf will call them." and to her "you will call them".
 *
 * Changed (fix plan 15, U7, D-02-R15-05): the board no longer puts a person in front of a stored piece, so it can never give her a promise.
 * The check against her typed words (saidTheyWouldDoIt) is deleted with the piece builder. What it holds up is one whole sentence with the
 * work as its subject, written by the extraction writer, or nothing.
 */
describe('B-093: a promise is only written down for someone who made it', () => {
  it('the board says nothing instead of "Halima Yusuf will call them"', () => {
    expect(whatItIsHoldingUp('call them')).toBeNull();
  });
  it('a whole sentence about the work names no promise and is said as it is', () => {
    expect(whatItIsHoldingUp('The shops can be called once the numbers come.')).toBe('The shops can be called once the numbers come.');
  });
});
