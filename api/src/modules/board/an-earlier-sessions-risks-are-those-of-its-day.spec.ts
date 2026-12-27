/**
 * AN EARLIER SESSION'S RISKS ARE THOSE OF ITS OWN DAY (retest 32, D-20-R32-03).
 *
 * S20's report for check-in 1, closed on 14 January, said in its picture "Kilifi branch is last said to be at risk ... due on Wednesday 20
 * January", and in its risks "Both the Kilifi branch stock count and the Mombasa warehouse count are reported as delivered". The risks were
 * the one kept on the item, written on 23 January. One risk is kept on an item, the latest written, so a report for an earlier session reads
 * only the risks written by the day it closed. Checked as Zuri, who runs it, and as Neema, whose item it is.
 */
import { theRisksAsThisReaderReadsThem, RISK_KEPT } from './the-risk-writer';

const kept = (writtenOn: string, says: string) => ({
  key: `k-${writtenOn}`, says: { toTheLead: says, toTheTeam: says }, actBy: '2027-01-22', inShort: says,
  cost: null, restsOn: null, restsOnShared: true, actsParticipantId: null, cameFrom: null, aboutDifferences: [], aboutWaits: [], alsoOn: [],
  writtenOn, writtenWith: 'test',
});
const LATER = 'Both the Kilifi branch stock count and the Mombasa warehouse count are reported as delivered, with nothing filed that shows them yet.';
const THEN = 'The Monthly bank confirmations could miss Friday 29 January, because the Equity reply has not come back.';
const prisma = {
  ground: { findUnique: async () => ({ organizationId: 'org-pwani', initiatorId: 'u-zuri', scenario: null, peersVisibleToEachOther: true, participants: [
    { id: 'p-zuri', userId: 'u-zuri', nameGiven: 'Zuri', partyType: 'INITIATOR', managingOnly: true, createdAt: new Date('2027-01-10') },
    { id: 'p-neema', userId: 'u-neema', nameGiven: 'Neema', partyType: 'PARTICIPANT', managingOnly: false, createdAt: new Date('2027-01-10') },
  ] }) },
  organization: { findUnique: async () => ({ timezone: 'Africa/Nairobi' }) },
  workItem: { findMany: async () => [
    { id: 'i-kilifi', name: 'Kilifi branch stock count', stage: 'Delivered', ownerParticipantId: 'p-neema', sourceEntryId: null, createdAt: new Date('2027-01-14T07:05:00Z'), fields: { [RISK_KEPT]: kept('2027-01-23T13:40:27Z', LATER) } },
    { id: 'i-equity', name: 'Equity', stage: 'Waiting', ownerParticipantId: 'p-neema', sourceEntryId: null, createdAt: new Date('2027-01-14T07:05:00Z'), fields: { [RISK_KEPT]: kept('2027-01-14T07:30:00Z', THEN) } },
  ] },
  recordEntry: { findMany: async () => [] },
};
const ZURI = { runsIt: true, participantId: null };
const NEEMA = { runsIt: false, participantId: 'p-neema' };
const NOW = new Date('2027-01-23T14:00:00Z');
const CLOSED = new Date('2027-01-14T07:59:35Z');

describe('the risks on the report for check-in 1, and on the report as it stands now', () => {
  it.each([
    ['Zuri', ZURI, 'It is yours to act on.'],
    ['Neema', NEEMA, 'Zuri is the one to act on it.'],
  ])('%s reads, for check-in 1, only the risk written by the day it closed, said against that day', async (_who, reader, acts) => {
    const then = await theRisksAsThisReaderReadsThem(prisma, 'g-s20', reader, NOW, CLOSED);
    expect(then.map((r) => r.text)).toEqual([`${THEN} The latest useful day to act is Friday 22 January. ${acts}`]);
  });

  it.each([['Zuri', ZURI], ['Neema', NEEMA]])('%s reads every risk kept now on the report the check-in holds now', async (_who, reader) => {
    const now = await theRisksAsThisReaderReadsThem(prisma, 'g-s20', reader, NOW);
    expect(now.map((r) => r.says).sort()).toEqual([LATER, THEN].sort());
  });
});
