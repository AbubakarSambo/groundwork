import { whatHappenedToIt, whenTheNightIsOver, theMessagesSentThroughGroundwork } from './what-was-sent-through-groundwork';

/*
 * D-311A, D-243, D-300A and D-309A (20-day run, day 01, retest 14, Mercy by email). "Did she get it?" was answered "I cannot tell you whether
 * it was sent" and "no confirmation that it went out", while her commission message went to Wanjiru on WhatsApp at 04:19Z. What happened to a
 * message is read from the carry's own row, the one record of it, and said plainly.
 */
/* Changed for D-356M: the time is said by the one formatter, in the zone given, with its day ("at 7:19am on Wednesday 13 January"), not by a
   formatter each caller brings. */
const said = 'Africa/Nairobi';

describe('what happened to a message is said from its row', () => {
  it('Mercy reads that her commission message went to Wanjiru on WhatsApp, and when', async () => {
    const db = { persistentJob: { findMany: async () => [{ id: 'j1', principalUserId: 'u-mercy', createdAt: new Date('2027-01-13T04:19:00Z'), details: { to: { userId: 'u-wanjiru' }, words: 'My December commission still has not been paid.', went: 'whatsapp', confirmedAt: '2027-01-13T04:19:00Z' } }] } };
    const [m] = await theMessagesSentThroughGroundwork(db, { organizationId: 'org', byUserId: 'u-mercy' });
    expect(whatHappenedToIt(m, 'Wanjiru', said)).toBe('It went to Wanjiru on WhatsApp at 7:19am on Wednesday 13 January.');
  });
  it('one held for the night says when it goes', () => {
    const goesAt = whenTheNightIsOver(new Date('2027-01-13T19:00:00Z'), 'Africa/Nairobi')!;
    expect(goesAt.toISOString()).toBe('2027-01-14T04:00:00.000Z');
    expect(whatHappenedToIt({ went: 'email-held', on: new Date(), goesAt }, 'Wanjiru', said)).toBe('It is held until 7am on Thursday 14 January, because it is night where Wanjiru is, and it goes to Wanjiru by email then.');
  });
  it('D-356M: in Accra, 20:39Z is said 8:39pm, and the night hold ends at 7am, as every reply says it', () => {
    expect(whatHappenedToIt({ went: 'whatsapp', on: new Date('2027-01-13T20:39:00Z'), goesAt: null }, 'Efua', 'Africa/Accra')).toBe('It went to Efua on WhatsApp at 8:39pm on Wednesday 13 January.');
    const goesAt = whenTheNightIsOver(new Date('2027-01-13T20:39:00Z'), 'Africa/Accra')!;
    expect(whatHappenedToIt({ went: 'email-held', on: new Date(), goesAt }, 'Efua', 'Africa/Accra')).toBe('It is held until 7am on Thursday 14 January, because it is night where Efua is, and it goes to Efua by email then.');
  });
  it('by day there is no night hold to name', () => {
    expect(whenTheNightIsOver(new Date('2027-01-13T09:00:00Z'), 'Africa/Nairobi')).toBeNull();
  });

  /* D-330A (day 01, retest 17): whether a held one went is read from its own held mail, the one send record. */
  it('a held message is said as gone only once its held mail was sent', async () => {
    const job = { id: 'j3', principalUserId: 'u-mercy', createdAt: new Date('2027-01-13T18:53:08Z'), details: { to: { userId: 'u-wanjiru', email: 'wanjiru@kodilabs.test' }, words: 'Tomas owes me my December commission.', went: 'email-held', confirmedAt: '2027-01-13T18:53:08Z', goesAt: '2027-01-14T04:00:00Z' } };
    const mail = (sentAt: Date | null) => ({ toAddress: 'wanjiru@kodilabs.test', createdAt: new Date('2027-01-13T18:53:07Z'), sentAt });
    const read = async (sentAt: Date | null) => (await theMessagesSentThroughGroundwork({ persistentJob: { findMany: async () => [job] }, scheduledEmail: { findMany: async () => [mail(sentAt)] } }, { organizationId: 'org-kodi', byUserId: 'u-mercy' }))[0];
    expect(whatHappenedToIt(await read(null), 'Wanjiru', 'Africa/Nairobi', new Date('2027-01-14T09:00:00Z'))).toBe('It was held until 7am on Thursday 14 January, and it has not gone to Wanjiru yet.');
    expect(whatHappenedToIt(await read(new Date('2027-01-14T04:00:41Z')), 'Wanjiru', 'Africa/Nairobi', new Date('2027-01-14T09:00:00Z'))).toBe('It was held for the night, and it went to Wanjiru by email at 7am on Thursday 14 January.');
  });

  /* D-326A (day 01, retest 16, Mercy by email): two held messages kept no time, so her mail could only say it could not confirm them. */
  it('a held message with no time on its row is read for when it goes, and once that is past it is said as gone', async () => {
    const db = {
      organization: { findUnique: async () => ({ timeZone: 'Africa/Nairobi' }) },
      persistentJob: { findMany: async () => [{ id: 'j2', principalUserId: 'u-mercy', createdAt: new Date('2027-01-13T18:53:08Z'), details: { to: { userId: 'u-wanjiru' }, words: 'Tomas owes me my December commission.', went: 'email-held', confirmedAt: '2027-01-13T18:53:08Z' } }] },
    };
    const [m] = await theMessagesSentThroughGroundwork(db, { organizationId: 'org-kodi', byUserId: 'u-mercy' });
    expect(m.goesAt?.toISOString()).toBe('2027-01-14T04:00:00.000Z');
    expect(whatHappenedToIt(m, 'Wanjiru', 'Africa/Nairobi', new Date('2027-01-13T22:00:00Z'))).toBe('It is held until 7am on Thursday 14 January, because it is night where Wanjiru is, and it goes to Wanjiru by email then.');
    /* Changed for D-330A (day 01, retest 17): past 7am with its held mail not sent, it is not said as gone. "Went" is read from the send record. */
    expect(whatHappenedToIt(m, 'Wanjiru', 'Africa/Nairobi', new Date('2027-01-14T09:00:00Z'))).toBe('It was held until 7am on Thursday 14 January, and it has not gone to Wanjiru yet.');
    expect(whatHappenedToIt({ ...m, sentAt: new Date('2027-01-14T04:00:41Z') }, 'Wanjiru', 'Africa/Nairobi', new Date('2027-01-14T09:00:00Z'))).toBe('It was held for the night, and it went to Wanjiru by email at 7am on Thursday 14 January.');
  });
});
