import { itOpensLater, withWhetherEachOpensLater } from './whether-a-check-in-is-open-yet';

/* The server says whether each check-in opens later, by its own clock (20-day run, day 01, D-066). */
describe('whether a check-in opens later, by the server\'s clock', () => {
  const serverNow = new Date('2027-01-11T08:19:00.000Z');
  const checkInFive = { status: 'NOT_STARTED', availableFrom: '2027-01-11T05:00:00.000Z' };
  it('is open once its time has passed by the server, as Thabo\'s check-in 5 was at 11:19', () => {
    expect(itOpensLater(checkInFive, serverNow)).toBe(false);
  });
  it('opens later while its time is still to come', () => {
    expect(itOpensLater({ ...checkInFive, availableFrom: '2027-01-18T05:00:00.000Z' }, serverNow)).toBe(true);
  });
  it('is never later once started, nor with no opening time', () => {
    expect(itOpensLater({ status: 'IN_PROGRESS', availableFrom: '2027-01-18T05:00:00.000Z' }, serverNow)).toBe(false);
    expect(itOpensLater({ status: 'NOT_STARTED', availableFrom: null }, serverNow)).toBe(false);
  });
  it('is served on every row', () => {
    expect(withWhetherEachOpensLater([checkInFive, { status: 'NOT_STARTED', availableFrom: '2027-02-01T05:00:00.000Z' }], serverNow).map((r) => r.opensLater)).toEqual([false, true]);
  });
});
