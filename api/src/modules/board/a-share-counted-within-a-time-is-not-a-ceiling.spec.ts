import { theJourneySoFar, theWordsSayItIsALimit } from './a-measure-that-goes-down-is-still-going-well';
import { theDirectionToReadIn } from './the-headline-and-where-each-target-stands';

/*
 * D-02-R1-06 (20-day run, retest 1, day 02). Achieng's whole board, "R02 Mlolongo bonded warehouse": "Customs entries lodged within 24 hours
 * should reach 95 for Wairimu Kamau." over "At most 95 percent. 81 percent so far.", with no direction stored. The "within 24 hours" is what
 * makes an entry count; the 95 is a share to reach. A time window says a target is a limit only where its number is the target.
 */
describe('D-02-R1-06: a share counted within a time is read as an aim, not a ceiling', () => {
  it('"Customs entries lodged within 24 hours", 95: not a limit, so the board never says "At most 95"', () => {
    expect(theWordsSayItIsALimit('Customs entries lodged within 24 hours', 95)).toBe(false);
    expect(theDirectionToReadIn(null, 'Customs entries lodged within 24 hours', 95)).toBeNull();
    const j = theJourneySoFar({ start: 70, now: 81, target: 95, name: 'Customs entries lodged within 24 hours', direction: null });
    expect(j.direction).toBe('up');
    expect(j.say).not.toMatch(/limit/);
  });

  it('a limit stays a limit: the window is the target, or the words bound the number', () => {
    expect(theWordsSayItIsALimit('Reply to each customer within 4 hours', 4)).toBe(true);
    expect(theWordsSayItIsALimit('Fuel spend within budget', 2000)).toBe(true);
    expect(theWordsSayItIsALimit('Keep each under 2,000 dollars a week', 2000)).toBe(true);
    expect(theWordsSayItIsALimit('First response under four hours', 90)).toBe(true);
  });
});
