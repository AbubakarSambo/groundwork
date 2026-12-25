import { DocumentsService } from './documents.service';
import { fileTheProofOnItsItem, fileProofThatWasFiledOnNothing, WHAT_THE_PROOF_IS_PROMPT } from './proof-filed-on-its-item';

/**
 * RELEASE TEST, 22 NOVEMBER 2026, EVENING (bug 16). Amani and Sade are reps on Wairimu's "Sales team, Q4". Sade's deal "Duka Bora" is on record. Amani adds the
 * signed order form for "Shop: Mama Njeri Duka" in her check-in before any deal of hers is on record. It was filed as a signed order on Sade's Duka Bora, which
 * shares the word "Duka", so Wairimu's board said "The 1 sold came from one order, Duka Bora", Mama Njeri Duka read "Nothing has been shown to back them yet",
 * and once Amani's deal was on record the form was never filed again. The card in her check-in read "It looks like you run a shop called Mama Njeri Duka".
 * The model is a stand-in here: what is proved is what it is given, what it is told, and where the proof lands.
 * Updated for R48 (Halden quarter test, 27 November 2026): the model is now also asked what the document is when she has no item yet, so it
 * is asked once at filing and once when her deal is on record; what it is given still never holds Sade's deal.
 * Updated for change D of fix-plan-round-2 (Halden quarter test, round 1): a document may be about any item in the check-in, not only the
 * sender's own (a certificate Tunde sends is about Amina's application). What keeps Amani's form off Sade's Duka Bora is now the reading
 * itself, by the whole name and never a shared word, and a second reading offers only the items that came on record after the document.
 * The test that moved a form off Sade's deal is replaced: nothing is filed on somebody's item by a shared word in the first place.
 */
const ORDER_FORM = 'MSINGI FOODS ORDER FORM\nShop: Mama Njeri Duka, Kilimani\nItem: Unga 2kg cartons x 20\nDate: 19 Nov 2026\nSigned: N. Wanjiru';
const THE_FORM = { id: 'doc-order', groundId: 'g-sales', participantId: 'p-amani', fileName: 'order.png', mimeType: 'image/png', uploaderNote: null, content: ORDER_FORM };
const SADES = { id: 'w-duka-bora', kind: 'deal', name: 'Duka Bora', ownerParticipantId: 'p-sade', fields: { Stage: 'Waitlist' }, createdAt: new Date('2026-11-10T09:00:00Z') };
const AMANIS = { id: 'w-njeri', kind: 'deal', name: 'Mama Njeri Duka', ownerParticipantId: 'p-amani', fields: { Units: '20 cartons' }, createdAt: new Date('2026-11-19T11:00:00Z') };

function theRecord(items: any[]) {
  const evidence: any[] = [];
  const prisma: any = {
    ground: { findUnique: async () => ({ organizationId: 'o-msingi' }) },
    workItem: { findMany: async () => items },
    conversationTurn: { findFirst: async () => ({ content: 'Mama Njeri Duka in Kilimani signed the order for 20 cartons of unga on 19 November, here is the signed order form' }) },
    groundDocument: { findUnique: async () => THE_FORM },
    itemEvidence: {
      create: async ({ data }: any) => { const e = { id: `ev-${evidence.length + 1}`, createdAt: new Date('2026-11-19T10:00:00Z'), ...data }; evidence.push(e); return { id: e.id, itemName: e.itemName }; },
      findMany: async ({ where }: any) => evidence.filter((e) => e.groundId === where.groundId && e.countsAsProof),
      update: async ({ where, data }: any) => Object.assign(evidence.find((e) => e.id === where.id), data),
    },
  };
  return { prisma, evidence, items };
}

/* A stand-in for the model that reads it right: the form is about Mama Njeri Duka, where that is one of the items it is given. */
function aModelThatReads() {
  const asked: { system: string; user: string }[] = [];
  const extract = jest.fn(async (system: string, h: any[]) => {
    asked.push({ system, user: h[0].content });
    return { itemId: /id w-njeri: Mama Njeri Duka/.test(h[0].content) ? 'w-njeri' : '', whatItIs: 'The signed order form', whatItShows: 'It shows that Mama Njeri Duka in Kilimani ordered 20 cartons of Unga 2kg on 19 November, signed by N. Wanjiru.' };
  });
  return { reader: { extract }, asked, extract };
}

