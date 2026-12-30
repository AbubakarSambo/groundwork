import { theListFrom, theListSaidBack, theListKept, theListLeftAsItWas, readWhoMustAgree, whatChanges, type TheChoices } from './who-must-agree';
import { DirectionService } from './direction.service';

/**
 * D-07-05 (20-day run, day 07; Hafsah, 19 December 2026: "whatever Thandiwe decides, ask her"). Orion's direction page said "Not yet. 0 of 6
 * teams have agreed what it means for them" over two check-ins. Thandiwe now says who must agree, and the page, Today and Ask read that one
 * list, so the count is always the list.
 */
const ORION: TheChoices = {
  teams: [
    { team: 'Payables', headUserId: 'u-sipho', headName: 'Sipho Dlamini' },
    { team: 'Receivables', headUserId: 'u-riaan', headName: 'Riaan Botha' },
    { team: 'Treasury', headUserId: null, headName: null },
  ],
  checkIns: [
    { groundId: 'g-r06', label: 'R06 Supplier statements', leadUserId: 'u-sipho', leadName: 'Sipho Dlamini' },
    { groundId: 'g-d2t', label: 'D2T VAT monthly', leadUserId: 'u-thandiwe', leadName: 'Thandiwe Nkosi' },
  ],
  people: [{ userId: 'u-anika', name: 'Anika Pillay' }, { userId: 'u-riaan', name: 'Riaan Botha' }, { userId: 'u-sipho', name: 'Sipho Dlamini' }],
};

describe('who must agree to the direction is hers to say', () => {
  it('the head of each team she names, a team nobody heads said back as left out, and a person by name', () => {
    const { list, nobodyHeads } = theListFrom(ORION, { teams: ['Payables', 'Receivables', 'Treasury'], userIds: ['u-anika'] });
    expect(list.map((t) => [t.key, t.team, t.leadName])).toEqual([['team:Payables', 'Payables', 'Sipho Dlamini'], ['team:Receivables', 'Receivables', 'Riaan Botha'], ['person:u-anika', 'Anika Pillay', 'Anika Pillay']]);
    expect(nobodyHeads).toEqual(['Treasury']);
    expect(theListSaidBack(list, nobodyHeads)).toBe('These 3 people must agree to what the direction means for them. Sipho Dlamini, who heads Payables. Riaan Botha, who heads Receivables. Anika Pillay. Nobody heads Treasury yet, so it is left out until somebody does. Each of them is asked on their Today page. Shall I keep this?');
  });

  it('changing who must agree keeps an agreement already given by the same person for the same thing', () => {
    const before = theListFrom(ORION, { groundIds: ['g-r06'] }).list.map((t) => ({ ...t, approvedAt: '2027-01-15T08:00:00Z' }));
    const { list } = theListFrom(ORION, { groundIds: ['g-r06', 'g-d2t'] }, before);
    expect(list.map((t) => [t.team, !!t.approvedAt])).toEqual([['R06 Supplier statements', true], ['D2T VAT monthly', false]]);
    expect(theListKept(list)).toBe('I have kept it. 2 people are asked to agree to what the direction means for them, and one has agreed already. You can change who must agree at any time by telling me.');
  });

  it('her own words are read by the model against what is here, and only what is listed may be named', async () => {
    const engine = { extract: jest.fn(async () => ({ teams: [1, 2, 9], checkIns: [], people: [1] })) };
    expect(await readWhoMustAgree(engine, 'Each department manager has to agree, and Anika too.', ORION)).toEqual({ chosen: { teams: ['Payables', 'Receivables'], groundIds: [], userIds: ['u-anika'] } });
    expect(await readWhoMustAgree({ extract: jest.fn(async () => ({ teams: [], checkIns: [], people: [] })) }, 'the moon', ORION)).toBeNull();
  });
});

