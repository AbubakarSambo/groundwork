import { answerFromTheDocuments } from './a-question-is-answered-from-the-documents';
import { aModelWhoseCheckFindsNothing } from '../account/the-writers-check.stand-in';

/**
 * A FILE IS TOLD TO THE MODEL BY WHAT IT IS, WITH WHO SENT IT AND WHEN BESIDE IT (channels month, run 13, R13-12). Amani asked on WhatsApp what
 * his departments did last month and read "On 1 February, Halima Said sent Halima's spreadsheet of aged debtors, 1 February". The model had been
 * given the name a person reads, already built with her name and the day, and read it out whole after saying both again. It is now given the
 * parts, so it can say "her aged debtors list" in its own words.
 */
const HALIMAS = {
  id: 'd-aged',
  fileName: 'aged-debtors-feb.xlsx',
  content: 'Aged debtors at 1 February 2027. Total owed KES 4,120,500. County offices KES 2,310,000.',
  isConversation: false,
  createdAt: new Date('2027-02-01T07:00:00Z'),
  participantId: 'p-halima',
  holds: { called: 'spreadsheet of aged debtors', sentBy: { participantId: 'p-halima', name: 'Halima Said' }, sentOn: '2027-02-01T07:00:00Z' },
};

function tumaini(): any {
  return {
    organization: { findUnique: jest.fn(async () => ({ personJudgementsOn: true })) },
    ground: { findMany: jest.fn(async ({ where }: any) => (where?.NOT ? [] : [{ id: 'g-billing', label: 'Billing weekly', initiatorId: 'u-amani', participants: [] }])) },
    groundParticipant: { findMany: jest.fn(async () => [{ id: 'p-halima', groundId: 'g-billing', userId: 'u-halima', email: 'halima@tumaini.test', nameGiven: null }]) },
    user: { findMany: jest.fn(async () => [{ id: 'u-halima', firstName: 'Halima', lastName: 'Said' }]) },
    checkIn: { findMany: jest.fn(async () => []) },
    workItem: { findMany: jest.fn(async () => []) },
    itemEvidence: { findMany: jest.fn(async () => []) },
    groundDocument: { findMany: jest.fn(async () => [HALIMAS]) },
  };
}

describe('a file is named to the model by what it is (R13-12)', () => {
  it('the record lists what Halima sent by what it is and its day, and the document is headed with who sent it beside it', async () => {
    const asked: string[] = [];
    const extract = jest.fn(async (_s: string, history: any[], tool: any) => {
      asked.push(history[0].content);
      return tool.name === 'which_to_open' ? { open: [] } : { found: true, lead: 'Halima sent her aged debtors list on 1 February, showing KES 4,120,500 owed.' };
    });
    await answerFromTheDocuments({ prisma: tumaini(), engine: aModelWhoseCheckFindsNothing({ extract }) }, { organizationId: 'o', userId: 'u-amani', question: 'What did our departments do last month?' });
    const content = asked.join('\n');
    console.log(`THE MODEL IS TOLD\n${content}`);
    /* Changed for the 21 December demo run, F5.E6 and F2.7: the bare words in quotation marks were written out as a title ("called letter from
       the Ministry of Finance about...", "shown in IDEC application for packaging machinery"), so a file is handed over as it stands in a sentence. */
    expect(content).toContain('Files Halima Said sent here, which keep any promise to send them: the spreadsheet of aged debtors (Monday 1 February 2027).');
    /* Changed for the 21 December demo run, F5.E5: "sent by Halima on Monday 1 February" was read as the day the thing itself was sent (an
       application sent on 3 November 2026 was also said to be sent on Friday 8 January), so the heading says it is the day the file came in. */
    expect(content).toContain('DOCUMENT the spreadsheet of aged debtors, a file Halima gave Groundwork on Monday 1 February 2027, which is the day the file came in and not a date of what it is about:');
    expect(content).not.toMatch(/DOCUMENT "[^"]*", sent /);
    expect(content).not.toContain('"spreadsheet of aged debtors"');
    expect(content).not.toContain("Halima's spreadsheet");
    expect(content).not.toContain('aged debtors, 1 February');
  });
});

describe('a file is handed to the model as it stands in a sentence (the 21 December demo run, F5.E5, F5.E6, F2.7)', () => {
  const { aDocumentsParts } = jest.requireActual('../documents/a-documents-name');
  it('a read file is "the ..." with no quotation marks, a name its sender gave is "the file ...", and an unnamed one is "a file"', () => {
    expect(aDocumentsParts({ called: 'letter from the Ministry of Finance about the sugar refinery spare parts IDEC' }).said).toBe('the letter from the Ministry of Finance about the sugar refinery spare parts IDEC');
    expect(aDocumentsParts({ called: 'IDEC application for packaging machinery' }).said).toBe('the IDEC application for packaging machinery');
    expect(aDocumentsParts({ called: 'The letter from the ministry.' }).said).toBe('the letter from the ministry');
    expect(aDocumentsParts({ fileName: 'matter-list.pdf' }).said).toBe('the file "matter-list.pdf"');
    expect(aDocumentsParts({ fileName: 'image-wamid.in.f377295b3b194180.jpeg' }).said).toBe('a file');
  });
  it('the heading of the demo run\'s letter names it plainly, so the answer has nothing clipped to copy', async () => {
    const asked: string[] = [];
    const prisma = tumaini();
    prisma.groundDocument.findMany = jest.fn(async () => [{ ...HALIMAS, holds: { ...HALIMAS.holds, called: 'letter from the Ministry of Finance about the sugar refinery spare parts IDEC' } }]);
    const extract = jest.fn(async (_s: string, history: any[], tool: any) => {
      asked.push(history[0].content);
      return tool.name === 'which_to_open' ? { open: [] } : { found: true, lead: 'The letter is the 14 October acknowledgement.' };
    });
    await answerFromTheDocuments({ prisma, engine: aModelWhoseCheckFindsNothing({ extract }) }, { organizationId: 'o', userId: 'u-amani', question: 'What did the ministry send?' });
    const content = asked.join('\n');
    expect(content).toContain('DOCUMENT the letter from the Ministry of Finance about the sugar refinery spare parts IDEC, a file Halima gave Groundwork');
    expect(content).not.toContain('"letter from the Ministry');
  });
});
