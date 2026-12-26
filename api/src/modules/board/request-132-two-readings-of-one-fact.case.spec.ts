import { theSessionReport } from '../reports/the-session-report';

/**
 * Request 132 (c): the report said "They give different numbers for the total plan." and the Differences tile said nobody sees anything
 * differently. Changed in fix plan 16 (V3, D-02-R16-04): the tile was rewritten from the report's opening text by a text match
 * (theQuickReadAgreesWithTheReport, deleted). It now reads the report's one list of differences, the list the Differences section and Today
 * read, and the report's writer puts every disagreement it names in that list (EVERY_DISAGREEMENT_IS_IN_THE_LIST).
 */
const base: any = {
  sessionNumber: 1, closed: true, agreements: ['Both want the plan funded'], entries: [], previousEntries: [], baselineSuccess: null,
  startingPoint: null, previousSharedPicture: null, evidence: [], specificityLevel: null, movedOnTargets: null, blocked: 0, centralQuestion: null,
  peopleInAll: 2, answeredThisSession: [{ who: 'Amina Yusuf', isYou: false }, { who: 'Tobi Adeyemi', isYou: false }],
};
const tile = (out: any) => out.atAGlance.find((t: any) => t.label === 'Differences');

describe('the Differences tile, as the lead and a participant read it', () => {
  it('counts the difference the report lists', () => {
    const t = tile(theSessionReport({ ...base, divergences: [{ topic: 'They give different numbers for the total plan.', positions: [] }] }));
    expect(t.value).toBe('1');
    expect(t.sub).not.toMatch(/Nobody sees anything differently|no disagreement/);
  });
  it('and reads the list, never the opening text', () => {
    expect(tile(theSessionReport({ ...base, divergences: [] })).value).toBe('None');
  });
});
