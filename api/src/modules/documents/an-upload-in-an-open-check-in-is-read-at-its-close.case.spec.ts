import { DocumentsService } from './documents.service';

/**
 * AN UPLOAD IS READ AGAINST THE LINES AT ONCE, OPEN CHECK-IN OR NOT (20-day run, retest 6, D-12-R6-01). From 2 November an upload in an
 * open check-in was left for its close, and Mercy's check-in never closed after she emailed the bank's letter, so her lines stayed "said"
 * while Ask read the letter as settling the account. The close still reads it; a line already backed is never backed twice.
 */
function aService(open: boolean) {
  const anchored: string[] = [];
  const s = Object.create(DocumentsService.prototype) as any;
  s.prisma = { checkIn: { findFirst: jest.fn(async () => (open ? { id: 'ci-open' } : null)) } };
  s.conversation = { anchorRecordToDocuments: jest.fn(async (p: string) => { anchored.push(p); }) };
  s.logger = { warn: () => {} };
  return { s, anchored };
}
const settle = () => new Promise((r) => setTimeout(r, 0));

describe('an upload', () => {
  it('while their check-in is open is read against their lines now, not left for a close that may never come', async () => {
    const { s, anchored } = aService(true);
    s.anchorAfterUpload('p-amani', 'g-1');
    await settle();
    expect(anchored).toEqual(['p-amani']);
  });

  it('with no check-in open is read against their lines now', async () => {
    const { s, anchored } = aService(false);
    s.anchorAfterUpload('p-amani', 'g-1');
    await settle();
    expect(anchored).toEqual(['p-amani']);
  });
});

/**
 * THE SAME LETTER SENT AGAIN IS READ AGAIN (20-day run, retest 7, D-12-R7-01). Mercy's bank letter was kept before an upload was read against
 * her lines; when she emailed it once more it was the copy already kept, the reply thanked her, and nothing was read, so her lines stayed
 * "said". The copy already kept is not stored twice, and it is read against her lines.
 */
describe('the same file sent again', () => {
  it('is the copy already kept, and is read against their lines', async () => {
    const { s, anchored } = aService(false);
    const kept = { id: 'doc-1', fileName: 'account-letter.txt', createdAt: new Date('2027-01-15T21:00:00Z'), content: 'Cooperative Bank. Account opened 13 January 2027.' };
    s.prisma.groundDocument = { findFirst: jest.fn(async () => kept), create: jest.fn() };
    s.refuseWhatCannotBeRead = () => undefined;
    s.assertParticipant = async () => ({ id: 'p-mercy', organizationId: null });
    s.extractContent = async () => kept.content;
    const out = await s.upload('g-s312', 'u-mercy', { originalname: 'account-letter.txt', mimetype: 'text/plain', buffer: Buffer.from(kept.content) } as any);
    await settle();
    expect(out).toMatchObject({ id: 'doc-1', alreadyHad: true });
    expect(s.prisma.groundDocument.create).not.toHaveBeenCalled();
    expect(anchored).toEqual(['p-mercy']);
  });
});
