import { BoardListener } from './board.listener';
import { theProjectBoard, theGoalsAsMilestones, type ARecord } from './release-5-projects';
import { theDayAThingIsDue, whereEachTargetStandsSaid } from './where-each-thing-stands-now';
import { theAccountForThisReader } from '../account/the-account-for-this-reader';
import { whatPlannedItIs } from './what-the-lead-set-stays-set';
import { theGoalChangeSheSaid, theChangeSaidBack, theChangeFrom, putTheChangesOnTheGoals, theGoalsDayMoved } from '../assistant/a-goal-changed-in-ask';

/**
 * WHAT IS SAID OF PLANNED WORK MOVES THE PLAN, AND A MOVED DAY IS A MOVED DAY (31 December 2026).
 *
 * A project set up from a workplan held its activities as goals; the reading that says which item a line is about was given the items alone. So
 * "We've finished setting out the site" made a second milestone beside the planned one, and the board had the same work late and done.
 */
const NIA = 'p-nia'; const OBI = 'p-obi'; const LEAD = 'p-lead';
const AT = new Date('2027-01-08T08:05:00Z');
const day = (d: string) => new Date(`${d}T00:00:00Z`);
const theGoals = () => [
  { id: 'g-order', name: 'Order the pump', target: null, count: 0, direction: null, dueOn: day('2027-01-07'), ownerParticipantId: OBI, createdAt: day('2027-01-04') },
  { id: 'g-site', name: 'Set out the site', target: null, count: 0, direction: null, dueOn: day('2027-01-07'), ownerParticipantId: NIA, createdAt: day('2027-01-04') },
  { id: 'g-dig', name: 'Begin digging at Kibwezi', target: null, count: 0, direction: null, dueOn: day('2027-01-11'), ownerParticipantId: NIA, createdAt: day('2027-01-04') },
];
const LINES = [
  { id: 'e-site', text: "We've finished setting out the site.", participantId: NIA, createdAt: AT, anchoredDocumentId: null, standing: 'said' },
  { id: 'e-dig', text: 'The pump is not here, so digging may slip to Wednesday.', participantId: NIA, createdAt: AT, anchoredDocumentId: null, standing: 'said' },
];

function aBed(items: any[] = [], kindOfWork = 'client delivery') {
  const goals = theGoals();
  const people = [[LEAD, 'Ada', 'INITIATOR'], [NIA, 'Nia', 'PARTICIPANT'], [OBI, 'Obi', 'PARTICIPANT']].map(([id, firstName, partyType]) => ({ id, partyType, user: { firstName, lastName: 'Test' } }));
  const prisma: any = {
    ground: { findUnique: jest.fn(async () => ({ id: 'g', kindOfWork, workStages: null, organizationId: null, brief: 'The borehole.', participants: people, groundAuditLog: null })), update: jest.fn(async () => ({})) },
    groundObjective: {
      findMany: jest.fn(async () => goals), findUnique: jest.fn(async ({ where }: any) => goals.find((g) => g.id === where.id) ?? null),
      update: jest.fn(async ({ where, data }: any) => Object.assign(goals.find((g) => g.id === where.id)!, data)),
    },
    checkIn: { findMany: jest.fn(async () => [{ id: 'c-nia' }]), findUnique: jest.fn(async () => ({ participantId: NIA })) },
    recordEntry: { findMany: jest.fn(async ({ where }: any) => (where?.checkInId === 'c-nia' ? LINES : [])), findUnique: jest.fn(async () => null) },
    workItem: {
      findMany: jest.fn(async () => items.filter((i) => !i.mergedIntoId).map((i) => ({ ...i }))),
      findUnique: jest.fn(async ({ where }: any) => items.find((i) => i.id === where.id) ?? null),
      createMany: jest.fn(async ({ data }: any) => { for (const d of data) if (!items.some((i) => i.id === d.id)) items.push({ stage: null, dueAt: null, sourceEntryId: null, ...d }); }),
      create: jest.fn(async ({ data }: any) => { const made = { id: `w-${items.length + 1}`, ...data }; items.push(made); return made; }),
      update: jest.fn(async ({ where, data }: any) => Object.assign(items.find((i) => i.id === where.id), data)),
      delete: jest.fn(async ({ where }: any) => { items.splice(items.findIndex((i) => i.id === where.id), 1); }),
    },
    itemEvidence: { findMany: jest.fn(async () => []) },
  };
  return { prisma, items, goals, live: () => items.filter((i) => !i.mergedIntoId) };
}
const theBoard = (b: ReturnType<typeof aBed>) => theProjectBoard(theGoalsAsMilestones(b.live().map((i): ARecord => {
  const due = theDayAThingIsDue(i, b.goals);
  return { id: i.id, kind: i.kind, name: i.name, stage: i.stage, due: due?.day ?? null, partOf: due?.targetId ?? null, fields: i.fields };
}), b.goals), '2027-01-08').plan.map((r) => `${r.title}. ${r.says}`);
const read = async (b: ReturnType<typeof aBed>, answer: any) => {
  const extract = jest.fn(async () => answer);
  await new BoardListener(b.prisma, { extract } as any).onTheRecordWritten({ groundId: 'g', checkInId: 'c-nia' } as any);
  return String((extract.mock.calls[0] as any[])[1][0].content);
};
const SAID = { records: [
  { lineId: 'e-site', kind: 'milestone', name: 'setting out the site', stage: 'Delivered', sameAs: 'plan-g-site' },
  { lineId: 'e-dig', kind: 'milestone', name: 'digging', stage: 'At risk', due: '2027-01-13', sameAs: 'plan-g-dig', details: [{ label: 'May move to', value: 'Wednesday 13 January, because the pump is not here' }] },
] };
const THE_BOARD = [
  'Milestone 1, Order the pump. Due 7 January. It is late.',
  'Milestone 2, Set out the site. It is delivered.',
  'Milestone 3, Begin digging at Kibwezi. Due 11 January. It is at risk. It may move to Wednesday 13 January, because the pump is not here.',
];

