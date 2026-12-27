import { theChangeFrom, theChangeSaidBack, theChangeMade, theGoalChangeSheSaid, putTheChangesOnTheGoals, theTargetsAddedFrom, theTargetsSaidBack, theTargetsKept, type ACheckInSheRuns } from './a-goal-changed-in-ask';

/*
 * A GOAL CHANGED BY ITS LEAD, SAID IN ASK (Drop Access, 22 November 2026). Wairimu told Ask the freezers were out of stock and the goal
 * was now a waitlist, and read "What you say here in Ask stays between you and Groundwork". These read what she reads now.
 */
const dropAccess: ACheckInSheRuns = {
  id: 'g1',
  label: 'Drop Access sales',
  goals: [
    { id: 'o-amani', name: 'Sell 10 freezers a week', target: 10, ownerParticipantId: 'p-amani' },
    { id: 'o-chidi', name: 'Sell 10 freezers a week', target: 10, ownerParticipantId: 'p-chidi' },
  ],
  people: [{ id: 'p-wairimu', firstName: 'Wairimu' }, { id: 'p-amani', firstName: 'Amani' }, { id: 'p-chidi', firstName: 'Chidi' }],
};
const SAID = 'Freezers are out of stock until January. The team’s goal changes now: a waitlist of 50 shops. Please change the target and tell the team.';
const READ = { changes: true, replaces: ['o-amani', 'o-chidi'], aim: 'The team is building a waitlist of 50 shops', target: 50, whose: 'The team', because: 'Freezers are out of stock until January.', stopsTheWork: true };

describe('a goal changed by its lead, said in Ask', () => {
  it('says the change back and asks her yes, in plain sentences, never the line about Ask being private', async () => {
    const engine = { extract: async () => READ };
    const found = await theGoalChangeSheSaid(engine, null, SAID, [dropAccess]);
    expect(found).not.toBeNull();
    const said = theChangeSaidBack(found as any);
    expect(said).toBe('I have that the goal on “Drop Access sales” is now “The team is building a waitlist of 50 shops”, because freezers are out of stock until January. It takes the place of Amani’s “Sell 10 freezers a week” and Chidi’s “Sell 10 freezers a week”. Is that right? When you say yes, I change it, and each person in the check-in is told the new goal in their next check-in.');
    expect(said).not.toMatch(/stays between you and Groundwork/);
    expect(said).not.toContain(':');
  });

  it('tells her what changed once she says yes', () => {
    expect(theChangeMade('Drop Access sales', 'The team is building a waitlist of 50 shops.')).toBe('Done. The goal on “Drop Access sales” is now “The team is building a waitlist of 50 shops”. Each person in the check-in is told the new goal, and asked how they are doing on it, in their next check-in.');
  });

  it('changes nothing where the message changes no goal, names a goal not on record, or gives a number she never said', () => {
    expect(theChangeFrom({ changes: false }, SAID, [dropAccess])).toBeNull();
    expect(theChangeFrom({ ...READ, replaces: ['o-somebody-else'] }, SAID, [dropAccess])).toBeNull();
    const found = theChangeFrom({ ...READ, target: 70 }, SAID, [dropAccess]);
    expect(found?.change.target).toBeNull();
  });

  /* Was "is not read at all where she runs no check-in with goals": that is why a target added to an empty check-in reached a goal draft
     instead (D-209). A check-in with no goal is read too; a change to a goal not on record still changes nothing. */
  it('is read where her check-in has no goal yet, and a change to a goal not on record still changes nothing', async () => {
    let asked = false;
    const engine = { extract: async () => { asked = true; return READ; } };
    expect(await theGoalChangeSheSaid(engine, null, SAID, [{ ...dropAccess, goals: [] }])).toBeNull();
    expect(asked).toBe(true);
  });
});

