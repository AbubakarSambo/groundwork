import { inTheTeamsNumbering } from './which-round-is-open';
import { theSessionClock } from './one-count-for-the-sessions';

/**
 * A LEAD'S SET-UP HOLDS NO SESSION NUMBER IN THE COUNT (20-day run day 02, D-192). Achieng's set-up is her row 1, so "Add something" opened
 * her check-in as row 2, and People and setup said "1 of 11 sessions done" and the admin's table "Check-in 2 of 15" before anybody had
 * answered. Counted in the team's numbering, her first own check-in is the team's first.
 */
describe('Achieng’s set-up and her first own check-in, as the count reads them', () => {
  const t0 = new Date('2027-01-13T08:00:00Z');
  const rows = [
    { participantId: 'achieng', sessionNumber: 1, status: 'COMPLETED', isSetup: true, createdAt: t0 },
    { participantId: 'achieng', sessionNumber: 2, status: 'IN_PROGRESS', isSetup: false, createdAt: new Date('2027-01-13T09:00:00Z') },
    { participantId: 'baraka', sessionNumber: 1, status: 'NOT_STARTED', isSetup: false, createdAt: t0, availableFrom: new Date('2027-01-18T05:00:00Z') },
  ];

  it('her row 2 is counted as the team’s session 1', () => {
    expect(inTheTeamsNumbering(rows).find((r) => r.participantId === 'achieng' && !r.isSetup)?.sessionNumber).toBe(1);
  });

  it('so the check-in is on session 1, not 2', () => {
    /* As theSessionAndItsCount reads them: in the team's numbering, then the set-up left out. */
    const real = inTheTeamsNumbering(rows).filter((r) => !r.isSetup) as any[];
    expect(theSessionClock(real, new Set(['achieng', 'baraka']), 15, new Date('2027-01-13T10:00:00Z')).currentSession).toBe(1);
  });

  it('somebody added late still counts in the team’s session', () => {
    const late = [
      { participantId: 'a', sessionNumber: 3, status: 'NOT_STARTED', createdAt: new Date('2027-02-01T00:00:00Z'), availableFrom: new Date('2027-02-01T00:00:00Z') },
      { participantId: 'olu', sessionNumber: 1, status: 'NOT_STARTED', createdAt: new Date('2027-02-02T00:00:00Z') },
    ];
    expect(inTheTeamsNumbering(late).find((r) => r.participantId === 'olu')?.sessionNumber).toBe(3);
  });
});