describe('a line about planned work moves that work', () => {
  it('the reading is given the plan, and the board has each piece of work once', async () => {
    const b = aBed();
    const given = await read(b, SAID);
    expect(given).toContain("[plan-g-site] milestone: Set out the site, Nia Test's, planned, due 2027-01-07");
    expect(b.live()).toHaveLength(3);
    expect(theBoard(b)).toEqual(THE_BOARD);
    /* The planned day has one owner, the goal, and what somebody said of it never moves it. */
    expect(b.live().every((i) => !i.dueAt)).toBe(true);
  });
  it('read again, the plan is neither made twice nor dropped, and keeps its own names', async () => {
    const b = aBed();
    await read(b, SAID);
    await read(b, { records: [] });
    expect(b.live().map((i) => i.name)).toEqual(['Order the pump', 'Set out the site', 'Begin digging at Kibwezi']);
  });
  it('an item kept beside the planned one before now joins it, with where it stood', async () => {
    const b = aBed([{ id: 'w-old', kind: 'milestone', name: 'the order for the pump', stage: 'Delivered', dueAt: null, sourceEntryId: 'e-older', ownerParticipantId: OBI, fields: { Supplier: 'Davis', _stages: [{ stage: 'Delivered', on: '2027-01-06T09:00:00.000Z', by: 'check-in' }] } }]);
    await read(b, { ...SAID, alreadyPlanned: [{ id: 'w-old', plannedId: 'plan-g-order' }] });
    expect(b.live()).toHaveLength(3);
    expect(b.items.find((i) => i.id === 'plan-g-order')).toMatchObject({ name: 'Order the pump', stage: 'Delivered', sourceEntryId: 'e-older', fields: expect.objectContaining({ Supplier: 'Davis', _plan: 'g-order' }) });
    expect(theBoard(b)[0]).toBe('Milestone 1, Order the pump. It is delivered.');
  });
  it('work the plan does not hold is still a new item, and no plan is put on a check-in that is not a project', async () => {
    const b = aBed();
    await read(b, { records: [{ lineId: 'e-site', kind: 'milestone', name: 'the site', stage: 'Started' }] });
    expect(b.live()).toHaveLength(4);
    const office = aBed([], "an office's open items");
    await read(office, { records: [] });
    expect(office.items).toEqual([]);
  });
  it('somebody who does not read the item reads the planned day, never that it is late', () => {
    const [m] = theGoalsAsMilestones([], [{ ...theGoals()[0], standingUnread: true }]);
    const b = theProjectBoard([m], '2027-01-08');
    expect(b.plan[0].says).toBe('Due 7 January.');
    expect(b.offTrack).toEqual([]);
  });
  it('a goal with no number is never said to stand at nought', () => {
    expect(whereEachTargetStandsSaid([{ name: 'Set out the site', target: null, count: 0, unit: null, direction: null, ownerParticipantId: NIA, isADecisionAboutAPerson: false }], (t) => t, () => null)).toBeNull();
  });
});

