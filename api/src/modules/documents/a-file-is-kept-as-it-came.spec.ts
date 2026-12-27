import { DocumentsService } from './documents.service';
import { keepTheFile, theFileAsItCame } from './a-file-as-it-came';
import { AForwardFromATeamMemberService } from '../public-api/a-forward-from-a-team-member.service';

/**
 * A FILE IS KEPT AS IT CAME, ONCE (channels month, run 9, R9-31). Zawadi asked for the spending sheet she emailed on 22 January and read "I kept
 * what it says, but not the file itself, so I cannot send it back". Only the words of a file were kept. Now every door keeps the bytes in one
 * store, once for each organisation and hash: the app and WhatsApp through DocumentsService.upload, and email as each file is fetched.
 */
function theStore() {
  const rows: any[] = [];
  const keptFile = {
    upsert: jest.fn(async ({ where, create }: any) => {
      const k = where.organizationId_hash;
      const had = rows.find((r) => r.organizationId === k.organizationId && r.hash === k.hash);
      if (had) return { id: had.id };
      const r = { id: `kf-${rows.length + 1}`, ...create }; rows.push(r); return { id: r.id };
    }),
    findUnique: jest.fn(async ({ where }: any) => rows.find((r) => r.id === where.id) ?? null),
  };
  return { rows, keptFile };
}

const SHEET = Buffer.from('date,item,amount\n2027-01-22,fuel,12000\n');

describe('a file is kept as it came, once (R9-31)', () => {
  it('the same bytes sent twice in one organisation are one kept file; another organisation keeps its own', async () => {
    const { rows, keptFile } = theStore();
    const prisma = { keptFile };
    const a = await keepTheFile(prisma, 'org-kijani', SHEET, 'text/csv', SHEET.toString());
    const b = await keepTheFile(prisma, 'org-kijani', Buffer.from(SHEET), 'text/csv', SHEET.toString());
    const c = await keepTheFile(prisma, 'org-other', SHEET, 'text/csv', SHEET.toString());
    expect(a).toBe(b);
    expect(c).not.toBe(a);
    expect(rows).toHaveLength(2);
    expect((await theFileAsItCame(prisma, a))!.equals(SHEET)).toBe(true);
  });

  it('a file uploaded in a check-in, in the app or on WhatsApp, keeps its bytes and points to them', async () => {
    const { rows, keptFile } = theStore();
    const created: any[] = [];
    const prisma: any = {
      keptFile,
      ground: { findUnique: jest.fn(async () => ({ id: 'g-spend', organizationId: 'org-kijani' })) },
      groundParticipant: { findFirst: jest.fn(async () => ({ id: 'p-zawadi', groundId: 'g-spend', userId: 'u-zawadi' })) },
      groundDocument: {
        findFirst: jest.fn(async () => null),
        create: jest.fn(async (args: any) => { created.push(args.data); return { id: `doc-${created.length}`, ...args.data }; }),
        findUnique: jest.fn(async () => null), findMany: jest.fn(async () => []), update: jest.fn(async () => ({})),
      },
    };
    const config: any = { get: jest.fn(() => false) };
    const svc = new DocumentsService(prisma, { extract: jest.fn(async () => null) } as any, config, { anchorRecordToDocuments: async () => ({ backed: 0, of: 0 }) } as any, { fromADocument: async () => ({ wrote: 0 }) } as any);
    const file: any = { buffer: SHEET, originalname: 'kijani-spend-22-jan.csv', mimetype: 'text/csv', size: SHEET.length };
    await svc.upload('g-spend', 'u-zawadi', file, false, undefined, { sharedWithTheCheckIn: true }).catch(() => undefined);
    expect(rows).toHaveLength(1);
    expect(created[0].keptFileId).toBe(rows[0].id);
    expect(rows[0].bytes.equals(SHEET)).toBe(true);
  });

  it('a file whose words held an account or card number is never kept, since its bytes cannot have them taken out', async () => {
    const { rows, keptFile } = theStore();
    const created: any[] = [];
    const prisma: any = {
      keptFile,
      ground: { findUnique: jest.fn(async () => ({ id: 'g-spend', organizationId: 'org-kijani' })) },
      groundParticipant: { findFirst: jest.fn(async () => ({ id: 'p-zawadi', groundId: 'g-spend', userId: 'u-zawadi' })) },
      groundDocument: {
        findFirst: jest.fn(async () => null),
        create: jest.fn(async (args: any) => { created.push(args.data); return { id: 'doc-1', ...args.data }; }),
        findUnique: jest.fn(async () => null), findMany: jest.fn(async () => []), update: jest.fn(async () => ({})),
      },
    };
    const svc = new DocumentsService(prisma, { extract: jest.fn(async () => null) } as any, { get: jest.fn(() => false) } as any, { anchorRecordToDocuments: async () => ({ backed: 0, of: 0 }) } as any, { fromADocument: async () => ({ wrote: 0 }) } as any);
    const text = Buffer.from('Pay the borehole contractor at Equity Bank, account number 0123456789.\n');
    await svc.upload('g-spend', 'u-zawadi', { buffer: text, originalname: 'pay-the-contractor.txt', mimetype: 'text/plain', size: text.length } as any).catch(() => undefined);
    expect(rows).toHaveLength(0);
    expect(created[0].keptFileId).toBeUndefined();
  });

  it('a file emailed in is not kept as it is fetched, before its words are read', async () => {
    const { rows, keptFile } = theStore();
    const svc: any = Object.create(AForwardFromATeamMemberService.prototype);
    svc.prisma = { keptFile };
    svc.client = { attachment: jest.fn(async () => SHEET) };
    const mail: any = { providerId: 'em-1', attachments: [{ id: 'a1', fileName: 'kijani-spend-22-jan.csv', mimeType: 'text/csv', size: null }], allAttachments: [] };
    await svc.fetchTheFiles(mail);
    expect(rows).toHaveLength(0);
  });
});
