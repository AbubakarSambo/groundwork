import { anEndBeforeItsStart } from './when-the-clock-starts';

/** D-206: POST /api/v1/grounds with a WEEKLY check-in whose start and end were both 1 February 2027 was stored with seven days. */
describe('a check-in that comes round cannot end on the day it starts', () => {
  it('a weekly one is refused, in the sentence the API, the screens and Ask all say', () => {
    expect(anEndBeforeItsStart('2027-02-01', '2027-02-01', 'WEEKLY')).toBe('A check-in that comes round every week cannot start and end on the same day. It starts on 1 February 2027. Give an end date after 1 February 2027.');
  });
  it('a monthly one is refused too', () => {
    expect(anEndBeforeItsStart('2027-02-01', '2027-02-01', 'MONTHLY')).toContain('every month cannot start and end on the same day');
  });
  it('a daily or one-time one may run for its one day', () => {
    expect(anEndBeforeItsStart('2027-02-01', '2027-02-01', 'DAILY')).toBeNull();
    expect(anEndBeforeItsStart('2027-02-01', '2027-02-01', 'ONE_TIME')).toBeNull();
  });
  it('an end before the start is still refused, and a later end stands', () => {
    expect(anEndBeforeItsStart('2027-02-01', '2027-01-20', 'WEEKLY')).toContain('cannot end before it starts');
    expect(anEndBeforeItsStart('2027-02-01', '2027-02-08', 'WEEKLY')).toBeNull();
  });
});
