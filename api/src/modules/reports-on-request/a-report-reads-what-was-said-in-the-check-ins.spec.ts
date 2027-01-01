/**
 * A REPORT ASKED FOR IN ASK READS WHAT WAS SAID, FROM THE ONE READER (20-day run, day 01, D-070 and D-093), AS EACH READER.
 *
 * Achieng asked Ask for a report on freight operations over four weeks, and read "none of Wairimu Kamau's specific shipments, clearances, or
 * loads were recorded", while Wairimu's four check-ins held 22, 19, 12 and 18 shipments: the report read only the check-in report's summary,
 * which holds no figures. It now reads theFactsOnRecord, as Ask does: whoever runs the check-in reads everybody's, somebody in it their own,
 * and an admin who does not run it reads the summary only.
 */
jest.mock('../assistant/a-quarter-or-a-year-by-asking', () => ({ theDeskInOneSentence: async () => null }));
jest.mock('../assistant/a-question-is-answered-from-the-documents', () => ({ theDocumentsTheyMayOpen: async () => [] }));
jest.mock('../alignment/the-reconciliation-runs', () => ({ theDifferencesThisReaderMayRead: async () => '' }));
jest.mock('../assistant/what-somebody-in-no-check-in-sends', () => ({ whatWasPassedToYou: async () => [], whatYouSentThatNoCheckInHeld: async () => null }));
const mayRead: any[] = [];
jest.mock('../assistant/what-they-said-that-you-may-read', () => ({ checkInsTheyMayRead: async () => mayRead }));
const asked: any[] = [];
jest.mock('../conversation/the-facts-on-record', () => {
  const actual = jest.requireActual('../conversation/the-facts-on-record');
  /* The check-ins as their assessments hold them, read through the real rule (theFactsIn and its mayRead), never a copy of it. */
  const people = 'the people in this check-in';
  const anAssessment = (participantId: string, who: string, isTheLead: boolean, on: string, parts: Record<string, any>) => ({
    kind: 'assessment', version: 1,
    about: { checkInId: `c-${participantId}-${on}`, groundId: 'g-freight', participantId, who, isTheLead, sessionNumber: 1, endedAt: on },
    messages: [{ n: 1, turnId: 't1', where: 'check-in', at: on }, { n: 2, turnId: null, where: 'setup', at: null }],
    ...parts,
  });
  const assessments = [
    anAssessment('p-wairimu', 'Wairimu Kamau', false, '2026-12-14T15:01:22Z', { numbers: [{ id: 'n.0', words: 'We cleared 22 shipments.', from: [1], figure: '22', measures: 'shipments cleared in Kenya', whoMaySee: people, saidWordForWord: true }] }),
    anAssessment('p-wairimu', 'Wairimu Kamau', false, '2027-01-04T15:09:06Z', { numbers: [{ id: 'n.0', words: 'We cleared 18 shipments.', from: [1], figure: '18', measures: 'shipments cleared in Kenya since last week', whoMaySee: people, saidWordForWord: true }] }),
    /* D-128: her notice came with the message, so the claim is proved and the file is a document on record. */
    anAssessment('p-wairimu', 'Wairimu Kamau', false, '2026-12-28T06:02:00Z', {
      claims: [{ id: 'c.0', words: "The berth wait is still 3 days; the shipping line's notice is attached.", from: [1], claim: 'The berth wait at Kilindini port is 3 days.', proof: 'proved', proofIs: "the shipping line's notice", whoMaySee: people, saidWordForWord: true }],
      documents: [{ id: 'd.0', words: "the shipping line's notice is attached.", from: [1], name: "the shipping line's notice", whoMaySee: people, saidWordForWord: true }],
    }),
    /* D-128: a quiet week the record set against nobody, and a claim the record found another person's line says otherwise. */
    anAssessment('p-musa', 'Musa Kiprono', false, '2027-01-04T15:07:00Z', {
      claims: [
        { id: 'c.0', words: 'Quiet week with the holidays.', from: [1], claim: 'Last week was quiet because of the holidays.', proof: 'said', whoMaySee: people, saidWordForWord: true },
        { id: 'c.1', words: 'The Simba papers are all filed.', from: [1], claim: 'The MV Simba papers are filed.', proof: 'said', whoMaySee: people, saidWordForWord: true, theRecord: 'says otherwise', otherLine: { who: 'Wairimu Kamau', on: '2027-01-04', words: 'Still waiting on Musa for the Simba certificate.', saidWordForWord: true } },
      ],
    }),
    anAssessment('p-thabo', 'Thabo Ndlovu', false, '2027-01-04T15:05:48Z', { numbers: [{ id: 'n.0', words: '11 loads in the first week.', from: [1], figure: '11', measures: 'South Africa loads handled', whoMaySee: people, saidWordForWord: true }] }),
    anAssessment('p-achieng', 'Achieng Otieno', true, '2027-01-04T16:00:00Z', {
      /* What the lead said about one person's work: read by her and by Musa alone (release review, round 4). */
      everythingElse: [{ id: 'e.0', words: "Musa keeps checking papers late, I'm worried about him.", from: [1], whoMaySee: 'the lead and whom it is about', aboutParticipantId: 'p-musa', saidWordForWord: true }],
      /* Her private note and a risk she named in setup. */
      setup: {
        privateNotes: [{ id: 's.0', words: 'Musa is slow to send papers, watch him.', from: [2], whoMaySee: 'the lead only', saidWordForWord: true }],
        risks: [{ id: 's.1', words: 'Wairimu may leave for a better offer in March.', from: [2], whoMaySee: 'the lead only', saidWordForWord: true }],
      },
    }),
  ];
  return {
    ...actual,
    theFactsOnRecord: async (_p: any, input: any) => {
      asked.push(input.reader);
      return assessments.flatMap((a) => actual.theFactsIn(a, input.reader));
    },
  };
});
import { theSourcesThisReaderMayUse, HOW_A_LINE_STANDS } from './the-sources-this-reader-may-use';

