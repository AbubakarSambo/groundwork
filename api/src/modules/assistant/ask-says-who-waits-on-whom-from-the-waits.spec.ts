import { theRecordTheyMayRead } from './a-question-is-answered-from-the-documents';

/**
 * WHO WAITS ON THE LEAD IS THE WAITS' OWN, NEVER REBUILT FROM LINES (retest 22, D-02-R22-04). Asked "who is waiting on me", Ask told Achieng that
 * Hamid Qureshi waited on her for the second check on the east row reefer plugs (wait 0b80bb2a, ended on 17 January) and that Otieno Barasa
 * waited for the electrician's phone number (wait 0ba4e334, ended in Ask itself at 01:49), from lines such as Hamid's "I asked Achieng for
 * that". The record Ask reads now says each wait still open by its own state, who waits on whom for what, and nothing else as waiting.
 * Test data only.
 */
const NOW = new Date('2027-01-19T09:00:00+03:00');
const people = [
  { id: 'p-achieng', groundId: 'g', userId: 'u-achieng', email: 'a@t.test', nameGiven: null },
  { id: 'p-hamid', groundId: 'g', userId: 'u-hamid', email: 'h@t.test', nameGiven: null },
  { id: 'p-otieno', groundId: 'g', userId: 'u-otieno', email: 'o@t.test', nameGiven: null },
  { id: 'p-kevin', groundId: 'g', userId: 'u-kevin', email: 'k@t.test', nameGiven: null },
];
const users = [
  { id: 'u-achieng', firstName: 'Achieng', lastName: 'Oduya' },
  { id: 'u-hamid', firstName: 'Hamid', lastName: 'Qureshi' },
  { id: 'u-otieno', firstName: 'Otieno', lastName: 'Barasa' },
  { id: 'u-kevin', firstName: 'Kevin', lastName: 'Mutua' },
];
const wait = (id: string, from: string, what: string, status: string, clearedAt: Date | null) => ({
  id, groundId: 'g', what, status, fromParticipantId: from, onParticipantId: 'p-achieng', onLabel: null,
  waitingSince: null, createdAt: new Date('2027-01-12T08:00:00Z'), clearedAt, workItem: null,
});
const waits = [
  wait('0b80bb2a', 'p-hamid', 'the second check on the east row reefer plugs', 'CLEARED', new Date('2027-01-17T00:17:04Z')),
  wait('0ba4e334', 'p-otieno', "the electrician's phone number", 'CLEARED', new Date('2027-01-19T01:49:40Z')),
  wait('6019b767', 'p-kevin', 'a signed KEBS renewal form and booking', 'WAITING', null),
];
function aPrisma(): any {
  return {
    organization: { findUnique: jest.fn(async () => ({ personJudgementsOn: true })) },
    ground: { findMany: jest.fn(async () => [{ id: 'g', label: 'D2U2 Kitengela yard', initiatorId: 'u-achieng', status: 'ACTIVE' }]) },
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

describe('Achieng asks Ask who is waiting on her', () => {
  it('the record Ask reads names only the waits still open, from the waits themselves', async () => {
    const docs = await theRecordTheyMayRead(aPrisma(), { organizationId: 'o', userId: 'u-achieng', question: 'Who is waiting on me?' }, NOW);
    const all = docs.map((d) => d.content).join('\n');
    const lines = all.split('\n');
    const at = lines.findIndex((l) => l.startsWith('WHO IS WAITING ON WHOM IN THIS CHECK-IN NOW'));
    const block = lines.slice(at, at + 2).join('\n');
    console.log(`WHAT ASK READS\n${lines.find((l) => l.startsWith('WHO IS WAITING ON SOMEBODY'))}\n${block}`);
    /* Said by the one renderer, with its id and since when (one-source plan, step 4, part 5). */
    expect(block).toMatch(/- \[[^\]]+\] Kevin Mutua is waiting on you for a signed KEBS renewal form and booking\. Kevin Mutua said so on Tuesday 12 January\./);
    expect(all).not.toMatch(/Hamid Qureshi is waiting|Otieno Barasa is waiting/);
    expect(lines.find((l) => l.startsWith('WHO IS WAITING ON SOMEBODY'))).toContain('1 (Kevin Mutua)');
  });

  /* Changed with fix plan 24, DD4 (Hafsah, 22 December, D-12-R24-01): who waits on whom is built for everybody in the check-in, as its board
     shows it to them, so a person in it is given it too. It was "a person in the check-in is not given it". */
  it('a person in the check-in is given it too', async () => {
    const docs = await theRecordTheyMayRead(aPrisma(), { organizationId: 'o', userId: 'u-kevin', question: 'Who is waiting on me?' }, NOW);
    expect(docs.map((d) => d.content).join('\n')).toContain('WHO IS WAITING ON WHOM IN THIS CHECK-IN NOW');
  });
});
