import { AForwardFromATeamMemberService } from './a-forward-from-a-team-member.service';
import { whileItIsChecked } from '../alignment/the-reconciliation-runs';

/**
 * A CHECK THAT FINISHES AFTER OUR EMAIL IS TOLD, ONCE (Msingi round 9, R9-9).
 *
 * Baraka's note on 10 December test time gave the Ledgerline invoice's own total, KES 846,800, because the check of its figures took longer than
 * the 90 seconds the note waits. It bills a fifth depot. Fatuma's reply to her week 2 sheet said nothing of the forklift line its total leaves out.
 * Here the email goes while the check is still under way, the check then lands, and what each of them is sent is read.
 */
const BILLED = {
  id: 'diff-bill', key: 'bill:eldoret', cause: 'billed for what the record does not have', minorUnits: 11136000, currency: 'KES', periodTo: new Date('2026-11-10'), state: 'not explained yet', lastAsked: null,
  lines: [
    { role: 'billed', documentId: 'doc-1', document: 'Ledgerline invoice LL-2611', what: 'annual depot licences', minorUnits: 48000000, quantity: 5, each: 9600000, sentBy: 'p-1', notOnRecord: { what: 'Eldoret', units: 1, theSet: 'depots', theRecordNames: ['Nairobi', 'Nakuru', 'Kisumu', 'Mombasa'] } },
    { role: 'tax', documentId: 'doc-1', document: 'Ledgerline invoice LL-2611', what: 'VAT 16%', minorUnits: 1536000, sentBy: 'p-1' },
    { role: 'the stated total', documentId: 'doc-1', document: 'Ledgerline invoice LL-2611', what: 'Total due', minorUnits: 84680000, sentBy: 'p-1' },
  ],
};
const LEFT_OUT = {
  id: 'diff-sheet', key: 'total:w02', cause: 'a total that differs from its lines', minorUnits: 3875000, currency: 'KES', periodTo: new Date('2026-11-15'), state: 'not explained yet', lastAsked: null,
  lines: [
    { role: 'the stated total', documentId: 'doc-1', document: 'spend sheet for week 2', what: 'Total this week', minorUnits: 30060000, sentBy: 'p-1' },
    { role: 'left out', documentId: 'doc-1', document: 'spend sheet for week 2', what: 'forklift hire from Bandari Forklift Hire', ref: 'BFH-0093', where: 'row 15', minorUnits: 3875000, sentBy: 'p-1' },
  ],
};

function aWorld(opts: { noteAlreadySaid?: string[] } = {}) {
  const rows: any[] = [];
  const sent: { to: string; subject: string; text: string }[] = [];
  const s: any = Object.create(AForwardFromATeamMemberService.prototype);
  s.logger = { log: jest.fn(), warn: jest.fn() };
  s.prisma = {
    difference: { findMany: async () => rows, update: async ({ where, data }: any) => Object.assign(rows.find((r) => r.id === where.id), data) },
    inboundForward: { create: async () => ({}) },
    user: { findUnique: async () => ({ firstName: 'Baraka', email: 'baraka@msingi.test' }) },
    checkIn: { findUnique: async () => null },
    groundParticipant: { findFirst: async () => ({ id: 'p-1' }) },
  };
  s.email = { sendTheAssistantsReply: async (to: string, subject: string, text: string) => { sent.push({ to, subject, text }); return 'sent'; } };
  s.client = { body: async () => null };
  let land!: () => void;
  s.documents = { upload: async () => { void whileItIsChecked('doc-1', new Promise<void>((r) => { land = r; })); return { id: 'doc-1' }; } };
  s.fetchTheFiles = async () => [{ id: 'a', fileName: 'ledgerline-invoice-LL-2611.pdf', mimeType: 'application/pdf', bytes: Buffer.from('x'), hash: 'h' }];
  s.theCheckInItFits = async () => ({ id: 'g-1', label: 'Ledgerline stock system move', initiatorId: 'u-baraka' });
  s.whatItMeansForTheLead = async (...a: any[]) => { for (const id of opts.noteAlreadySaid ?? []) a[6].add(id); return { forTheLead: 'Invoice LL-2611 asks you to pay KES 846,800.', somethingAtStake: false }; };
  const org = { id: 'o', name: 'Msingi Foods', slug: 'msingi' };
  const theCheckLands = async (found: any[]) => { rows.push(...found.map((r) => ({ ...r }))); land(); for (let i = 0; i < 20; i += 1) await new Promise((r) => setImmediate(r)); };
  return { s, org, sent, rows, theCheckLands };
}
const INVOICE: any = { providerId: 'm1', fromAddress: 'owen@ledgerline.test', toAddress: 'assistant+msingi@myground.work', subject: 'Invoice LL-2611', body: null, attachments: [], allAttachments: [], receivedAt: new Date() };

