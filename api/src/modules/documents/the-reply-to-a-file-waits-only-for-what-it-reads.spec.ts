import { DocumentsService } from './documents.service';
import { theCheckIfItLandsSoon } from '../alignment/the-reconciliation-runs';

/*
 * CHANNELS MONTH, RUN 12, R12-21. Zawadi's garage receipt, sent by email, was answered after 178 seconds: the upload waited for a model to
 * read it as proof, and the reply waited for every reader of the file, the card's "what it suggests" and an agreement's terms included,
 * though the reply reads neither. Now the upload is answered once the file is kept, and the reply waits for what it reads: what the file
 * holds, the check of its figures and, for a file sent in a check-in, the proof kept from it. The rest lands on the row after.
 */

const held = <T>() => {
  let release!: (v: T) => void;
  const p = new Promise<T>((r) => { release = r; });
  return { p, release };
};
const settled = async (p: Promise<unknown>, ms = 1_000) => Promise.race([p.then(() => true), new Promise((r) => setTimeout(() => r(false), ms))]);

function aService(o: { proofRead?: Promise<any> } = {}) {
  const s = Object.create(DocumentsService.prototype) as any;
  const filed: any[] = [];
  const updates: any[] = [];
  const logged: string[] = [];
  const assessment = held<any>();
  s.conversation = { anchorRecordToDocuments: async () => ({ backed: 0, of: 0 }) };
  s.logger = { log: (m: string) => logged.push(m), warn: () => undefined };
  s.assertParticipant = async () => ({ id: 'p-zawadi' });
  s.extractContent = async () => 'Mwembe Motors. Received KES 84,000 for the pickup repair. Paid in full.';
  s.decideOrigin = async () => 'photo';
  s.anchorAfterUpload = () => undefined;
  s.config = { get: () => true };
  s.whatItHolds = async () => null;
  s.readTheAgreementInIt = async () => undefined;
  s.assessDocument = jest.fn(() => assessment.p);
  s.anthropic = { extract: jest.fn(() => o.proofRead ?? Promise.resolve({ itemId: null, whatItIs: 'A payment receipt', whatItShows: 'KES 84,000 paid to Mwembe Motors.' })) };
  s.prisma = {
    groundDocument: {
      create: async (a: any) => ({ id: 'd-receipt', ...a.data, createdAt: new Date() }),
      update: async (a: any) => { updates.push(a.data); return {}; },
    },
    ground: { findUnique: async () => ({ organizationId: 'org-tumaini' }) },
    organization: { findUnique: async () => ({}) },
    workItem: { findMany: async () => [] },
    conversationTurn: { findFirst: async () => null },
    itemEvidence: { create: async ({ data }: any) => { filed.push(data); return { id: 'e-1', itemName: null }; } },
  };
  return { s, filed, updates, logged, assessment };
}
const receipt = { originalname: 'garage-receipt.jpg', mimetype: 'image/jpeg', size: 100, buffer: Buffer.from('x') } as any;

describe('a file sent in a check-in, by email or on WhatsApp', () => {
  it('the upload is answered once the file is kept, before the model reads it as proof', async () => {
    const proof = held<any>();
    const { s, filed } = aService({ proofRead: proof.p });
    const res = await s.upload('g-finance', 'u-zawadi', receipt, false, undefined, { sharedWithTheCheckIn: true });
    expect(res.id).toBe('d-receipt');
    expect(filed).toEqual([]);
    proof.release({ itemId: null, whatItIs: 'A payment receipt', whatItShows: 'KES 84,000 paid.' });
    await theCheckIfItLandsSoon('d-receipt', 5_000);
    expect(filed).toHaveLength(1);
  });

  it('the reply to it waits for the proof and what it holds, and not for what it suggests, which lands on the row after the reply', async () => {
    const { s, filed, updates, logged, assessment } = aService();
    await s.upload('g-finance', 'u-zawadi', receipt, false, undefined, { sharedWithTheCheckIn: true });
    /* What documentReceived waits on before it writes the reply: done while the card's reading is still out. */
    expect(await settled(theCheckIfItLandsSoon('d-receipt', 5_000))).toBe(true);
    expect(filed.map((f) => [f.documentId, f.readAs])).toEqual([['d-receipt', 'A payment receipt']]);
    expect(updates.some((u) => u.assessment)).toBe(false);
    expect(logged.some((l) => l.startsWith('Finished reading'))).toBe(false);
    assessment.release({ suggests: ['This is the receipt for the pickup repair.'], willDo: [] });
    await new Promise((r) => setTimeout(r, 10));
    expect(updates.find((u) => u.assessment)?.assessment.suggests).toEqual(['This is the receipt for the pickup repair.']);
    expect(logged.some((l) => l.startsWith('Finished reading "garage-receipt.jpg"'))).toBe(true);
  });

  it('a file added anywhere else is read the same way and is never kept as proof', async () => {
    const { s, filed, assessment } = aService();
    await s.upload('g-finance', 'u-zawadi', receipt, false);
    expect(await settled(theCheckIfItLandsSoon('d-receipt', 5_000))).toBe(true);
    expect(filed).toEqual([]);
    assessment.release(null);
  });
});
