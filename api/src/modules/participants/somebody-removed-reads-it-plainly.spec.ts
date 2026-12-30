import { refuseSomeoneHeldForASeat, REMOVED_FROM_THE_CHECK_IN, NOT_HELD_FOR_A_SEAT } from './held-for-a-seat';
import { AuthService } from '../auth/auth.service';
import { readFileSync } from 'fs';
import { join } from 'path';

/** Mary was removed on day 28 (end-to-end check of 17 November): she stayed on every reader, and her link said it "may have been cut short". */
describe('somebody who was removed from a check-in', () => {
  it('is refused with a sentence that says she was removed', async () => {
    const prisma: any = { groundParticipant: { findFirst: jest.fn(async () => ({ awaitingSeat: false, leftAt: new Date() })) } };
    await expect(refuseSomeoneHeldForASeat(prisma, 'g', 'u')).rejects.toThrow(REMOVED_FROM_THE_CHECK_IN);
    expect(REMOVED_FROM_THE_CHECK_IN).toBe('You were removed from this check-in, so you can no longer open it. If that is a mistake, ask the person who runs it.');
  });
  it('reads nothing of an organisation they do not belong to, even where they set the check-in up, and a guest added to it still reads it', async () => {
    const inIt = (membership: any): any => ({
      groundParticipant: { findFirst: jest.fn(async () => ({ awaitingSeat: false, leftAt: null, ground: { initiatorId: 'u-lead', createdByUserId: 'u' } })) },
      ground: { findUnique: jest.fn(async () => ({ organizationId: 'org' })) },
      organizationMembership: { findUnique: jest.fn(async () => membership) },
    });
    await expect(refuseSomeoneHeldForASeat(inIt(null), 'g', 'u')).rejects.toThrow('That check-in could not be found, so go back to your check-ins and open it from the list.');
    await expect(refuseSomeoneHeldForASeat(inIt({ id: 'm', role: 'GUEST', heldForASeat: false }), 'g', 'u')).resolves.toBeUndefined();
  });
  it('is read as having left by the one filter every sweep spreads', () => {
    expect(NOT_HELD_FOR_A_SEAT.leftAt).toBeNull();
  });
  it('reads, on her sign-in link, that she was removed, not that it was cut short', async () => {
    const prisma: any = { emailVerificationToken: { findUnique: jest.fn(async () => ({ type: 'EMAIL_VERIFICATION', usedAt: null, expiresAt: new Date(Date.now() + 1e6), user: { deletedAt: new Date() } })) } };
    const service: any = Object.create(AuthService.prototype);
    service.prisma = prisma;
    await expect(service.consumeToken('t', 'EMAIL_VERIFICATION', { allowExpiredMessage: 'x' })).rejects.toThrow('You were removed from this check-in, so this link no longer opens it. If that is a mistake, ask the person who runs it.');
  });
});

describe('every reader of who is on the team leaves out who has left, where it loads them', () => {
  const read = (f: string) => readFileSync(join(__dirname, '..', f), 'utf8');
  it('the board, the lists Today reads and the report all ask for people who have not left', () => {
    /* Since Batch S (e35c4cbdb) the board reads everyone, so a report's letters keep meaning the same person, and takes whoever has left out at once. */
    expect(read('board/board.service.ts')).toContain('(ground as any).participants = (ground.participants ?? []).filter((p: any) => !p.leftAt);');
    expect(read('grounds/grounds.service.ts').match(/participants: \{ where: \{ leftAt: null \}, select/g)!.length).toBeGreaterThanOrEqual(4);
    const reports = read('reports/reports.service.ts');
    /* Changed (round 8, R7-13, 8396d4f90): the report and its catch-up read the record through one filter, theLinesAReportReads. */
    expect(reports).toContain('where: theLinesAReportReads(groundId)');
    expect(read('reports/a-report-is-rebuilt-when-something-new-comes-in.ts')).toContain('({ participant: { groundId, leftAt: null } })');
    expect(reports).toContain('!p.managingOnly && !p.leftAt');
    expect(reports).toContain('&& !(p as any).leftAt');
  });
});
