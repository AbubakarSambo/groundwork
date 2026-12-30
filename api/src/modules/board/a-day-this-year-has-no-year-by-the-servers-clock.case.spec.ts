/**
 * A DAY THIS YEAR CARRIES NO YEAR, AND "THIS YEAR" IS THE SERVER'S (20-day run, retest 16). On a server whose clock read Sunday 17 January
 * 2027, Ask told Mercy "Saturday 23 January 2027" and the invitation page said "until 26 March 2027": the one year rule counted "this year"
 * from the computer's own date, which was still 2026. Every day writer reads the year through aDayInItsZone, from the one clock.
 */
describe('a day in the server\'s year, read on a server whose clock is moved to 2027', () => {
  const before = { ...process.env };
  beforeAll(() => {
    process.env.NODE_ENV = 'test';
    process.env.LOCAL_TEST_CLOCK_ALLOWED = 'true';
    process.env.LOCAL_TEST_CLOCK = '2027-01-17T20:00:00Z';
    jest.resetModules();
  });
  afterAll(() => { process.env = before; });

  it('carries no year this year, and its year in another', () => {
    const { aDaySaidInFull, aDayInItsZone } = require('./a-day-said-in-full');
    const { theDayInWords } = require('./the-day-in-words');
    const { aDayPeopleRead } = require('./one-count-for-the-sessions');
    const said = [
      aDaySaidInFull(new Date('2027-01-23T00:00:00Z')),
      aDayInItsZone(new Date('2027-01-23T09:00:00Z'), 'Africa/Nairobi', true),
      theDayInWords(new Date('2027-03-26T09:00:00Z')),
      aDayPeopleRead(new Date('2027-03-26T09:00:00Z')),
      aDaySaidInFull(new Date('2026-12-30T00:00:00Z')),
    ];
    console.log(`WHAT A PERSON READS\n${said.join('\n')}`);
    expect(said).toEqual(['Saturday 23 January', 'Saturday 23 January', '26 March', '26 March', 'Wednesday 30 December 2026']);
  });
});
