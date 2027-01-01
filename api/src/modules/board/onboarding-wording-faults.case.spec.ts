import { BISI, SALES_RUN, boardAs, handoff, type Setup } from './the-switchboards-sections-harness';
import { whatItIsHoldingUp } from './the-blockers';

/**
 * The onboarding board's wording faults that sit in the engine (third review, "Engagement Director, first 90 days").
 * Each case failed before this change.
 */
describe('onboarding: the wording faults', () => {
  it('a wait cleared on the day it was raised is never "0 days in all"', async () => {
    const same: Setup = {
      ...SALES_RUN,
      dependencies: [handoff('d-1', 'p-ngozi', 'the Head of Credit\'s reply', {
        onLabel: 'the Head of Credit', status: 'CLEARED', createdAt: new Date('2026-09-02T09:00:00Z'), waitingSince: new Date('2026-09-02T09:00:00Z'), clearedAt: new Date('2026-09-02T15:00:00Z'),
      })],
    };
    const b = await boardAs(same, ...BISI);
    const says = (b.whoWaitedOnWhom ?? []).map((w: any) => w.says);
    expect(says).toEqual(['Ngozi Eze waited on the Head of Credit for the Head of Credit\'s reply on 2 September, and it was cleared the same day.']);
    expect(JSON.stringify(says)).not.toMatch(/0 days/);
  });

  /* Changed (fix plan 15, U7, D-02-R15-05): the board no longer puts "you will" in front of a stored piece, so a piece is not said, and the
     writer's whole sentence is said as it is. This used to pin "Once it is cleared, questions ... would go to Tobi." */
  it('questions that would go to somebody are never given "you will"', () => {
    expect(whatItIsHoldingUp('questions about client needs and contract details would go to Tobi')).toBeNull();
    expect(whatItIsHoldingUp('Questions about client needs and contract details can go to Tobi.')).toBe('Questions about client needs and contract details can go to Tobi.');
  });
});
