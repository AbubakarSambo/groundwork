import { theProjectBoard, theGoalsAsMilestones } from './release-5-projects';

/*
 * D-08-03 and D-07-04 (20-day run, days 07 and 08). Amani's "S08 Malindi rebrand" set-up said "The board now tracks the 3 targets you gave",
 * and the board said "The plan. No milestones are on record yet.": the plan read work records only, and the three dated deliverables with
 * owners were goals. The plan now reads them.
 */
describe('D-08-03: the check-in’s dated goals are the project’s plan', () => {
  const goals = [
    { id: 'o1', name: 'Wambui delivers the logo concepts', target: null, count: 0, direction: 'DEADLINE', dueOn: '2027-02-05', owner: 'Wambui' },
    { id: 'o2', name: 'Kito signs off the brand book', target: null, count: 0, direction: 'DEADLINE', dueOn: '2027-02-19', owner: 'Kito' },
    { id: 'o3', name: 'Twelve shop signs printed', target: 12, count: 0, direction: null, dueOn: '2027-03-01', owner: 'Baraka' },
  ];

  it('Amani reads three milestones, in the order they are due, with each owner’s name kept', () => {
    const b = theProjectBoard(theGoalsAsMilestones([], goals), '2027-01-20');
    expect(b.plan.map((r) => `${r.title}. ${r.says}`)).toEqual([
      'Milestone 1, Wambui delivers the logo concepts. Due 5 February.',
      'Milestone 2, Kito signs off the brand book. Due 19 February.',
      'Milestone 3, Twelve shop signs printed. Due 1 March.',
    ]);
  });

  it('a goal a milestone record already names is listed once', () => {
    const rows = theGoalsAsMilestones([{ id: 'm1', kind: 'milestone', name: 'Kito signs off the brand book', stage: 'Planned', due: '2027-02-19', fields: {} }], goals);
    expect(rows.filter((r) => /brand book/.test(r.name))).toHaveLength(1);
  });

  it('a number with no day is a target, not a milestone', () => {
    expect(theGoalsAsMilestones([], [{ id: 'o4', name: 'Sales calls a week', target: 30, count: 4, direction: null, dueOn: null }])).toEqual([]);
  });
});

/* FIX PLAN 10, M2, D-08-R9-02: finished work is never listed as having no date. R7-08's plan read "Nobody has said when it is due. It is delivered." */
describe('a finished milestone with no date', () => {
  it('says its stage, and never that nobody said when it is due', () => {
    const { theProjectBoard, THE_FINISHED_STAGES } = require('./release-5-projects');
    const board = theProjectBoard([
      { id: 'm-1', kind: 'milestone', name: 'the pool deck and the lobby', stage: 'Delivered', due: null, fields: {} },
      { id: 'm-2', kind: 'milestone', name: 'the welcome page', stage: 'Started', due: null, fields: {} },
    ], '2027-01-16');
    const says = board.plan.map((r: any) => `${r.title}: ${r.says}`);
    console.log(`THE PLAN READS:\n${says.join('\n')}`);
    expect(board.plan[0].says).toBe('It is delivered.');
    expect(board.plan[1].says).toBe('Nobody has said when it is due. It is started.');
    expect([...THE_FINISHED_STAGES]).toEqual(['Delivered', 'Accepted', 'Paid for']);
  });
});
