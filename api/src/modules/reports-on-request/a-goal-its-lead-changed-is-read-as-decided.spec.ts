/**
 * A GOAL ITS LEAD CHANGED IS READ AS DECIDED (31 December, the tutorial film). Zainab said the start of fieldwork "may need to move", and ten
 * minutes later Adam moved it on WhatsApp from 11 to 13 January. Ask said so; the client report said it "may move" and asked Adam to decide it,
 * because it was given the goal's new day and never the change. The change comes from the one log Ask and the board read.
 */
jest.mock('../assistant/a-quarter-or-a-year-by-asking', () => ({ theDeskInOneSentence: async () => null }));
jest.mock('../assistant/a-question-is-answered-from-the-documents', () => ({ theDocumentsTheyMayOpen: async () => [] }));
jest.mock('../alignment/the-reconciliation-runs', () => ({ theDifferencesThisReaderMayRead: async () => '' }));
jest.mock('../assistant/what-somebody-in-no-check-in-sends', () => ({ whatWasPassedToYou: async () => [], whatYouSentThatNoCheckInHeld: async () => null }));
const mayRead: any[] = [];
jest.mock('../assistant/what-they-said-that-you-may-read', () => ({ checkInsTheyMayRead: async () => mayRead }));
const mockSaid = (who: string, participantId: string, on: string, words: string) => ({ groundId: 'g', checkInId: `c-${participantId}`, itemId: words, participantId, aboutParticipantId: null, who, isTheLead: false, sessionNumber: 1, on, section: 'workUpdates', words, detail: null, proof: 'said' });
jest.mock('../conversation/the-facts-on-record', () => ({
  ...jest.requireActual('../conversation/the-facts-on-record'),
  theFactsOnRecord: async () => [
    mockSaid('Zainab Musa', 'p-zainab', '2027-01-08T08:05:43Z', 'We may need to move the start of fieldwork to Wednesday.'),
    mockSaid('Tunde Ade', 'p-tunde', '2027-01-08T09:30:00Z', 'The tablets are here.'),
  ],
}));
import { theSourcesThisReaderMayUse } from './the-sources-this-reader-may-use';
import { WHAT_THE_RECORD_HOLDS, READ_ACROSS_PROMPT, WRITE_A_SECTION_PROMPT, FRAME_THE_REPORT_PROMPT } from './writing-the-report';

const person = (id: string, firstName: string, lastName: string, partyType = 'PARTICIPANT') => ({ id: `p-${id}`, userId: `u-${id}`, partyType, leftAt: null, nameGiven: null, managingOnly: false, createdAt: new Date('2027-01-04'), user: { firstName, lastName } });
const PEOPLE = [person('adam', 'Adam', 'Yusuf', 'INITIATOR'), person('zainab', 'Zainab', 'Musa'), person('tunde', 'Tunde', 'Ade')];
const goal = (id: string, name: string, owner: string | null, dueOn: string | null, target: number | null = null) => ({ id, groundId: 'g', name, target, count: 0, ownerParticipantId: owner, dueOn: dueOn ? new Date(dueOn) : null, createdAt: new Date('2027-01-04') });
const change = (objectiveId: string, toName: string, fromNames: string[], at: string) => ({ objectiveId, toName, fromNames, from: null, to: null, because: null, stopsTheWork: false, byParticipantId: 'p-adam', said: null, at });
const LOG = { targetChanges: [
  change('o-field', 'Start fieldwork in Kaduna', ['Zainab Musa’s “Start fieldwork in Kaduna”, due on Monday 11 January'], '2027-01-08T08:15:46Z'),
  /* Tunde's own number, which each person reads only for themselves here: no item holds it, so a report made to be shared never does. */
  change('o-calls', 'Make 30 calls a week', ['Tunde Ade’s “Make 50 calls a week”'], '2027-01-08T08:16:00Z'),
] };
const prisma: any = {
  person: { findFirst: async () => null, findMany: async () => [] },
  ground: { findUnique: async () => ({ id: 'g', label: 'Farmer Savings Study', scenario: 'CUSTOM', organizationId: 'o', initiatorId: 'u-adam', peersVisibleToEachOther: true, whoSeesTargets: 'THEIR_OWN', groundAuditLog: LOG, participants: PEOPLE, report: null }), findMany: async () => [] },
  groundParticipant: { findMany: async () => PEOPLE.map((p) => ({ ...p, groundId: 'g' })) },
  groundObjective: { findMany: async () => [goal('o-field', 'Start fieldwork in Kaduna', 'p-zainab', '2027-01-13'), goal('o-calls', 'Make 30 calls a week', 'p-tunde', null, 30)] },
  organization: { findUnique: async () => ({ timeZone: 'Africa/Lagos' }) },
  recordEntry: { findMany: async () => [] },
  workItem: { findMany: async () => [{ id: 'plan-o-field', groundId: 'g', kind: 'milestone', name: 'Start fieldwork in Kaduna', stage: 'At risk', dueAt: null, ownerParticipantId: 'p-zainab', sourceEntryId: null, createdAt: new Date('2027-01-04'), fields: { _plan: 'o-field' } }] },
  groundContextItem: { findMany: async () => [] },
  reportMaterial: { findMany: async () => [] },
};
const readBy = async (userId: string, level: 'lead' | 'own', period: any = null) => {
  mayRead.splice(0, mayRead.length, { id: 'g', label: 'Farmer Savings Study', initiatorId: 'u-adam', level });
  const out = await theSourcesThisReaderMayUse(prisma, null, { userId, organizationId: 'o', role: 'LEAD', email: null }, { requestId: null, channel: 'chat', period });
  return out.find((s) => s.id === 'checkin:g')?.text ?? '';
};

describe('a goal its lead changed is read as decided', () => {
  it('Adam’s report is given the change, from which day to which, after the "may" it settles and before what was said later', async () => {
    const text = await readBy('u-adam', 'lead');
    const line = text.split('\n').find((l) => l.includes('changed the goal')) ?? '';
    expect(line).toMatch(/^- Friday 8 January( 2027)?, you, who run the check-in, changed the goal “Start fieldwork in Kaduna”\. This is decided\./);
    expect(line).toContain('Before that, the goal was Zainab Musa’s “Start fieldwork in Kaduna”, due on Monday 11 January.');
    expect(line).toMatch(/Start fieldwork in Kaduna is due on Wednesday 13 January( 2027)?\./);
    expect(text.indexOf('may need to move')).toBeLessThan(text.indexOf(line));
    expect(text.indexOf(line)).toBeLessThan(text.indexOf('The tablets are here.'));
  });

  it('a number only its own person reads is in no report, before or after the change', async () => {
    expect(await readBy('u-adam', 'lead')).not.toMatch(/calls a week/);
  });

  it('Zainab reads that her goal changed and who changed it, and Tunde reads nothing of it', async () => {
    const hers = await readBy('u-zainab', 'own');
    expect(hers).toContain('Adam Yusuf, who runs the check-in, changed the goal “Start fieldwork in Kaduna”.');
    expect(hers).not.toContain('Before that');
    expect(await readBy('u-tunde', 'own')).not.toContain('changed the goal');
  });

  it('the readings, each section and the frame are all told a decision settles what was said before it', () => {
    expect(WHAT_THE_RECORD_HOLDS).toContain('What whoever runs the work decided settles what was said about it before');
    for (const p of [READ_ACROSS_PROMPT, WRITE_A_SECTION_PROMPT, FRAME_THE_REPORT_PROMPT]) expect(p).toContain(WHAT_THE_RECORD_HOLDS);
  });
});
