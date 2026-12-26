import { Cadence } from '@prisma/client';
import { theCheckInsStillToOpenMoveToTheDay } from './the-session-for-a-day';
import { whenTheNextSessionOpens } from './the-check-ins-own-schedule';

/**
 * A DAY MOVED MOVES EVERY CHECK-IN STILL TO OPEN (channels month, run 6, R6-29). Amani moved his Monday check-in to Tuesday on Tuesday 9
 * February. Everybody who had answered on Monday already had next week's session written for Monday 15 February at 8 in the morning, Nairobi
 * time. It now opens on Tuesday 16 February at the same hour; the session still open this week is left as it is, and so is session 1.
 */
function aCheckIn(rows: any[], timeZone = 'Africa/Nairobi') {
  return {
    ground: { findUnique: jest.fn(async () => ({ organizationId: `org-${timeZone}` })) },
    organization: { findUnique: jest.fn(async () => ({ timeZone })) },
    checkIn: {
      findMany: jest.fn(async ({ where }: any) => rows.filter((r) => r.status === where.status && r.sessionNumber > where.sessionNumber.gt && r.availableFrom > where.availableFrom.gt)),
      update: jest.fn(async ({ where, data }: any) => Object.assign(rows.find((r) => r.id === where.id), data)),
    },
  };
}

const TUESDAY_9_FEBRUARY_08_20 = new Date('2027-02-09T05:20:00Z');
const MONDAY_15_FEBRUARY_08_00 = new Date('2027-02-15T05:00:00Z');
const TUESDAY_16_FEBRUARY_08_00 = new Date('2027-02-16T05:00:00Z');

describe('moving the day of a weekly check-in', () => {
  it('moves next week\'s Monday sessions to Tuesday, at the same hour, and leaves the open one and session 1 alone', async () => {
    const rows = [
      { id: 'halima-next', status: 'NOT_STARTED', sessionNumber: 6, availableFrom: MONDAY_15_FEBRUARY_08_00 },
      { id: 'joseph-open', status: 'NOT_STARTED', sessionNumber: 5, availableFrom: new Date('2027-02-08T05:00:00Z') },
      { id: 'new-starter', status: 'NOT_STARTED', sessionNumber: 1, availableFrom: MONDAY_15_FEBRUARY_08_00 },
    ];
    const db = aCheckIn(rows);
    expect(await theCheckInsStillToOpenMoveToTheDay(db, 'monday', 2, TUESDAY_9_FEBRUARY_08_20)).toBe(1);
    expect(rows.map((r) => [r.id, r.availableFrom.toISOString()])).toEqual([
      ['halima-next', TUESDAY_16_FEBRUARY_08_00.toISOString()],
      ['joseph-open', '2027-02-08T05:00:00.000Z'],
      ['new-starter', MONDAY_15_FEBRUARY_08_00.toISOString()],
    ]);
  });

  it('moves to the nearest such day, earlier or later, and never into the past', async () => {
    const friday = { id: 'f', status: 'NOT_STARTED', sessionNumber: 3, availableFrom: new Date('2027-02-19T05:00:00Z') };
    const db = aCheckIn([friday]);
    await theCheckInsStillToOpenMoveToTheDay(db, 'g', 1, TUESDAY_9_FEBRUARY_08_20);
    /* Friday 19 to Monday: the Monday after (three days on), not the one four days before. */
    expect(friday.availableFrom.toISOString()).toBe('2027-02-22T05:00:00.000Z');
    const wednesday = { id: 'w', status: 'NOT_STARTED', sessionNumber: 3, availableFrom: new Date('2027-02-10T05:00:00Z') };
    await theCheckInsStillToOpenMoveToTheDay(aCheckIn([wednesday]), 'g', 1, TUESDAY_9_FEBRUARY_08_20);
    /* Wednesday 10 to Monday 8 would be in the past, so it is Monday 15. */
    expect(wednesday.availableFrom.toISOString()).toBe('2027-02-15T05:00:00.000Z');
  });

  it('reads the weekday in the organisation\'s own zone', async () => {
    /* 8 in the morning on Monday in Auckland is Sunday evening in UTC. */
    const row = { id: 'a', status: 'NOT_STARTED', sessionNumber: 2, availableFrom: new Date('2027-02-14T19:00:00Z') };
    await theCheckInsStillToOpenMoveToTheDay(aCheckIn([row], 'Pacific/Auckland'), 'g', 2, TUESDAY_9_FEBRUARY_08_20);
    expect(row.availableFrom.toISOString()).toBe('2027-02-15T19:00:00.000Z');
  });
});

/*
 * AND SOMEBODY WHO FINISHES THIS WEEK'S MONDAY SESSION LATE, AFTER THE MOVE, IS NOT GIVEN ANOTHER AT ONCE (R6-29). Joseph's Monday 8 February
 * session was still open when the day moved to Tuesday. Under the new day it fell in a round that ended on Tuesday 9, so finishing it then
 * opened the next one straight away. His next one is the first Tuesday at least half a round on: Tuesday 16 February, at 8 in Nairobi.
 */
describe('the next session after a day moved, from the one rule for when the next session opens', () => {
  const weekly = (anchorDay: number) => ({ cadence: Cadence.WEEKLY, anchorDay, days: null, workingDays: [], startedAt: new Date('2027-01-04T05:00:00Z'), zone: 'Africa/Nairobi' });
  const MONDAY_8 = new Date('2027-02-08T05:00:00Z');

  it('Joseph finishes Monday\'s session on Tuesday after the move, and his next opens on Tuesday 16 February, not at once', () => {
    expect(whenTheNextSessionOpens(weekly(2), MONDAY_8, new Date('2027-02-09T12:00:00Z')).toISOString()).toBe(TUESDAY_16_FEBRUARY_08_00.toISOString());
    expect(whenTheNextSessionOpens(weekly(2), MONDAY_8, new Date('2027-02-11T12:00:00Z')).toISOString()).toBe(TUESDAY_16_FEBRUARY_08_00.toISOString());
  });

  it('a late finish with no move is as before: the next set day', () => {
    expect(whenTheNextSessionOpens(weekly(1), MONDAY_8, new Date('2027-02-11T12:00:00Z')).toISOString()).toBe(MONDAY_15_FEBRUARY_08_00.toISOString());
  });

  it('a whole round late still opens the round running now, straight away', () => {
    const now = new Date('2027-02-09T12:00:00Z');
    expect(whenTheNextSessionOpens(weekly(1), new Date('2027-02-01T05:00:00Z'), now).toISOString()).toBe(now.toISOString());
  });
});
