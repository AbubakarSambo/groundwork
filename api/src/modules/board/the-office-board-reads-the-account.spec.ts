import { theOfficeItemsOnRecord } from './the-collections-board.service';
import { buildTheOfficeItemsBoard, theItemsCounted } from './an-offices-open-items';
import { theAccountOf } from '../account/the-account';
import { theAccountForThisReader } from '../account/the-account-for-this-reader';

/**
 * THE FEDERAL REQUESTS BOARD READS THE ACCOUNT (recording 24, fix 1). The board ran its own query for items and its own rule for the last day
 * somebody spoke of one (the item's exact name inside a line). Tunde chased the ₦25m trade fair request on Wednesday, in words that did not
 * hold its whole name, and the board said "Nobody has spoken of it for 3 weeks"; a request whose line he took back stayed on the board; and
 * Ask counted on its own. The board now takes its items, stages, days and proof from the account, and the board and Ask read one count.
 * Rendered for Hajiya Fatima, who runs the check-in, and for Tunde, whose items they are.
 */

const NOW = new Date('2027-01-26T09:00:00Z');
const ZONE = 'Africa/Lagos';
const WAITING = 'Waiting on someone else';
const LINES = [
  { id: 'l-asked', participantId: 'p-tunde', text: 'The Ministry asked for the request for the N25m budget release for the Lagos trade fair.', createdAt: new Date('2026-12-20T10:00:00Z'), checkInId: 'c-1', disputedAt: null },
  { id: 'l-chased', participantId: 'p-tunde', text: 'I chased the Ministry again on Wednesday, and it is still with them.', createdAt: new Date('2027-01-20T10:00:00Z'), checkInId: 'c-4', disputedAt: null },
  { id: 'l-approved', participantId: 'p-tunde', text: 'The Ministry approved the vehicle clearance.', createdAt: new Date('2027-01-22T10:00:00Z'), checkInId: 'c-4', disputedAt: null },
  { id: 'l-takenback', participantId: 'p-tunde', text: 'There is a request for office chairs.', createdAt: new Date('2027-01-02T10:00:00Z'), checkInId: 'c-2', disputedAt: new Date('2027-01-03T10:00:00Z') },
];
const ITEMS = [
  { id: 'w-fair', kind: 'office item', name: 'Request for the N25m budget release for the Lagos trade fair', stage: WAITING, ownerParticipantId: 'p-tunde', dueAt: new Date('2027-01-10T12:00:00Z'), createdAt: new Date('2026-12-20T10:01:00Z'), sourceEntryId: 'l-asked',
    fields: { _stages: [{ stage: WAITING, on: '2027-01-20T10:00:00Z', by: 'check-in', from: 'l-chased' }] } },
  { id: 'w-vehicle', kind: 'office item', name: 'Vehicle clearance', stage: 'Done', ownerParticipantId: 'p-tunde', dueAt: new Date('2027-01-15T12:00:00Z'), createdAt: new Date('2026-12-21T10:00:00Z'), sourceEntryId: null,
    fields: { _stages: [{ stage: 'Done', on: '2027-01-22T10:00:00Z', by: 'check-in', from: 'l-approved' }] } },
  { id: 'w-chairs', kind: 'office item', name: 'Office chairs', stage: 'Logged', ownerParticipantId: 'p-tunde', dueAt: new Date('2027-01-04T12:00:00Z'), createdAt: new Date('2027-01-02T10:01:00Z'), sourceEntryId: 'l-takenback', fields: {} },
];

function theCheckIn() {
  return {
    ground: { findUnique: jest.fn(async () => ({ id: 'g-fed', label: 'Federal requests', organizationId: 'o-1', initiatorId: 'u-fatima', whoSeesTargets: 'EVERYONE', participants: [{ id: 'p-fatima', userId: 'u-fatima' }, { id: 'p-tunde', userId: 'u-tunde' }] })) },
    organization: { findUnique: jest.fn(async () => ({ timeZone: ZONE })) },
    platformSetting: { findUnique: jest.fn(async () => null) },
    workItem: { findMany: jest.fn(async () => ITEMS) },
    recordEntry: { findMany: jest.fn(async ({ where }: any) => LINES.filter((l) => (!where?.id?.in || where.id.in.includes(l.id)) && (where?.disputedAt !== null || !l.disputedAt) && (!where?.replacedAt))) },
    itemEvidence: { findMany: jest.fn(async () => []) },
  } as any;
}
const PEOPLE = [{ id: 'p-fatima', firstName: 'Fatima', isTheLead: true }, { id: 'p-tunde', firstName: 'Tunde', isTheLead: false }];
const READERS = { 'Hajiya Fatima': { runsIt: true, participantId: 'p-fatima' }, Tunde: { runsIt: false, participantId: 'p-tunde' } };

describe('the Federal requests board reads the account (recording 24, fix 1)', () => {
  for (const [who, reader] of Object.entries(READERS)) {
    it(`${who} reads the trade fair request as overdue and spoken of, and no request whose line was taken back`, async () => {
      const rows = await theOfficeItemsOnRecord(theCheckIn(), 'g-fed', ZONE, NOW);
      expect(rows.map((r) => r.name)).toEqual(['Request for the N25m budget release for the Lagos trade fair', 'Vehicle clearance']);
      expect(rows.find((r) => r.id === 'w-fair')?.lastSaidOn).toBe('2027-01-20');
      const b = buildTheOfficeItemsBoard({ rows, people: PEOPLE, now: NOW, zone: ZONE, reader });
      const text = JSON.stringify(b);
      expect(b.answer).toBe('Two items are on record. One is done, and nothing shows it yet. One is overdue.');
      expect(text).not.toContain('Nobody has spoken of');
      expect(text).not.toContain('Office chairs');
    });
  }

  it('the account, each reader\'s cut of it and the board read one count', async () => {
    const account = await theAccountOf(theCheckIn(), 'g-fed', NOW);
    expect(account.items.map((i) => i.id)).toEqual(['w-fair', 'w-vehicle']);
    expect(account.checkIn.counts).toMatchObject({ notDone: 1, doneWithProof: 0, doneOnTheirWord: 1 });
    const rows = await theOfficeItemsOnRecord(theCheckIn(), 'g-fed', ZONE, NOW);
    expect(theItemsCounted(rows)).toEqual({ notDone: 1, doneWithProof: 0, doneOnTheirWord: 1 });
    /* Fatima reads it whole; a colleague who owns none of them reads a count of none. */
    expect(theAccountForThisReader(account, { participantId: 'p-fatima', runsIt: true }).checkIn.counts.notDone).toBe(1);
    expect(theAccountForThisReader(account, { participantId: 'p-other', runsIt: false, onlyTheirOwn: true }).checkIn.counts).toMatchObject({ notDone: 0, doneWithProof: 0, doneOnTheirWord: 0 });
  });
});
