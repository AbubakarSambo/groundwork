import { DocumentsService } from './documents.service';
import { fileTheProofOnItsItem, whatItCountsAs, theItemItNames, whatItShows } from './proof-filed-on-its-item';
import { theCheckIfItLandsSoon } from '../alignment/the-reconciliation-runs';

/**
 * PROOF ADDED IN A CHECK-IN IS FILED ON ITS ITEM (Release 1B, pull request 2 of 3; references-upload-in-check-in.txt). Mercy
 * adds the signed Greenfield Hardware order in her check-in: it is read as a signed order, counts as proof, and is filed on
 * Greenfield Hardware. The Mama Mboga visit photo is kept as a photo, which is not proof of a sale. With the switch off,
 * nothing is filed at all. Which of her items it is about is the model's reading (bug 16, 22 November 2026); the model is a stand-in here that answers as
 * it would, and what is proved is where the proof lands. Updated for bug 16: the filing now takes the model, and files only on her own items.
 * Updated for R48 (Halden quarter test, 27 November 2026): what a person reads it as, and what it shows, are the model's words; what it
 * counts as on the board is the fixed rule's, kept apart.
 */
const reads = (itemId: string, whatItIs = '', whatItShows = '') => ({ extract: jest.fn(async () => ({ itemId, whatItIs, whatItShows })) });
const NOW = new Date('2026-10-16T09:00:00Z');
const DEALS = [
  { id: 'w-greenfield', kind: 'deal', name: 'Greenfield Hardware', ownerParticipantId: 'p-mercy', fields: { Contact: 'J. Mwangi' } },
  { id: 'w-mama', kind: 'deal', name: 'Mama Mboga Mart', ownerParticipantId: 'p-mercy', fields: { Contact: 'Rose' } },
  { id: 'w-kilele', kind: 'deal', name: 'Kilele Supplies', ownerParticipantId: 'p-kevin', fields: null },
  { id: 'w-idea', kind: 'idea', name: 'Greenfield Hardware loyalty card', ownerParticipantId: 'p-mercy', fields: null },
];

function theDatabase(over: { switchOn?: boolean; lastSaid?: string | null } = {}) {
  const made: any[] = [];
  const prisma: any = {
    ground: { findUnique: jest.fn(async () => ({ organizationId: 'org-drop' })) },
    organization: { findUnique: jest.fn(async () => ({ release1bTabsOn: over.switchOn ?? true })) },
    workItem: { findMany: jest.fn(async () => DEALS) },
    conversationTurn: { findFirst: jest.fn(async () => (over.lastSaid ? { content: over.lastSaid } : null)) },
    itemEvidence: { create: jest.fn(async ({ data }: any) => { made.push(data); return { id: `e-${made.length}`, itemName: data.itemName }; }) },
  };
  return { prisma, made };
}

const ORDER = {
  id: 'd-order', groundId: 'g-sales', participantId: 'p-mercy', fileName: 'IMG_2231.jpg', mimeType: 'image/jpeg', uploaderNote: null,
  content: 'A purchase order from Greenfield Hardware for 25 x 20 L dispensers at KES 4,500 (KES 112,500). Signed by J. Mwangi. Dated 13 October 2026.',
};
const VISIT = {
  id: 'd-visit', groundId: 'g-sales', participantId: 'p-mercy', fileName: 'IMG_2228.jpg', mimeType: 'image/jpeg', uploaderNote: null,
  content: 'A water dispenser on display at a shop counter. There is no order, price or signature in it.',
};