describe('targets added to a check-in by saying so in Ask (D-173, D-209)', () => {
  const taxHours: ACheckInSheRuns = { id: 'g-tax', label: 'D2R Tax hours', goals: [], people: [{ id: 'p-kwabena', firstName: 'Kwabena' }, { id: 'p-selorm', firstName: 'Selorm' }, { id: 'p-nana', firstName: 'Nana Ama' }] };
  const KWABENA = 'Add a target to D2R Tax hours: 140 billable hours this month between them. Selorm 80 because she has the Volta Cement work, Nana Ama 60.';
  /* Changed 17 December 2026 (D-242M): the model gives what is counted, with no name in it, and the day it is due; the holder is named from
     the check-in's record in the one sentence a set-up says a target in. "Nana is aiming for 60" was said back and kept. */
  const ADDS = { changes: true, adds: [
    { checkIn: 'D2R Tax hours', aim: 'Billable hours this month', target: 140, unit: 'billable hours', whose: 'The team', dueOn: '2027-01-31' },
    { checkIn: 'D2R Tax hours', aim: 'Billable hours this month', target: 80, unit: 'billable hours', whose: 'Selorm', because: 'She has the Volta Cement work', dueOn: '2027-01-31' },
    { checkIn: 'D2R Tax hours', aim: 'Billable hours this month', target: 60, unit: 'billable hours', whose: 'Nana', dueOn: '2027-01-31' },
  ] };

  it('Kwabena reads all three targets, split with his reason, on the check-in he named, before anything is kept', async () => {
    const found = await theGoalChangeSheSaid({ extract: async () => ADDS }, null, KWABENA, [taxHours]);
    expect(found && 'adds' in found).toBe(true);
    const said = theTargetsSaidBack(found as any);
    expect(said).toBe('I will add these 3 targets to “D2R Tax hours”, and the board will track them. The team\'s target is Billable hours this month, 140 billable hours, due on Sunday 31 January. Selorm\'s target is Billable hours this month, 80 billable hours, due on Sunday 31 January, because she has the Volta Cement work. Nana Ama\'s target is Billable hours this month, 60 billable hours, due on Sunday 31 January. Is that right?');
    expect((found as any).adds.map((a: any) => a.dueOn)).toEqual(['2027-01-31', '2027-01-31', '2027-01-31']);
    expect(said).not.toMatch(/note|draft|Not the goal/);
    expect((found as any).adds.map((a: any) => [a.ownerParticipantId, a.target])).toEqual([[null, 140], ['p-selorm', 80], ['p-nana', 60]]);
  });

  it('keeps no number she never said, and nobody not in the check-in', () => {
    expect(theTargetsAddedFrom({ changes: true, adds: [{ ...ADDS.adds[1], target: 90 }] }, KWABENA, [taxHours])?.adds[0].target).toBeNull();
    expect(theTargetsAddedFrom({ changes: true, adds: [{ ...ADDS.adds[1], whose: 'Kofi' }] }, KWABENA, [taxHours])).toBeNull();
    expect(theTargetsAddedFrom({ changes: true, adds: [{ ...ADDS.adds[1], checkIn: 'D2 Tax weekly' }] }, KWABENA, [taxHours])).toBeNull();
  });

  it('says what was kept, from what the writer kept', () => {
    expect(theTargetsKept('D2R Tax hours', 3, 3)).toBe('Done. I have added the 3 targets to “D2R Tax hours”, and the board now tracks them.');
    expect(theTargetsKept('D2R Tax hours', 0, 3)).toBe('I could not add the targets to “D2R Tax hours”. Nothing was changed.');
  });
});

/*
 * A SPLIT TARGET MOVED IN ASK (D-251M, day 02, retest 3). Kevin said "move one screen across: Aisha 5, Faith 4. Still 9 in total by 26 February."
 * and read that one goal took the place of four, all four said as one; it was kept as one team row with no owner. Each holder now has a change
 * of their own, each says back only the rows on record it replaces, and her yes writes each one with its owner.
 */
