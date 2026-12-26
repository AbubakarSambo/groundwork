import { theSessionRowsOf, theRoundsDone, theSessionsDoneBy } from './the-sessions-done';

/* D-335W: after Achieng's own extra check-ins on D2Z Mombasa road, People and setup said "3 of 11 sessions done" and "You have checked in
   for 2 of the 11 sessions" while the board said "2 of the 11 check-ins are done". A lead's extra check-in is not a session. */
describe('a lead\'s own extra check-in', () => {
  const done = (participantId: string, sessionNumber: number, extra: Record<string, unknown> = {}) => ({ participantId, sessionNumber, status: 'COMPLETED', isSetup: false, ...extra });
  const rows = [
    done('p-achieng', 1), done('p-wairimu', 1),
    done('p-achieng', 2), done('p-wairimu', 2),
    done('p-achieng', 3, { optional: true }),
  ];
  it('is not counted as a session done by the team', () => {
    expect(theRoundsDone(theSessionRowsOf(rows as any[], []) as any[], undefined, new Date())).toBe(2);
  });
  /* Changed for D-335W/D-365W (retest 10, coordinator): whether she has checked in, and how many times, is the other fact. Her extra is one
     of her check-ins (Achieng read "You have not finished a check-in yet." after two), though it never moves the team's session above. */
  it('is counted among her own check-ins, though not as a session of the team', () => {
    expect(theSessionsDoneBy(rows as any[], 'p-achieng')).toBe(3);
    expect(theSessionsDoneBy([done('p-achieng', 1, { isSetup: true }), done('p-achieng', 2, { optional: true })] as any[], 'p-achieng')).toBe(1);
  });
});