describe('a document added in a check-in is filed on its item', () => {
  it('the signed order is called what the model reads it as, counts as a signed order, and is filed on Greenfield Hardware', async () => {
    const { prisma, made } = theDatabase();
    const out = await fileTheProofOnItsItem(prisma, reads('w-greenfield', 'The signed order', 'It shows that Greenfield Hardware ordered 25 dispensers for KES 112,500, signed by J. Mwangi on 13 October.'), ORDER, NOW);
    expect(out).toEqual({ id: 'e-1', itemName: 'Greenfield Hardware' });
    expect(made[0]).toEqual({
      groundId: 'g-sales', documentId: 'd-order', participantId: 'p-mercy', workItemId: 'w-greenfield', itemName: 'Greenfield Hardware',
      readAs: 'The signed order', countsAs: 'A signed order',
      shows: 'It shows that Greenfield Hardware ordered 25 dispensers for KES 112,500, signed by J. Mwangi on 13 October.',
    });
  });

  it('the same words in notes written with an AI are filed on the deal, and count as nothing', async () => {
    const { prisma, made } = theDatabase();
    await fileTheProofOnItsItem(prisma, reads('w-greenfield'), { ...ORDER, origin: 'generated' }, NOW);
    expect(made[0]).toMatchObject({ workItemId: 'w-greenfield', countsAs: null });
  });

  it('a visit photo is a photo, not proof of a sale, and is filed on the deal her words in the check-in name', async () => {
    const { prisma, made } = theDatabase({ lastSaid: 'On delivery, next Friday. Also, this is from Mama Mboga yesterday.' });
    await fileTheProofOnItsItem(prisma, reads('w-mama'), VISIT, NOW);
    expect(made[0]).toMatchObject({ workItemId: 'w-mama', itemName: 'Mama Mboga Mart', readAs: 'A photo', countsAs: null });
  });

  it('where the model says nothing, it is a document, and it shows what its reading says, never its raw text', async () => {
    const { prisma, made } = theDatabase();
    const sheet = { ...VISIT, id: 'd-sheet', fileName: 'tracker.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', content: '--- Sheet: Tracker --- ITEM,STATUS,,,,\nIDEC,paid,,,,', synthesis: 'The tracker lists each application and whether it has been paid. Two are still open.' };
    await fileTheProofOnItsItem(prisma, reads(''), sheet, NOW);
    expect(made[0]).toMatchObject({ readAs: 'A document', countsAs: 'A payment', shows: 'The tracker lists each application and whether it has been paid.' });
    expect(made[0].shows).not.toContain(',,');
  });

  /* Halden round 3, group 8 (R20, R72, R93): a photo sent on WhatsApp is stored as "image-wamid...", and a person never reads that name. */
  it('a photo sent on WhatsApp is read as what it is, and nothing a person reads names its stored file', async () => {
    const { prisma, made } = theDatabase();
    const photo = { ...VISIT, id: 'd-wa', fileName: 'image-wamid.in.f377295b3b194180.jpeg', content: 'A certificate of import duty exemption, IDEC-2026-029, issued on 30 October 2026.' };
    await fileTheProofOnItsItem(prisma, reads('', 'The certificate for 029', 'It shows the exemption was granted on 30 October.'), photo, NOW);
    expect(made[0]).toMatchObject({ readAs: 'The certificate for 029', shows: 'It shows the exemption was granted on 30 October.' });
    await fileTheProofOnItsItem(prisma, reads(''), photo, NOW);
    expect(made[1]).toMatchObject({ readAs: 'A photo' });
    expect(JSON.stringify(made)).not.toMatch(/wamid|image-/);
  });

  it('a document that names no item, or two, is kept as evidence on no item: never a guess', async () => {
    const { prisma, made } = theDatabase();
    await fileTheProofOnItsItem(prisma, reads(''), { ...VISIT, id: 'd-none' }, NOW);
    expect(made[0]).toMatchObject({ workItemId: null, itemName: null });
    expect(theItemItNames('Greenfield Hardware and Kilele Supplies both ordered', DEALS, 'p-joseph')).toBeNull();
  });

});