describe('a split target moved in Ask, one change for each holder (D-251M)', () => {
  const screens: ACheckInSheRuns = {
    id: 'g-d2t', label: 'D2T screens Thursdays',
    goals: [
      { id: 'o-team', name: 'The team ships 9 onboarding screens in total by 26 February, with Aisha shipping 6 and Faith shipping 3.', target: 9, ownerParticipantId: null },
      { id: 'o-aisha', name: 'Ship 6 onboarding screens', target: 6, ownerParticipantId: 'p-aisha' },
      { id: 'o-faith', name: 'Ship 3 onboarding screens', target: 3, ownerParticipantId: 'p-faith' },
    ],
    people: [{ id: 'p-kevin', firstName: 'Kevin' }, { id: 'p-aisha', firstName: 'Aisha' }, { id: 'p-faith', firstName: 'Faith' }],
  };
  const KEVIN = 'Move one screen across: Aisha 5, Faith 4. Still 9 in total by 26 February.';
  const READ_EACH = { changes: true, each: [
    { replaces: ['o-aisha'], aim: 'Aisha ships 5 onboarding screens', target: 5, whose: 'Aisha' },
    { replaces: ['o-faith'], aim: 'Faith ships 4 onboarding screens', target: 4, whose: 'Faith' },
    { replaces: ['o-team'], aim: 'The team ships 9 onboarding screens in total by 26 February, with Aisha shipping 5 and Faith shipping 4', target: 9, whose: 'The team' },
  ] };

  it('reads "Aisha 5, Faith 4" as two owned changes and the team total, and says each back from the rows on record', async () => {
    const found = await theGoalChangeSheSaid({ extract: async () => READ_EACH }, null, KEVIN, [screens]);
    expect(found && 'changes' in found).toBe(true);
    const f = found as any;
    expect(f.changes.map((c: any) => [c.keep.id, c.ownerParticipantId, c.target])).toEqual([['o-aisha', 'p-aisha', 5], ['o-faith', 'p-faith', 4], ['o-team', null, 9]]);
    const said = theChangeSaidBack(f);
    console.log(`WHAT KEVIN READS\n${said}`);
    expect(said).toBe('I have 3 changes to the goals on “D2T screens Thursdays”. “Aisha ships 5 onboarding screens” takes the place of Aisha’s “Ship 6 onboarding screens”. “Faith ships 4 onboarding screens” takes the place of Faith’s “Ship 3 onboarding screens”. “The team ships 9 onboarding screens in total by 26 February, with Aisha shipping 5 and Faith shipping 4” takes the place of the team’s “The team ships 9 onboarding screens in total by 26 February, with Aisha shipping 6 and Faith shipping 3”. Is that right? When you say yes, I change them, and each person in the check-in is told the new goals in their next check-in.');
  });

  it('never names a goal that is not on record, and replaces each row once', () => {
    const f = theChangeFrom({ changes: true, each: [
      { replaces: ['o-aisha', 'o-made-up'], aim: 'Aisha ships 5 onboarding screens', target: 5, whose: 'Aisha' },
      { replaces: ['o-aisha', 'o-faith'], aim: 'Faith ships 4 onboarding screens', target: 4, whose: 'Faith' },
    ] }, KEVIN, [screens])!;
    expect(f.changes.map((c) => [c.keep.id, ...c.drop.map((d) => d.id)])).toEqual([['o-aisha'], ['o-faith']]);
    expect(theChangeSaidBack(f)).not.toMatch(/made-up|o-/);
  });

  it('keeps nobody\'s goal as the team\'s: a holder not in the check-in changes nothing', () => {
    expect(theChangeFrom({ changes: true, each: [{ replaces: ['o-aisha'], aim: 'Amara ships 5 onboarding screens', target: 5, whose: 'Amara' }] }, KEVIN, [screens])).toBeNull();
  });

  it('on his yes, writes each change with its owner, and says done from what was written', async () => {
    const f = theChangeFrom(READ_EACH, KEVIN, [screens])!;
    const updates: any[] = [];
    const prisma = {
      groundObjective: { update: async (a: any) => { updates.push(a); return { id: a.where.id }; }, deleteMany: async () => ({ count: 0 }) },
      ground: { findUnique: async () => ({ auditLog: null }), update: async () => ({}) },
    };
    const written = await putTheChangesOnTheGoals(prisma, f, { participantId: 'p-kevin', said: KEVIN, sessionNumber: 2 });
    expect(updates.map((u) => [u.where.id, u.data.ownerParticipantId, u.data.target])).toEqual([['o-aisha', 'p-aisha', 5], ['o-faith', 'p-faith', 4], ['o-team', null, 9]]);
    const done = theChangeMade(screens.label, written.names);
    console.log(`WHAT KEVIN READS AFTER YES\n${done}`);
    expect(done).toBe('Done. The goals on “D2T screens Thursdays” are now “Aisha ships 5 onboarding screens”, “Faith ships 4 onboarding screens” and “The team ships 9 onboarding screens in total by 26 February, with Aisha shipping 5 and Faith shipping 4”. Each person in the check-in is told the new goals, and asked how they are doing on them, in their next check-in.');
  });
});

describe('a target changed by email keeps the day it is due on the row (D-286M)', () => {
  const weekly: ACheckInSheRuns = {
    id: 'g-weekly', label: 'D2 Tax weekly',
    goals: [{ id: 'o-team', name: 'The team is aiming for 150 hours for January', target: 150, ownerParticipantId: null }],
    people: [{ id: 'p-kwabena', firstName: 'Kwabena' }, { id: 'p-selorm', firstName: 'Selorm' }],
  };
  const KWABENA = 'Hi, please redo the January targets on D2 Tax weekly: 140 billable hours by 31 January between them.';

  it('on his yes, 31 January is written as the due date, read again from what was kept for his yes', async () => {
    const found = await theGoalChangeSheSaid({ extract: async () => ({ changes: true, each: [{ replaces: ['o-team'], aim: 'The team is aiming for 140 billable hours by 31 January', target: 140, whose: 'The team', dueOn: '2027-01-31' }] }) }, null, KWABENA, [weekly]);
    const kept = theChangeFrom({ changes: true, ...(found as any).said }, KWABENA, [weekly])!;
    const updates: any[] = [];
    const prisma = { groundObjective: { update: async (a: any) => { updates.push(a); return { id: a.where.id }; }, deleteMany: async () => ({ count: 0 }) }, ground: { findUnique: async () => ({ auditLog: null }), update: async () => ({}) } };
    await putTheChangesOnTheGoals(prisma, kept, { participantId: 'p-kwabena', said: KWABENA, sessionNumber: null });
    expect(updates[0].data.dueOn.toISOString().slice(0, 10)).toBe('2027-01-31');
  });

  it('a change with no day leaves the due date as it was', () => {
    const f = theChangeFrom({ changes: true, each: [{ replaces: ['o-team'], aim: 'The team is aiming for 140 hours', target: 140, whose: 'The team' }] }, KWABENA, [weekly])!;
    expect(f.change.dueOn).toBeNull();
  });
});

