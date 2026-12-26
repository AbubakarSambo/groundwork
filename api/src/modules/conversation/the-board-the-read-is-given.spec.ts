import { theBoardTheReadIsGiven } from './the-board-the-read-is-given';
import { theMaterialAsText } from './the-assessment';

/**
 * WHAT ONE READING OF A CONVERSATION IS GIVEN OF THE BOARD (one-source plan, steps 2 and 3). The waits are read in the assessment, so it is
 * given the waits on record, as the speaker may read them; the items are read once, by the board's own read, so it is given none of them. From the Msingi round 7 record: Tobi waits on the port for the
 * Mombasa scanners; Lerato then speaks of the same scanners. Where the people in the check-in see each other, her read is given his wait to
 * say hers is the same thing; where they do not, nothing of Tobi's reaches her read, his items included.
 */
const PEOPLE = [
  { id: 'p-baraka', userId: 'u-baraka', partyType: 'INITIATOR', nameGiven: null, user: { firstName: 'Baraka', lastName: 'Mutua' } },
  { id: 'p-tobi', userId: 'u-tobi', partyType: 'PARTICIPANT', nameGiven: null, user: { firstName: 'Tobi', lastName: 'Adeyemi' } },
  { id: 'p-lerato', userId: 'u-lerato', partyType: 'PARTICIPANT', nameGiven: null, user: { firstName: 'Lerato', lastName: 'Nkosi' } },
];
const TOBIS_WAIT = { id: 'dep-tobi', what: 'Release of the Mombasa depot scanners from a standards check', onParticipantId: null, onLabel: 'the port', fromParticipantId: 'p-tobi', status: 'BLOCKING', clearedAt: null, createdAt: new Date('2026-11-09T08:00:00Z'), sourceCheckInId: 'c-tobi', workItem: null };
const TOBIS_ITEM = { id: 'item-mombasa', kind: 'office item', name: 'Mombasa depot cutover', stage: 'Waiting on someone else', fields: { Status: 'The port holds the scanners.' }, ownerParticipantId: 'p-tobi', sourceEntryId: null, createdAt: new Date('2026-11-09T08:00:00Z'), dueAt: null, mergedIntoId: null };

function aBoard(peersVisibleToEachOther: boolean): any {
  const ground = { id: 'g', kindOfWork: "an office's open items", brief: null, scenario: 'OKR_ALIGNMENT', peersVisibleToEachOther, initiatorId: 'u-baraka', whoSeesTargets: null, participants: PEOPLE };
  return {
    ground: { findUnique: async () => ground },
    workItem: { findMany: async () => [TOBIS_ITEM] },
    groundDependency: { findMany: async () => [TOBIS_WAIT] },
  };
}

describe('the board one reading of a conversation is given', () => {
  it('where people see each other, Lerato\'s read is given Tobi\'s wait with its id, and no item and no rules for items', async () => {
    const got = await theBoardTheReadIsGiven(aBoard(true), { groundId: 'g', participantId: 'p-lerato', checkInId: 'c-lerato', isTheLead: false });
    const text = theMaterialAsText({ who: 'Lerato Nkosi', isTheLead: false, checkIn: 'Stock', givenRole: null, priorities: [], turns: [], setup: null, draft: { claims: [], lines: [] }, previous: null, openPromises: [], board: got!.board });
    expect(text).not.toContain('Mombasa depot cutover');
    expect(text).toContain('[w1] Release of the Mombasa depot scanners from a standards check (waiting on the port), said by Tobi Adeyemi');
    expect(text).not.toContain('to pick out the records its board keeps');
    expect(got!.waitIds.get('w1')).toBe('dep-tobi');
  });

  it('where people do not see each other, nothing of Tobi\'s reaches her read: not his item, not his wait, not his name', async () => {
    const got = await theBoardTheReadIsGiven(aBoard(false), { groundId: 'g', participantId: 'p-lerato', checkInId: 'c-lerato', isTheLead: false });
    const text = theMaterialAsText({ who: 'Lerato Nkosi', isTheLead: false, checkIn: 'Stock', givenRole: null, priorities: [], turns: [], setup: null, draft: { claims: [], lines: [] }, previous: null, openPromises: [], board: got!.board });
    expect(text).not.toMatch(/Tobi|Mombasa|scanners/);
    expect(got!.waitIds.size).toBe(0);
  });

  it('the lead\'s read is given every wait on record', async () => {
    const got = await theBoardTheReadIsGiven(aBoard(false), { groundId: 'g', participantId: 'p-baraka', checkInId: 'c-baraka', isTheLead: true });
    expect(got!.board.waits.join('\n')).toContain('said by Tobi Adeyemi');
  });
});
