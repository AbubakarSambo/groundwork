import { ORG, anOrganisationToSetUp } from './an-organisation-to-set-up-for-specs';
import { takeAnswer, theSetUpSaid, theSayBack, type Plan, type WhatIsKnown } from './a-suite-set-up-by-talking';
import { readIntoTheSetUp } from './a-policy-read-into-the-set-up';
import { thePolicySaid } from './a-leave-policy-set-up-by-talking';
import { whatTheyDoWithTheSayBack } from './who-a-message-is-for';

/**
 * THE LEAVE SET-UP'S SAY-BACK: ONE READING, ONE SAVE (20-day run day 01, D-137, D-142, D-144).
 *
 * D-142: Efua's yes wrote leave on and 22 days, then was refused on holidays for an office the firm does not have, and she read that some of it
 * "may already be set". D-144: Wanjiru, the chief executive who also heads Operations, said "send it up to me after two working days" and read
 * back "it goes to an admin". D-137: a question at the say-back was taken as a change.
 */
describe('the save is all or nothing', () => {
  it('a set-up with one refused part leaves every row as it was', async () => {
    const o = anOrganisationToSetUp();
    const before = JSON.stringify({ rows: o.rows, offices: o.offices, holidays: o.holidays });
    const reader = { userId: 'u-grace', organizationId: ORG };
    const refused = await o.suites.setUpInOneGo(async (s) => {
      await s.switch(reader, 'leave', { on: true, answers: { days: 30 } });
      await s.setLeavePlaces(reader, { holidays: [{ office: 'Accra, Airport City', year: 2027, list: [{ on: '2027-01-01', name: "New Year's Day" }] }] });
    }).then(() => null, (e: any) => e.message);
    expect(refused).toBe('That office is not one your organisation has. Add the office first.');
    expect(JSON.stringify({ rows: o.rows, offices: o.offices, holidays: o.holidays })).toBe(before);
  });
});

describe('Wanjiru, the chief executive who also heads Operations, says "send it up to me after two working days"', () => {
  const known: WhatIsKnown = {
    people: [{ id: 'u-w', name: 'Wanjiru Mbugua', team: 'Operations' }, { id: 'u-m', name: 'Mercy Achieng', team: 'Growth' }],
    teams: ['Operations', 'Growth'], duties: { chiefExecutive: 'u-w', departmentHeads: { Operations: 'u-w', Growth: 'u-m' } }, me: 'u-w', answers: {}, on: true,
  } as any;
  /* The model writes "me" as her full name (READ_INTO_THE_SET_UP_PROMPT), which the set-up's rules read. */
  it('is read as her other job, the chief executive, and said back as coming to her', () => {
    const plan: Plan = { suite: 'leave', duties: {}, skipped: [], days: 21, forSome: null, steps: [['departmentHead', 'admin']], after: false, tellHr: null } as any;
    const r = takeAnswer(plan, 'escalate', 'Wanjiru Mbugua, after 2 working days', known);
    expect('plan' in r && r.plan.steps).toEqual([['departmentHead', 'chiefExecutive', 'admin']]);
    const said = theSetUpSaid((r as any).plan, known).join(' ');
    expect(said).toContain('If the head of the team has not answered after two working days, or is on leave that day, it goes to you.');
    expect(said).toContain('You are the chief executive, so that part comes to you.');
    expect(said).not.toContain('If the head of the team has not answered after two working days, or is on leave that day, it goes to an admin.');
  });
});

/*
 * D-151: Efua, the only admin, said at the say-back "Paternity leave should be 10 days, not 5. And when a head of team has not answered in two
 * working days, it should come to me, Efua, not just any admin." Only the first change was said, the say-back still read "it goes to an
 * admin", and the same request again read "I did not understand what to change". Who is an admin is read from the people here (appRole).
 */
describe('Efua, the only admin, asks for it to come to her when the head of a team does not answer', () => {
  const known: WhatIsKnown = {
    people: [{ id: 'u-e', name: 'Efua Mensah', team: null }, { id: 'u-k', name: 'Kofi Boateng', team: 'Sales' }],
    here: [{ userId: 'u-e', name: 'Efua Mensah', firstName: 'Efua', appRole: 'ADMIN', title: null, team: null }, { userId: 'u-k', name: 'Kofi Boateng', firstName: 'Kofi', appRole: 'MEMBER', title: null, team: 'Sales' }],
    teams: ['Sales'], duties: { departmentHeads: { Sales: 'u-k' } }, me: 'u-e', answers: {}, on: false,
  } as any;
  const plan: Plan = { suite: 'leave', duties: {}, skipped: [], days: 20, forSome: null, steps: [['departmentHead', 'admin']], escalateAfter: 2, after: false, tellHr: null } as any;
  const engine = (answers: { key: string; answer: string }[]) => ({ extract: jest.fn(async () => ({ answers })) });

  it('two changes in one message: both are answered, and the say-back reads that it comes to her', async () => {
    const r = await readIntoTheSetUp(engine([{ key: 'days', answer: '25' }, { key: 'escalate', answer: 'it goes to Efua Mensah after 2 working days' }]), null, plan,
      'Annual leave should be 25 days, not 20. And when a head of team has not answered in two working days, it should come to me, Efua, not just any admin.', known, true);
    expect(r.plan.days).toBe(25);
    const sayBack = theSayBack(r.plan, known);
    expect(sayBack).toContain('- If the head of the team has not answered after two working days, or is on leave that day, it goes to you, as the only admin.');
    expect(sayBack).not.toContain('it goes to an admin');
  });

  it('asked again on its own, she reads that it already comes to her, never "I did not understand"', async () => {
    const r = await readIntoTheSetUp(engine([{ key: 'escalate', answer: 'it goes to Efua Mensah after 2 working days' }]), null, plan,
      'When a head of team has not answered in two working days, it should come to me, Efua, not just any admin.', known, true);
    expect(r.said).toBe('That is already how it is set up, so nothing needed to change.');
    expect(JSON.stringify(theSetUpSaid(r.plan, known))).toBe(JSON.stringify(theSetUpSaid(plan, known)));
  });
});

