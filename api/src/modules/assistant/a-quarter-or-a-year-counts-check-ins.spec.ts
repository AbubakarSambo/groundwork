import { aPeriodReportSaid } from './a-quarter-or-a-year-by-asking';

/**
 * A QUARTER'S REPORT COUNTS CHECK-INS, NOT ROUNDS (Msingi round 7, mail 21). Everywhere a person reads, one time people check in is a
 * check-in: "check-in 1", "the first check-in". "Rounds" is the product's own word for it, and it reached readers.
 */
describe('a quarterly report says how many check-ins were finished', () => {
  const period = { from: new Date('2026-10-01'), to: new Date('2027-01-01'), said: 'Q4 2026', kind: 'quarter' as const };
  const part = (roundsFinished: number) => ({ label: 'Depot move to Ledgerline', roundsFinished, peopleTookPart: 4, summary: null, rulesWritten: 0, decisionsOpen: 0 });

  it('reads "3 check-ins were finished", "1 check-in was finished" and "No check-in was finished", and never "round"', () => {
    const said = [3, 1, 0].map((n) => aPeriodReportSaid({ period, parts: [part(n)], desk: null } as any));
    expect(said[0]).toContain('3 check-ins were finished in this time, with 4 people taking part.');
    expect(said[1]).toContain('1 check-in was finished in this time, with 4 people taking part.');
    expect(said[2]).toContain('No check-in was finished in this time.');
    for (const s of said) expect(s).not.toMatch(/\bround/i);
  });
});
