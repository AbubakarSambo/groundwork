import { theGoalChangeSheSaid, GOAL_CHANGE_PROMPT } from './a-goal-changed-in-ask';

/**
 * A MOVE TO TUESDAY IS NOT A NEW GOAL (channels month, run 11, R11-25), AS AMANI READ IT.
 *
 * "Move the Monday check-in to Tuesday from next week." was read as a goal change, because the goal said "a weekly Monday update", and Amani
 * read "the goal ... is now 'a weekly Tuesday update'"; the move was never made or mentioned. The model that reads a goal change is now told
 * that when a check-in runs is its schedule, never its goal.
 */
describe('the goal-change reading, given a move of day', () => {
  it('is told that moving when a check-in runs changes no goal, even where the goal names the day', async () => {
    const extract = jest.fn(async () => ({ changes: false }));
    const found = await theGoalChangeSheSaid({ extract } as any, null, 'Move the Monday check-in to Tuesday from next week.', [
      { id: 'g', label: 'Monday department updates', goals: [{ id: 'o1', name: "Amani gets a weekly Monday update from each department head", target: null, ownerParticipantId: null } as any], people: [] },
    ]);
    expect(found).toBeNull();
    const prompt = (extract.mock.calls[0] as any[])[0] as string;
    expect(prompt).toBe(GOAL_CHANGE_PROMPT);
    expect(prompt).toContain('Moving when a check-in runs, its day, its time or how often, changes when people are asked, not what they are aiming at, so it changes no goal, even where a goal names that day');
  });
});

