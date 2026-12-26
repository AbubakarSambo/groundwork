import { theRecordTheyMayRead } from './a-question-is-answered-from-the-documents';

/**
 * ASK'S OLDEST WAIT IS THE BOARD'S OLDEST WAIT (retest 19, D-08-R17-01). Asked what had waited longest on R9-08, Ask picked Kamau's dhow prices
 * "asked on Tuesday 12 January" from the words of a line, while the board's oldest was the brochure pages, waiting since 15 January (the
 * day the record keeps, whenAWaitBegan). Ask now reads the oldest wait from the board's own reading (whatIsInTheWay). Test data only.
 */
const NOW = new Date('2027-01-19T09:00:00+03:00');
const people = [
  { id: 'p-amani', groundId: 'g', userId: 'u-amani', email: 'amani@t.test', nameGiven: null },
  { id: 'p-kamau', groundId: 'g', userId: 'u-kamau', email: 'kamau@t.test', nameGiven: null },
  { id: 'p-mwanaisha', groundId: 'g', userId: 'u-mwanaisha', email: 'mwanaisha@t.test', nameGiven: null },
];
const users = [
  { id: 'u-amani', firstName: 'Amani', lastName: 'Odhiambo' },
  { id: 'u-kamau', firstName: 'Kamau', lastName: 'Njoroge' },
  { id: 'u-mwanaisha', firstName: 'Mwanaisha', lastName: 'Ali' },
];
const waits = [
  { id: 'w1', groundId: 'g', what: 'the guesthouse owner to send the dhow trip prices', status: 'BLOCKING', fromParticipantId: 'p-kamau', onParticipantId: 'p-amani', onLabel: null, waitingSince: new Date('2027-01-16'), createdAt: new Date('2027-01-16T08:51:00Z'), clearedAt: null },
  { id: 'w2', groundId: 'g', what: 'the next batch of the remaining twelve brochure pages', status: 'BLOCKING', fromParticipantId: 'p-mwanaisha', onParticipantId: 'p-kamau', onLabel: null, waitingSince: new Date('2027-01-15'), createdAt: new Date('2027-01-18T09:29:00Z'), clearedAt: null },
];
function aPrisma(): any {
  return {
    organization: { findUnique: jest.fn(async () => ({ personJudgementsOn: true })) },
    ground: { findMany: jest.fn(async () => [{ id: 'g', label: 'R9-08', initiatorId: 'u-amani', status: 'ACTIVE' }]) },
    groundParticipant: { findMany: jest.fn(async ({ where }: any) => people.filter((p) => !where.userId || p.userId === where.userId).map((p) => ({ ...p }))) },
    user: { findMany: jest.fn(async ({ where }: any) => users.filter((u) => where.id.in.includes(u.id))) },
    personRecord: { findUnique: jest.fn(async () => null) },
    groundDependency: { findMany: jest.fn(async () => waits) },
    checkIn: { findMany: jest.fn(async () => []) },
    workItem: { findMany: jest.fn(async () => []) },
    itemEvidence: { findMany: jest.fn(async () => []) },
    groundDocument: { findMany: jest.fn(async () => []) },
  };
}

describe('Amani asks what has waited longest on R9-08', () => {
  it('Ask reads the board\'s oldest wait and the day it began', async () => {
    const docs = await theRecordTheyMayRead(aPrisma(), { organizationId: 'o', userId: 'u-amani', question: 'What has been waiting longest?' }, NOW);
    const all = docs.map((d) => d.content).join('\n');
    const line = all.split('\n').find((l) => l.startsWith('WHAT HAS BEEN WAITING LONGEST'));
    console.log(`WHAT ASK READS\n${line}`);
    expect(line).toContain('the next batch of the remaining twelve brochure pages, waiting since');
    expect(line).toContain('15 January');
    expect(line).not.toContain('dhow');
  });

  /* CHANGED 23 December 2026 (retest 24, D-12-R24-01): this pinned "a participant is not given it". Hafsah's answer of 22 December lets a
     person waiting be named to the others in the same check-in, so Kamau, who is in R9-08, reads its waits as its board says them; somebody
     who is not in it still reads nothing of them. */
  it('a participant in it is given the same oldest wait, and somebody outside it is not', async () => {
    const docs = await theRecordTheyMayRead(aPrisma(), { organizationId: 'o', userId: 'u-kamau', question: 'What has been waiting longest?' }, NOW);
    const line = docs.map((d) => d.content).join('\n').split('\n').find((l) => l.startsWith('WHAT HAS BEEN WAITING LONGEST'));
    expect(line).toContain('the next batch of the remaining twelve brochure pages, waiting since 15 January');
    const outside = await theRecordTheyMayRead(aPrisma(), { organizationId: 'o', userId: 'u-george', question: 'What has been waiting longest?' }, NOW);
    expect(outside.map((d) => d.content).join('\n')).not.toMatch(/WHAT HAS BEEN WAITING LONGEST|brochure|dhow/);
  });
});
