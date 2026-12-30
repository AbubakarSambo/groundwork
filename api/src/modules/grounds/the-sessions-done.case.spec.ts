import { theRoundsDone, theSessionRowsOf, theSessionsDoneBy } from './the-sessions-done';

/* Pilot, 12 November: People and setup said "0 of 12" and "1 of 12" on one page. One owner counts, and the set-up chat is never a session. */
const row = (participantId: string, sessionNumber: number, status: string, extra: any = {}) => ({ participantId, sessionNumber, status, isSetup: false, closedReason: null, ...extra });

describe('how many sessions are done', () => {
  it('counts the set-up chat as no session, for the team and for a person', () => {
    const rows = [row('a', 1, 'COMPLETED', { isSetup: true }), row('a', 1, 'COMPLETED'), row('b', 1, 'NOT_STARTED')];
    expect(theRoundsDone(theSessionRowsOf(rows as any, []) as any, undefined, new Date())).toBe(0);
    expect(theSessionsDoneBy(rows as any, 'a')).toBe(1);
  });
  it('counts a round once everybody has answered, and a corrected session once', () => {
    const rows = [row('a', 1, 'COMPLETED'), row('a', 1, 'COMPLETED'), row('b', 1, 'COMPLETED'), row('a', 2, 'COMPLETED'), row('b', 2, 'NOT_STARTED')];
    expect(theRoundsDone(rows as any, undefined, new Date())).toBe(1);
    expect(theSessionsDoneBy(rows as any, 'a')).toBe(2);
  });
});

describe('a session finished and opened again for more (fix plan 14, T3: D-12-R14-03)', () => {
  it('is a check-in done; a decline and a session the clock closed with nothing said are not', () => {
    const rows = [
      row('peter', 1, 'IN_PROGRESS', { completedAt: new Date('2027-01-14T22:50:39Z') }),
      row('peter', 2, 'DECLINED', { completedAt: new Date('2027-01-21T08:00:00Z') }),
      row('peter', 3, 'COMPLETED', { closedReason: 'auto_closed', turns: [] }),
      row('peter', 4, 'IN_PROGRESS'),
    ];
    expect(theSessionsDoneBy(rows as any, 'peter')).toBe(1);
  });
});
