import { AssistantService } from './assistant.service';

/*
 * NEW DAYS FOR LEAVE KEEP WHAT THE REPLY DOES NOT MENTION (fix round 25, cause I: D-13-R25-01). Daniel asked for leave on 13 and 14 May with
 * Brian covering, then moved it to the 14th to the 17th before his yes. The say-back was let go and the new days read alone, so Brian was
 * dropped and Clare's question about cover had nothing to read. The new days are said back with the type and the cover he gave.
 */
function aService(draft: any) {
  const svc: any = Object.create(AssistantService.prototype);
  const updates: any[] = [];
  Object.assign(svc, {
    prisma: { assistantProposal: { update: jest.fn(async (a: any) => { updates.push(a); return a; }) } },
    logger: { warn: jest.fn(), log: jest.fn() },
  });
  svc.theSignInOf = jest.fn(async () => ({ linkedUserId: 'u-daniel' }));
  svc.theDraftOf = jest.fn(async () => draft);
  svc.proposeLeave = jest.fn(async () => ({ lane: 'ask_for_leave', blocks: [] }));
  return { svc, updates };
}
const parked = { id: 'pp-1', kind: 'leave_request', summary: 'You asked for annual leave ...', payload: { startsOn: '2027-05-13', endsOn: '2027-05-14', kind: 'annual', standIn: { userId: 'u-brian', name: 'Brian Mugisha' } } };

describe('new days for leave, said in the reply to its say-back', () => {
  it('are said back with the cover and the type he gave before, and the old say-back is let go', async () => {
    const { svc, updates } = aService({ startsOn: '2027-05-14', endsOn: '2027-05-17' });
    await svc.resolveParked('org', 'p-daniel', 'daniel', parked, 'Sorry, make it Friday 14 to Monday 17 May instead.', { userId: 'u-daniel' });
    expect(svc.proposeLeave).toHaveBeenCalledWith('org', 'daniel', 'u-daniel', { startsOn: '2027-05-14', endsOn: '2027-05-17' }, expect.any(String), expect.objectContaining({ kind: 'annual', standIn: 'Brian Mugisha' }));
    expect(updates[0]).toMatchObject({ where: { id: 'pp-1' }, data: { state: 'DROPPED' } });
  });

  it('take somebody else to cover when the reply names them', async () => {
    const { svc } = aService({ startsOn: '2027-05-14', endsOn: '2027-05-17', standIn: 'Clare' });
    await svc.resolveParked('org', 'p-daniel', 'daniel', parked, 'Make it 14 to 17 May, and Clare will cover.', { userId: 'u-daniel' });
    expect(svc.proposeLeave.mock.calls[0][5]).toMatchObject({ standIn: 'Clare', kind: 'annual' });
  });
});
