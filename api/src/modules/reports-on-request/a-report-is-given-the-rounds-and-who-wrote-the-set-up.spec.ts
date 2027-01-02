/**
 * A REPORT IS GIVEN EACH CHECK-IN'S ROUNDS FROM THE RECORD, AND EACH SET-UP LINE WITH WHO WROTE IT (DIL Abuja recording 24, F2.1A, F4.E4A).
 * Reports on request were given a check-in as prose, and wrote "nobody has answered the five check-in questions" of the National Assembly
 * check-in, which asks two questions that Ngozi had answered, and "nobody has answered check-in 2" when she and Tunde had. The plan Patience
 * wrote down when she set the check-in up was read as Ngozi's. Now the writer is given how many questions the check-in asks and, for each
 * round, when it opened and who answered it, cut for each reader; and each line written down on the check-in with who wrote it and when.
 * Rendered as Hajiya Fatima (who runs it), as Ngozi (in it, colleagues hidden from each other), and as a manager outside it.
 */
jest.mock('../assistant/a-quarter-or-a-year-by-asking', () => ({ theDeskInOneSentence: async () => null }));
jest.mock('../assistant/a-question-is-answered-from-the-documents', () => ({ theDocumentsTheyMayOpen: async () => [] }));
jest.mock('../alignment/the-reconciliation-runs', () => ({ theDifferencesThisReaderMayRead: async () => '' }));
jest.mock('../assistant/what-somebody-in-no-check-in-sends', () => ({ whatWasPassedToYou: async () => [], whatYouSentThatNoCheckInHeld: async () => null }));
jest.mock('../conversation/the-facts-on-record', () => ({ ...jest.requireActual('../conversation/the-facts-on-record'), theFactsOnRecord: async () => [] }));
const mayRead: any[] = [];
jest.mock('../assistant/what-they-said-that-you-may-read', () => ({ checkInsTheyMayRead: async () => mayRead }));
import { theRoundsSaid } from '../account/the-facts-said';
import { theAccountForThisReader } from '../account/the-account-for-this-reader';
import type { TheAccount } from '../account/the-account';
import { theSourcesThisReaderMayUse } from './the-sources-this-reader-may-use';

const at = (s: string) => new Date(s);
const person = (participantId: string) => ({ participantId, promises: { kept: [], late: [], notDone: [], calledOff: [], open: [] }, claims: { said: 0, shown: 0 }, checkIns: { due: 2, made: 2, started: 0, missed: 0, onTime: 2, onTimeInARow: 2 }, notReadYet: [], waitsOn: [], waitedOnBy: [] });
const ACCOUNT = {
  groundId: 'g-na', asOf: at('2027-01-08T12:00:00Z'),
  wall: { initiatorId: 'u-fatima', theLeadsParticipantId: 'p-fatima', peersVisibleToEachOther: false, whoSeesTargets: null, scenario: 'CUSTOM', participants: [{ id: 'p-fatima', userId: 'u-fatima' }, { id: 'p-ngozi', userId: 'u-ngozi' }, { id: 'p-tunde', userId: 'u-tunde' }] },
  targets: [], items: [], waits: [], promises: [], lines: [], documents: [],
  people: [person('p-fatima'), person('p-ngozi'), person('p-tunde')],
  checkIn: {
    groundId: 'g-na', round: null, answered: ['p-ngozi', 'p-tunde'],
    sessions: [
      { number: 1, people: [{ participantId: 'p-ngozi', checkIns: [{ opensOn: at('2027-01-07T07:00:00Z'), answeredOn: at('2027-01-07T09:00:00Z') }] }, { participantId: 'p-tunde', checkIns: [{ opensOn: at('2027-01-07T07:00:00Z'), answeredOn: at('2027-01-07T10:00:00Z') }] }] },
      { number: 2, people: [{ participantId: 'p-ngozi', checkIns: [{ opensOn: at('2027-01-08T07:00:00Z'), answeredOn: at('2027-01-08T08:00:00Z') }] }, { participantId: 'p-tunde', checkIns: [{ opensOn: at('2027-01-08T07:00:00Z'), answeredOn: null }] }] },
    ],
    stillOpen: { items: [], waits: [], promises: [] }, counts: { items: 0, done: 0, waitsOpen: 0, waitsEnded: 0, promisesOpen: 0, linesSaid: 0, linesShown: 0 }, withADocument: 0, nextOpens: null, corrections: [],
  },
} as unknown as TheAccount;
const NAMES: Record<string, string> = { 'p-ngozi': 'Ngozi Eze', 'p-tunde': 'Tunde Adeyemi' };
const QUESTIONS = ['Which bills moved this week, and to which stage?', 'What does the office need to do about them?'];

