import { assessTheConversation } from './assess-the-conversation';
import { WHAT_A_DOCUMENT_HOLDS_PROMPT } from '../documents/what-a-document-holds';

/**
 * A FILE IS HANDED TO THE READ WITH THE DAYS IT BEARS (recording 18, F4.E4).
 *
 * Tunde sent the Ministry's acknowledgement letter, dated 14 October 2026, with his wait on the spare parts IDEC. The read of his check-in was
 * handed the file by its name alone, gave no day the wait began, and Hajiya Fatima read that he had waited "since Thursday 7 January", the
 * day he said it. The reading of a document now gives the day it is dated, and a file everybody may open is handed with the days it bears.
 */
const LETTER = {
  fileName: 'photo sent on 7 January.jpeg', visibility: 'OPEN', origin: 'UPLOAD', uploaderNote: '',
  holds: { called: 'letter from the Ministry of Finance acknowledging the IDEC application', dates: [{ what: 'dated', when: '14 October 2026' }, { what: 'reply to IDEC application', when: 'by 30 November 2026' }] },
};

function tundesRead() {
  const given: string[] = [];
  const prisma: any = {
    checkIn: {
      findUnique: jest.fn(async () => ({
        id: 'ci-1', groundId: 'g-fed', participantId: 'p-tunde', sessionNumber: 1, startedAt: new Date('2027-01-07T08:30:00Z'), completedAt: new Date('2027-01-07T08:40:00Z'), whatWeHave: null, sessionReport: null,
        turns: [{ id: 't1', role: 'PERSON', content: 'We are still waiting on the Ministry for the spare parts IDEC.' }],
        participant: { partyType: 'PARTICIPANT', nameGiven: null, roleAsDescribed: null, user: { firstName: 'Tunde', lastName: 'Adeyemi', jobTitle: 'Liaison officer' } }, ground: { label: 'Federal requests' },
      })),
      findMany: jest.fn(async () => []),
      update: jest.fn(async () => ({})),
    },
    ground: { findUnique: jest.fn(async () => ({ whoSeesTargets: null })) },
    recordEntry: { findMany: jest.fn(async () => []) },
    groundObjective: { findMany: jest.fn(async () => []) },
    groundParticipant: { findMany: jest.fn(async () => []), findFirst: jest.fn(async () => null) },
    groundDocument: { findMany: jest.fn(async ({ where }: any) => (where?.participantId === 'p-tunde' && where?.isConversation === false ? [LETTER] : [])) },
  };
  const anthropic = { extract: jest.fn(async (_s: string, h: any[]) => { given.push(h[0].content); return { summary: '', nothingToRecord: [1] }; }) };
  return assessTheConversation({ prisma, anthropic: anthropic as any }, 'ci-1', { howItEnded: 'finished by the person', closedAt: new Date('2027-01-07T08:40:00Z') }).then(() => given[0]);
}

describe('a file is handed to the read with the days it bears (recording 18, F4.E4)', () => {
  it("Tunde's letter is handed with the day it is dated, so his wait can begin on it", async () => {
    expect(await tundesRead()).toContain('the letter from the Ministry of Finance acknowledging the IDEC application, which reads dated 14 October 2026, and reply to IDEC application by 30 November 2026');
  });

  it("the reading of a document gives the day it is dated", () => {
    expect(WHAT_A_DOCUMENT_HOLDS_PROMPT).toContain('Where it bears the day it was written or sent');
  });
});