describe('proof is filed on the item it is about, read by its whole name, never by a shared word', () => {
  it('added before her deal is on record, the form waits on no deal, and Sade\'s Duka Bora, which shares a word with it, is never taken for it', async () => {
    const { prisma, evidence } = theRecord([SADES]);
    const { reader, asked } = aModelThatReads();
    await fileTheProofOnItsItem(prisma, reader, THE_FORM);
    expect(evidence[0]).toMatchObject({ participantId: 'p-amani', readAs: 'The signed order form', countsAs: 'A signed order', countsAsProof: true, workItemId: null, itemName: null });
    /* The model is given every item in the check-in, and reads that none is the form's. */
    expect(asked).toHaveLength(1);
    expect(asked[0].user).toContain("THE CHECK-IN'S ITEMS:\n- id w-duka-bora: Duka Bora (Stage Waitlist)");
  });

  it('once her own deal is on record, the form is filed on Mama Njeri Duka, read against only the items that came on record after it', async () => {
    const r = theRecord([SADES]);
    const { reader, asked } = aModelThatReads();
    await fileTheProofOnItsItem(r.prisma, reader, THE_FORM);
    r.items.push(AMANIS);
    expect(await fileProofThatWasFiledOnNothing(r.prisma, reader, 'g-sales')).toBe(1);
    expect(r.evidence[0]).toMatchObject({ workItemId: 'w-njeri', itemName: 'Mama Njeri Duka', countsAs: 'A signed order', countsAsProof: true });
    expect(asked).toHaveLength(2);
    expect(asked[1].system).toBe(WHAT_THE_PROOF_IS_PROMPT);
    expect(asked[1].user).toContain('- id w-njeri: Mama Njeri Duka (Units 20 cartons)');
    expect(asked[1].user).not.toContain('Duka Bora');
    expect(asked[1].user).toContain('Shop: Mama Njeri Duka, Kilimani');
  });

  it('with both deals on record, the form is filed on Amani\'s Mama Njeri Duka, not on Sade\'s Duka Bora', async () => {
    const r = theRecord([SADES, AMANIS]);
    const { reader } = aModelThatReads();
    await fileTheProofOnItsItem(r.prisma, reader, THE_FORM);
    expect(r.evidence[0]).toMatchObject({ workItemId: 'w-njeri', itemName: 'Mama Njeri Duka', countsAs: 'A signed order' });
  });

  it('the rule the model runs reads the document for the check-in\'s items, by the whole name, and never guesses', () => {
    expect(WHAT_THE_PROOF_IS_PROMPT).toContain("Say what it is, what it shows, which one of the check-in's items it is about, by its id, and which step of that item it shows.");
    expect(WHAT_THE_PROOF_IS_PROMPT).toContain('A different name that only shares a word with an item is a different customer, not that item.');
    expect(WHAT_THE_PROOF_IS_PROMPT).toContain('Where the document is about none of these items, or about more than one, leave itemId empty. Never guess.');
  });

  it('an answer that names an item it was not given is never used', async () => {
    const r = theRecord([SADES, AMANIS]);
    await fileTheProofOnItsItem(r.prisma, { extract: async () => ({ itemId: 'w-made-up' }) }, THE_FORM);
    expect(r.evidence[0]).toMatchObject({ workItemId: null });
  });
});

describe('the card in her check-in says what the form is, never that she runs the shop on it', () => {
  it('the model is told the document is often about a customer, and what Groundwork does with it', async () => {
    const s = Object.create(DocumentsService.prototype) as any;
    s.logger = { log: jest.fn(), warn: jest.fn() };
    const extract = jest.fn(async () => ({
      suggests: ['This is a signed order from Mama Njeri Duka in Kilimani for 20 cartons of Unga 2kg.', 'N. Wanjiru signed it on 19 November 2026.'],
      willDo: ['I will keep it as proof for the Mama Njeri Duka sale.'],
    }));
    s.anthropic = { extract };
    const card = await s.assessDocument(ORDER_FORM, 'order.png');
    const told = (extract.mock.calls as any[])[0][0] as string;
    expect(told).toContain('A document is often about somebody else: a customer, a client, a supplier or another business. Never take the person who added it to be the business, shop or person the document names, and never say "you run" or "your business" about what it names.');
    expect(told).toContain('Never say it will do anything else, such as verify an address or a relationship.');
    expect(told).not.toContain('a party just uploaded');
    console.log(`THE CARD AMANI READS\nWhat this suggests\n${card.suggests.join('\n')}\nWhat I will do with it\n${card.willDo.join('\n')}`);
    expect(card.suggests[0]).toBe('This is a signed order from Mama Njeri Duka in Kilimani for 20 cartons of Unga 2kg.');
  });
});
