import { theProjectBoard } from './release-5-projects';

/*
 * A FINISHED STAGE NOBODY HAS SHOWN IS SAID (fix plan 19, Y5: D-03-R19-03). R9-03's shape of the work read "Delivered 4 milestones" and the
 * plan "It is delivered." beside the target's "0 latrine blocks of 10 ... It is not counted until it is shown." The board serves such a row
 * with the stage as said (stageSays, as a deal said won already is), and the plan says it that way.
 */
describe('a milestone said delivered with nothing shown', () => {
  const said = { id: 'm1', kind: 'milestone', name: 'Kyamutasa', stage: 'Delivered', stageSays: 'Said to be delivered, not shown yet', due: '2027-04-30', fields: {} };
  const shown = { id: 'm2', kind: 'milestone', name: 'Kasiina', stage: 'Delivered', due: '2027-04-30', fields: {} };

  it('the lead reads it as said, and one that was shown as delivered', () => {
    const plan = theProjectBoard([said, shown], '2027-01-18').plan.map((r) => `${r.title}. ${r.says}`);
    expect(plan).toEqual([
      'Milestone 1, Kyamutasa. It is said to be delivered, not shown yet.',
      'Milestone 2, Kasiina. It is delivered.',
    ]);
  });
});
