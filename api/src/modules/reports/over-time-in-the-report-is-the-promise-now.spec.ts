jest.mock('../account/the-account', () => ({
  theAccountOf: async () => ({
    promises: [{
      id: 'pr-naivas', participantId: 'p-wairimu', text: 'I will confirm the Naivas re-pick myself', status: 'DONE', settledBy: 'SAID',
      settledWords: 'About the Naivas re-pick, Wairimu confirmed it on Monday.', settledAt: new Date('2027-01-18T09:00:00Z'),
      settledWordsOn: new Date('2027-01-22T08:00:00Z'), settledByParticipantId: 'p-achieng',
    }, {
      id: 'pr-email', participantId: 'p-wairimu', text: 'I will send the committee a fifth email', status: 'UNKNOWN',
      saidHappened: { id: 'e-not-sent', participantId: 'p-wairimu', text: 'I decided against sending another email.', createdAt: new Date('2027-01-20T09:00:00Z'), saidWordForWord: true },
    }, {
      id: 'pr-slots', participantId: 'p-wairimu', text: 'I will book the slots', status: 'UNKNOWN',
      saidHappened: { id: 'e-slots', participantId: 'p-achieng', text: 'The slots were never booked.', createdAt: new Date('2027-01-20T09:00:00Z'), saidWordForWord: true },
    }],
  }),
}));
import { withTheWaitsNow } from './the-waits-in-what-the-record-shows';
import { overTimeForThisReader } from './what-the-record-shows-over-time';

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
 * 1 January 2027. Ngozi said in check-in 3 that she had decided against the fifth email. The board said so; the report beside it said "Nobody
 * has said yet whether it happened". Both read the line the account holds on the promise. Read through the second rebuild the report makes for
 * its reader, where it was lost again.
 */
describe('a promise still open says what was last said of it, in the report as on the board', () => {
  let rows: any[] = [];
  let kept: any;
  const served = async (reader: { runsIt: boolean; participantId: string | null; outside?: boolean }) => {
    const prisma: any = {
      groundParticipant: { findMany: async () => [
        { id: 'p-achieng', partyType: 'INITIATOR', createdAt: new Date('2027-01-01'), user: { firstName: 'Achieng', lastName: 'Odhiambo' } },
        { id: 'p-wairimu', partyType: 'PARTICIPANT', createdAt: new Date('2027-01-02'), user: { firstName: 'Wairimu', lastName: 'Kamau' } },
      ] },
      groundDependency: { findMany: async () => [] },
      checkIn: { findMany: async () => [] },
    };
    const row = (id: string, what: string) => ({ id, participantId: 'p-wairimu', who: 'Participant A', what, when: null, statedInSession: 1, restatedIn: [], status: 'UNKNOWN', theySaidIt: true, settledBy: null, say: 'Nobody has said yet whether it happened.' });
    const stored: any = { sessions: 2, dependencies: [], commitments: [row('pr-email', 'I will send the committee a fifth email'), row('pr-slots', 'I will book the slots')], stillOpen: [], toSettleFirst: [], patterns: [], gaps: [], cannotTellYou: [] };
    kept = stored;
    rows = overTimeForThisReader(await withTheWaitsNow(prisma, 'g-credit', stored, reader), { isLead: reader.runsIt || !!reader.outside, participantId: reader.participantId })!.commitments as any[];
    return rows.map((c) => c.say);
  };

  it('the lead reads what each person said', async () => {
    const [email, slots] = await served({ runsIt: true, participantId: 'p-achieng' });
    expect(email).toContain('Participant A said on 20 January, "I decided against sending another email."');
    expect(slots).toContain('You said on 20 January, "The slots were never booked."');
    expect(`${email} ${slots}`).not.toMatch(/nobody has said/i);
  });

  it('the person who made it reads their own words, and never what somebody else said of it', async () => {
    const [email, slots] = await served({ runsIt: false, participantId: 'p-wairimu' });
    expect(email).toContain('You said on 20 January, "I decided against sending another email."');
    expect(slots).not.toContain('never booked');
  });

  it('an admin outside the check-in reads that somebody has said where it stands, and never the words, in the sentence or beside it', async () => {
    const [email, slots] = await served({ runsIt: false, outside: true, participantId: null });
    expect(email).toContain('Participant A said on 20 January where it stands.');
    expect(`${email} ${slots}`).not.toMatch(/nobody has said|decided against|never booked/i);
    expect(JSON.stringify(rows)).not.toMatch(/decided against|never booked/i);
  });

  it('keeps nothing on the stored report, so what one reader is served never reaches another', async () => {
    await served({ runsIt: true, participantId: 'p-achieng' });
    expect(JSON.stringify(kept)).not.toMatch(/saidHappened|decided against|never booked/i);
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
