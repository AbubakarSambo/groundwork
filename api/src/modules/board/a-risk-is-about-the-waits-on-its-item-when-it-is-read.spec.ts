/**
 * A RISK IS ABOUT THE WAITS ON ITS ITEM WHEN IT IS READ, NOT ONLY WHEN IT WAS WRITTEN (recording 18, F4.E4).
 *
 * Hajiya Fatima's Thursday list read "1. The sugar refinery exemption of ₦185,000,000 missed its deadline on Monday 30 November 2026." and
 * "3. Tunde is waiting on the Ministry of Finance for approval of the IDEC for the sugar refinery spare parts, since Thursday 7 January."
 * One thing, said twice. The risk write that finished at 08:42 began before Tunde's wait was tied to the spare parts item, so the risk it
 * kept named no wait, and the list, which says a wait once when a risk above it is about it, said both. The one reader of the risks now
 * reads which waits are on the risk's item when it is read.
 */
import { theRisksAsThisReaderReadsThem, RISK_KEPT } from './the-risk-writer';
import { theLinesSaidOnce } from '../grounds/what-needs-you-said-once';
import { everythingARiskIsAbout } from './the-risk-writer';

const RISK = 'The sugar refinery exemption of ₦185,000,000 missed its deadline on Monday 30 November 2026.';
const WAIT = 'Tunde is waiting on the Ministry of Finance for approval of the IDEC for the sugar refinery spare parts.';
const KEPT = {
  key: 'i-spares|2026-11-30', says: { toTheLead: RISK, toTheTeam: null }, actBy: '2026-11-30', inShort: RISK,
  cost: null, restsOn: null, restsOnShared: true, actsParticipantId: null, cameFrom: null, aboutDifferences: [], aboutWaits: [], alsoOn: [],
  writtenOn: '2027-01-07T08:42:04Z', writtenWith: 'test',
};
const prisma = {
  ground: { findUnique: async () => ({ organizationId: 'org-halden', initiatorId: 'u-fatima', scenario: null, peersVisibleToEachOther: false, participants: [{ id: 'p-fatima', userId: 'u-fatima', nameGiven: 'Fatima', partyType: 'INITIATOR', managingOnly: true, createdAt: new Date('2027-01-01') }] }) },
  organization: { findUnique: async () => ({ timezone: 'Africa/Lagos' }) },
  workItem: { findMany: async () => [{ id: 'i-spares', name: 'TED/IDEC/2026/0418 sugar refinery spare parts', stage: 'Waiting on someone else', ownerParticipantId: null, sourceEntryId: null, fields: { [RISK_KEPT]: KEPT } }] },
  recordEntry: { findMany: async () => [] },
  /* Tied to the item after the risk was written: the stored risk names no wait. */
  groundDependency: { findMany: async () => [{ id: 'w-spares', workItemId: 'i-spares' }, { id: 'w-other', workItemId: 'i-boiler' }] },
};

it('the wait tied to the item after the risk was written is said once, as the risk, in Hajiya Fatima\'s list', async () => {
  const [r] = await theRisksAsThisReaderReadsThem(prisma, 'g-federal', { runsIt: true, participantId: null }, new Date('2027-01-07T08:45:00Z'));
  expect(r.risk.aboutWaits).toEqual(['w-spares']);
  const lines = [
    { text: RISK, about: everythingARiskIsAbout(r.itemId, r.risk), ref: 'risk-i-spares' },
    { text: 'The packaging machinery exemption of ₦92,500,000 missed its deadline on Tuesday 5 January.', about: ['i-packaging'], ref: 'risk-i-packaging' },
    { text: WAIT, ref: 'wait-w-spares' },
  ];
  const said = theLinesSaidOnce(lines, (l) => ({ text: l.text, records: l.about ?? [String(l.ref).replace(/^wait-/, '')], aRisk: l.ref.startsWith('risk-') }));
  expect(said.map((l) => l.text)).toEqual([RISK, 'The packaging machinery exemption of ₦92,500,000 missed its deadline on Tuesday 5 January.']);
});
