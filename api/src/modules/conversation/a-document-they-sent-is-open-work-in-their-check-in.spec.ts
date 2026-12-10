import { whereTheCheckInsWorkStands } from './where-the-check-ins-work-stands';

/**
 * WHAT A DOCUMENT THEY SENT DOES NOT HOLD IS OPEN WORK IN THEIR CHECK-IN (Msingi round 7, R7-g).
 *
 * Fatuma's week 2 sheet stated a total that left out the forklift line. The check found it four minutes after the file's own reply had
 * gone, and her check-in never raised it: the reply asked about a delivery note instead. A document's own check is now handed to the
 * model with the rest of the person's open work, as what the record holds, for the model to ask about in its own words. It is put to
 * whoever sent the document and to nobody else.
 */
const SHEET = 'spend sheet for week 2';
const forklift = (over: Partial<{ lastAsked: string | null; lastAskedAt: Date | null; state: string }> = {}) => ({
  id: 'd1', key: 'w02-total', cause: 'a total that differs from its lines', minorUnits: 3_875_000, currency: 'KES',
  periodTo: new Date('2026-11-13T00:00:00Z'), state: over.state ?? 'not explained yet', lastAsked: over.lastAsked ?? null, lastAskedAt: over.lastAskedAt ?? null,
  lines: [
    { side: 'document', role: 'the stated total', documentId: 'doc-w02', document: SHEET, where: 'F16', date: '2026-11-13', ref: '', what: 'Total spent this week', minorUnits: 26_420_000, sentBy: 'p-fatuma' },
    { side: 'document', role: 'left out', documentId: 'doc-w02', document: SHEET, where: 'row 15', date: '2026-11-12', ref: '', what: 'Forklift repair', minorUnits: 3_875_000, sentBy: 'p-fatuma' },
  ],
});

function aWorld(differences: any[]) {
  return {
    ground: {
      findUnique: async () => ({
        id: 'g1', scenario: 'TEAM_UPDATES', initiatorId: 'u-baraka', organizationId: 'org', kindOfWork: null, workStages: null,
        peersVisibleToEachOther: false, whoSeesTargets: 'THEIR_OWN', objectives: [],
        participants: [
          { id: 'p-fatuma', userId: 'u-fatuma', nameGiven: 'Fatuma Bello', user: { firstName: 'Fatuma' } },
          { id: 'p-tobi', userId: 'u-tobi', nameGiven: 'Tobi Adeyemi', user: { firstName: 'Tobi' } },
        ],
      }),
    },
    workItem: { findMany: async () => [] },
    recordEntry: { findMany: async () => [] },
    difference: { findMany: async () => differences },
  };
}

describe('what the check-in is handed about a document the person sent', () => {
  it("Fatuma's turn: the sheet's total and the line it leaves out, as open work of hers, with no words to read out", async () => {
    const block = await whereTheCheckInsWorkStands(aWorld([forklift()]), { groundId: 'g1', participantId: 'p-fatuma' }, false);
    console.log(`WHAT THE MODEL IS HANDED FOR FATUMA'S TURN\n${block}`);
    expect(block).toContain('- In a document they sent, something does not hold and is still open. The spend sheet for week 2 gives its total spent this week as KES 264,200, and its lines add up to KES 302,950. The total leaves out Forklift repair for KES 38,750, in row 15. Nobody has asked them about it yet.');
    expect(block).toMatch(/the correction a document they sent still needs/);
    /* Asked in the model's own words: no question is written for it. */
    expect(block).not.toMatch(/Ask it in these words|Can you correct the total/);
  });

  it('once it has been put to her, she is not asked as if for the first time', async () => {
    const block = await whereTheCheckInsWorkStands(aWorld([forklift({ lastAsked: 'asked', lastAskedAt: new Date('2026-11-13T12:00:00Z') })]), { groundId: 'g1', participantId: 'p-fatuma' }, false);
    expect(block).toContain('It was put to them on Friday 13 November, and nothing since has corrected it.');
  });

  it('a colleague, and the lead in their own turn, are not handed what her document does not hold', async () => {
    expect(await whereTheCheckInsWorkStands(aWorld([forklift()]), { groundId: 'g1', participantId: 'p-tobi' }, false)).not.toMatch(/Forklift|spend sheet/);
    expect(await whereTheCheckInsWorkStands(aWorld([forklift()]), { groundId: 'g1', participantId: 'p-baraka' }, true)).not.toMatch(/Forklift|spend sheet/);
  });

  it('a corrected sheet is no longer open work', async () => {
    expect(await whereTheCheckInsWorkStands(aWorld([forklift({ state: 'no longer there' })]), { groundId: 'g1', participantId: 'p-fatuma' }, false)).toBe('');
  });
});
