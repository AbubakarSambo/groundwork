import { theDayAThingIsDue, theDayEachThingIsDue, whenEachThingIsDueSaid } from './where-each-thing-stands-now';
import { aDaySaidInFull } from './a-day-said-in-full';

/*
 * ONE DUE DATE PER THING (fix plan 18, X4). R9-08's map was due Wednesday 20 January on Every deadline, while the risk took Otieno's
 * "Tuesday 26 January" from the item's details and Ask read "next Wednesday" as 27 January (D-08-R17-04). R8-03's "15 tanks" had no day
 * of its own, so Every deadline said "Nobody has given a date for 15 tanks yet." under a target due Friday 26 March (D-03-R18-01).
 */
const BROCHURE = { id: 't-brochure', name: 'Brochure pages signed off by the client', dueOn: new Date('2027-02-26T00:00:00Z') };
const TANKS = { id: 't-tanks', name: 'Rainwater tanks fixed at Kakumiro health centres', dueOn: new Date('2027-03-26T00:00:00Z') };
const MAP = {
  id: 'i-map', name: 'map', dueAt: new Date('2027-01-20T00:00:00Z'),
  fields: { Expectation: 'Otieno Barasa expects the map page to be done by Tuesday 26 January.', _aim: { of: [BROCHURE.id], objectiveId: null } },
};
const FIFTEEN_TANKS = { id: 'i-tanks', name: '15 tanks', dueAt: null, fields: { _aim: { of: [TANKS.id], objectiveId: null } } };
const A_DEAL = { id: 'i-deal', name: 'Westgate Deli', dueAt: null, fields: {} };
const said = (d: string) => aDaySaidInFull(new Date(`${d}T12:00:00Z`));

describe('one due date per thing: the item, or the target it is part of (X4)', () => {
  it('the map is due on its own day, never the day in its details', () => {
    expect(theDayAThingIsDue(MAP, [BROCHURE])).toEqual({ day: '2027-01-20', fromTarget: null, targetId: null });
  });

  it('15 tanks, with no day of its own, is due on the day its one target is due', () => {
    expect(theDayAThingIsDue(FIFTEEN_TANKS, [TANKS])).toEqual({ day: '2027-03-26', fromTarget: TANKS.name, targetId: TANKS.id });
  });

  it('a thing never read against a target, such as a deal, takes no target\'s day', () => {
    expect(theDayAThingIsDue(A_DEAL, [TANKS])).toBeNull();
  });

  it('a thing read against several targets and linked to none takes no day', () => {
    expect(theDayAThingIsDue({ dueAt: null, fields: { _aim: { of: [TANKS.id, BROCHURE.id], objectiveId: null } } }, [TANKS, BROCHURE])).toBeNull();
  });

  it('what every writer is handed says the one day, and says none where there is none', async () => {
    const prisma = {
      workItem: { findMany: async () => [MAP, FIFTEEN_TANKS, A_DEAL] },
      groundObjective: { findMany: async () => [TANKS] },
    };
    const due = await theDayEachThingIsDue(prisma, 'g');
    const text = whenEachThingIsDueSaid([MAP, FIFTEEN_TANKS, A_DEAL], due, said)!;
    console.log(`WHAT A WRITER IS HANDED:\n${text}`);
    expect(text).toContain('- map: due on Wednesday 20 January 2027.');
    expect(text).toContain('- 15 tanks: due on Friday 26 March 2027, the day the target "Rainwater tanks fixed at Kakumiro health centres" it is part of is due.');
    expect(text).toContain('- Westgate Deli: no due day given.');
    expect(text).not.toContain('26 January');
  });
});

/*
 * ONE MILESTONE FOR ONE TARGET (fix plan 19, Y5: D-03-R19-01). R8-03's plan read "Milestone 1, 15 tanks ... It is started." and "Milestone 2,
 * Rainwater tanks fixed at Kakumiro health centres", and Every deadline listed 26 March twice. The record that carries the target's day is
 * that target's milestone, so the target is not listed again beside it.
 */
describe('a record that carries its target\'s day is that target on the plan (Y5)', () => {
  const { theGoalsAsMilestones, theProjectBoard } = require('./release-5-projects');
  const due = theDayAThingIsDue(FIFTEEN_TANKS, [TANKS])!;
  const record = { id: 'i-tanks', kind: 'milestone', name: '15 tanks', stage: 'Started', due: due.day, ...(due.targetId ? { partOf: due.targetId } : {}), fields: {} };
  const goal = { id: TANKS.id, name: TANKS.name, target: 15, count: 0, direction: 'UP', dueOn: TANKS.dueOn };

  it('the plan says one milestone, the record, as the lead reads it', () => {
    const plan = theProjectBoard(theGoalsAsMilestones([record], [goal]), '2027-01-18').plan.map((r: any) => `${r.title}. ${r.says}`);
    expect(plan).toEqual(['Milestone 1, 15 tanks. Due 26 March. It is started.']);
  });

  it('a target no record carries is still its own milestone', () => {
    const plan = theProjectBoard(theGoalsAsMilestones([{ ...record, partOf: null }], [goal]), '2027-01-18').plan.map((r: any) => r.title);
    expect(plan).toEqual(['Milestone 1, 15 tanks', 'Milestone 2, Rainwater tanks fixed at Kakumiro health centres']);
  });
});