describe('the direction page, as Thandiwe, Sipho and a member read it (D-07-05)', () => {
  const teams = [
    { groundId: 'g-r06', team: 'R06 Supplier statements', means: null, leadUserId: 'u-sipho', leadName: 'Sipho Dlamini', approvedAt: null, brief: null },
    { groundId: 'g-d2t', team: 'D2T VAT monthly', means: null, leadUserId: 'u-thandiwe', leadName: 'Thandiwe Nkosi', approvedAt: null, brief: null },
  ];
  const world = (whoMustAgreeSetAt: Date | null) => new DirectionService({
    organization: { findUnique: jest.fn(async () => ({ release6DirectionOn: true })) },
    directionVersion: {
      findFirst: jest.fn(async () => ({ version: 1, setAt: new Date('2027-01-14'), setByUserId: 'u-thandiwe', now: { achieve: 'Close every month in five working days' }, whatChanged: {}, teams, whoMustAgreeSetAt })),
      findMany: jest.fn(async () => []),
    },
    groundObjective: { findMany: jest.fn(async () => []) },
    goalVersion: { findMany: jest.fn(async () => []) },
    ground: { findMany: jest.fn(async () => []) },
    user: { findUnique: jest.fn(async () => ({ firstName: 'Thandiwe', lastName: 'Nkosi' })) },
  } as any);

  it('the count says exactly the people listed, for every reader', async () => {
    for (const [userId, role] of [['u-thandiwe', 'ADMIN'], ['u-sipho', 'LEAD'], ['u-member', 'MEMBER']]) {
      const page: any = await world(new Date('2027-01-14')).read({ userId, organizationId: 'o-orion', role });
      expect(page.direction.teams.map((t: any) => [t.title, t.tag])).toEqual([['R06 Supplier statements', 'Waiting for Sipho'], ['D2T VAT monthly', 'Waiting for Thandiwe']]);
      expect(page.direction.realignedSays).toBe('Not yet. 0 of the 2 people who must agree have agreed, and no goal has been continued, changed or stopped yet.');
      expect(page.direction.whoMustAgreeAsks).toBeNull();
    }
  });

  it('while nobody has said who must agree, only the person who set it is asked it', async () => {
    const thandiwe: any = await world(null).read({ userId: 'u-thandiwe', organizationId: 'o-orion', role: 'ADMIN' });
    expect(thandiwe.direction.whoMustAgreeAsks).toBe('Who needs to agree to what your new direction means for them? It can be the head of each team, the lead of each check-in, or people you name.');
    const sipho: any = await world(null).read({ userId: 'u-sipho', organizationId: 'o-orion', role: 'LEAD' });
    expect(sipho.direction.whoMustAgreeAsks).toBeNull();
    expect(sipho.direction.teams.map((t: any) => t.youLeadIt)).toEqual([true, false]);
  });
});

/*
 * D-07-R10-01, D-07-R10-05 and D-07-R10-06 (day 7, retest 10). Orion's People page has a team, a level and a reports-to for everybody, and
 * the department-heads duty is empty. The heads, and each reader's manager, are read from People.
 */
