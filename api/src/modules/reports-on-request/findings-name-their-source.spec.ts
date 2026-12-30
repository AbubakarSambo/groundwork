/**
 * FINDINGS NAME THEIR SOURCE, AND GROUNDWORK'S OWN BOOKKEEPING IS NEVER ONE (the 21 December demo run, F4.E6 and F5.E7).
 *
 * Hajiya Fatima's report called Tunde's letter "photo sent on 7 January.jpeg" in one line and "Tunde's letter from the Ministry of Finance"
 * as a source, cited that letter for the Apapa container news Tunde gave in a voice note, told her that "status logs disagree with the
 * files", and read "Ngozi Eze can supply A dated ... log". Checked here as the writer receives it and as she reads it:
 *   - a line on the record names each document by the one name its source has;
 *   - the work list is said to be Groundwork's own, and every writer is told never to write about it and to cite only where a fact came from;
 *   - "can supply" is followed by a small letter.
 */
jest.mock('../assistant/a-quarter-or-a-year-by-asking', () => ({ theDeskInOneSentence: async () => null }));
const LETTER = { id: 'doc-letter', groundId: 'g-federal', storedAs: 'photo sent on 7 January.jpeg', fileName: "Tunde's letter from the Ministry of Finance about the IDEC application, 7 January", content: 'The Ministry of Finance acknowledges receipt of your application of 14 October 2026.', sentOn: new Date('2027-01-07T08:07:00Z') };
jest.mock('../assistant/a-question-is-answered-from-the-documents', () => ({ theDocumentsTheyMayOpen: async () => [LETTER] }));
jest.mock('../alignment/the-reconciliation-runs', () => ({ theDifferencesThisReaderMayRead: async () => '' }));
jest.mock('../assistant/what-somebody-in-no-check-in-sends', () => ({ whatWasPassedToYou: async () => [], whatYouSentThatNoCheckInHeld: async () => null }));
jest.mock('../assistant/what-they-said-that-you-may-read', () => ({ checkInsTheyMayRead: async () => [{ id: 'g-federal', label: 'Federal requests', initiatorId: 'u-fatima', level: 'lead' }] }));
jest.mock('../conversation/the-facts-on-record', () => {
  const actual = jest.requireActual('../conversation/the-facts-on-record');
  const people = 'the people in this check-in';
  const tunde = {
    kind: 'assessment', version: 1,
    about: { checkInId: 'c-tunde', groundId: 'g-federal', participantId: 'p-tunde', who: 'Tunde Adeyemi', isTheLead: false, sessionNumber: 1, endedAt: '2027-01-07T08:10:00Z' },
    messages: [{ n: 1, turnId: 't1', where: 'check-in', at: '2027-01-07T08:05:00Z' }, { n: 2, turnId: 't2', where: 'check-in', at: '2027-01-07T08:07:00Z' }],
    claims: [
      { id: 'c.0', words: 'Two 40-foot containers of spare parts reached Apapa on 23 December.', from: [1], claim: 'Two containers of spare parts reached Apapa Port on 23 December 2026.', proof: 'said', whoMaySee: people, saidWordForWord: true },
      { id: 'c.1', words: "The ministry's letter for our IDEC on the sugar refinery spare parts.", from: [2], claim: 'The Ministry of Finance confirmed receipt of the application.', proof: 'proved', proofIs: 'photo sent on 7 January.jpeg', whoMaySee: people, saidWordForWord: true },
    ],
  };
  return { ...actual, theFactsOnRecord: async (_p: any, input: any) => actual.theFactsIn(tunde, input.reader) };
});

import { theSourcesThisReaderMayUse, THE_WORK_ON_RECORD } from './the-sources-this-reader-may-use';
import { WRITE_A_SECTION_PROMPT, FRAME_THE_REPORT_PROMPT, READ_ACROSS_PROMPT, WRITE_A_SECTION_SCHEMA, aWrittenReportFromTheReadings } from './writing-the-report';
import { theReportInTheChat } from './the-report-files';

const prisma: any = {
  person: { findFirst: async () => null, findMany: async () => [] },
  ground: {
    findUnique: async () => ({
      label: 'Federal requests', scenario: 'TEAM_CHECK_IN', peersVisibleToEachOther: true, report: null,
      participants: [
        { id: 'p-fatima', userId: 'u-fatima', partyType: 'INITIATOR', createdAt: new Date('2027-01-01'), user: { firstName: 'Fatima', lastName: 'Bello' } },
        { id: 'p-tunde', userId: 'u-tunde', partyType: 'PARTICIPANT', createdAt: new Date('2027-01-02'), user: { firstName: 'Tunde', lastName: 'Adeyemi' } },
      ],
    }),
    findMany: async () => [],
  },
  workItem: { findMany: async () => [{ id: 'w1', kind: 'request', name: 'TED/IDEC/2026/0418 sugar refinery spare parts', stage: 'Done', fields: { value: '₦185,000,000', proof: 'photo sent on 7 January.jpeg' }, ownerParticipantId: 'p-tunde' }] },
  itemEvidence: { findMany: async () => [] },
  groundContextItem: { findMany: async () => [] },
  reportMaterial: { findMany: async () => [] },
};