describe('who reads planned work in the account', () => {
  const item = (goal: string, sourceEntryId: string | null) => ({ id: `plan-${goal}`, name: goal, ownerParticipantId: NIA, whose: NIA, details: [], files: [], proof: [], saidSince: [], patterns: [], cameFrom: null, due: null, record: { sourceEntryId, fields: { _plan: goal } } });
  const target = (id: string, n: number | null) => ({ id, name: id, target: n, ownerParticipantId: NIA, reported: [], isADecisionAboutAPerson: false });
  const account = (whoSeesTargets: string): any => ({
    targets: [target('said', null), target('unsaid', null), target('400 holes', 400)], items: [item('said', 'e-1'), item('unsaid', null), item('400 holes', 'e-2')], lines: [], people: [], promises: [], documents: [], waits: [],
    checkIn: { answered: [], stillOpen: { items: [], waits: [], promises: [] }, corrections: [] },
    wall: { scenario: 'TEAM_UPDATES', peersVisibleToEachOther: true, whoSeesTargets, participants: [{ id: NIA, partyType: 'PARTICIPANT' }, { id: OBI, partyType: 'PARTICIPANT' }, { id: LEAD, partyType: 'INITIATOR' }] },
  });
  const reads = (who: string, whoSees: string) => theAccountForThisReader(account(whoSees), { participantId: who, runsIt: false }).items.map((i) => i.name);
  it('a colleague never reads a goal through its item where each person reads only their own', () => {
    expect(reads(NIA, 'THEIR_OWN')).toEqual(['said', 'unsaid', '400 holes']);
    expect(reads(OBI, 'THEIR_OWN')).toEqual(['said']);
    expect(reads(OBI, 'EVERYBODY')).toEqual(['said', 'unsaid', '400 holes']);
  });
});

describe('the lead moves the day of planned work', () => {
  const SAYS = 'Move the start of digging to Wednesday 13 January.';
  const READ = { changes: true, each: [{ replaces: ['g-dig'], aim: 'Nia will begin digging at Kibwezi', whose: 'Nia', dueOn: '2027-01-13', onlyTheDay: true }] };
  const hers = (goals: any[]) => ({ id: 'g', label: 'Kibwezi borehole', goals, people: [{ id: NIA, firstName: 'Nia' }, { id: OBI, firstName: 'Obi' }] });

  it('is said back as the day and nothing else, and her yes writes the day on that one goal, which the board then reads', async () => {
    const b = aBed();
    await read(b, SAID);
    b.goals[2].count = 3;
    const found = (await theGoalChangeSheSaid({ extract: async () => READ }, null, SAYS, [hers(b.goals)])) as any;
    expect(theChangeSaidBack(found)).toBe('I will move Nia’s “Begin digging at Kibwezi” from Monday 11 January to Wednesday 13 January on “Kibwezi borehole”. Nothing else moves. Shall I?');
    const before = b.goals.map((g) => ({ ...g }));
    const again = theChangeFrom({ changes: true, ...found.said }, SAYS, [hers(b.goals.map((g) => ({ ...g })))])!;
    await putTheChangesOnTheGoals(b.prisma, again, { participantId: LEAD, said: SAYS, sessionNumber: 1 });
    expect(b.goals).toEqual([before[0], before[1], { ...before[2], dueOn: day('2027-01-13') }]);
    expect(theGoalsDayMoved(again)).toBe('Done. Nia’s “Begin digging at Kibwezi” is now due on Wednesday 13 January. Nothing else moved.');
    expect(theBoard(b)[2]).toBe('Milestone 3, Begin digging at Kibwezi. Due 13 January. It is at risk.');
    expect(whatPlannedItIs(b.items[2].fields)).toBe('g-dig');
  });
  it('a day it already has changes nothing', () => {
    expect(theChangeFrom({ changes: true, each: [{ ...READ.each[0], dueOn: '2027-01-11' }] }, SAYS, [hers(theGoals())])).toBeNull();
  });
});
