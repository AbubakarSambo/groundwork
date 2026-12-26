/**
 * THE NEXT CHECK-IN'S DAY IS THE SCHEDULE'S (fix plan 17, W4: D-03-R17-01). R9-03's board said check-in 2 opens on 29 January; the risk card
 * and Ask said "the Friday 22 January check-in", worked out from "every Friday". The day is read from the rows the board reads, in the team's
 * numbering (retest 19, D-08-R17-02).
 */
import { theDayTheNextCheckInOpens } from './when-the-teams-next-check-in-opens';

describe('when the team\'s next check-in opens', () => {
  const now = new Date('2027-01-18T09:00:00Z');
  it('is the earliest check-in not yet started that opens after now, never a Friday worked out from the words', () => {
    expect(theDayTheNextCheckInOpens([
      { participantId: 'a', sessionNumber: 1, status: 'COMPLETED', availableFrom: '2027-01-11T05:00:00Z' },
      { participantId: 'a', sessionNumber: 4, status: 'NOT_STARTED', availableFrom: '2027-02-05T05:00:00Z' },
      { participantId: 'a', sessionNumber: 3, status: 'NOT_STARTED', availableFrom: '2027-01-29T05:00:00Z' },
      { participantId: 'a', sessionNumber: 2, status: 'NOT_STARTED', availableFrom: '2027-01-22T05:00:00Z', isSetup: true },
    ], now)?.toISOString()).toBe('2027-01-29T05:00:00.000Z');
  });
  it('is nothing where no check-in is scheduled', () => {
    expect(theDayTheNextCheckInOpens([{ participantId: 'a', sessionNumber: 1, status: 'COMPLETED', availableFrom: '2027-01-11T05:00:00Z' }], now)).toBeNull();
  });
  it('R9-08: everybody answered check-in 1 early, so the next one opens on 28 January, not on 21 January when Saida\'s first row opens', () => {
    expect(theDayTheNextCheckInOpens([
      { participantId: 'kamau', sessionNumber: 1, status: 'COMPLETED', availableFrom: '2027-01-21T05:00:00Z', completedAt: '2027-01-16T08:59:00Z' },
      { participantId: 'salim', sessionNumber: 2, status: 'COMPLETED', availableFrom: '2027-01-21T05:00:00Z', completedAt: '2027-01-18T14:51:00Z' },
      { participantId: 'saida', sessionNumber: 3, status: 'NOT_STARTED', availableFrom: '2027-01-21T05:00:00Z' },
      { participantId: 'kamau', sessionNumber: 2, status: 'NOT_STARTED', availableFrom: '2027-01-28T05:00:00Z' },
      { participantId: 'salim', sessionNumber: 3, status: 'NOT_STARTED', availableFrom: '2027-01-28T05:00:00Z' },
      { participantId: 'neema', sessionNumber: 3, status: 'NOT_STARTED', availableFrom: '2027-02-04T05:00:00Z' },
    ], now)?.toISOString()).toBe('2027-01-28T05:00:00.000Z');
  });
  it('a first check-in nobody has begun opens on its own day', () => {
    expect(theDayTheNextCheckInOpens([
      { participantId: 'a', sessionNumber: 1, status: 'NOT_STARTED', availableFrom: '2027-01-21T05:00:00Z' },
      { participantId: 'b', sessionNumber: 1, status: 'NOT_STARTED', availableFrom: '2027-01-21T05:00:00Z' },
    ], now)?.toISOString()).toBe('2027-01-21T05:00:00.000Z');
  });
});