describe('findings name their source', () => {
  it('names each document by the one name its source has, in what was said and in the work list alike', async () => {
    const out = await theSourcesThisReaderMayUse(prisma, null, { userId: 'u-fatima', organizationId: 'org-halden', role: 'LEAD', email: null }, { requestId: null, channel: 'whatsapp' });
    const checkIn = out.find((s) => s.id === 'checkin:g-federal')!.text;
    expect(checkIn).not.toContain('photo sent on 7 January.jpeg');
    expect(checkIn).toContain("proof Tunde's letter from the Ministry of Finance about the IDEC application, 7 January");
    /* The voice-note news is a line of the check-in, never folded into the letter. */
    expect(checkIn).toContain('Two 40-foot containers of spare parts reached Apapa on 23 December.');
    expect(out.find((s) => s.id === 'document:doc-letter')!.label).toBe(`${LETTER.fileName}, in "Federal requests"`);
  });

  it('says the work list is Groundwork\'s own, and tells every writer never to report on it and to cite only where a fact came from', async () => {
    expect(THE_WORK_ON_RECORD).toMatch(/^This is Groundwork's own list of the work/);
    for (const prompt of [READ_ACROSS_PROMPT, WRITE_A_SECTION_PROMPT, FRAME_THE_REPORT_PROMPT]) {
      expect(prompt).toContain('never write about the list itself');
      expect(prompt).toContain('Give a line the ids of only the sources its facts come from');
    }
  });

  /*
   * Changed 21 December 2026 (F2.8): the files put the first word in lower case, which turned "October" into "october" ("can supply october to
   * December 2026 activity logs"). The model now writes the words to follow "can supply", and the files keep them as written.
   */
  it('reads "can supply a dated log" and "can supply October to December 2026 activity logs", as the model is asked to write them', () => {
    const props = (WRITE_A_SECTION_SCHEMA.input_schema.properties as any);
    expect(JSON.stringify(props)).toContain('written to follow \\"can supply\\"');
    const w: any = {
      title: 'Abuja liaison office report', summary: [], knowFirst: [], decisions: [], sections: [], register: [], evidence: [], sources: [], summaryAsBullets: false,
      gaps: [
        { gap: 'The record does not show which bills moved between October and December', limits: '', recordsNeeded: 'a dated October to December 2026 log of each bill', who: 'Ngozi Eze', beforeFinal: true, sources: [] },
        { gap: 'No activity reports are on file for the quarter', limits: '', recordsNeeded: 'October to December 2026 activity logs', who: 'Tunde Adeyemi', beforeFinal: true, sources: [] },
        { gap: 'No approval is on file', limits: '', recordsNeeded: 'IDEC approval letters', who: 'Tunde Adeyemi', beforeFinal: true, sources: [] },
      ],
    };
    const said = theReportInTheChat(w, { on: new Date('2027-01-11'), documents: 0, channel: 'email', formats: ['docx'], went: { emailedTo: null, sentHere: [], attached: true } });
    expect(said).toContain('Ngozi Eze can supply a dated October to December 2026 log of each bill.');
    expect(said).toContain('Tunde Adeyemi can supply October to December 2026 activity logs.');
    expect(said).toContain('Tunde Adeyemi can supply IDEC approval letters.');
    expect(said).not.toMatch(/october/);
  });

  it('starts with a capital letter where the one who holds the record is a team', () => {
    const w = aWrittenReportFromTheReadings({
      title: 'Monthly cashflow report', summary: ['One payment came in.'], sections: [{ heading: 'Payments', blocks: [{ kind: 'line', text: 'One payment came in.', sourceIds: [] }] }],
      gaps: [{ gap: 'Spending for November is not on file', recordsNeeded: 'a full log of expenses', who: 'the finance team', sourceIds: [] }],
    }, [], []);
    const said = theReportInTheChat(w!, { on: new Date('2027-12-01'), documents: 0, channel: 'email', formats: ['docx'], went: { emailedTo: null, sentHere: [], attached: true } });
    expect(said).toContain('not on file. The finance team can supply a full log of expenses.');
  });
});
