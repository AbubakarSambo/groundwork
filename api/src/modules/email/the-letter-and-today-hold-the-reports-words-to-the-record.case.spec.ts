import { theReportsWordsHeldToTheRecord, theRestOfTheWeekIn } from './the-leads-weekly-letter';

/*
 * What moved and what to do are the report's sentences; the letter and Today read them through the final check.
 *
 * This test used to assert that "Collins Odhiambo committed to do ten kits, and it is now done." and "All eleven kits were confirmed by
 * M-Pesa messages." were cut by the status and confirmation word lists. Step 5 of the one-source plan (24 December 2026) deleted those
 * lists: on the 20-day rebuild they cut mostly true lines, like "Nothing here is backed by a document.", which Esther now reads. Whether
 * a promise is done is the account's to say, from the record. A label on a person is still removed here.
 */
const prisma = {
  groundParticipant: { findMany: async () => [
    { id: 'p-c', partyType: 'PARTICIPANT', nameGiven: 'Collins Odhiambo', createdAt: new Date('2026-10-01'), user: { firstName: 'Collins', lastName: 'Odhiambo' } },
    { id: 'p-e', partyType: 'INITIATOR', nameGiven: 'Esther Wanjiru', createdAt: new Date('2026-09-30'), user: { firstName: 'Esther', lastName: 'Wanjiru' } },
  ] },
  groundDependency: { findMany: async () => [] },
  recordEntry: { findMany: async () => [{ participantId: 'p-c', text: 'This week I will do ten kits. I sold six kits so far.' }] },
  ground: { findUnique: async () => ({ brief: '', label: 'Kits', participants: [], objectives: [] }) },
};

describe('the weekly letter and Today hold the report\'s words to the record', () => {
  it('Esther reads what Collins really reported and the true line about proof, and not a label on him', async () => {
    const r = await theReportsWordsHeldToTheRecord(prisma, 'g-1', {
      moved: ['Collins Odhiambo is a blame shifter.', 'Collins Odhiambo reports selling six kits.'],
      toDo: [{ do: 'Ask Collins Odhiambo for the M-Pesa codes.', why: 'Nothing here is backed by a document.' }],
    });
    expect(r!.moved).toEqual(['Collins Odhiambo reports selling six kits.']);
    expect(r!.toDo).toEqual([{ do: 'Ask Collins Odhiambo for the M-Pesa codes.', why: 'Nothing here is backed by a document.' }]);
    expect(theRestOfTheWeekIn({ groundId: 'g-1', label: 'Kits', ofHowMany: 2, checkedIn: 1, notYet: [], saidWhatNext: 0, done: 0, waiting: 0, moved: r!.moved, toDo: r!.toDo }, 3)).toEqual([
      'Here is what moved this week. Collins Odhiambo reports selling six kits.',
      'Here is what needs you this week.',
      'Ask Collins Odhiambo for the M-Pesa codes. Nothing here is backed by a document.',
    ]);
  });
});
