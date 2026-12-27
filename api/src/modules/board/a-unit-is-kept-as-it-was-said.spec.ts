import { theUnitOfATarget } from './release-4-teams';

/* D-345M (20-day run, day 02, retest 6): Kwabena's "signed engagement letters" was cut to "signed engag" in the Done, the goal rows and the
   board, by a cut at 12 letters where the target was written and where it was read. The unit is kept and read as it was said. */
describe('a target’s unit is kept as it was said', () => {
  it('reads a long unit whole', () => {
    expect(theUnitOfATarget({ unit: 'signed engagement letters' })).toBe('signed engagement letters');
  });
  it('still reads a rate with no unit as a percentage', () => {
    expect(theUnitOfATarget({ unit: null, direction: 'RATE' })).toBe('%');
  });
});
