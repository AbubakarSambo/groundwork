/**
 * A REPORT SAYS AN ITEM AS THE ACCOUNT DOES, WITH THE LINE AS WHAT IT RESTS ON (recording 15, F2.8). Tunde answered "Has the reply on the
 * packaging machinery certificate come through yet?" with "Done.". The account moved the item to Done on his word, and Ask and the snapshot
 * said so. The three reports on request said he "reported a reply on the packaging filing without stating the outcome": they were given his
 * words as an assessment's fact with the assessment's own reading beside them ("the reply ... has come in"), a second reading of one word.
 * A line the record ties to an item now comes with the item as the account says it, and without that second reading. Rendered for Hajiya
 * Fatima, who runs the check-in, and for Tunde, whose line it is.
 */
jest.mock('../assistant/a-quarter-or-a-year-by-asking', () => ({ theDeskInOneSentence: async () => null }));
jest.mock('../assistant/a-question-is-answered-from-the-documents', () => ({ theDocumentsTheyMayOpen: async () => [] }));
jest.mock('../alignment/the-reconciliation-runs', () => ({ theDifferencesThisReaderMayRead: async () => '' }));
jest.mock('../assistant/what-somebody-in-no-check-in-sends', () => ({ whatWasPassedToYou: async () => [], whatYouSentThatNoCheckInHeld: async () => null }));
const mayRead: any[] = [];
jest.mock('../assistant/what-they-said-that-you-may-read', () => ({ checkInsTheyMayRead: async () => mayRead }));
jest.mock('../conversation/the-facts-on-record', () => {
  const actual = jest.requireActual('../conversation/the-facts-on-record');
  const people = 'the people in this check-in';
  const assessment = {
    kind: 'assessment', version: 1,
    about: { checkInId: 'c-4', groundId: 'g-fed', participantId: 'p-tunde', who: 'Tunde Adeyemi', isTheLead: false, sessionNumber: 4, endedAt: '2027-01-07T07:15:08Z' },
    messages: [{ n: 1, turnId: 't1', where: 'check-in', at: '2027-01-07T07:15:08Z' }],
    /* As recording 15's assessment held it: a work update and a claim, each with its own reading of the one word. */
    workUpdates: [{ id: 'w.0', words: 'Done.', from: [1], work: 'Import Duty Exemption Certificate for the packaging machinery', stage: 'reply received', details: [], whoMaySee: people, saidWordForWord: true }],
    claims: [{ id: 'c.0', words: 'Done.', from: [1], claim: "The Ministry of Finance's reply on the Import Duty Exemption Certificate for the packaging machinery has come in.", proof: 'said', whoMaySee: people, saidWordForWord: true }],
  };
  return { ...actual, theFactsOnRecord: async (_p: any, input: any) => actual.theFactsIn(assessment, input.reader) };
});
import { theSourcesThisReaderMayUse } from './the-sources-this-reader-may-use';
import { withTheStageKept, theStagesKept } from '../board/a-deals-stages-are-kept';