describe('what the proof counts as, by the board’s own rules', () => {
  it('an order, a payment and a quote count; a photo and a plain document do not', () => {
    expect(whatItCountsAs('Signed order for 25 units')).toBe('A signed order');
    expect(whatItCountsAs('M-PESA confirmed. Ksh180,000.00 received from KILELE SUPPLIES')).toBe('A payment');
    expect(whatItCountsAs('Quotation for 20 units, KES 90,000')).toBe('A quote');
    expect(whatItCountsAs('A dispenser on a shop counter')).toBeNull();
    expect(whatItCountsAs('Notes from the visit')).toBeNull();
  });

  it('what it shows is its first sentence, and nothing for a file that could not be read', () => {
    expect(whatItShows('Greenfield Hardware orders 25 dispensers. Signed by J. Mwangi.')).toBe('Greenfield Hardware orders 25 dispensers.');
    expect(whatItShows('')).toBeNull();
  });
});

describe('the upload files it only when it was added in a check-in', () => {
  const svc = (switchOn: boolean) => {
    const filed: any[] = [];
    const s = Object.create(DocumentsService.prototype) as any;
    s.conversation = { anchorRecordToDocuments: async () => ({ backed: 0, of: 0 }) };
    s.logger = { log: () => {}, warn: () => {} };
    s.assertParticipant = async () => ({ id: 'p-mercy' });
    s.extractContent = async () => ORDER.content;
    s.assessDocument = async () => null;
    s.anthropic = reads('w-greenfield');
    /* The proof is kept in the read after the upload is answered (R12-21), so the read runs, with its other readers quiet. */
    s.whatItHolds = async () => null;
    s.readTheAgreementInIt = async () => undefined;
    s.anchorAfterUpload = () => undefined;
    s.config = { get: () => true };
    s.prisma = {
      groundDocument: { create: async (a: any) => ({ id: 'd-order', ...a.data, createdAt: NOW }) },
      ground: { findUnique: async () => ({ organizationId: 'org-drop' }) },
      organization: { findUnique: async () => ({ release1bTabsOn: switchOn }) },
      workItem: { findMany: async () => DEALS },
      conversationTurn: { findFirst: async () => null },
      itemEvidence: { create: async ({ data }: any) => { filed.push(data); return { id: 'e-1', itemName: data.itemName }; } },
    };
    return { s, filed };
  };
  const photo = { originalname: 'IMG_2231.jpg', mimetype: 'image/jpeg', size: 100, buffer: Buffer.from('x') } as any;

  /* Updated for Msingi round 7, R7-2: a document sent in a check-in is kept as hers and read for what it is, on no item, and filed on its
     item once the check-in's records are kept (board.listener.ts), so an item her words put on record after it is there to be filed on.
     It was filed here, as it came in, and the answer said where. */
  it('in her check-in: kept as hers and read for what it is, on no item until the check-in is over', async () => {
    const { s, filed } = svc(true);
    const res = await s.upload('g-sales', 'u-mercy', photo, false, undefined, { checkInId: 'c-mercy' });
    await theCheckIfItLandsSoon('d-order', 5_000);
    expect(filed.map((f) => [f.documentId, f.participantId, f.workItemId, f.itemName, f.countsAs])).toEqual([['d-order', 'p-mercy', null, null, 'A signed order']]);
    expect(res.filedAsEvidence).toBeUndefined();
  });

  it('sent on WhatsApp during a check-in: kept the same way', async () => {
    const { s, filed } = svc(true);
    await s.upload('g-sales', 'u-mercy', photo, false, undefined, { sharedWithTheCheckIn: true });
    await theCheckIfItLandsSoon('d-order', 5_000);
    expect(filed).toHaveLength(1);
  });

  it('added anywhere else (References and resources, a plan, Ask): a document, never evidence', async () => {
    const { s, filed } = svc(true);
    const res = await s.upload('g-sales', 'u-mercy', photo, false);
    await theCheckIfItLandsSoon('d-order', 5_000);
    expect(filed).toEqual([]);
    expect(res.filedAsEvidence).toBeUndefined();
  });

});
