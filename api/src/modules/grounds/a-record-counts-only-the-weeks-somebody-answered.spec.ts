import { GroundsService } from './grounds.service';

/**
 * A PERSON'S OWN RECORD COUNTS THE WEEKS THEY ANSWERED. A week the clock closed with nothing said was counted too, so somebody who answered once and
 * missed three weeks read "Multiple check-ins cross-referenced. Your record carries strong evidential weight."
 */
const answered = { sessionNumber: 1, status: 'COMPLETED', completedAt: new Date('2027-10-05T08:00:00Z'), closedReason: null, turns: [{ id: 't-1' }] };
const missed = (sessionNumber: number) => ({ sessionNumber, status: 'COMPLETED', completedAt: new Date('2027-10-12T08:00:00Z'), closedReason: 'auto_closed', turns: [] });
const theRecordOf = (checkIns: any[]) => {
  const svc: any = Object.create(GroundsService.prototype);
  svc.prisma = {
    groundParticipant: { findFirst: async () => ({ id: 'p-amani', specificityHistory: [0.4], patternDetections: [], ground: { participants: [], initiatorId: 'u-rafiki', cadence: 'WEEKLY' }, checkIns }) },
    commitment: { findMany: async () => [] }, groundCommitment: { findMany: async () => [] },
    ground: { findUnique: async () => null, findFirst: async () => null },
  };
  return svc.getMyRecord('g-1', 'u-amani');
};

describe('a person\'s own record', () => {
  it('one week answered and three missed is a record just beginning', async () => {
    expect((await theRecordOf([answered, missed(2), missed(3), missed(4)])).confidence).toMatchObject({ score: 1, label: 'Early' });
  });

  it('nothing is said about somebody who has answered nothing yet', async () => {
    expect(await theRecordOf([missed(1), missed(2)])).toMatchObject({ insightsLocked: true, confidence: null });
  });
});