describe('the lead, about a bill from outside', () => {
  it('is told the right total when the check lands after the note, and the sender is told nothing of it', async () => {
    const w = aWorld();
    await w.s.fromSomeoneNobodyAdded(w.org, INVOICE);
    /* The writer is answered first; the lead's note follows (R11-18). */
    expect(w.sent.map((m) => m.to)).toEqual(['owen@ledgerline.test', 'baraka@msingi.test']);
    await w.theCheckLands([BILLED]);
    expect(w.sent).toHaveLength(3);
    expect(w.sent[2].to).toBe('baraka@msingi.test');
    expect(w.sent[2].text).toBe([
      'Hello Baraka,',
      'I have now finished checking the figures in what came with the email from someone at Ledgerline. My earlier email was sent before the check had finished, so it did not say this.',
      'The Ledgerline invoice LL-2611 charges for Eldoret, which is not one of the depots on record. The depots on record are Nairobi, Nakuru, Kisumu and Mombasa. The line for annual depot licences counts 5 at KES 96,000 each, and one of them is for Eldoret, which is KES 96,000, or KES 111,360 with the VAT 16%. The right total is KES 735,440, not KES 846,800.',
      'You can reply to this email if any of this is not right.',
    ].join('\n\n'));
  });

  it('is sent nothing more when the check finds nothing, or the note already said it', async () => {
    const clean = aWorld();
    await clean.s.fromSomeoneNobodyAdded(clean.org, INVOICE);
    await clean.theCheckLands([]);
    expect(clean.sent).toHaveLength(2);
    const said = aWorld({ noteAlreadySaid: ['diff-bill'] });
    await said.s.fromSomeoneNobodyAdded(said.org, INVOICE);
    await said.theCheckLands([BILLED]);
    expect(said.sent).toHaveLength(2);
  });
});

describe('the person who sent a sheet', () => {
  const hers = async (stamp: boolean) => {
    const w = aWorld();
    w.s.prisma.checkIn.findUnique = async () => ({ groundId: 'g-1', status: 'IN_PROGRESS' });
    w.s.prisma.conversationTurn = { create: async () => ({}) };
    w.s.prisma.user.findFirst = async () => null;
    w.s.conversation = { documentReceived: async () => ({ reply: 'Your sheet is in.' }) };
    const files = [{ id: 'a', fileName: 'spend-w02.xlsx', mimeType: 'application/vnd.ms-excel', bytes: Buffer.from('x'), hash: 'h' }];
    await w.s.keep(w.org, { personId: 'x', firstName: 'Fatuma' }, 'u-fatuma', { id: 'ci', label: "Depots' spend" }, { ...INVOICE, fromAddress: 'fatuma@msingi.test', subject: 'Depot spend, week 2' }, files, null);
    expect(w.sent).toHaveLength(1);
    await w.theCheckLands([{ ...LEFT_OUT, lastAsked: stamp ? 'asked in the reply' : null }]);
    return w;
  };

  it('is asked about the line her total leaves out, and it is marked as asked', async () => {
    const w = await hers(false);
    expect(w.sent).toHaveLength(2);
    expect(w.sent[1].to).toBe('fatuma@msingi.test');
    expect(w.sent[1].text).toContain('gives its total this week as KES 300,600, and its lines add up to KES 339,350. The total leaves out forklift hire from Bandari Forklift Hire, reference BFH-0093, for KES 38,750');
    expect(w.sent[1].text).toContain('Can you correct the total and send the sheet again?');
    expect(w.rows[0].lastAsked).toContain('Can you correct the total');
  });

  it('is not asked twice when the reply already put it to her', async () => {
    expect((await hers(true)).sent).toHaveLength(1);
  });
});