describe('a report is given the rounds from the record (recording 24, F2.1A, F4.E4A)', () => {
  it('as Hajiya Fatima, who runs it: the two questions, and who answered each round', () => {
    const said = theRoundsSaid(ACCOUNT, (pid) => NAMES[pid ?? ''] ?? null, QUESTIONS);
    console.log(`WHAT THE WRITER IS GIVEN FOR FATIMA\n${said.join('\n')}`);
    expect(said).toEqual([
      'The lead wants to find out 2 things. Which bills moved this week, and to which stage? What does the office need to do about them?',
      'Check-in 1 opened on Thursday 7 January. Ngozi Eze answered it on Thursday 7 January. Tunde Adeyemi answered it on Thursday 7 January.',
      'Check-in 2 opened on Friday 8 January. Ngozi Eze answered it on Friday 8 January. Tunde Adeyemi has not answered it.',
    ]);
  });

  it('as Ngozi, where colleagues do not see each other: only her own answers', () => {
    const cut = theAccountForThisReader(ACCOUNT, { participantId: 'p-ngozi', runsIt: false, onlyTheirOwn: true });
    const said = theRoundsSaid(cut, (pid) => (pid === 'p-ngozi' ? 'you' : NAMES[pid ?? ''] ?? null), QUESTIONS);
    console.log(`WHAT THE WRITER IS GIVEN FOR NGOZI\n${said.join('\n')}`);
    expect(said.slice(1)).toEqual(['Check-in 1 opened on Thursday 7 January. You answered it on Thursday 7 January.', 'Check-in 2 opened on Friday 8 January. You answered it on Friday 8 January.']);
    expect(said.join(' ')).not.toContain('Tunde');
  });

  it('as a manager outside it: how many answered, never who, and not the questions', () => {
    const cut = theAccountForThisReader(ACCOUNT, { participantId: null, runsIt: false, outside: true });
    const said = theRoundsSaid(cut, null);
    console.log(`WHAT THE WRITER IS GIVEN FOR A MANAGER OUTSIDE IT\n${said.join('\n')}`);
    expect(said).toEqual(['Check-in 1 opened on Thursday 7 January. 2 of the 2 people asked answered it.', 'Check-in 2 opened on Friday 8 January. 1 of the 2 people asked answered it.']);
  });
});

describe('a set-up line is given with who wrote it and when (recording 24)', () => {
  const PARTICIPANTS = [
    { id: 'p-fatima', userId: 'u-fatima', leftAt: null, nameGiven: null, managingOnly: false, user: { firstName: 'Fatima', lastName: 'Bello' } },
    { id: 'p-ngozi', userId: 'u-ngozi', leftAt: null, nameGiven: null, managingOnly: false, user: { firstName: 'Ngozi', lastName: 'Eze' } },
  ];
  const prisma: any = {
    person: { findFirst: async () => null, findMany: async () => [] },
    ground: { findUnique: async () => ({ id: 'g-na', label: 'National Assembly', scenario: 'CUSTOM', initiatorId: 'u-fatima', peersVisibleToEachOther: false, subjectsToCover: QUESTIONS.map((ask) => ({ ask })), participants: PARTICIPANTS, report: null }), findMany: async () => [] },
    groundParticipant: { findMany: async () => PARTICIPANTS },
    organization: { findUnique: async () => ({ timeZone: 'Africa/Lagos' }) },
    recordEntry: { findMany: async () => [] },
    workItem: { findMany: async () => [] },
    user: { findMany: async () => [{ id: 'u-patience', firstName: 'Patience', lastName: 'Okafor' }] },
    groundContextItem: { findMany: async () => [{ text: 'Write a memo on the Sugar Council bill before second reading', createdAt: at('2027-01-04T09:00:00Z'), authorUserId: 'u-patience' }] },
    reportMaterial: { findMany: async () => [] },
  };
  for (const [who, userId, level] of [['Hajiya Fatima', 'u-fatima', 'lead'], ['Ngozi', 'u-ngozi', 'own']] as const) {
    it(`as ${who}, the plan is Patience's, written on the day she set it up`, async () => {
      mayRead.length = 0;
      mayRead.push({ id: 'g-na', label: 'National Assembly', initiatorId: 'u-fatima', level });
      const out = await theSourcesThisReaderMayUse(prisma, null, { userId, organizationId: 'o-dil', role: 'LEAD', email: null }, { requestId: null, channel: 'chat' });
      const refs = out.find((s) => s.id === 'refs:g-na');
      console.log(`WHAT THE WRITER IS GIVEN FOR ${who.toUpperCase()}\n${refs?.label}\n${refs?.text}`);
      expect(refs?.label).toBe('What was written down about "National Assembly", with who wrote each line and when');
      expect(refs?.text).toBe('- Write a memo on the Sugar Council bill before second reading. Patience Okafor wrote this down on Monday 4 January 2027.');
      expect(out.find((s) => s.id === 'checkin:g-na')?.text ?? '').toContain('The lead wants to find out 2 things.');
    });
  }
});