const PARTICIPANTS = [
  { id: 'p-fatima', userId: 'u-fatima', partyType: 'INITIATOR', leftAt: null, nameGiven: null, managingOnly: false, createdAt: new Date('2027-01-04'), user: { firstName: 'Fatima', lastName: 'Bello' } },
  { id: 'p-tunde', userId: 'u-tunde', partyType: 'PARTICIPANT', leftAt: null, nameGiven: null, managingOnly: false, createdAt: new Date('2027-01-04'), user: { firstName: 'Tunde', lastName: 'Adeyemi' } },
];
const DONE = { id: 'l-done', participantId: 'p-tunde', checkInId: 'c-4', type: 'PROGRESS', text: 'Done.', summary: 'Tunde reported that the reply from the Ministry of Finance on the packaging machinery certificate has come in.', standing: 'said', saidWordForWord: true, createdAt: new Date('2027-01-07T07:15:08Z'), disputedAt: null, replacedAt: null, participant: { groundId: 'g-fed', userId: 'u-tunde' }, checkIn: { sessionNumber: 4 } };
const PACKAGING = {
  id: 'i-pack', groundId: 'g-fed', kind: 'office item', name: 'Import Duty Exemption Certificate for the packaging machinery', stage: 'Done', dueAt: new Date('2027-01-05T12:00:00Z'),
  ownerParticipantId: 'p-tunde', sourceEntryId: null, createdAt: new Date('2027-01-04T09:28:27Z'),
  fields: { _stages: [{ stage: 'Waiting on someone else', on: '2027-01-04T09:28:27Z', by: 'check-in' }, { stage: 'Done', on: '2027-01-07T07:15:08Z', by: 'check-in', from: 'l-done' }] },
};
const prisma: any = {
  person: { findFirst: async () => null, findMany: async () => [] },
  ground: {
    findUnique: async () => ({ id: 'g-fed', label: 'Federal requests', scenario: 'CUSTOM', organizationId: 'o-halden', initiatorId: 'u-fatima', peersVisibleToEachOther: true, participants: PARTICIPANTS, report: null }),
    findMany: async () => [],
  },
  groundParticipant: { findMany: async () => PARTICIPANTS.map((p) => ({ ...p, groundId: 'g-fed' })) },
  organization: { findUnique: async () => ({ timeZone: 'Africa/Lagos' }) },
  recordEntry: { findMany: async () => [DONE] },
  workItem: { findMany: async () => [PACKAGING] },
  groundContextItem: { findMany: async () => [] },
  reportMaterial: { findMany: async () => [] },
};
const sourceFor = async (userId: string, level: 'lead' | 'own') => {
  mayRead.length = 0;
  mayRead.push({ id: 'g-fed', label: 'Federal requests', initiatorId: 'u-fatima', level });
  const out = await theSourcesThisReaderMayUse(prisma, null, { userId, organizationId: 'o-halden', role: 'LEAD', email: null }, { requestId: null, channel: 'chat' });
  return out.find((s) => s.id === 'checkin:g-fed')?.text ?? '';
};

describe('a report says an item as the account does (recording 15, F2.8)', () => {
  it('without the line the stage was put at by, the item is not tied to "Done.", which names nothing', async () => {
    const was = PACKAGING.fields._stages[1];
    PACKAGING.fields._stages[1] = { stage: 'Done', on: was.on, by: 'check-in' } as any;
    try {
      const text = await sourceFor('u-fatima', 'lead');
      expect(text).not.toContain('[line l-done');
    } finally { PACKAGING.fields._stages[1] = was; }
  });

  for (const [who, userId, level, sayer] of [['Hajiya Fatima', 'u-fatima', 'lead', 'Tunde Adeyemi'], ['Tunde', 'u-tunde', 'own', 'you']] as const) {
    it(`${who} is given "Done." with the item as the account says it, and no second reading of it`, async () => {
      const text = await sourceFor(userId, level);
      console.log(`WHAT THE REPORT WRITER IS GIVEN FOR ${who.toUpperCase()}\n${text}`);
      const line = text.split('\n').find((l) => l.includes(': Done.')) ?? '';
      expect(line).toContain(`${sayer} said`);
      expect(line).toContain('[line l-done, about [i-pack], which the record says stands now as follows: Import Duty Exemption Certificate for the packaging machinery is');
      expect(line).not.toMatch(/has come in|reply received/);
    });
  }

  it('a stage a check-in line puts an item at keeps that line as what it rests on', () => {
    const fields = withTheStageKept(PACKAGING.fields._stages.slice(0, 1).length ? { _stages: PACKAGING.fields._stages.slice(0, 1) } : {}, 'Done', new Date('2027-01-07T07:15:08Z'), 'check-in', null, 'l-done');
    expect(theStagesKept(fields).map((x) => [x.stage, x.from ?? null])).toEqual([['Waiting on someone else', null], ['Done', 'l-done']]);
  });
});