const ORG = 'org-baraka';
const FREIGHT = {
  label: 'Freight operations, weekly', scenario: 'TEAM_CHECK_IN', peersVisibleToEachOther: true,
  participants: [
    { id: 'p-achieng', userId: 'u-achieng', partyType: 'INITIATOR', createdAt: new Date('2026-12-01'), user: { firstName: 'Achieng', lastName: 'Otieno' } },
    { id: 'p-wairimu', userId: 'u-wairimu', partyType: 'PARTICIPANT', createdAt: new Date('2026-12-02'), user: { firstName: 'Wairimu', lastName: 'Kamau' } },
    { id: 'p-thabo', userId: 'u-thabo', partyType: 'PARTICIPANT', createdAt: new Date('2026-12-03'), user: { firstName: 'Thabo', lastName: 'Ndlovu' } },
  ],
  report: { theOpening: 'Across the four check-ins, the team reported on separate shipments, clearances and loads.', sharedPicture: '', agreements: [], divergences: [], centralQuestion: '', releasedAt: new Date('2027-01-04T16:00:00Z'), createdAt: new Date('2026-12-14'), builtAt: new Date('2027-01-04T15:09:06Z'), updatedAt: new Date('2027-01-04') },
};
const prisma: any = {
  person: { findFirst: async () => null, findMany: async () => [] },
  ground: { findUnique: async () => FREIGHT, findMany: async () => [] },
  groundContextItem: { findMany: async () => [] },
  reportMaterial: { findMany: async () => [] },
};
const sourceFor = async (userId: string, level: 'lead' | 'own' | 'shared') => {
  mayRead.length = 0;
  mayRead.push({ id: 'g-freight', label: 'Freight operations, weekly', initiatorId: 'u-achieng', level });
  const out = await theSourcesThisReaderMayUse(prisma, null, { userId, organizationId: ORG, role: 'LEAD', email: null }, { requestId: null, channel: 'chat' });
  return out.find((s) => s.id === 'checkin:g-freight')?.text ?? '';
};

