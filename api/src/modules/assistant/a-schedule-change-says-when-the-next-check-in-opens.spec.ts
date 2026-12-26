import { Cadence } from '@prisma/client';
import { whenTheTeamsNextCheckInOpens } from '../grounds/when-the-teams-next-check-in-opens';
import { whatWasDone } from './what-was-done';

/**
 * A SCHEDULE CHANGE SAYS WHEN THE NEXT CHECK-IN OPENS (the 21 December demo run, F2.9; picked into r11 in fix plan 23, CC5).
 *
 * Patience changed "Federal requests" to Monday, Wednesday and Friday in Ask on Thursday 7 January, read "Done", and when she then asked when
 * Tunde is next asked, Ask could not say. The reply to the change now says when the next check-in opens, by the one rule Ask's own record
 * and the risk writer read (whenTheTeamsNextCheckInOpens), so they never give different days. Where no session is made yet that opens
 * later, the day is the one the schedule opens the next one on, at the check-in's own time (Ground.opensAt). Each test reads what the person
 * who made the change reads.
 */
const FEDERAL = {
  organizationId: 'org', status: 'ACTIVE', cadence: Cadence.DAILY, workingDays: [1, 3, 5], cadenceDays: [], cadenceAnchorDay: null, opensAt: '08:00',
  startsAt: new Date('2027-01-04T00:00:00.000Z'), createdAt: new Date('2027-01-04T09:00:00.000Z'), endsAt: null, timelineDays: 0,
};
/* Thursday 7 January, 08:30 in Lagos; session 4 opened at 8 this morning. */
const THURSDAY = new Date('2027-01-07T07:30:00.000Z');
const row = (n: number, at: string, more: Record<string, any> = {}) => ({ participantId: 'p1', sessionNumber: n, status: 'COMPLETED', isSetup: false, availableFrom: new Date(at), createdAt: new Date(at), ...more });
const SESSIONS = [row(3, '2027-01-06T07:00:00.000Z'), row(4, '2027-01-07T07:00:00.000Z', { status: 'IN_PROGRESS' })];
const aBed = (rows: any[], ground: any = FEDERAL) => ({
  checkIn: { findMany: async () => rows },
  ground: { findUnique: async () => ground },
  organization: { findUnique: async () => ({ timeZone: 'Africa/Lagos' }) },
});

describe('when the check-in next asks, from the one owner', () => {
  it('after Thursday\'s session, a Monday, Wednesday and Friday check-in next asks on Friday at 8 in the morning', async () => {
    expect(await whenTheTeamsNextCheckInOpens(aBed(SESSIONS), 'g1', THURSDAY)).toEqual(new Date('2027-01-08T07:00:00.000Z'));
  });

  it('at the check-in\'s own time when it has one', async () => {
    expect(await whenTheTeamsNextCheckInOpens(aBed(SESSIONS, { ...FEDERAL, opensAt: '10:00' }), 'g1', THURSDAY)).toEqual(new Date('2027-01-08T09:00:00.000Z'));
  });

  it('on Friday, the next one is Monday, never Saturday or Tuesday', async () => {
    const friday = [...SESSIONS, row(5, '2027-01-08T07:00:00.000Z')];
    expect(await whenTheTeamsNextCheckInOpens(aBed(friday), 'g1', new Date('2027-01-08T10:00:00.000Z'))).toEqual(new Date('2027-01-11T07:00:00.000Z'));
  });

  it('a session already made that opens later says its own day', async () => {
    const made = [...SESSIONS, row(5, '2027-01-08T09:00:00.000Z', { status: 'NOT_STARTED' })];
    expect(await whenTheTeamsNextCheckInOpens(aBed(made), 'g1', THURSDAY)).toEqual(new Date('2027-01-08T09:00:00.000Z'));
  });

  it('none for a check-in with no sessions, one answered once, or one that has ended', async () => {
    expect(await whenTheTeamsNextCheckInOpens(aBed([]), 'g1', THURSDAY)).toBeNull();
    expect(await whenTheTeamsNextCheckInOpens(aBed(SESSIONS, { ...FEDERAL, cadence: Cadence.ONE_TIME }), 'g1', THURSDAY)).toBeNull();
    expect(await whenTheTeamsNextCheckInOpens(aBed(SESSIONS, { ...FEDERAL, status: 'CLOSED' }), 'g1', THURSDAY)).toBeNull();
  });

  it('none while nobody has accepted it, even with a session made that opens later (D-11-R30-01)', async () => {
    const made = [...SESSIONS, row(5, '2027-01-08T09:00:00.000Z', { status: 'NOT_STARTED' })];
    expect(await whenTheTeamsNextCheckInOpens(aBed(made, { ...FEDERAL, status: 'AWAITING_APPROVAL' }), 'g1', THURSDAY)).toBeNull();
    expect(await whenTheTeamsNextCheckInOpens(aBed(SESSIONS, { ...FEDERAL, status: 'AWAITING_LEAD' }), 'g1', THURSDAY)).toBeNull();
  });

  it('the set-up row is not a session', async () => {
    const withSetUp = [...SESSIONS, row(9, '2027-01-09T07:00:00.000Z', { isSetup: true, status: 'NOT_STARTED' })];
    expect(await whenTheTeamsNextCheckInOpens(aBed(withSetUp), 'g1', THURSDAY)).toEqual(new Date('2027-01-08T07:00:00.000Z'));
  });
});

describe('what the person who changed the schedule reads', () => {
  it('the "Done" for new days says when the next check-in opens; a change that is not to the schedule says nothing of it', () => {
    jest.useFakeTimers({ now: THURSDAY, doNotFake: ['nextTick', 'setImmediate'] });
    const next = { at: new Date('2027-01-08T07:00:00.000Z'), zone: 'Africa/Lagos' };
    expect(whatWasDone([
      { kind: 'changed', groundId: 'g1', label: 'Federal requests', brief: false, cadence: null, workingDays: { days: [1, 3, 5], rhythm: 'DAILY' } as any, nextOpens: next },
      { kind: 'written', wrote: 'q2', says: 'In "Federal requests", I no longer ask "What is it worth in naira?".' } as any,
    ])).toBe('Done. The people in "Federal requests" now check in every Monday, Wednesday and Friday. The next check-in opens on Friday 8 January at 8am. In "Federal requests", I no longer ask "What is it worth in naira?".');
    expect(whatWasDone({ kind: 'changed', groundId: 'g1', label: 'Federal requests', brief: false, cadence: null, opensAt: { from: '08:00', to: '10:00' }, nextOpens: { ...next, at: new Date('2027-01-08T09:00:00.000Z') } }))
      .toBe('Done. The "Federal requests" question will now go out at 10am instead of 8am, from its next check-in. The next check-in opens on Friday 8 January at 10am.');
    expect(whatWasDone({ kind: 'changed', groundId: 'g1', label: 'Federal requests', brief: true, cadence: null, nextOpens: null }))
      .toBe('I have changed what "Federal requests" is for.');
    jest.useRealTimers();
  });
});
