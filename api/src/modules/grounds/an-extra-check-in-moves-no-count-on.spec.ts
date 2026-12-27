import { readFileSync } from 'fs';
import { join } from 'path';
import { theSessionAndItsCount } from './this-sessions-count';
import { THE_FIELDS_A_SESSION_IS_TOLD_BY } from './the-sessions-done';

/**
 * A LEAD'S EXTRA CHECK-IN IS NOT A SESSION, ON ANY PAGE (D-335W, day 02 retest 8). Mombasa road: Achieng's set-up, then two check-ins of
 * her own (optional), and Musa, Wairimu and Hamid invited for session 1, which opens on 14 January. The header read "Check-in 2 of 11"
 * and "2 of the 11 check-ins are done" on 13 January, because the rows it counted came without `optional`.
 */
const NOW = new Date('2027-01-13T12:00:00Z');
const people = [
  { id: 'p-achieng', partyType: 'INITIATOR', userId: 'u-a', joinedAt: new Date('2027-01-13T06:00:00Z') },
  ...['musa', 'wairimu', 'hamid'].map((n) => ({ id: `p-${n}`, partyType: 'PARTICIPANT', userId: null, joinedAt: null, notJoinedYet: true })),
];
const row = (participantId: string, sessionNumber: number, status: string, flags: Record<string, boolean> = {}) => ({
  participantId, sessionNumber, status, isSetup: false, optional: false, isSelfCorrection: false, isClarification: false, isPostSignOff: false,
  createdAt: new Date('2027-01-13T07:00:00Z'), availableFrom: status === 'NOT_STARTED' ? new Date('2027-01-14T05:00:00Z') : null, ...flags,
});
const checkIns = [
  row('p-achieng', 1, 'COMPLETED', { isSetup: true, optional: true }),
  row('p-musa', 1, 'NOT_STARTED'), row('p-wairimu', 1, 'NOT_STARTED'), row('p-hamid', 1, 'NOT_STARTED'),
  row('p-achieng', 2, 'COMPLETED', { optional: true }), row('p-achieng', 3, 'COMPLETED', { optional: true }),
];

describe('a lead\'s extra check-in is not a session', () => {
  it('the header is check-in 1 of 11, and nobody has answered it', () => {
    const { clock, count } = theSessionAndItsCount({ sent: null, participants: people, checkIns, scenario: 'OKR_ALIGNMENT', timelineDays: 77, cadence: 'WEEKLY' }, { now: NOW });
    expect(clock.currentSession).toBe(1);
    expect(count.answered).toBe(0);
  });

  it('every query that reads rows for a count carries the fields that tell a session from an extra', () => {
    expect(THE_FIELDS_A_SESSION_IS_TOLD_BY).toEqual({ isSetup: true, isSelfCorrection: true, isClarification: true, isPostSignOff: true, optional: true });
    const board = readFileSync(join(__dirname, '../board/board.service.ts'), 'utf8');
    expect(board).not.toMatch(/checkIns: \{ select: \{[^}]*isSetup: true/);
  });
});
