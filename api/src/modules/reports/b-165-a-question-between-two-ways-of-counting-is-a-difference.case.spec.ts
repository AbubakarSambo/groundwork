import { theSessionReport } from './the-session-report';

/**
 * B-165: the Differences read said "Nobody sees anything differently" while the report asked "Does a shop count when it signs, or when it
 * orders again?". Changed in fix plan 16 (V3, D-02-R16-04): the tile was rewritten from the central question by a text match
 * (theDifferencesReadAgreesWithTheQuestion, deleted). The tile reads the report's one list of differences; a difference the question sets
 * up is in that list, where the report's writer puts every disagreement it names.
 */
const base: any = {
  sessionNumber: 1, closed: true, agreements: ['Both want more shops'], divergences: [], entries: [], previousEntries: [], baselineSuccess: null,
  startingPoint: null, previousSharedPicture: null, evidence: [], specificityLevel: null, movedOnTargets: null, blocked: 0,
  peopleInAll: 2, answeredThisSession: [{ who: 'Esther Adeyemi', isYou: false }, { who: 'Kwesi Boateng', isYou: false }],
};
const diff = (out: any) => out.atAGlance.find((t: any) => t.label === 'Differences');

describe('B-165: the Differences read reads the report\'s list', () => {
  it('counts the difference the report lists, whatever the question says', () => {
    const t = diff(theSessionReport({
      ...base,
      divergences: [{ topic: 'Esther counts a shop when it signs, and Kwesi counts it when it orders again.', positions: [] }],
      centralQuestion: 'Does a shop count when it signs, or when it orders again?',
    }));
    expect(t.value).toBe('1');
    expect(t.sub).toBe('It has not been settled yet.');
  });
  it('and the question alone does not make a difference the list does not hold', () => {
    expect(diff(theSessionReport({ ...base, centralQuestion: 'Does a shop count when it signs, or when it orders again?' })).value).toBe('None');
  });
  /* Changed 24 November (page audit, row 6): the difference is named once, where things stand, so its tile counts it and does not
     name it again. */
  it('leaves a listed difference as it was, counted and not named again', () => {
    const t = diff(theSessionReport({ ...base, divergences: [{ topic: 'The price list' }], centralQuestion: 'Does a shop count when it signs, or when it orders again?' }));
    expect(t.value).toBe('1');
    expect(t.sub).not.toMatch(/price list/);
  });
});
