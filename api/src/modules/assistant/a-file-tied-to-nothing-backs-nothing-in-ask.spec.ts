import { answerFromTheDocuments } from './a-question-is-answered-from-the-documents';
import { aModelWhoseCheckFindsNothing } from '../account/the-writers-check.stand-in';

/**
 * A FILE ON THE CHECK-IN THAT NO LINE RESTS ON BACKS NOTHING, IN ASK AS ON THE BOARD (fix round 26, cause N: D-04-R26-01).
 *
 * Harriet sent the R04 yield sheet into her check-in, and no line of hers rests on it. Her board said none of the three things people said
 * has a document behind it. Ask read the file as being there and told her the yields for boreholes 1 and 2 were "backed by" it. Whether a file
 * backs anything is the proof account's: a proved line rests on it, or it is proof filed on an item. Ask says a file merely sent as sent and
 * tied to nothing; a file a proved line rests on is said as it was. Names are made up.
 */
const SHEET = {
  id: 'd-sheet', groundId: 'g-r04', fileName: 'r04-yield-sheet.txt', visibility: 'OPEN', isConversation: false,
  content: 'R04 borehole yield sheet. Borehole 1: 2.4 cubic metres an hour. Borehole 2: 1.9 cubic metres an hour.',
  createdAt: new Date('2027-01-14T09:00:00Z'), participantId: 'p-harriet',
  holds: { called: 'R04 borehole yield sheet', sentBy: { participantId: 'p-harriet', name: 'Harriet Achola' }, sentOn: '2027-01-14T09:00:00Z' },
};
const RECEIPT = {
  id: 'd-receipt', groundId: 'g-r04', fileName: 'pump-receipt.txt', visibility: 'OPEN', isConversation: false,
  content: 'Receipt for the borehole 1 pump, paid on 12 January.',
  createdAt: new Date('2027-01-12T09:00:00Z'), participantId: 'p-harriet',
  holds: { called: 'pump receipt', sentBy: { participantId: 'p-harriet', name: 'Harriet Achola' }, sentOn: '2027-01-12T09:00:00Z' },
};
/* Her line about the pump rests on the receipt and stands proved; nothing rests on the yield sheet. */
const PUMP_LINE = { id: 'l-pump', participantId: 'p-harriet', checkInId: 'c-harriet', type: 'PROGRESS', text: 'The pump for borehole 1 is paid for.', createdAt: new Date('2027-01-12T09:00:00Z'), standing: 'proved', anchoredDocumentId: 'd-receipt', disputedAt: null, replacedAt: null, aboutParticipantId: null };

function theRecord(): any {
  return {
    organization: { findUnique: jest.fn(async () => ({ personJudgementsOn: true })) },
    ground: {
      findMany: jest.fn(async ({ where }: any) => (where?.NOT ? [] : [{ id: 'g-r04', label: 'R04 borehole yields', initiatorId: 'u-harriet', participants: [] }])),
      findUnique: jest.fn(async () => ({ id: 'g-r04', initiatorId: 'u-harriet', participants: [{ id: 'p-harriet', userId: 'u-harriet' }] })),
    },
    groundParticipant: { findMany: jest.fn(async () => [{ id: 'p-harriet', groundId: 'g-r04', userId: 'u-harriet', email: 'harriet@water.test', nameGiven: null, leftAt: null }]) },
    user: { findMany: jest.fn(async () => [{ id: 'u-harriet', firstName: 'Harriet', lastName: 'Achola' }]) },
    checkIn: { findMany: jest.fn(async () => []) },
    workItem: { findMany: jest.fn(async () => []) },
    itemEvidence: { findMany: jest.fn(async () => []) },
    recordEntry: { findMany: jest.fn(async () => [PUMP_LINE]) },
    groundDocument: { findMany: jest.fn(async () => [RECEIPT, SHEET]) },
  };
}

describe('a file tied to nothing backs nothing in Ask (fix round 26, N: D-04-R26-01)', () => {
  it('as Harriet, who sent the yield sheet: Ask is told the sheet is sent and backs nothing, and the receipt a proved line rests on is said as it was', async () => {
    const asked: string[] = [];
    const extract = jest.fn(async (_s: string, history: any[], tool: any) => {
      asked.push(String(history[0].content));
      return tool.name === 'which_to_open' ? { open: [] } : { found: true, lead: 'Your yield sheet is on the check-in, and nothing on the record rests on it yet.' };
    });
    await answerFromTheDocuments({ prisma: theRecord(), engine: aModelWhoseCheckFindsNothing({ extract }) }, { organizationId: 'o', userId: 'u-harriet', question: 'Are the yields for boreholes 1 and 2 backed by anything?' });
    const given = asked.join('\n');
    expect(given).toContain('Files you sent here, which keep any promise to send them: the pump receipt (Tuesday 12 January 2027); the R04 borehole yield sheet (Thursday 14 January 2027). Of these, only the pump receipt backs something on the record; the others are sent and tied to nothing, so they back nothing yet.');
  });
});
