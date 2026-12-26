import { whenIsMyNextCheckIn } from './about-your-check-ins-and-the-company';

/*
 * D-243M (20-day run, day 02, retest 7, Kwabena on WhatsApp). "Also, when is the first session of D2X2 Payroll filings?" was heard after his
 * yes and answered "You have no check-in waiting for you right now": he runs D2X2 and answers no session of it himself. A check-in he runs
 * now says when it next asks the people in it.
 */
describe('a lead asking when a check-in he runs next asks its people', () => {
  it('Kwabena reads when D2X2 Payroll filings first asks Kojo and Nana Ama', async () => {
    const prisma: any = {
      ground: { findMany: async () => [{ id: 'g-payroll', label: 'D2X2 Payroll filings', status: 'ACTIVE', initiatorId: 'u-kwabena', cadence: 'WEEKLY' }] },
      checkIn: { findMany: async ({ where }: any) => (where.participant ? [] : [{ groundId: 'g-payroll', status: 'NOT_STARTED', availableFrom: new Date('2027-01-18T05:00:00Z') }]) },
      groundParticipant: { findMany: async () => [] },
      organization: { findUnique: async () => ({ timezone: 'Africa/Accra' }) },
      platformSetting: { findMany: async () => [] },
    };
    const said = await whenIsMyNextCheckIn(prisma, 'org', 'u-kwabena', new Date('2027-01-13T19:00:00Z'));
    console.log(`KWABENA READS (D-243M)\n${said}`);
    expect(said).toMatch(/^The check-in "D2X2 Payroll filings", which you run, next asks the people in it on Monday 18 January/);
    expect(said).not.toContain('You have no check-in waiting for you');
  });

  /*
   * D-357M (retest 8, Kwabena on WhatsApp and by email). "When does D2W2 VAT returns first ask the team?", asked while it waited for his own
   * confirm, was answered with D2 Tax weekly, D2R Tax hours and D2R VAT, and D2W2 VAT returns was not named at all. The one he names is
   * answered, and one with no session yet is said with how it stands.
   */
  it('Kwabena reads about D2W2 VAT returns alone, waiting for his confirm', async () => {
    const prisma: any = {
      ground: { findMany: async () => [
        { id: 'g-weekly', label: 'D2 Tax weekly', status: 'ACTIVE', initiatorId: 'u-kwabena', cadence: 'WEEKLY' },
        { id: 'g-hours', label: 'D2R Tax hours', status: 'ACTIVE', initiatorId: 'u-kwabena', cadence: 'WEEKLY' },
        { id: 'g-vat', label: 'D2W2 VAT returns', status: 'AWAITING_LEAD', initiatorId: 'u-kwabena', cadence: 'WEEKLY' },
      ] },
      checkIn: { findMany: async ({ where }: any) => (where.participant ? [] : [{ groundId: 'g-weekly', status: 'NOT_STARTED', availableFrom: new Date('2027-01-15T08:00:00Z') }, { groundId: 'g-hours', status: 'IN_PROGRESS', availableFrom: null }].filter((r) => where.groundId.in.includes(r.groundId))) },
      groundParticipant: { findMany: async () => [] },
      organization: { findUnique: async () => ({ timezone: 'Africa/Accra' }) },
      platformSetting: { findMany: async () => [] },
    };
    const said = await whenIsMyNextCheckIn(prisma, 'org', 'u-kwabena', new Date('2027-01-13T20:39:00Z'), 'When does D2W2 VAT returns first ask the team?');
    console.log(`KWABENA READS (D-357M)\n${said}`);
    expect(said).toBe('The check-in "D2W2 VAT returns", which you run, has not asked anybody anything yet. It is waiting for you to confirm it. When you confirm it, the people in it get their invitations and can answer.');
    const all = await whenIsMyNextCheckIn(prisma, 'org', 'u-kwabena', new Date('2027-01-13T20:39:00Z'), 'When is my next check-in?');
    expect(all).toContain('D2 Tax weekly');
    expect(all).toContain('D2W2 VAT returns');
  });

  /* D-358M (retest 8, Mercy): the count by email is the count of sessions open to her now, as WhatsApp's record reads it. */
  it('Mercy reads that 5 check-ins wait for her now, and the one that opens on Monday as itself', async () => {
    const g = (id: string, label: string) => ({ id, label, status: 'AWAITING_PARTIES', initiatorId: 'u-wanjiru', cadence: 'ONE_TIME' });
    const prisma: any = {
      ground: { findMany: async () => [g('g-weekly', 'Kodi weekly delivery check'), g('g-r4', 'R4 Kodi release check'), g('g-r5', 'R5 Kodi release check'), g('g-pay', 'R6 Kodi payments update'), g('g-sprint', 'R6 Kodi sprint review'), g('g-leads', 'D2U Leads Mondays')] },
      checkIn: { findMany: async ({ where }: any) => (where.participant ? [
        { groundId: 'g-r5', status: 'NOT_STARTED', availableFrom: new Date('2027-01-13T05:00:00Z') },
        { groundId: 'g-pay', status: 'NOT_STARTED', availableFrom: new Date('2027-01-13T05:00:00Z') },
        { groundId: 'g-sprint', status: 'NOT_STARTED', availableFrom: new Date('2027-01-13T05:00:00Z') },
        { groundId: 'g-leads', status: 'NOT_STARTED', availableFrom: new Date('2027-01-18T05:00:00Z') },
        { groundId: 'g-weekly', status: 'IN_PROGRESS', availableFrom: null },
        { groundId: 'g-r4', status: 'NOT_STARTED', availableFrom: null },
      ] : []) },
      groundParticipant: { findMany: async () => [] },
      organization: { findUnique: async () => ({ timezone: 'Africa/Nairobi' }) },
      platformSetting: { findMany: async () => [] },
    };
    const said = await whenIsMyNextCheckIn(prisma, 'org', 'u-mercy', new Date('2027-01-13T20:16:00Z'), 'Has Wanjiru got it?');
    console.log(`MERCY READS (D-358M)\n${said}`);
    expect(said.split('\n')[0]).toBe('You have 5 check-ins waiting for you now.');
    expect(said).toContain('You have started your check-in in "Kodi weekly delivery check", and you can carry on with it now.');
    expect(said).toContain('The other 2 are waiting for you now too.');
    expect(said).toMatch(/Your next check-in in "D2U Leads Mondays" opens on Monday 18 January/);
    expect(said).not.toContain('more after those');
  });

  /* D-11-R25-04 (retest 25, Sipho): D2 Payables daily waited for Thandiwe's approval with its sessions already made, and was said to be open now. */
  it('Sipho reads that D2 Payables daily waits for an admin, whatever sessions it holds', async () => {
    const prisma: any = {
      ground: { findMany: async () => [{ id: 'g-pay', label: 'D2 Payables daily', status: 'AWAITING_APPROVAL', initiatorId: 'u-sipho', cadence: 'DAILY' }] },
      checkIn: { findMany: async ({ where }: any) => [
        { groundId: 'g-pay', status: 'NOT_STARTED', availableFrom: new Date('2027-01-20T06:00:00Z') },
        ...(where.participant ? [] : [{ groundId: 'g-pay', status: 'NOT_STARTED', availableFrom: new Date('2027-01-20T06:00:00Z') }]),
      ].filter((r) => where.groundId.in.includes(r.groundId)) },
      groundParticipant: { findMany: async () => [] },
      organization: { findUnique: async () => ({ timezone: 'Africa/Johannesburg' }) },
      platformSetting: { findMany: async () => [] },
    };
    const said = await whenIsMyNextCheckIn(prisma, 'org', 'u-sipho', new Date('2027-01-21T08:00:00Z'), 'where am I with month-end close, when is the next one');
    console.log(`SIPHO READS (D-11-R25-04)\n${said}`);
    expect(said).toBe('The check-in "D2 Payables daily", which you run, has not asked anybody anything yet. It is waiting for an admin to accept it. When an admin accepts it, the people in it get their invitations and can answer.');
  });
});