/* D-343M (day 02 retest 5, Kevin in Ask): a split with one reason said it twice, and "because faith is taking" put the name in lower case beside "Faith Chepkoech". */
describe('a split change with one reason, as Kevin reads it', () => {
  const search: ACheckInSheRuns = {
    id: 'g2', label: 'D2V search Thursdays',
    goals: [
      { id: 'o-aisha', name: 'Search screens finished', target: 7, ownerParticipantId: 'p-aisha' },
      { id: 'o-faith', name: 'Search screens finished', target: 3, ownerParticipantId: 'p-faith' },
    ],
    people: [{ id: 'p-kevin', firstName: 'Kevin Mutua' }, { id: 'p-aisha', firstName: 'Aisha Abdi' }, { id: 'p-faith', firstName: 'Faith Chepkoech' }],
  };
  const KEVIN = 'On D2V search Thursdays, redo the split please, Aisha 5 and Faith 5. Same 10 by 12 March. Faith is taking the results page off Aisha.';
  const because = 'Faith is taking the results page off Aisha.';
  it('says the reason once, with the name as written', async () => {
    const engine = { extract: async () => ({ changes: true, each: [
      { replaces: ['o-aisha'], aim: 'Aisha Abdi finishes 5 search screens by 12 March', target: 5, whose: 'Aisha Abdi', because, dueOn: '2027-03-12' },
      { replaces: ['o-faith'], aim: 'Faith Chepkoech finishes 5 search screens by 12 March', target: 5, whose: 'Faith Chepkoech', because, dueOn: '2027-03-12' },
    ] }) };
    const found = await theGoalChangeSheSaid(engine, null, KEVIN, [search]);
    const said = theChangeSaidBack(found as any);
    expect(said).toContain('I have 2 changes to the goals on “D2V search Thursdays”, because Faith is taking the results page off Aisha. “Aisha Abdi');
    expect(said.match(/because/g)).toHaveLength(1);
    expect(said).not.toMatch(/because faith/);
  });
});

/* D-273W (day 02 retest 5 web, Achieng): "Musa has to send the Eldoret depot fire certificate by 3 February. Proof is the scan of the certificate."
   said in her check-in on D2R Loads weekly was read three times and kept nowhere. A deadline is a target with no number, and read in one check-in
   it is on that check-in. */
describe('a deadline she sets in her check-in for somebody invited and not joined', () => {
  const loads: ACheckInSheRuns = {
    id: 'g-loads', label: 'D2R Loads weekly',
    goals: [{ id: 'o-musa', name: 'Move 40 loads a week', target: 40, ownerParticipantId: 'p-musa' }],
    people: [{ id: 'p-achieng', firstName: 'Achieng Otieno' }, { id: 'p-musa', firstName: 'Musa Kiprono' }, { id: 'p-wairimu', firstName: 'Wairimu Kamau' }],
  };
  const ACHIENG = 'No. Another one: Musa has to send the Eldoret depot fire certificate by 3 February. Proof is the scan of the certificate.';
  it('the reader is told a deadline is a target, and her words are said back as Musa Kiprono’s, due on 3 February', async () => {
    let prompt = '';
    const engine = { extract: async (p: string) => { prompt = p; return { changes: true, adds: [{ aim: 'Send the Eldoret depot fire certificate', whose: 'Musa', dueOn: '2027-02-03' }] }; } };
    const found = await theGoalChangeSheSaid(engine, null, ACHIENG, [loads], new Date('2027-01-13T15:20:00Z'));
    expect(prompt).toContain('A thing she says a person in it must do or deliver by a day is a target too.');
    expect(found && 'adds' in found ? found.adds[0] : null).toMatchObject({ whose: 'Musa Kiprono', ownerParticipantId: 'p-musa', dueOn: '2027-02-03', target: null });
    const said = theTargetsSaidBack(found as any);
    expect(said).toMatch(/^I will add this target to “D2R Loads weekly”, and the board will track it\. Musa Kiprono’?'?s target is Send the Eldoret depot fire certificate, due on Wednesday 3 February\. Is that right\?$/);
  });
});
