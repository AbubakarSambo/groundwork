import { whenItWas } from '../../common/a-date-reads-the-same-everywhere';
import { inTheOrganisationsOwnDay } from '../../common/the-organisations-own-day';

/*
 * D-12-R4-01 (20-day run, round 4, Peter Langat on WhatsApp). His answer was sent at 22:38 UTC on 14 January, 01:38 on 15 January in
 * Nairobi. Ask said "On Thursday 14 January, you said ..." while his board said 15 January, because a date given no zone was said in UTC
 * and a WhatsApp question carries no signed-in request. A date is now said in the organisation's own day (theDayZone), and Ask answers
 * every door inside it (inTheOrganisationsOwnDay, from the organisation's zone).
 */
describe("Peter's answer is dated in the organisation's own day (D-12-R4-01)", () => {
  const SENT = new Date('2027-01-14T22:38:00Z');
  const nairobi: any = { organization: { findUnique: async () => ({ timeZone: 'Africa/Nairobi' }) } };

  it('a date with no zone given is the organisation\'s day, as the board says it', async () => {
    expect(await inTheOrganisationsOwnDay(nairobi, 'org-nairobi-d12', () => whenItWas(SENT, 'weekdayAndDay'))).toBe('Friday 15 January');
  });

  it('a zone given still wins', async () => {
    expect(await inTheOrganisationsOwnDay(nairobi, 'org-nairobi-d12', () => whenItWas(SENT, 'weekdayAndDay', 'UTC'))).toBe('Thursday 14 January');
  });
});
