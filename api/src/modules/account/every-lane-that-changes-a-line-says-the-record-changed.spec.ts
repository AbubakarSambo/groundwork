import { ConversationService } from '../conversation/conversation.service';
import { DocumentsService } from '../documents/documents.service';
import { theRecordChangedIsToldBy } from './the-record-changed';
import { GroundworkEvents } from '../../common/events';
import { checkACorrectionOnTheTeamsWork } from '../team-loop/their-corrections';

/* The claim probe, the reply and who a contact is are their own specs'; here only what the correction writes and says. */
jest.mock('../assistant/a-correction-is-checked-like-a-claim', () => ({ ...jest.requireActual('../assistant/a-correction-is-checked-like-a-claim'),
  checkTheCorrection: async () => ({ verdict: 'backed', found: '', promises: [{ id: 'commitment:m-kebs', nowIs: 'DROPPED' }], linesOff: [], items: [], lines: [], news: [], settled: [], received: [], numbers: [], notOnRecord: [] }) }));
jest.mock('../assistant/the-reply-to-a-correction', () => ({ ...jest.requireActual('../assistant/the-reply-to-a-correction'), theReplyToACorrection: async () => 'Done.' }));
jest.mock('../team-loop/what-their-reply-says', () => ({ ...jest.requireActual('../team-loop/what-their-reply-says'), thePersonBehind: async () => ({ externalId: 'x-achieng' }) }));

/**
 * EVERY LANE THAT CHANGES A LINE SAYS THE RECORD CHANGED (fix round 30, DA: D-02-R30-01, D-02-R30-02). The judgement, the risks and each
 * person's block are written again by the one follower of the record-changed event. A lane that changes a line and does not raise it leaves
 * them as they were until something else does. Two such lanes: a line somebody takes off their record, and the lines a file sent later backs.
 */
describe('a lane that changes a line raises the one record-changed event', () => {
  const emitAsync = jest.fn(async () => []);
  beforeAll(() => theRecordChangedIsToldBy({ emitAsync } as any));
  beforeEach(() => emitAsync.mockClear());

  it('a line somebody takes off their record', async () => {
    const svc: any = Object.create(ConversationService.prototype);
    svc.loadOwnedCheckIn = async () => ({ id: 'c1', participantId: 'p-wairimu', groundId: 'g-d2u2' });
    svc.prisma = { recordEntry: { findFirst: async () => ({ id: 'l1', disputedAt: null }), update: async () => ({ id: 'l1', disputedAt: new Date() }) } };
    await svc.disputeEntry('c1', 'l1', 'u-wairimu');
    expect(emitAsync).toHaveBeenCalledWith(GroundworkEvents.RECORD_CHANGED, expect.objectContaining({ groundId: 'g-d2u2' }));
  });

  it('a file that backs a line once it is read, and not a file that changed nothing', async () => {
    const svc: any = Object.create(DocumentsService.prototype);
    svc.logger = { warn: jest.fn() };
    svc.conversation = { anchorRecordToDocuments: async () => ({ backed: 1, of: 3, readsDifferently: 0 }) };
    await svc.anchorAfterUpload('p-achieng', 'g-d2u2');
    expect(emitAsync).toHaveBeenCalledWith(GroundworkEvents.RECORD_CHANGED, expect.objectContaining({ groundId: 'g-d2u2' }));
    emitAsync.mockClear();
    svc.conversation = { anchorRecordToDocuments: async () => ({ backed: 0, of: 3, readsDifferently: 0 }) };
    await svc.anchorAfterUpload('p-achieng', 'g-d2u2');
    expect(emitAsync).not.toHaveBeenCalled();
  });

  it('a correction on WhatsApp in the team loop that changes a promise, for the check-in the promise came from', async () => {
    const update = jest.fn(async () => ({}));
    const prisma: any = {
      commitment: {
        findMany: jest.fn(async ({ where }: any) => (where?.id ? [{ sourceGroundId: 'g-d2u2' }] : [{ id: 'm-kebs', text: 'Copy Rashid on the KEBS form', state: 'OPEN' }])),
        update,
      },
      principalMaterial: { findMany: jest.fn(async () => []) },
    };
    await checkACorrectionOnTheTeamsWork(prisma, { extract: jest.fn() }, null, { organizationId: 'o1', principalUserId: 'u-lead', contacts: [{ id: 'k1', name: 'Kevin Mutua' }], first: 'Kevin', message: 'I called that off on Friday.', now: new Date(), passOnWhenUnclear: true });
    expect(update).toHaveBeenCalledWith({ where: { id: 'm-kebs' }, data: { state: 'DROPPED' } });
    expect(emitAsync).toHaveBeenCalledWith(GroundworkEvents.RECORD_CHANGED, expect.objectContaining({ groundId: 'g-d2u2' }));
  });
});
