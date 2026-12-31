/*
 * THE DAY IT IS IN EVERY TEST: 31 December 2026, from midday. The clock still runs, so what a test times is timed as before.
 *
 * Groundwork says the year of a date only when it is not this year. On 1 January 2027, 125 tests that wrote a date out would have failed with nothing
 * changed, and every pull request with them. A test about another day says which (jest.setSystemTime, or a `now` it hands in).
 */
const TheRealDate = Date;
const by = TheRealDate.UTC(2026, 11, 31, 12) - TheRealDate.now();
class TheTestsDate extends TheRealDate {
  constructor(...when) {
    super(...(when.length ? when : [TheRealDate.now() + by]));
  }
  static now() {
    return TheRealDate.now() + by;
  }
}
Object.defineProperty(TheTestsDate, 'name', { value: 'Date' });
/* Date() without `new` gives a string, which a class refuses. */
globalThis.Date = new Proxy(TheTestsDate, { apply: () => new TheTestsDate().toString() });