/*
 * D-210: Efua, the only admin, who heads Partners, said "If the manager is away, it comes to me", then "No head of team in between ... it comes
 * straight to me". Both times she read "You are the only admin, so it comes to you. Nothing needed to change.", and her yes saved the manager,
 * then the head of the team, then her. Her words change the chain: the head of the team is taken out, and the say-back reads the chain as saved.
 */
describe('Efua, the only admin who heads a team, takes the head of the team out: "it comes straight to me"', () => {
  const known: WhatIsKnown = {
    people: [{ id: 'u-e', name: 'Efua Mensah', team: 'Partners' }, { id: 'u-k', name: 'Kwabena Asante', team: 'Tax' }, { id: 'u-y', name: 'Yaw Darko', team: 'Tax' }],
    here: [
      { userId: 'u-e', name: 'Efua Mensah', firstName: 'Efua', appRole: 'ADMIN', title: null, team: 'Partners' },
      { userId: 'u-k', name: 'Kwabena Asante', firstName: 'Kwabena', appRole: 'MEMBER', title: null, team: 'Tax' },
      { userId: 'u-y', name: 'Yaw Darko', firstName: 'Yaw', appRole: 'MEMBER', title: null, team: 'Tax' },
    ],
    teams: ['Partners', 'Tax'], duties: { departmentHeads: { Partners: 'u-e', Tax: 'u-k' } }, me: 'u-e', answers: {}, on: true,
  } as any;
  const plan: Plan = { suite: 'leave', duties: {}, skipped: [], days: 21, forSome: null, steps: [['manager', 'departmentHead', 'admin']], escalateAfter: 2, after: false, tellHr: null } as any;
  const engine = (answers: { key: string; answer: string }[]) => ({ extract: jest.fn(async () => ({ answers })) });

  it('the chain loses the head of the team, and the say-back reads it as it will be saved', async () => {
    const r = await readIntoTheSetUp(engine([{ key: 'escalate', answer: 'it comes straight to Efua Mensah after 2 working days' }]), null, plan,
      'No head of team in between. If the manager is away or does not answer in two working days, it comes straight to me.', known, true);
    expect(r.plan.steps).toEqual([['manager', 'admin']]);
    expect(r.said).toBeUndefined();
    const sayBack = theSayBack(r.plan, known);
    expect(sayBack).toContain('- If the manager has not answered after two working days, or is on leave that day, it goes to you, as the only admin.');
    expect(sayBack).not.toContain('the head of the person’s team');
    expect(sayBack).not.toContain('Nothing needed to change');
  });

  it('once she has said who approves after the manager, the say-back no longer says she did not say it', async () => {
    const filledBefore = { ...plan, filled: { after: 'whether anybody approves annual leave after the manager' } } as any;
    expect(theSayBack(filledBefore, known)).toContain('You did not say whether anybody approves annual leave after the manager');
    const r = await readIntoTheSetUp(engine([{ key: 'after', answer: 'no' }, { key: 'escalate', answer: 'it comes straight to Efua Mensah after 2 working days' }]), null, filledBefore,
      'No head of team in between. If the manager is away or does not answer in two working days, it comes straight to me.', known, true);
    expect(theSayBack(r.plan, known)).not.toContain('You did not say');
  });

  it('"if the manager is away, it comes to me" makes her the stand-in, not the head of each person\'s team', () => {
    const r = takeAnswer(plan, 'escalate', 'it comes to Efua Mensah', known);
    expect('plan' in r && r.plan.steps).toEqual([['manager', 'admin']]);
  });
});

describe('each country\'s holidays are said once', () => {
  it('an office in the organisation\'s own country does not repeat the list', () => {
    const lines = thePolicySaid({ country: 'Ghana', offices: [{ name: 'Accra, Airport City', country: 'Ghana', people: [] }], holidays: [
      { office: null, on: '2027-01-01', name: "New Year's Day" }, { office: 'Accra, Airport City', on: '2027-01-01', name: "New Year's Day" },
    ], holidaysDrafted: true } as any, 22, { people: [] } as any);
    expect(lines.filter((l) => l.startsWith('The public holidays for'))).toEqual(['The public holidays for Ghana are New Year\'s Day on Friday 1 January.']);
  });
});

describe('one reader decides what a message at the say-back does', () => {
  it('passes the say-back and her message to the model, and takes only its five answers', async () => {
    const extract = jest.fn(async () => ({ does: 'asks' }));
    const does = await whatTheyDoWithTheSayBack({ extract }, null, { message: "If a staff member's father dies, how many days can they take off?", sayBack: 'Here is how leave requests will work.' });
    expect(does).toEqual({ does: 'asks' });
    expect(String((extract.mock.calls[0] as any)[1][0].content)).toContain("Their message: If a staff member's father dies");
    expect(await whatTheyDoWithTheSayBack({ extract: jest.fn(async () => ({ does: 'maybe' })) }, null, { message: 'hm', sayBack: null })).toBeNull();
  });
});
