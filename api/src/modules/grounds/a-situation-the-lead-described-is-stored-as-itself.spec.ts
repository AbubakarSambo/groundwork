import { theKindForThisSituation, whatTheReadingSets } from '../entry/which-situation-this-is';
import { THE_SCENARIOS_IN_WORDS } from '../entry/which-situation-this-is';

/*
 * D-08-02, D-09-02, D-10-03 (20-day run, days 08 to 10, Amani and Nadia set up by talking in Ask). A handover, OKR goals, a crisis decision,
 * drift and a break-in were all stored as "Build a workplan and budget", because their kind of work, client delivery, decided the situation.
 * A situation the reading is sure of is now stored as itself, and the kind is kept so the board still shows the work.
 */
describe('a situation the lead described is stored as its own scenario, with its kind kept', () => {
  for (const scenario of ['ROLE_HANDOVER', 'NEW_PROJECT', 'OKR_ALIGNMENT', 'CRISIS_ALIGNMENT', 'DRIFT', 'ACUTE_SHOCK', 'COHORT_CHECK'] as const) {
    it(`${scenario} with client delivery work stays ${scenario}`, () => {
      expect(whatTheReadingSets({ scenario: scenario as any, confidence: 'high', kind: 'client delivery' })).toEqual({ scenario, confidence: 'high', kind: 'client delivery' });
    });
  }

  /* Collecting what is owed has types of its own, so a kind that is none of them never stays with it, at any door. */
  it('collecting what is owed keeps only the kind it has a board for', () => {
    expect(whatTheReadingSets({ scenario: 'COLLECTIONS' as any, confidence: 'high', kind: "an office's open items" })).toEqual({ scenario: 'COLLECTIONS', confidence: 'high' });
    expect(whatTheReadingSets({ scenario: 'COLLECTIONS' as any, confidence: 'high', kind: 'asset loans' })).toEqual({ scenario: 'COLLECTIONS', confidence: 'high', kind: 'asset loans' });
    expect(theKindForThisSituation({ scenario: null, confidence: 'low', kind: "an office's open items" }, 'COLLECTIONS')).toBeNull();
  });

  it('a new manager stays NEW_MANAGER, with the new starter board of its own and no kind', () => {
    expect(whatTheReadingSets({ scenario: 'NEW_MANAGER' as any, confidence: 'high', kind: 'client delivery' })).toEqual({ scenario: 'NEW_MANAGER', confidence: 'high' });
  });

  it('the lead reads "Something is off" style words for drift, never "Build a workplan and budget"', () => {
    const set = whatTheReadingSets({ scenario: 'DRIFT' as any, confidence: 'high', kind: 'client delivery' });
    expect((THE_SCENARIOS_IN_WORDS as any)[set!.scenario as string]).not.toMatch(/workplan and budget/i);
  });

  it('a general read on a sales team still runs as the sales team’s own situation', () => {
    expect(whatTheReadingSets({ scenario: 'PULSE_CHECK' as any, confidence: 'high', kind: 'sales team' })?.scenario).toBe('OKR_ALIGNMENT');
  });

  it('an unsure reading still takes the situation its kind runs as', () => {
    expect(whatTheReadingSets({ scenario: null, confidence: 'low', kind: 'client delivery' })?.scenario).toBe('WORKPLAN_BUDGET');
  });
});
