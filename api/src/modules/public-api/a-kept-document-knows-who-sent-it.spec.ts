import * as fs from 'fs';
import * as path from 'path';
import { AForwardFromATeamMemberService } from './a-forward-from-a-team-member.service';
import { keepAsHistory, buildTheHistoryFile, aHistoryKeyFor } from '../memory/the-organisations-history';
import { theSectionsFor, type TheReader } from '../memory/who-reads-memory';

/**
 * R9-20, the second half (channels month, run 9). Zawadi emailed the Mwembe Motors receipt for KES 84,000, and Halima her billing sheet, with
 * no check-in to hold them. Both were kept as Tumaini's history with nobody as sender, so the rule that the sender reads their own document
 * could never apply: Zawadi could not read her own receipt in Ask. The sender is now one fact kept with the document, on the email path as on
 * WhatsApp, and rows kept before are given it from the mail record.
 */
const ZAWADI: TheReader = { userId: 'u-zawadi', organizationId: 'org-tumaini', isAdmin: false, runs: new Set(), takesPartIn: new Map() };
const RECEIPT = (addedByUserId: string | null) => ({
  id: 'd-receipt', title: 'the Mwembe Motors receipt for the pickup repair', summary: 'A cash sale receipt from Mwembe Motors for KES 84,000.00, dated 27 January 2027.',
  periodSaid: '27 January 2027', periodFrom: new Date('2027-01-27T00:00:00Z'), periodTo: new Date('2027-01-27T00:00:00Z'),
  history: { incidents: [], rules: [], lessons: [] }, forEveryone: false, addedByUserId, createdAt: new Date('2027-01-27T08:10:50Z'),
});

describe('a kept document knows who sent it (R9-20)', () => {
  it('an email from somebody on the list keeps its files with that person as the sender', async () => {
    const svc: any = Object.create(AForwardFromATeamMemberService.prototype);
    const kept = jest.fn(async () => ({ kept: [], notKept: [] }));
    svc.assistant = { keepAsHistory: kept };
    svc.prisma = { inboundForward: { findFirst: jest.fn(async () => null), create: jest.fn(async () => ({})) } };
    svc.logger = { log: jest.fn(), warn: jest.fn() };
    svc.fetchTheFiles = jest.fn(async () => [{ id: 'a-1', fileName: 'garage-receipt.jpg', mimeType: 'image/jpeg', bytes: Buffer.from('x'), hash: 'h' }]);
    svc.theWordsOf = jest.fn(async () => [{ words: 'Mwembe Motors KES 84,000.00' }]);
    svc.theCheckInItFits = jest.fn(async () => null);
    const org = { id: 'org-tumaini', name: 'Tumaini Water Services', slug: 'tumaini' };
    const mail: any = { fromAddress: 'zawadi@tumaini.test', toAddress: 'assistant+ce-tumaini@myground.work', subject: 'Garage payment', body: 'Paid Mwembe Motors 84,000 this morning. Receipt attached.', attachments: [], allAttachments: [], receivedAt: new Date() };
    await svc.fromSomeoneNobodyAdded(org, mail, 'Zawadi Achieng', 'person-zawadi', 'u-zawadi').catch(() => undefined);
    expect(kept).toHaveBeenCalled();
    expect((kept.mock.calls[0] as any[])[1]).toBe('u-zawadi');
  });

  it('the sender is written when it is kept, and given to a row kept before with nobody as sender', async () => {
    const upsert = jest.fn(async () => ({ id: 'd-receipt' }));
    const prisma: any = { deskDocument: { findMany: jest.fn(async () => [{ id: 'd-receipt', key: aHistoryKeyFor('garage-receipt.jpg', 'Mwembe Motors KES 84,000.00'), history: null, addedByUserId: null }]), upsert } };
    await keepAsHistory(prisma, undefined, { organizationId: 'org-tumaini', userId: 'u-zawadi', fileName: 'garage-receipt.jpg', name: 'garage receipt', words: 'Mwembe Motors KES 84,000.00' });
    const call: any = (upsert.mock.calls[0] as any[])[0];
    expect(call.create.addedByUserId).toBe('u-zawadi');
    expect(call.update.addedByUserId).toBe('u-zawadi');
  });

  it('Zawadi reads her own receipt in what Ask is given, and not one kept with nobody as sender', () => {
    const now = new Date('2027-01-29T11:20:00Z');
    const hers = buildTheHistoryFile([RECEIPT('u-zawadi') as any], 'Tumaini Water Services', now)!;
    const nobodys = buildTheHistoryFile([RECEIPT(null) as any], 'Tumaini Water Services', now)!;
    const read = (f: any) => theSectionsFor(ZAWADI, { header: f.header, sections: f.sections } as any).flatMap((s: any) => s.statements.map((x: any) => x.text)).join(' ');
    expect(read(hers)).toContain('Mwembe Motors receipt');
    expect(read(nobodys)).not.toContain('Mwembe Motors receipt');
  });

  it('rows kept before are given their sender from the mail record, and nothing is guessed where two people sent that file name', () => {
    const dir = path.join(__dirname, '../../../prisma/migrations/20261215090000_a_kept_document_knows_who_sent_it/migration.sql');
    const sql = fs.readFileSync(dir, 'utf8');
    expect(sql).toContain('HAVING COUNT(DISTINCT f."user_id") = 1');
    expect(sql).toContain('d."added_by_user_id" IS NULL');
    expect(sql).toContain('d."source_ref" = m.file_name');
  });
});
