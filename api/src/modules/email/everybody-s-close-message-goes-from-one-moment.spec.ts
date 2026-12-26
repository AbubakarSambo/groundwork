/**
 * EVERYBODY'S CLOSE MESSAGE GOES FROM ONE MOMENT (recording 18, F2.6).
 *
 * National Assembly check-in 2 closed on the night of Tuesday 5 January. Each person's close message waited, in turn, for the risk write
 * under way on the check-in, at most the longest a model call may take, and that write never ended: Ngozi's went that night, and Hajiya
 * Fatima's WhatsApp a day after her email. The wait is the check-in's, so it is waited for once, before anybody's message is written.
 */
const order: string[] = [];
jest.mock('../reports/how-many-have-answered', () => ({ howManyHaveAnswered: async () => null }));
jest.mock('../board/the-risk-writer', () => ({
  ...jest.requireActual('../board/the-risk-writer'),
  whenTheRiskWriteUnderWayIsDone: async () => { order.push('waited'); },
  theRisksAsThisReaderReadsThem: async () => [],
}));
import { RoundDigestService } from './round-digest.service';

it('waits for the write under way once, then sends Ngozi\'s and Hajiya Fatima\'s', async () => {
  const people = [
    { id: 'gp-fatima', userId: 'u-fatima', email: 'fatima@halden.test', partyType: 'INITIATOR', managingOnly: true, createdAt: new Date() },
    { id: 'gp-ngozi', userId: 'u-ngozi', email: 'assembly@halden.test', partyType: 'PARTICIPANT', managingOnly: false, createdAt: new Date() },
  ];
  const tables: any = {
    ground: { findUnique: async () => ({ organizationId: 'org-halden', label: 'National Assembly', initiatorId: 'u-fatima', scenario: null, peersVisibleToEachOther: false, overWhatsApp: false, participants: people }) },
    person: { findFirst: async ({ where }: any) => ({ externalId: `x-${where.email}`, timezone: 'Africa/Lagos' }) },
  };
  const prisma: any = new Proxy(tables, { get: (t, m: string) => t[m] ?? new Proxy({}, { get: (_x, k: string) => async () => (k === 'findMany' ? [] : k === 'count' ? 0 : k === 'create' ? { roundDigest: true } : null) }) });
  const email: any = { sendRoundDigest: async (to: string) => { order.push(`sent to ${to}`); } };
  await new RoundDigestService(prisma, email, { get: () => 'http://localhost:5380' } as any).onRoundCompleted({ groundId: 'g-assembly', sessionNumber: 2, participantCount: 1, accountsGiven: 1 } as any);
  expect(order).toEqual(['waited', 'sent to fatima@halden.test', 'sent to assembly@halden.test']);
});
