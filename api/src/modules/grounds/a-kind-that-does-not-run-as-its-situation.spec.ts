import { theSituationTheKindRunsAs } from './a-kind-that-does-not-run-as-its-situation';
import { THE_SCENARIOS_IN_WORDS } from '../entry/which-situation-this-is';

/*
 * D-370W (20-day run, retest 11, Achieng and Baraka). D2U3 Embakasi cold store was saved as "Collect what's owed" from "dollars a month";
 * the kind was read as distribution operations and the situation never read again, so the board said "Collect what's owed" after she said
 * it was not about collecting money. The situation now follows a kind it cannot run as.
 */
describe('D-370W: the situation follows a kind of work it cannot run as', () => {
  it('a cold store read as distribution operations is no longer "Collect what’s owed"', () => {
    const now = theSituationTheKindRunsAs('COLLECTIONS', 'distribution operations');
    expect(now).toBe('OKR_ALIGNMENT');
    expect((THE_SCENARIOS_IN_WORDS as any)[now!]).not.toMatch(/owed/i);
  });

  it('fee notes stay "Collect what’s owed", and a situation that takes any kind is left alone', () => {
    expect(theSituationTheKindRunsAs('COLLECTIONS', 'asset loans')).toBeNull();
    expect(theSituationTheKindRunsAs('DRIFT', 'distribution operations')).toBeNull();
  });
});
