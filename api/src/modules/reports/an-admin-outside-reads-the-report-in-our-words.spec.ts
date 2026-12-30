import { ReportsController } from './reports.controller';
import { readsTheirExactWords, inOurWords } from './who-reads-their-exact-words';

/**
 * AN ADMIN OUTSIDE THE CHECK-IN READS THE REPORT IN GROUNDWORK'S OWN WORDS (Hafsah's decision, 22 November 2026; second review of round 8).
 *
 * Amina is an admin of Msingi's organisation who is not on the stock check-in and did not set it up. /report and the session report served
 * her what the people in it said, word for word, the coaching for each person and their history. The one rule (who-reads-their-exact-words)
 * now decides it for the board, the report and the session report alike. Played through the route, as each reader.
 */
const WORDS = 'Kisumu stock count done and loaded on Saturday.';
const REPORT = {
  sharedPicture: `Lerato said "${WORDS}" The count file has not reached the analyst yet.`,
  theOpening: `Lerato said ${WORDS} The count file has not reached the analyst yet.`,
  whatEachPersonSaid: [{ who: 'Lerato Nkosi', saying: 'Lerato said the Kisumu count was loaded, with no file attached.', lines: [WORDS] }],
  sections: [{ title: 'Progress', items: [{ text: WORDS }] }],
  coaching: { eachPerson: [{ who: 'Lerato Nkosi', ask: 'Ask Lerato for the count sheet.' }] },
  personHistory: [{ who: 'Lerato Nkosi', says: 'Lerato has answered every week.' }],
  divergence: { items: [{ topic: 'whether the Kisumu count is complete', positions: [{ participantLabel: 'Lerato Nkosi', view: WORDS }] }] },
};
const GROUND = { initiatorId: 'u-baraka', createdByUserId: 'u-baraka', participants: [{ userId: 'u-baraka', leftAt: null }, { userId: 'u-lerato', leftAt: null }] };

function theRoute() {
  const reports: any = { get: jest.fn(async () => structuredClone(REPORT)) };
  const prisma: any = {
    ground: { findUnique: jest.fn(async () => GROUND) },
    recordEntry: { findMany: jest.fn(async () => [{ text: WORDS, participantId: 'p-lerato', saidWordForWord: true }]) },
    groundCommitment: { findMany: jest.fn(async () => []) },
  };
  return new ReportsController(reports, prisma);
}

describe('who reads the exact words in the report', () => {
  it('the one rule: Baraka, who runs it, and Lerato, who is in it, read them; Amina, an admin outside it, does not', () => {
    expect(readsTheirExactWords(GROUND, 'u-baraka')).toBe(true);
    expect(readsTheirExactWords(GROUND, 'u-lerato')).toBe(true);
    expect(readsTheirExactWords(GROUND, 'u-amina')).toBe(false);
    expect(readsTheirExactWords({ ...GROUND, createdByUserId: 'u-amina' }, 'u-amina')).toBe(true);
  });

  it('Amina reads the report with no quote, no line in anybody\'s own words, no coaching and no person\'s history', async () => {
    const served: any = await theRoute().get('g-stock', 'u-amina', 'o-msingi');
    console.log(`AMINA'S REPORT\n${JSON.stringify(served, null, 1)}`);
    expect(JSON.stringify(served)).not.toContain('Saturday');
    expect(served.coaching).toBeUndefined();
    expect(served.personHistory).toBeUndefined();
    expect(served.whatEachPersonSaid[0].saying).toBe('Lerato said the Kisumu count was loaded, with no file attached.');
    expect(served.divergence.items[0].topic).toBe('whether the Kisumu count is complete');
  });

  it.each([['Baraka', 'u-baraka'], ['Lerato', 'u-lerato']])('%s reads it as served, word for word', async (_who, userId) => {
    expect(await theRoute().get('g-stock', userId, 'o-msingi')).toEqual(REPORT);
  });

  it('in our words twice is the same as once, and a line of the record with its quotation marks taken off is still taken out', () => {
    expect(inOurWords(inOurWords(REPORT, [WORDS]), [WORDS])).toEqual(inOurWords(REPORT, [WORDS]));
    expect((inOurWords(REPORT, [WORDS]) as any).theOpening).toBe('The count file has not reached the analyst yet.');
  });
});
