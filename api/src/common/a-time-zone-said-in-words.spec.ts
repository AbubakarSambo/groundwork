import { theZoneNamed, theTimeZoneSays } from './a-time-zone-said-in-words';

/* 20-day run day 01, D-020: a time zone is named the way people say it, on Settings and in Ask. */
describe('a time zone said in words', () => {
  it('a city, a city with "time", the code, and the code typed in small letters all name the zone', () => {
    expect(theZoneNamed('Nairobi')).toBe('Africa/Nairobi');
    expect(theZoneNamed('Nairobi time')).toBe('Africa/Nairobi');
    expect(theZoneNamed('Africa/Nairobi')).toBe('Africa/Nairobi');
    expect(theZoneNamed('africa/nairobi')).toBe('Africa/Nairobi');
    expect(theZoneNamed('dar es salaam')).toBe('Africa/Dar_es_Salaam');
  });
  it('anything else names nothing', () => {
    expect(theZoneNamed('the office')).toBeNull();
    expect(theZoneNamed('')).toBeNull();
  });
  it('says which zone the days run on, or which one is used while nobody has set one', () => {
    expect(theTimeZoneSays('Africa/Nairobi', 'Africa/Nairobi')).toBe('Your organisation’s days run on Africa/Nairobi time. Check-ins open, and reports and boards are dated, in it.');
    expect(theTimeZoneSays(null, 'Africa/Lagos')).toBe('Nobody has set your organisation’s time zone yet, so Groundwork uses Africa/Lagos. Change it to the zone your people work in.');
  });
});
