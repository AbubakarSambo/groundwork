import { theRecordTheyMayRead } from './a-question-is-answered-from-the-documents';
import { aReadIsUnderWay, whenTheDocumentsBeingReadAreDone } from '../conversation/the-read-is-owed';

/*
 * Halden RECORDING 10 (F2 and F3): Hajiya Fatima's snapshot said "bills-we-follow.pdf from Ngozi Eze is being read now", though the list was
 * read on 4 January, three days before. Ask told the model who was still being read from a check-in's stored flags (a write still owed),
 * which outlived the read. It is now told only what the account holds as said and not read yet, and a file whose read is under way now.
 */
function aBed() {
  const anyTable = () => ({ findMany: jest.fn(async () => []), findFirst: jest.fn(async () => null), findUnique: jest.fn(async () => null), count: jest.fn(async () => 0) });
  const participants = [
    { id: 'p-fatima', userId: 'u-fatima', nameGiven: 'Fatima', email: 'f@x.test', leftAt: null, user: { firstName: 'Fatima' } },
    { id: 'p-ngozi', userId: 'u-ngozi', nameGiven: 'Ngozi Eze', email: 'n@x.test', leftAt: null, user: { firstName: 'Ngozi' } },
  ];
  const ground = { id: 'g-na', organizationId: 'org', label: 'National Assembly', status: 'ACTIVE', initiatorId: 'u-fatima', createdByUserId: 'u-fatima', createdAt: new Date('2027-01-01'), participants };
  const tables: Record<string, any> = {
    ground: { ...anyTable(), findMany: jest.fn(async () => [ground]), findUnique: jest.fn(async () => ground) },
    groundParticipant: { ...anyTable(), findMany: jest.fn(async ({ where }: any) => participants.filter((p) => !where?.userId || p.userId === where.userId)) },
    organizationMembership: { ...anyTable(), findUnique: jest.fn(async () => ({ role: 'MEMBER' })) },
    /* Ngozi's check-in still carries a write owed from the read of 4 January. */
    checkIn: { ...anyTable(), findMany: jest.fn(async () => [{ id: 'c-ngozi', participantId: 'p-ngozi', writesOwed: [{ step: 'the record' }], sessionReport: null, status: 'COMPLETED', completedAt: new Date('2027-01-04'), turns: [], participant: { nameGiven: 'Ngozi Eze', user: { firstName: 'Ngozi' } } }]) },
  };
  return new Proxy(tables, { get: (t, k: string) => (k in t ? t[k] : typeof k === 'string' && !k.startsWith('$') && k !== 'then' ? (t[k] = anyTable()) : undefined) });
}

const now = new Date('2027-01-07T09:00:00Z');
const fatimaReads = async () => (await theRecordTheyMayRead(aBed(), { organizationId: 'org', userId: 'u-fatima' }, now)).map((d) => d.content).join('\n');

describe('a file read days ago is not said to be being read', () => {
  it('Fatima is not told Ngozi\'s list is being read, three days after it was', async () => {
    const read = await fatimaReads();
    expect(read).not.toContain('STILL BEING READ');
    expect(read).not.toMatch(/bills-we-follow\.pdf, which is still being read/);
  });

  it('while the list is being read now, she is told so, by its name', async () => {
    const done = aReadIsUnderWay({ groundId: 'g-na', participantId: 'p-ngozi', document: 'bills-we-follow.pdf' });
    try {
      expect(await fatimaReads()).toContain('- Ngozi, in National Assembly, who sent bills-we-follow.pdf, which is still being read against what they said');
    } finally { done(); }
  });

  /* Recording 13, F5.E5 and F5.E6: Tunde's ministry-letter-forwarded.pdf was read at 07:18, and Fatima was still told at 07:22 that it "is being
     read now", beside a description of it, because his lines were still being read against it. */
  it('once what a file holds is read, its name is not said as being read while its sender\'s lines are read against it, and the risk writer still waits', async () => {
    const against = aReadIsUnderWay({ groundId: 'g-na', participantId: 'p-ngozi', against: 'bills-we-follow.pdf' });
    try {
      const read = await fatimaReads();
      expect(read).toContain('- Ngozi, in National Assembly');
      expect(read).not.toMatch(/bills-we-follow\.pdf/);
      let waited = false;
      const waiting = whenTheDocumentsBeingReadAreDone('g-na').then(() => { waited = true; });
      await Promise.resolve();
      expect(waited).toBe(false);
      against();
      await waiting;
      expect(waited).toBe(true);
    } finally { against(); }
  });
});