describe('a report asked for in Ask reads what was said in the check-ins (D-070, D-093)', () => {
  it('Achieng, who runs it, reads Wairimu\'s and Thabo\'s figures with their days and how each stands, first, and not the prose summary beside them', async () => {
    const text = await sourceFor('u-achieng', 'lead');
    /* The header now says what each standing means on the record (D-128), so it is read from where it is written. */
    expect(text.startsWith(`${HOW_A_LINE_STANDS}\n`)).toBe(true);
    expect(text).not.toContain('Across the four check-ins, the team reported');
    expect(text).toContain('Wairimu Kamau said, numbers, their word: We cleared 22 shipments. (22, for shipments cleared in Kenya)');
    expect(text).toContain('Wairimu Kamau said, numbers, their word: We cleared 18 shipments.');
    expect(text).toContain('Thabo Ndlovu said, numbers, their word: 11 loads in the first week.');
    expect(asked.pop()).toEqual({ kind: 'everybody in the check-in' });
  });

  /* Release review, round 4: the report is made to be emailed and shared, and the lead's own reader carried her private notes into it. */
  /* 31 December 2026: Ask reads what somebody said outside a check-in from the account's lines, and the report read only the assessments. */
  it('reads what somebody said outside a check-in, as Ask does, and never a line about one person', async () => {
    const line = (id: string, text: string, aboutParticipantId: string | null = null) => ({ id, participantId: 'p-thabo', aboutParticipantId, checkInId: null, type: 'PROGRESS', text, createdAt: new Date('2027-01-08T08:00:00Z'), saidWordForWord: true, replacedAt: null, disputedAt: null });
    prisma.recordEntry = { findMany: async () => [line('l1', 'The supplier says the 12 tablets will arrive on Tuesday 12 January.'), line('l2', 'Wairimu is always late.', 'p-wairimu')] };
    try {
      const text = await sourceFor('u-achieng', 'lead');
      expect(text).toContain('Friday 8 January 2027, Thabo Ndlovu said, outside a check-in, their word: The supplier says the 12 tablets will arrive on Tuesday 12 January.');
      expect(text).not.toContain('always late');
    } finally { delete prisma.recordEntry; }
  });

  it('never carries what only the lead may see into a report made to share: her private notes and the risks she named', async () => {
    const text = await sourceFor('u-achieng', 'lead');
    expect(text).not.toContain('slow to send papers');
    expect(text).not.toContain('better offer');
    expect(text).toContain('We cleared 22 shipments.');
  });

  /* Release review, round 4: the filter dropped only items labelled "the lead only", so what the lead said about one person went in. */
  it('never carries what the lead said about one person into it, which only she and that person may read', async () => {
    const text = await sourceFor('u-achieng', 'lead');
    expect(text).not.toContain('worried about him');
    expect(text).not.toContain('checking papers late');
  });

  /* D-128: "the shipping line's notice is attached." was given as her word beside the proved claim, and the report said the notice was not provided. */
  it('reads a file on record as proven, both the claim it came with and the file itself, and says what proven means', async () => {
    const text = await sourceFor('u-achieng', 'lead');
    expect(text).toContain("Wairimu Kamau said, claims, proven: The berth wait is still 3 days; the shipping line's notice is attached.");
    expect(text).toContain("Wairimu Kamau said, documents, proven: the shipping line's notice is attached.");
    expect(text).not.toContain("documents, their word");
    expect(text).toContain('Proven means the file or link they sent with it is on record, so it was supplied.');
  });

  /* D-128: Musa's quiet week and Wairimu's 18 clearances were called a direct conflict; only a disagreement the record holds is given. */
  it('gives another person\'s line beside a claim only where the record found it says otherwise', async () => {
    const text = await sourceFor('u-achieng', 'lead');
    expect(text).toContain('Musa Kiprono said, claims, their word: The Simba papers are all filed. (The MV Simba papers are filed.) Wairimu Kamau said otherwise on Monday 4 January 2027: "Still waiting on Musa for the Simba certificate."');
    const quiet = text.split('\n').find((l) => l.includes('Quiet week with the holidays.')) ?? '';
    expect(quiet).not.toContain('said otherwise');
  });

  it('says the words came from the check-in itself, not from a report', async () => {
    mayRead.length = 0;
    mayRead.push({ id: 'g-freight', label: 'Freight operations, weekly', initiatorId: 'u-achieng', level: 'lead' });
    const out = await theSourcesThisReaderMayUse(prisma, null, { userId: 'u-achieng', organizationId: ORG, role: 'LEAD', email: null }, { requestId: null, channel: 'chat' });
    expect(out.find((s) => s.id === 'checkin:g-freight')?.label).toBe('the check-in "Freight operations, weekly"');
  });

  it('Thabo, who takes part, reads his own words as "you", and nobody else\'s', async () => {
    const text = await sourceFor('u-thabo', 'own');
    expect(text).toContain('you said, numbers, their word: 11 loads in the first week.');
    expect(text).not.toContain('cleared 22 shipments');
    expect(text).not.toContain('Wairimu Kamau said');
    expect(asked.pop()).toEqual({ kind: 'everybody in the check-in' });
  });

  it('an admin or a department head who does not run it reads the summary only, never anybody\'s words', async () => {
    asked.length = 0;
    const text = await sourceFor('u-ceo', 'shared');
    expect(text).toContain('Across the four check-ins');
    expect(text).not.toContain('said, numbers');
    expect(asked).toEqual([]);
  });
});
