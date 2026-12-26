import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * AN OWNER THE REPORT IS NOT SHOWN IS NOT MISSING (D-344W, day 02 retest 8). Namanga line keeps each person's own target from the team
 * report, and the report asked Achieng to "confirm who owns" Musa's permit renewal and to "assign an owner" for Hamid's containers.
 */
describe('an owner not shown is not missing', () => {
  const src = readFileSync(join(__dirname, 'reports.service.ts'), 'utf8');
  it('the writer is told owners it is not shown exist, with no target and no name', () => {
    expect(src).toContain("if (aimsAreOwnersOnly && someoneHasAnAimOfTheirOwn) groundContextLines.push('Some targets in this check-in are held by one person each, and they are not given to you here.");
    expect(src).toContain('never ask anybody to find, assign or confirm an owner');
  });
});