describe('People is the organisation’s structure (day 7, retest 10)', () => {
  const ORION_PEOPLE = [
    { userId: 'u-thandiwe', firstName: 'Thandiwe', lastName: 'Nkosi', role: 'ADMIN', team: 'Department management', reportsToUserId: null },
    { userId: 'u-kagiso', firstName: 'Kagiso', lastName: 'Molefe', role: 'MEMBER', team: 'Department management', reportsToUserId: 'u-thandiwe' },
    { userId: 'u-sipho', firstName: 'Sipho', lastName: 'Dlamini', role: 'LEAD', team: 'Payables', reportsToUserId: 'u-thandiwe' },
    { userId: 'u-lerato', firstName: 'Lerato', lastName: 'Mokoena', role: 'LEAD', team: 'Payables', reportsToUserId: 'u-sipho' },
    { userId: 'u-johan', firstName: 'Johan', lastName: 'Venter', role: 'MEMBER', team: 'Payables', reportsToUserId: 'u-lerato' },
    { userId: 'u-riaan', firstName: 'Riaan', lastName: 'Botha', role: 'LEAD', team: 'General ledger and reporting', reportsToUserId: 'u-thandiwe' },
    { userId: 'u-zanele', firstName: 'Zanele', lastName: 'Khumalo', role: 'MEMBER', team: 'General ledger and reporting', reportsToUserId: 'u-riaan' },
    { userId: 'u-pule', firstName: 'Pule', lastName: 'Mabena', role: 'MEMBER', team: null, reportsToUserId: null },
  ];
  const memberships = ORION_PEOPLE.map((p) => ({ userId: p.userId, role: p.role, team: p.team, reportsToUserId: p.reportsToUserId, user: { firstName: p.firstName, lastName: p.lastName } }));
  const prisma = (teams: any[] = []) => ({
    organization: { findUnique: jest.fn(async () => ({ release6DirectionOn: true })) },
    organizationMembership: { findMany: jest.fn(async () => memberships) },
    person: { findMany: jest.fn(async () => []) },
    ground: { findMany: jest.fn(async () => []) },
    organizationSuite: { findUnique: jest.fn(async () => null) },
    directionVersion: {
      findFirst: jest.fn(async () => ({ version: 2, setAt: new Date('2027-01-16'), setByUserId: 'u-thandiwe', now: { achieve: 'Close every month in five working days' }, whatChanged: {}, teams, whoMustAgreeSetAt: new Date('2027-01-16') })),
      findMany: jest.fn(async () => []),
    },
    groundObjective: { findMany: jest.fn(async () => []) },
    goalVersion: { findMany: jest.fn(async () => []) },
    user: { findUnique: jest.fn(async ({ where }: any) => { const p = ORION_PEOPLE.find((x) => x.userId === where.id); return p ? { firstName: p.firstName, lastName: p.lastName } : null; }) },
  });

  it('as Thandiwe: each team is headed by the person People shows at its top, with nobody heading it only where People does not say', async () => {
    const { theChoices } = await import('./who-must-agree');
    const choices = await theChoices(prisma() as any, 'o-orion');
    expect(choices.teams.map((t) => [t.team, t.headName])).toEqual([
      ['Department management', 'Thandiwe Nkosi'], ['General ledger and reporting', 'Riaan Botha'], ['Payables', 'Sipho Dlamini'],
    ]);
    /* Whoever set the direction is never offered: Thandiwe, and Department management, which she heads, are left out. */
    const withoutHer = await theChoices(prisma() as any, 'o-orion', 'u-thandiwe');
    expect(withoutHer.teams.map((t) => t.team)).toEqual(['General ledger and reporting', 'Payables']);
    expect(withoutHer.people.map((p) => p.name)).not.toContain('Thandiwe Nkosi');
    const { list, nobodyHeads } = theListFrom(choices, { teams: ['Payables', 'General ledger and reporting'] });
    expect(theListSaidBack(list, nobodyHeads)).toBe('These 2 people must agree to what the direction means for them. Riaan Botha, who heads General ledger and reporting. Sipho Dlamini, who heads Payables. Each of them is asked on their Today page. Shall I keep this?');
  });

  it('as Thandiwe: an empty list is never offered to keep, and "each of them" is never said of nobody', () => {
    const said = theListSaidBack([], ['Payroll']);
    expect(said).toBe('Nobody would be asked to agree to the direction. Nobody heads Payroll yet, so it is left out until somebody does. Who needs to agree to what your new direction means for them? It can be the head of each team, the lead of each check-in, or people you name.');
    expect(said).not.toMatch(/Each of them|Shall I keep this/);
  });

  it('as Thandiwe: what Sipho wrote for R06 moves with him to Payables, and the say-back says what changes', () => {
    const before = [{ key: 'g-r06', for: 'checkIn' as const, groundId: 'g-r06', team: 'R06 Supplier statements', leadUserId: 'u-sipho', leadName: 'Sipho Dlamini', means: 'Statements reconciled by day three.', approvedAt: '2027-01-14T08:00:00Z', brief: null }];
    const { list, nobodyHeads, dropped } = theListFrom(ORION, { teams: ['Payables'] }, before);
    expect(list[0]).toMatchObject({ key: 'team:Payables', means: 'Statements reconciled by day three.', approvedAt: null });
    expect(theListSaidBack(list, nobodyHeads, dropped)).toBe('Sipho Dlamini, who heads Payables, must agree to what the direction means for Payables. Sipho Dlamini agreed earlier for R06 Supplier statements. Now Sipho is asked as head of Payables, so Sipho needs to agree again. Sipho is asked on the Today page. Shall I keep this?');
    const unagreed = before.map((b) => ({ ...b, approvedAt: null }));
    const moved = theListFrom(ORION, { teams: ['Payables'] }, unagreed);
    expect(theListSaidBack(moved.list, moved.nobodyHeads, moved.dropped)).toContain('What Sipho wrote for R06 Supplier statements is kept, now that Sipho is asked as head of Payables.');
  });

  it('as Johan: the direction read names his manager from People, and Ask says whether she has agreed', async () => {
    const { whereTheDirectionStands } = await import('../assistant/about-your-check-ins-and-the-company');
    const teams = [{ key: 'person:u-lerato', for: 'person', team: 'Lerato Mokoena', groundId: null, leadUserId: 'u-lerato', leadName: 'Lerato Mokoena', means: null, approvedAt: null, brief: null }];
    const said = await whereTheDirectionStands(prisma(teams) as any, { userId: 'u-johan', organizationId: 'o-orion', role: 'MEMBER' });
    expect(said).toContain('Lerato Mokoena is your manager. Lerato Mokoena has not agreed yet.');
    expect(said).not.toContain('does not say who your boss is');
  });
});

