import { theRecordTheyMayRead } from './a-question-is-answered-from-the-documents';

/**
 * WHOEVER RUNS A CHECK-IN READS, IN ASK, THE PEOPLE STILL IN IT (the 20 December demo run, F2.8). The admin who set up "National Assembly"
 * described the bills while setting it up, and handed it to the lead; his place on it ended then. Ask, like the report on request, read every
 * participant row ever, so his set-up words were read as lines of the work, with his name. It now reads who is in it as the check-in's own
 * report does (theLinesAReportReads). The participant query is run against the rows by its own where clause, and the facts through the real reader.
 */
const NOW = new Date('2027-01-07T08:00:00Z');
const GROUND = { id: 'g-assembly', label: 'National Assembly', status: 'ACTIVE', initiatorId: 'u-lead', createdByUserId: 'u-admin', createdAt: new Date('2027-01-04T09:17:00Z'), startsAt: null, endsAt: null, timelineDays: null, runsUntilEnded: true, cadence: 'WEEKLY', chaseAfterDays: [1], chasingStopped: false, tellTheLead: true, cadenceAnchorDay: 1, whoSeesTargets: 'EVERYBODY' };
const PEOPLE = [
  { id: 'p-lead', userId: 'u-lead', leftAt: null, first: 'Fatima', last: 'Bello' },
  { id: 'p-ngozi', userId: 'u-ngozi', leftAt: null, first: 'Ngozi', last: 'Eze' },
  { id: 'p-admin', userId: 'u-admin', leftAt: new Date('2027-01-04T09:19:00Z'), first: 'Abubakar', last: 'Setup' },
];
const anAssessment = (participantId: string, who: string, on: string, words: string) => ({
  kind: 'assessment', version: 1,
  about: { checkInId: `c-${participantId}`, groundId: 'g-assembly', participantId, who, isTheLead: false, sessionNumber: 1, endedAt: on },
  messages: [{ n: 1, turnId: 't1', where: 'check-in', at: on }],
  workUpdates: [{ id: 'w.0', words, from: [1], whoMaySee: 'the people in this check-in', saidWordForWord: true }],
});
const CHECK_INS = [
  { participantId: 'p-admin', sessionReport: anAssessment('p-admin', 'Abubakar Setup', '2027-01-04T09:17:00Z', 'The sugar bill is at the public hearing stage; the office will attend and send a memo.') },
  { participantId: 'p-ngozi', sessionReport: anAssessment('p-ngozi', 'Ngozi Eze', '2027-01-05T09:00:00Z', 'I am drafting the memo for the sugar bill hearing.') },
];

function aBed(): any {
  return {
    organization: { findUnique: jest.fn(async () => ({ personJudgementsOn: true })) },
    ground: {
      findMany: jest.fn(async ({ where }: any) => (where?.NOT || !where?.OR ? [] : where.OR.some((c: any) => c.initiatorId === GROUND.initiatorId) ? [GROUND] : [])),
      findUnique: jest.fn(async () => ({ whoSeesTargets: 'EVERYBODY' })),
    },
    groundParticipant: {
      findMany: jest.fn(async ({ where }: any) => PEOPLE
        .filter((p) => (!where.userId || p.userId === where.userId) && (!('leftAt' in where) || p.leftAt === where.leftAt))
        .map((p) => ({ id: p.id, userId: p.userId, email: null, nameGiven: null, user: { firstName: p.first, lastName: p.last } }))),
    },
    user: { findMany: jest.fn(async () => PEOPLE.map((u) => ({ id: u.userId, firstName: u.first, lastName: u.last }))) },
    checkIn: {
      findMany: jest.fn(async ({ where, select }: any) => {
        if (!select?.sessionReport) return [];
        const only: string[] | undefined = where?.participantId?.in;
        return CHECK_INS.filter((c) => !only || only.includes(c.participantId)).map((c) => ({ sessionReport: c.sessionReport }));
      }),
    },
    workItem: { findMany: jest.fn(async () => []) },
    itemEvidence: { findMany: jest.fn(async () => []) },
    groundDocument: { findMany: jest.fn(async () => []) },
  };
}

describe('Ask reads the people still in a check-in (the 20 December demo run, F2.8)', () => {
  it('Fatima, who runs it, reads what Ngozi said, and nothing of the admin who handed it to her', async () => {
    const docs = await theRecordTheyMayRead(aBed(), { organizationId: 'o', userId: 'u-lead' }, NOW);
    const said = docs.filter((d) => d.fileName === 'the record of National Assembly').map((d) => d.content).join('\n');
    expect(said).toContain('I am drafting the memo for the sugar bill hearing.');
    expect(said).not.toContain('Abubakar');
    expect(said).not.toContain('the office will attend and send a memo');
  });
});
