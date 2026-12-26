import { refuseSomeoneHeldForASeat, REMOVED_FROM_THE_CHECK_IN } from './held-for-a-seat';

/**
 * THE OLD LEAD STILL OPENS A CHECK-IN HANDED OVER (the 20 December demo run, F1.4). Handing a check-in over ends the old lead's place and keeps
 * it reporting to him (createdByUserId); his ended place was read as a removal, so Abubakar got "You cannot open this check-in".
 */
describe('a place that ended', () => {
  const withRow = (row: any) => ({ groundParticipant: { findFirst: jest.fn(async () => row) }, organizationMembership: { findFirst: jest.fn(async () => null) }, ground: { findUnique: jest.fn(async () => ({ organizationId: 'o' })) } });
  it('does not refuse the person the check-in reports to', async () => {
    await expect(refuseSomeoneHeldForASeat(withRow({ awaitingSeat: false, leftAt: new Date(), ground: { initiatorId: 'fatima', createdByUserId: 'abubakar' } }), 'g', 'abubakar')).resolves.toBeUndefined();
  });
  it('still refuses somebody who was taken off it', async () => {
    await expect(refuseSomeoneHeldForASeat(withRow({ awaitingSeat: false, leftAt: new Date(), ground: { initiatorId: 'fatima', createdByUserId: 'abubakar' } }), 'g', 'mary')).rejects.toThrow(REMOVED_FROM_THE_CHECK_IN);
  });
});
