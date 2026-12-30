jest.mock('../account/the-account', () => ({
  theAccountOf: async () => ({
    promises: [{
      id: 'pr-naivas', participantId: 'p-wairimu', text: 'I will confirm the Naivas re-pick myself', status: 'DONE', settledBy: 'SAID',
      settledWords: 'About the Naivas re-pick, Wairimu confirmed it on Monday.', settledAt: new Date('2027-01-18T09:00:00Z'),
      settledWordsOn: new Date('2027-01-22T08:00:00Z'), settledByParticipantId: 'p-achieng',
    }],
  }),
}));
import { withTheWaitsNow } from './the-waits-in-what-the-record-shows';

/*
 * D-02-R29-01. The cold room report served "It was done on Friday 22 January, as Wairimu said, ..." from the sentence it stored when first
 * built, while the board, the promise and Wairimu's My work said it was done on Monday 18 January, on Achieng's words. The report now says
 * each promise as it stands when it is served, as the board does. In labels here; names go in at the report's door.
 */
describe('Over time in the report says each promise as it stands now', () => {
  it('the Naivas promise reads as done on Monday 18 January, on the lead\'s words, not the stored day and speaker', async () => {
    const prisma: any = {
      groundParticipant: { findMany: async () => [
        { id: 'p-achieng', partyType: 'INITIATOR', createdAt: new Date('2027-01-01'), user: { firstName: 'Achieng', lastName: 'Odhiambo' } },
        { id: 'p-wairimu', partyType: 'PARTICIPANT', createdAt: new Date('2027-01-02'), user: { firstName: 'Wairimu', lastName: 'Kamau' } },
      ] },
      groundDependency: { findMany: async () => [] },
      checkIn: { findMany: async () => [] },
    };
    const stored: any = {
      sessions: 2,
      dependencies: [],
      commitments: [{
        id: 'pr-naivas', participantId: 'p-wairimu', who: 'Participant A', what: 'I will confirm the Naivas re-pick myself', when: null, statedInSession: 1, restatedIn: [],
        status: 'DONE', theySaidIt: true, settledBy: 'SAID', settledWords: 'cold room: on the Naivas re-pick, I confirm it myself', settledAt: '2027-01-22T10:00:00Z',
        say: 'It was done on Friday 22 January, as Participant A said, "cold room: on the Naivas re-pick, I confirm it myself."',
      }],
      stillOpen: [],
    };
    const served: any = await withTheWaitsNow(prisma, 'g-cold-room', stored);
    const say = served.commitments[0].say;
    console.log(`WHAT THE REPORT SAYS OF THE NAIVAS PROMISE\n${say}`);
    expect(say).toContain('Monday 18 January');
    expect(say).not.toContain('Friday 22 January, as Participant A said');
    expect(say).not.toContain('I confirm it myself');
  });
});

/*
 * 29 December 2026. A wait took its person's first check-in, so one raised today read "for 2 check-ins now". It is the check-in it was raised
 * in; and one with no check-in is said with no length.
 */
describe('how long a wait has stood is counted from the check-in it was raised in', () => {
  it.each([['c-3', 'Participant A is waiting for "the signed lease".'], ['c-1', 'Participant A is waiting for "the signed lease" for 2 check-ins now.'], [null, 'Participant A is waiting for "the signed lease".']])('raised in %s', async (sourceCheckInId, says) => {
    const prisma: any = {
      groundParticipant: { findMany: async () => [
        { id: 'p-achieng', partyType: 'INITIATOR', createdAt: new Date('2027-01-01'), user: { firstName: 'Achieng', lastName: 'Odhiambo' } },
        { id: 'p-wairimu', partyType: 'PARTICIPANT', createdAt: new Date('2027-01-02'), user: { firstName: 'Wairimu', lastName: 'Kamau' } },
      ] },
      groundDependency: { findMany: async () => [{ what: 'the signed lease', fromParticipantId: 'p-wairimu', onParticipantId: null, onLabel: null, status: 'WAITING', triedSaid: null, createdAt: new Date('2027-01-20'), sourceCheckInId }] },
      checkIn: { findMany: async () => [1, 2, 3].map((n) => ({ id: `c-${n}`, participantId: 'p-wairimu', sessionNumber: n })) },
    };
    const served: any = await withTheWaitsNow(prisma, 'g-cold-room', { sessions: 3, dependencies: [], commitments: [], stillOpen: [], toSettleFirst: [] } as any);
    expect(served.stillOpen[0]).toBe(says);
  });
});
