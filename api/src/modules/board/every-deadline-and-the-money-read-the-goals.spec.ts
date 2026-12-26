import { theProjectBoard, theGoalsAsMilestones, everyDeadlineReadsTheGoals, theMoneyTargets } from './release-5-projects';

/*
 * D-08-R3-01 (20-day run, fix round 5). Amani's Kilifi beach resort board (bed gw_sweep_twentyday, ground 97536a63) holds three goals:
 * "Menus" due 5 February and "Outdoor signs" due 19 February, each with an owner, and "Kilifi beach resort job", 380,000 shillings. The
 * whole board said "Every deadline: No milestones have come up yet" and the short board said "Money in and out: Nothing about money is on
 * record yet." These read the sections as the board serves them, from the goals the reader is served.
 */
const GOALS = [
  { id: 'o-menus', name: 'Menus', target: null, count: 0, direction: null, dueOn: '2027-02-05', owner: 'Kito Mwangi' },
  { id: 'o-signs', name: 'Outdoor signs', target: null, count: 0, direction: null, dueOn: '2027-02-19', owner: 'Wanjiru Kamau' },
  { id: 'o-job', name: 'Kilifi beach resort job', target: 380000, count: 0, direction: null, dueOn: null, owner: null, unit: 'shillings' },
];
const TIMELINE_EMPTY = [{ section: 'Timeline', holds: 'milestones', state: 'none-yet', rows: [] as any[] }, { section: 'Stakeholders', holds: 'stakeholders', state: 'none-yet', rows: [] as any[] }];

describe('every deadline reads the dated goals', () => {
  const milestones = theGoalsAsMilestones([], GOALS);
  const sections = everyDeadlineReadsTheGoals(TIMELINE_EMPTY, milestones);

  it('the deadline list holds both dated goals, with their owners and days, and is no longer empty', () => {
    const timeline = sections.find((s) => s.section === 'Timeline')!;
    expect(timeline.state).toBe('filled');
    /* As TimelineList writes each row: "{name} is due on {day}." */
    expect(timeline.rows.map((r: any) => `${r.name} is due on ${r.due}. ${r.owner} has it.`)).toEqual([
      'Menus is due on 2027-02-05. Kito Mwangi has it.',
      'Outdoor signs is due on 2027-02-19. Wanjiru Kamau has it.',
    ]);
    /* Served as a goal, so the list offers no "Change" that would edit a work record that is not there. */
    expect(timeline.rows.every((r: any) => r.from === 'goal')).toBe(true);
  });

  it('a section that is not the deadline list is left as it was', () => {
    expect(sections.find((s) => s.section === 'Stakeholders')).toEqual(TIMELINE_EMPTY[1]);
  });

  it('and the plan still lists each once', () => {
    const b = theProjectBoard(milestones, '2027-01-20');
    expect(b.plan.map((r) => r.title)).toEqual(['Milestone 1, Menus', 'Milestone 2, Outdoor signs']);
  });
});

describe('money in and out says the money target', () => {
  it('Amani reads the job\'s value where money is shown', () => {
    const b = theProjectBoard([], '2027-01-20', { moneyTargets: theMoneyTargets(GOALS) });
    expect(b.money.months).toEqual([]);
    expect(b.money.goals).toEqual(['The target for Kilifi beach resort job is 380,000 shillings. Nothing is counted against it yet.']);
  });

  it('with what is counted against it, once something is', () => {
    expect(theMoneyTargets([{ name: 'Kilifi beach resort job', target: 380000, count: 120000, unit: 'shillings' }]))
      .toEqual(['The target for Kilifi beach resort job is 380,000 shillings. So far, 120,000 shillings of it is on record.']);
  });

  it('a count of things is not money', () => {
    expect(theMoneyTargets([{ name: 'Pump yield tests on the Gulu boreholes', target: 4, count: 0, unit: 'boreholes' }, { name: 'Twelve shop signs printed', target: 12, count: 0, unit: null }])).toEqual([]);
  });
});

/* D-08-R4-02: R4-08 holds the records "the logo" and "the price list" and the goals "Logo" and "Price list", due the same days. Every
   deadline listed each twice, "the logo is due on Friday 12 February." and "Logo is due on Friday 12 February.". */
describe('a goal already on record as a milestone due the same day is listed once', () => {
  const records = [
    { id: 'w-logo', kind: 'milestone', name: 'the logo', stage: null, due: '2027-02-12T00:00:00.000Z', fields: {} },
    { id: 'w-prices', kind: 'milestone', name: 'the price list', stage: null, due: '2027-02-26T00:00:00.000Z', fields: {} },
  ] as any[];
  const goals = [
    { id: 'o-logo', name: 'Logo', target: null, dueOn: new Date('2027-02-12'), owner: 'Baraka' },
    { id: 'o-prices', name: 'Price list', target: null, dueOn: new Date('2027-02-26'), owner: 'Kito Mwangi' },
    { id: 'o-flyer', name: 'Logo', target: null, dueOn: new Date('2027-03-05'), owner: 'Baraka' },
  ];
  it('the logo and the price list once each, and a logo due another day still listed', () => {
    const rows = theGoalsAsMilestones(records, goals);
    expect(rows.map((r) => `${r.name} ${String(r.due).slice(0, 10)}`)).toEqual(['the logo 2027-02-12', 'the price list 2027-02-26', 'Logo 2027-03-05']);
  });
});

/* Retest 30, D-08-R30-01: Nia's board numbered her milestones 1 and 2 where the lead's board calls them 11 and 15, because they were numbered after her cut. */
describe('a milestone keeps its number in the whole plan, whoever reads it (D-08-R30-01)', () => {
  it('Nia reads "Milestone 2, the pool page" when it is the second of the plan, though she is served it alone', () => {
    const plan = [
      { id: 'm1', kind: 'milestone', name: 'the logo', due: '2027-01-10', stage: 'Planned', fields: {} },
      { id: 'm2', kind: 'milestone', name: 'the pool page', due: '2027-01-20', stage: 'Planned', fields: {} },
    ] as any[];
    const b = theProjectBoard([plan[1]], '2027-01-05', { wholePlan: plan });
    expect(b.plan.map((r: any) => r.title)).toEqual(['Milestone 2, the pool page']);
  });
});
