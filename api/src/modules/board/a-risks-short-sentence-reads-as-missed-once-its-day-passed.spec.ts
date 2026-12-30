/**
 * A RISK'S SHORT SENTENCE READS AS MISSED ONCE ITS DAY HAS PASSED (recording 18, F2.5).
 *
 * Hajiya Fatima's morning lists each risk in one short sentence. The model wrote it once, tensed against the day it wrote it, and on
 * Wednesday 6 January, a day the model could not be reached to write it again, her list said the packaging machinery IDEC "could miss its
 * deadline on Tuesday 5 January", the day before. The model now writes the sentence as it reads while the day is to come and as it reads
 * once the day has passed; which is said is read against the day the list is read, by code, as the latest useful day is.
 */
import { theRisksAsThisReaderReadsThem, theRiskKeptOn, theShortSentenceOn, onlyTheRisksThatHold, THE_RISK_WRITER_PROMPT, RISK_KEPT } from './the-risk-writer';

const COMING = 'The ₦92,500,000 packaging machinery IDEC could miss its deadline on Tuesday 5 January.';
const PASSED = 'The ₦92,500,000 packaging machinery IDEC missed its deadline on Tuesday 5 January.';

const KEPT = {
  key: 'i-packaging|2027-01-05', says: { toTheLead: 'The Ministry of Finance has not replied on the packaging machinery IDEC.', toTheTeam: null }, actBy: '2027-01-05',
  inShort: COMING, inShortOncePassed: { day: '2027-01-05', says: PASSED },
  cost: null, restsOn: null, restsOnShared: true, actsParticipantId: null, cameFrom: null, aboutDifferences: [], aboutWaits: [], alsoOn: [],
  writtenOn: '2027-01-05T03:06:32Z', writtenWith: 'test',
};

const prisma = {
  ground: { findUnique: async () => ({ organizationId: 'org-halden', initiatorId: 'u-fatima', scenario: null, peersVisibleToEachOther: false, participants: [{ id: 'p-fatima', userId: 'u-fatima', nameGiven: 'Fatima', partyType: 'INITIATOR', managingOnly: true, createdAt: new Date('2027-01-01') }] }) },
  organization: { findUnique: async () => ({ timezone: 'Africa/Lagos' }) },
  workItem: { findMany: async () => [{ id: 'i-packaging', name: 'Import Duty Exemption Certificate for the packaging machinery', stage: 'Waiting on someone else', ownerParticipantId: null, sourceEntryId: null, fields: { [RISK_KEPT]: KEPT } }] },
  recordEntry: { findMany: async () => [] },
};

const theShortLineOn = async (iso: string) => (await theRisksAsThisReaderReadsThem(prisma, 'g-federal', { runsIt: true, participantId: null }, new Date(iso)))[0]?.risk.inShort;

describe('the packaging IDEC in Hajiya Fatima\'s morning list', () => {
  it('on Tuesday 5 January, its own day, could still miss it', async () => {
    expect(await theShortLineOn('2027-01-05T06:00:00Z')).toBe(COMING);
  });

  it('on Wednesday 6 January, with no new write, missed it', async () => {
    expect(await theShortLineOn('2027-01-06T06:00:00Z')).toBe(PASSED);
  });

  it('a risk kept before both were written says what it said', () => {
    expect(theShortSentenceOn({ inShort: COMING, inShortOncePassed: null }, '2027-01-06')).toBe(COMING);
  });

  it('what the writer kept is read back whole, and the writer is asked for both and the day', () => {
    expect(theRiskKeptOn({ [RISK_KEPT]: KEPT })?.inShortOncePassed).toEqual({ day: '2027-01-05', says: PASSED });
    expect(THE_RISK_WRITER_PROMPT).toContain('- in_short_day:');
    expect(THE_RISK_WRITER_PROMPT).toContain('- in_short_once_passed:');
    const kept = onlyTheRisksThatHold([{ item: 'i-packaging', says_to_the_lead: 'The Ministry of Finance has not replied on the packaging machinery IDEC.', in_short: COMING, in_short_day: '2027-01-05', in_short_once_passed: PASSED, latest_useful_date: '2027-01-05', who_acts: '' }],
      { itemIds: new Set(['i-packaging']), people: new Set(), rules: new Map(), differenceIds: new Set(), waitIds: new Set() } as any, new Date('2027-01-04T09:00:00Z'));
    expect(kept.get('i-packaging')?.inShortOncePassed).toEqual({ day: '2027-01-05', says: PASSED });
  });
});