/*
 * D-07-R11-01, D-07-R11-03 and D-07-R11-04 (day 7, retest 11), and the call made for the client: Thandiwe changes the list, and her words are
 * read as changes to the list she is changing; one person is listed once; what changes is said by person; whoever set it is never asked.
 */
describe('a change to the list is a change, said by person (day 7, retest 11)', () => {
  const FIVE: TheChoices = {
    teams: [
      { team: 'Payables', headUserId: 'u-sipho', headName: 'Sipho Dlamini' },
      { team: 'Payroll', headUserId: 'u-nomvula', headName: 'Nomvula Mahlangu' },
      { team: 'Receivables', headUserId: 'u-anika', headName: 'Anika Pillay' },
    ],
    checkIns: [],
    people: [{ userId: 'u-anika', name: 'Anika Pillay' }, { userId: 'u-lerato', name: 'Lerato Mokoena' }, { userId: 'u-nomvula', name: 'Nomvula Mahlangu' }, { userId: 'u-sipho', name: 'Sipho Dlamini' }],
  };

  it('as Thandiwe: Nomvula named as head of Payroll and by name is one person, never "2 people"', () => {
    const { list } = theListFrom(FIVE, { teams: ['Payroll'], userIds: ['u-nomvula'] });
    expect(list.map((t) => t.leadName)).toEqual(['Nomvula Mahlangu']);
    expect(theListSaidBack(list, [])).toBe('Nomvula Mahlangu, who heads Payroll, must agree to what the direction means for Payroll. Nomvula is asked on the Today page. Shall I keep this?');
  });

  it('as Thandiwe: Anika staying as head of Receivables is not said to leave; Lerato leaving and Sipho’s agreement going are said', () => {
    const before = theListFrom(FIVE, { userIds: ['u-anika', 'u-lerato', 'u-sipho'] }).list.map((t) => (t.leadUserId === 'u-sipho' ? { ...t, approvedAt: '2027-01-16T11:00:00Z' } : t));
    const { list, nobodyHeads, dropped } = theListFrom(FIVE, { teams: ['Payables', 'Receivables'] }, before);
    const said = theListSaidBack(list, nobodyHeads, dropped);
    expect(said).toBe('These 2 people must agree to what the direction means for them. Sipho Dlamini, who heads Payables. Anika Pillay, who heads Receivables. Lerato Mokoena is no longer asked to agree. Sipho Dlamini agreed earlier when Sipho was asked by name. Now Sipho is asked as head of Payables, so Sipho needs to agree again. Each of them is asked on their Today page. Shall I keep this?');
    expect(said).not.toContain('Anika Pillay is no longer');
  });

  it('as Thandiwe: the model is handed the list kept and the list waiting for her yes, and "leave it as it was" changes nothing', async () => {
    const kept = theListFrom(FIVE, { teams: ['Payables', 'Receivables'] }).list;
    const engine = { extract: jest.fn(async () => ({ teams: [1, 2, 3], checkIns: [], people: [], as_it_was: false })) };
    expect(await readWhoMustAgree(engine, 'Everyone already on it stays. I only want Nomvula added for payroll.', FIVE, { kept, waiting: { userIds: ['u-lerato'] } })).toEqual({ chosen: { teams: ['Payables', 'Payroll', 'Receivables'], groundIds: [], userIds: [] } });
    const handed = (engine.extract.mock.calls[0] as any[])[1][0].content as string;
    expect(handed).toContain('The list kept now: team 1 (Payables, Sipho Dlamini); team 3 (Receivables, Anika Pillay).');
    expect(handed).toContain('A changed list said back to them, waiting for their yes: person 2 (Lerato Mokoena).');
    const no = { extract: jest.fn(async () => ({ teams: [], checkIns: [], people: [], as_it_was: true })) };
    expect(await readWhoMustAgree(no, 'No. Forget it, leave the list exactly as it was.', FIVE, { kept })).toEqual({ asItWas: true });
    expect(theListLeftAsItWas(kept)).toBe('All right. I have not changed who must agree. 2 people are asked to agree to what the direction means for them. You can change who must agree at any time by telling me.');
  });
});

