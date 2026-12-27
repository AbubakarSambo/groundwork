/**
 * A REPORT ON REQUEST READS THE PEOPLE STILL IN THE CHECK-IN, AS THE CHECK-IN'S OWN REPORT DOES (the 20 December demo run, F2.8).
 *
 * The admin who set up "National Assembly" described the bills while setting it up, then handed it to the lead and left it. The lead's annual
 * and quarterly reports read every participant row ever on the check-in, so his set-up words were lines of the work and the reports gave
 * him tasks on the sugar bill memo. The report now reads who is in it the way the check-in's own report does (theLinesAReportReads):
 * everybody whose place has not ended. Read through the real reader (theFactsOnRecord and its rule), never a copy of it.
 */
jest.mock('../assistant/a-quarter-or-a-year-by-asking', () => ({ theDeskInOneSentence: async () => null }));
jest.mock('../assistant/a-question-is-answered-from-the-documents', () => ({ theDocumentsTheyMayOpen: async () => [] }));
jest.mock('../alignment/the-reconciliation-runs', () => ({ theDifferencesThisReaderMayRead: async () => '' }));
jest.mock('../assistant/what-somebody-in-no-check-in-sends', () => ({ whatWasPassedToYou: async () => [], whatYouSentThatNoCheckInHeld: async () => null }));
jest.mock('../assistant/what-they-said-that-you-may-read', () => ({
  checkInsTheyMayRead: async () => [{ id: 'g-assembly', label: 'National Assembly', initiatorId: 'u-lead', level: 'lead' }],
}));
import { theSourcesThisReaderMayUse } from './the-sources-this-reader-may-use';

const people = 'the people in this check-in';
const anAssessment = (participantId: string, who: string, isTheLead: boolean, on: string, words: string) => ({
  kind: 'assessment', version: 1,
  about: { checkInId: `c-${participantId}`, groundId: 'g-assembly', participantId, who, isTheLead, sessionNumber: 1, endedAt: on },
  messages: [{ n: 1, turnId: 't1', where: 'check-in', at: on }],
  workUpdates: [{ id: 'w.0', words, from: [1], whoMaySee: people, saidWordForWord: true }],
});
const CHECK_INS = [
  /* The admin's set-up words, read as his first check-in on his own place, which ended when he handed it over. */
  { participantId: 'p-admin', sessionReport: anAssessment('p-admin', 'Abubakar Setup', false, '2027-01-04T09:17:00Z', 'The sugar bill is at the public hearing stage; the office will attend and send a memo.') },
  { participantId: 'p-ngozi', sessionReport: anAssessment('p-ngozi', 'Ngozi Eze', false, '2027-01-05T09:00:00Z', 'I am drafting the memo for the sugar bill hearing.') },
];
const PARTICIPANTS = [
  { id: 'p-lead', userId: 'u-lead', partyType: 'INITIATOR', managingOnly: true, leftAt: null, createdAt: new Date('2027-01-04'), user: { firstName: 'Fatima', lastName: 'Bello' } },
  { id: 'p-ngozi', userId: 'u-ngozi', partyType: 'PARTICIPANT', managingOnly: false, leftAt: null, createdAt: new Date('2027-01-04'), user: { firstName: 'Ngozi', lastName: 'Eze' } },
  { id: 'p-admin', userId: 'u-admin', partyType: 'PARTICIPANT', managingOnly: true, leftAt: new Date('2027-01-04T09:19:00Z'), createdAt: new Date('2027-01-04'), user: { firstName: 'Abubakar', lastName: 'Setup' } },
];
const ITEMS = [
  { id: 'i-sugar', kind: 'bill', name: 'National Sugar Development Council (Amendment) Bill 2026', stage: 'Public hearing', fields: {}, ownerParticipantId: 'p-ngozi' },
  { id: 'i-old', kind: 'bill', name: 'An old bill he kept', stage: 'Logged', fields: {}, ownerParticipantId: 'p-admin' },
];
const prisma: any = {
  person: { findFirst: async () => null, findMany: async () => [] },
  ground: {
    /* The where on participants is applied as the database applies it. */
    findUnique: async (args: any) => {
      const where = args?.select?.participants?.where ?? {};
      const participants = PARTICIPANTS.filter((p) => !('leftAt' in where) || p.leftAt === where.leftAt);
      return { label: 'National Assembly', scenario: 'TEAM_CHECK_IN', peersVisibleToEachOther: true, whoSeesTargets: 'EVERYBODY', participants, report: null };
    },
    findMany: async () => [],
  },
  checkIn: {
    findMany: async (args: any) => {
      const only: string[] | undefined = args?.where?.participantId?.in;
      return CHECK_INS.filter((c) => !only || only.includes(c.participantId)).map((c) => ({ sessionReport: c.sessionReport }));
    },
  },
  workItem: { findMany: async () => ITEMS },
  itemEvidence: { findMany: async () => [] },
  groundContextItem: { findMany: async () => [] },
  reportMaterial: { findMany: async () => [] },
  organizationMembership: { findUnique: async () => null },
};

const theCheckIn = async () => {
  const out = await theSourcesThisReaderMayUse(prisma, null, { userId: 'u-lead', organizationId: 'org-office', role: 'MEMBER', email: null }, { requestId: null, channel: 'chat' });
  return out.find((s) => s.id === 'checkin:g-assembly')?.text ?? '';
};

describe('a report on request reads the people still in the check-in (the 20 December demo run, F2.8)', () => {
  it('reads what Ngozi, who is in the work, said', async () => {
    expect(await theCheckIn()).toContain('Ngozi Eze said, work updates, their word: I am drafting the memo for the sugar bill hearing.');
  });

  it('never reads the admin who handed the check-in over as somebody in the work, so no line names him', async () => {
    const text = await theCheckIn();
    expect(text).not.toContain('Abubakar');
    expect(text).not.toContain('the office will attend and send a memo');
  });

  it('says how the line of the person still in it stands, as the record holds it', async () => {
    const text = await theCheckIn();
    expect(text).toContain('Each line says how it stands.');
    expect(text).toContain('- Tuesday 5 January 2027, Ngozi Eze said, work updates, their word: I am drafting the memo for the sugar bill hearing.');
  });

  it('keeps every item on record, and gives an item only the owner who is still in it', async () => {
    const text = await theCheckIn();
    /* Changed 24 December 2026 (one-source plan, step 4), wording only: each item as the check-in's account says it (theItemSaid). */
    expect(text).toContain("- National Sugar Development Council (Amendment) Bill 2026 is public hearing, as Ngozi Eze last said, with nothing filed that shows it yet.");
    expect(text).toContain('- An old bill he kept is written down, and nobody has said since that it has moved, with nothing filed that shows it yet.');
  });
});
