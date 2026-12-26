/**
 * ASK READS A REQUEST TO SPEND, ITS PAYMENT AND ITS RECEIPT, FOR THOSE WHO HAD A PART IN IT (20-day run, day 01, D-087), AS EACH READER.
 *
 * Aisha asked to spend KES 15,000 on a test phone, Wanjiru approved it, and Tomas marked it paid on 11 January with receipt 4471. Wanjiru asked
 * Ask "Has Aisha's test phone been paid for?" and read "Nothing about a payment for Aisha's test phone has come to you here. Aisha or Tomas
 * would know." Ask is now given each request the reader asked for, decided, checked or paid, with its own record; Brian, who had no part in
 * it, is given nothing.
 */
import { theRequestsToSpendTheyHaveAPartIn } from './the-spend-requests-read-elsewhere';

const ORG = 'org-kodi';
const users: Record<string, string> = { 'u-aisha': 'Aisha', 'u-wanjiru': 'Wanjiru', 'u-tomas': 'Tomas', 'u-brian': 'Brian' };
const phone = {
  id: 'sr-phone', organizationId: ORG, userId: 'u-aisha', amount: 15000, what: 'a test phone for the app', status: 'approved', category: 'Equipment',
  decidedById: 'u-wanjiru', approvedByIds: ['u-wanjiru'], verifiedById: 'u-tomas', paidById: 'u-tomas',
  paidOn: new Date('2027-01-11T00:00:00Z'), paymentReference: '4471', createdAt: new Date('2027-01-11T07:40:00Z'),
};
const events = [
  { organizationId: ORG, suite: 'spend', ref: 'sr-phone', kind: 'asked', byUserId: 'u-aisha', at: new Date('2027-01-11T07:40:43Z') },
  { organizationId: ORG, suite: 'spend', ref: 'sr-phone', kind: 'approved', byUserId: 'u-wanjiru', at: new Date('2027-01-11T07:41:23Z') },
  { organizationId: ORG, suite: 'spend', ref: 'sr-phone', kind: 'paid', byUserId: 'u-tomas', basis: { paidOn: '2027-01-11', paymentReference: '4471' }, at: new Date('2027-01-11T07:42:08Z') },
];
/* The roster: Wanjiru leads Aisha's team, Tomas looks after finance, Brian is in another team. */
const roles: Record<string, string> = { 'u-aisha': 'MEMBER', 'u-wanjiru': 'LEAD', 'u-tomas': 'MEMBER', 'u-brian': 'MEMBER' };
const people = [
  { externalId: 'p-aisha', linkedUserId: 'u-aisha', email: null, department: 'Product', managerExternalId: 'p-wanjiru' },
  { externalId: 'p-wanjiru', linkedUserId: 'u-wanjiru', email: null, department: 'Product', managerExternalId: null },
  { externalId: 'p-tomas', linkedUserId: 'u-tomas', email: null, department: 'Finance', managerExternalId: null },
  { externalId: 'p-brian', linkedUserId: 'u-brian', email: null, department: 'Sales', managerExternalId: null },
];
const extra: any[] = [];
const prisma: any = {
  organizationSuite: { findUnique: async ({ where }: any) => (where.organizationId_suite.suite === 'spend' ? { isOn: true, answers: { currency: 'KES' } } : where.organizationId_suite.suite === 'duties' ? { answers: { finance: 'u-tomas' } } : null) },
  organizationMembership: { findUnique: async ({ where }: any) => (roles[where.userId_organizationId.userId] ? { role: roles[where.userId_organizationId.userId] } : null) },
  person: { findMany: async () => people },
  spendRequest: { findMany: async ({ where }: any) => [phone, ...extra].filter((r) => r.organizationId === where.organizationId), findUnique: async () => null },
  suiteEvent: { findMany: async ({ where }: any) => events.filter((e) => e.ref === where.ref) },
  user: { findMany: async ({ where }: any) => (where.id?.in ?? []).map((id: string) => ({ id, firstName: users[id] ?? null })) },
};

describe('Ask reads the requests to spend each reader has a part in (D-087)', () => {
  it('Wanjiru, who approved it, reads that it was paid, when, and its receipt number', async () => {
    expect(await theRequestsToSpendTheyHaveAPartIn(prisma, { organizationId: ORG, userId: 'u-wanjiru' })).toBe(
      '- Aisha\'s request to spend KES 15,000 for a test phone for the app. It is for Equipment. No team is named on it.'
      + ' Aisha asked for it on 11 January. You approved it on 11 January. Tomas marked it paid on 11 January. The receipt or payment number given was 4471.',
    );
  });

  /* Changed 17 December 2026 (D-14-07): Ask is also given the request's category and team, as whole sentences. */
  it('Aisha, who asked for it, reads it as hers', async () => {
    expect(await theRequestsToSpendTheyHaveAPartIn(prisma, { organizationId: ORG, userId: 'u-aisha' })).toBe('- Your request to spend KES 15,000 for a test phone for the app. It is for Equipment. No team is named on it. You asked for it on 11 January. Wanjiru approved it on 11 January. Tomas marked it paid on 11 January. The receipt or payment number given was 4471.');
  });

  it('Tomas, who looks after finance, reads the approved request, as the suite lets him', async () => {
    expect(await theRequestsToSpendTheyHaveAPartIn(prisma, { organizationId: ORG, userId: 'u-tomas' })).toMatch(/^- Aisha's request to spend KES 15,000 .* You marked it paid on 11 January\./);
  });

  it('says paid, the day and the receipt once, with no status word from the database', async () => {
    const said = String(await theRequestsToSpendTheyHaveAPartIn(prisma, { organizationId: ORG, userId: 'u-wanjiru' }));
    expect(said.match(/4471/g)).toHaveLength(1);
    expect(said.match(/paid on 11 January/g)).toHaveLength(1);
    expect(said).not.toMatch(/\b(approved|waiting|declined)\.$|is approved\b|is waiting\b/);
  });

  /* D-14-11 (20-day run): a waiting supplier deposit was not read when finance held a statement against the requests. */
  it('Tomas, who looks after finance, also reads a request still waiting, so a statement is held against every request with money against it', async () => {
    extra.push({ id: 'sr-deposit', organizationId: ORG, userId: 'u-brian', amount: 450000, what: 'the supplier deposit', status: 'waiting', createdAt: new Date('2027-01-12T07:40:00Z') });
    try {
      expect(await theRequestsToSpendTheyHaveAPartIn(prisma, { organizationId: ORG, userId: 'u-tomas' })).toContain("- Brian's request to spend KES 450,000 for the supplier deposit.");
    } finally { extra.length = 0; }
  });

  it('Brian, who had no part in it, is given nothing about it', async () => {
    expect(await theRequestsToSpendTheyHaveAPartIn(prisma, { organizationId: ORG, userId: 'u-brian' })).toBeNull();
  });

  it('nothing is read where spending is not on', async () => {
    const off = { ...prisma, organizationSuite: { findUnique: async () => ({ isOn: false, answers: {} }) } };
    expect(await theRequestsToSpendTheyHaveAPartIn(off, { organizationId: ORG, userId: 'u-wanjiru' })).toBeNull();
  });
});