/*
 * D-07-R12-01 and D-07-R12-02 (day 7, retest 12). Thandiwe ticked Payroll and unticked Treasury and tax, and read only "Farhana Essop is no
 * longer asked to agree", nothing of Nomvula. Listing Sipho by his own name read "Now Sipho is asked for their own work". Each change is said,
 * who comes on and who goes, and a person is said by name, never with a pronoun the record does not give.
 */
describe('who comes on and who goes are both said, by name (day 7, retest 12)', () => {
  const ORION_FIVE: TheChoices = {
    teams: [
      { team: 'Payables', headUserId: 'u-sipho', headName: 'Sipho Dlamini' },
      { team: 'Payroll', headUserId: 'u-nomvula', headName: 'Nomvula Mahlangu' },
      { team: 'Treasury and tax', headUserId: 'u-farhana', headName: 'Farhana Essop' },
    ],
    checkIns: [],
    people: [{ userId: 'u-sipho', name: 'Sipho Dlamini' }],
  };

  it('as Thandiwe on the page: Nomvula coming on is said beside Farhana going', () => {
    const before = theListFrom(ORION_FIVE, { teams: ['Payables', 'Treasury and tax'] }).list;
    const { list, dropped, added } = theListFrom(ORION_FIVE, { teams: ['Payables', 'Payroll'] }, before);
    const changed = whatChanges(list, dropped, added);
    console.log(`WHAT THANDIWE READS WHEN SHE KEEPS IT\n${changed.join(' ')}`);
    expect(changed).toEqual(['Nomvula Mahlangu is now asked to agree as head of Payroll.', 'Farhana Essop is no longer asked to agree.']);
  });

  it('a first list says nobody came on', () => {
    expect(theListFrom(ORION_FIVE, { teams: ['Payables'] }).added).toEqual([]);
  });

  it('as Thandiwe in Ask: Sipho listed by his own name is said by name, never "their"', () => {
    const before = theListFrom(ORION_FIVE, { teams: ['Payables'] }).list.map((t) => ({ ...t, approvedAt: '2027-01-16T11:00:00Z' }));
    const { list, nobodyHeads, dropped, added } = theListFrom(ORION_FIVE, { userIds: ['u-sipho'] }, before);
    const said = theListSaidBack(list, nobodyHeads, dropped, added);
    console.log(`WHAT THANDIWE READS IN ASK\n${said}`);
    expect(said).toBe("Sipho Dlamini must agree to what the direction means for Sipho's own work. Sipho Dlamini agreed earlier for Payables. Now Sipho is asked by name, so Sipho needs to agree again. Sipho is asked on the Today page. Shall I keep this?");
    expect(said).not.toMatch(/\btheir\b|\bthem\b/);
  });
});

/* Busara demo, B8.1: the chief executive is an ordinary member, and the direction is theirs to set. One rule for the page and for Ask. */
describe('who may set the direction: an admin, or whoever holds the chief executive duty', () => {
  const create = jest.fn(async () => ({}));
  const world = () => new DirectionService({
    organization: { findUnique: jest.fn(async () => ({ release6DirectionOn: true })) },
    organizationSuite: { findUnique: jest.fn(async () => ({ answers: { chiefExecutive: 'u-zawadi' } })) },
    directionVersion: { findFirst: jest.fn(async () => null), findMany: jest.fn(async () => []), create },
    organizationMembership: { findMany: jest.fn(async () => []), findFirst: jest.fn(async () => ({ role: 'MEMBER' })), findUnique: jest.fn(async () => ({ role: 'MEMBER' })) },
    ground: { findMany: jest.fn(async () => []) },
    person: { findMany: jest.fn(async () => []) },
    user: { findUnique: jest.fn(async () => ({ firstName: 'Zawadi', lastName: 'Lomeri' })), findMany: jest.fn(async () => []) },
  } as any);
  const as = (userId: string, role = 'MEMBER') => ({ userId, organizationId: 'o-1', role });

  it('the page offers it to the admin and the chief executive, and to nobody else', async () => {
    for (const [r, may] of [[as('u-admin', 'ADMIN'), true], [as('u-zawadi'), true], [as('u-jabali'), false]] as const) {
      expect((await world().read(r) as any).mayChange).toBe(may);
    }
  });

  it('another member who asks for it directly is refused, and nothing is written', async () => {
    await expect(world().setNew(as('u-jabali'), { now: { achieve: 'Win more.' }, whatChanged: {} } as any)).rejects.toThrow('Only an admin or the chief executive can set the company’s direction and say who must agree to it. Nothing has changed.');
    expect(create).not.toHaveBeenCalled();
  });
});
