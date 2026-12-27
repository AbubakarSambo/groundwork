import { AssistantService } from './assistant.service';
import { aWaitingStepCarriesItsDoor, aWaitingStepIsReadOnItsDoor, askedInTheApp } from '../prisma/a-waiting-step-stays-on-its-door';
import { onWhatsApp } from './a-check-in-kept-in-the-app-is-not-read-on-whatsapp';

/**
 * A YES ANSWERS WHAT IT WAS ASKED ABOUT (20-day run, sweep 1, fix group B3).
 *
 * D-376M: Kwabena's third set of targets in one thread was said back as his FIRST set, and his "ok" added the first set a second time. Every
 * accepted set was read again into a copy at the yes, and each set after the first was read with the words of the set before it inside it,
 * so the first set came back. Now a yes keeps the item stored and shown, a re-read writes nothing, and a set after a keep is read beside what
 * was kept, never beside the words that made it.
 *
 * D-14-03: a step said back on WhatsApp was read in the app's Ask as waiting there. Each door now reads only its own steps.
 */
const PEOPLE = [
  { id: 'p-kwabena', partyType: 'INITIATOR', nameGiven: null, user: { id: 'u-kwabena', firstName: 'Kwabena', lastName: 'Boateng' } },
  { id: 'p-yaw', partyType: 'PARTICIPANT', nameGiven: null, user: { id: 'u-yaw', firstName: 'Yaw', lastName: 'Darko' } },
  { id: 'p-nana', partyType: 'PARTICIPANT', nameGiven: null, user: { id: 'u-nana', firstName: 'Nana Ama', lastName: 'Asante' } },
];
const FIRST = 'For D2W2 VAT returns: 50 client WHT certificates collected by 26 February for the team, Yaw 30 and Nana Ama 20.';
const SECOND = 'Also 12 VAT refund claims lodged by 19 February for the team, Yaw 7 and Nana Ama 5.';
const THIRD = 'And a ledger target: 40 client ledgers reconciled by 12 March for the team, Yaw 25 and Nana Ama 15.';
const set = (aim: string, unit: string, team: number, yaw: number, nana: number, dueOn: string) => [
  { checkIn: 'D2W2 VAT returns', aim, target: team, unit, whose: 'The team', dueOn },
  { checkIn: 'D2W2 VAT returns', aim, target: yaw, unit, whose: 'Yaw', dueOn },
  { checkIn: 'D2W2 VAT returns', aim, target: nana, unit, whose: 'Nana Ama', dueOn },
];
const CERTIFICATES = set('Client WHT certificates collected', 'certificates', 50, 30, 20, '2027-02-26');
const REFUNDS = set('VAT refund claims lodged', 'refund claims', 12, 7, 5, '2027-02-19');
const LEDGERS = set('Client ledgers reconciled', 'ledgers', 40, 25, 15, '2027-03-12');

/** The goal reader as the model behaved in retest 11: it says back the first set it finds in the words it is given. */
function theReaderAsItBehaved(prompt: string) {
  if (prompt.includes(FIRST)) return { changes: true, adds: CERTIFICATES };
  if (prompt.includes(SECOND)) return { changes: true, adds: REFUNDS };
  if (prompt.includes(THIRD)) return { changes: true, adds: LEDGERS };
  return null;
}

function asKwabena() {
  const proposals: any[] = [];
  const kept: any[] = [];
  const turns: any[] = [];
  const s: any = Object.create(AssistantService.prototype);
  s.logger = { warn: () => undefined, log: () => undefined, error: () => undefined };
  s.prompts = null;
  s.engine = {
    extract: jest.fn(async (prompt: string, history: any[], tool: any) => {
      const all = `${prompt}\n${(history ?? []).map((h: any) => h.content).join('\n')}`;
      if (tool.name === 'a_goal_change') return theReaderAsItBehaved(all);
      if (tool.name === 'what_they_do') return { does: 'yes', answer: 'ok' };
      return null;
    }),
  };
  s.board = { createObjective: jest.fn(async (groundId: string, userId: string, dto: any) => { kept.push({ groundId, userId, ...dto }); return { id: `o${kept.length}` }; }) };
  s.prisma = {
    person: { findFirst: jest.fn(async () => ({ externalId: 'x-kwabena', linkedUserId: 'u-kwabena', email: 'kwabena.boateng@mba-advisory.test' })) },
    assistantTurn: { findMany: jest.fn(async () => turns.slice().reverse()), create: jest.fn(async ({ data }: any) => { turns.push({ ...data, createdAt: new Date() }); return data; }) },
    ground: { findMany: jest.fn(async () => [{ id: 'g-vat', label: 'D2W2 VAT returns', objectives: [], participants: PEOPLE }]) },
    assistantProposal: {
      create: jest.fn(async ({ data }: any) => { const row = { id: `pr${proposals.length + 1}`, createdAt: new Date(), ...data }; proposals.push(row); return row; }),
      update: jest.fn(async ({ where, data }: any) => Object.assign(proposals.find((p) => p.id === where.id) ?? {}, data)),
      findFirst: jest.fn(async ({ where }: any) => (where.id ? proposals.find((p) => p.id === where.id)
        : where.createdAt ? proposals.find((p) => p.state === where.state && +p.createdAt > +where.createdAt.gt)
        : proposals.filter((p) => p.kind === where.kind && p.state === where.state).sort((a, b) => +b.resolvedAt - +a.resolvedAt)[0]) ?? null),
    },
  };
  s.signedInAs = async () => 'u-kwabena';
  s.remember = jest.fn(async () => undefined);
  return { s, proposals, kept, turns };
}

const textOf = (r: any) => (r?.blocks ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.body).join('\n');
const later = () => new Promise((r) => setTimeout(r, 5));

describe('B3: a yes answers what it was asked about', () => {
  it('D-376M: the third set in a thread is said back as the third set, and "ok" keeps it, never the first set again', async () => {
    const k = asKwabena();
    await k.s.aGoalChangeSaidBack('org-mba', 'x-kwabena', 'u-kwabena', null, FIRST);
    let done = await k.s.theirAnswerToTheTargets('org-mba', 'x-kwabena', k.proposals.slice(-1)[0], 'ok');
    k.turns.push({ role: 'assistant', content: textOf(done.reply), createdAt: new Date() });
    await later();
    const second = await k.s.aboutTheTargetsJustKept('org-mba', 'p-kwabena', SECOND);
    k.turns.push({ role: 'assistant', content: textOf(second), createdAt: new Date() });
    await later();
    done = await k.s.theirAnswerToTheTargets('org-mba', 'x-kwabena', k.proposals.slice(-1)[0], 'ok');
    k.turns.push({ role: 'assistant', content: textOf(done.reply), createdAt: new Date() });
    await later();
    const third = await k.s.aboutTheTargetsJustKept('org-mba', 'p-kwabena', THIRD);
    console.log(`KWABENA READS AFTER HIS THIRD SET (D-376M)\n${textOf(third)}`);
    expect(textOf(third)).toMatch(/Client ledgers reconciled/);
    expect(textOf(third)).not.toMatch(/certificates/i);
    k.turns.push({ role: 'assistant', content: textOf(third), createdAt: new Date() });
    done = await k.s.theirAnswerToTheTargets('org-mba', 'x-kwabena', k.proposals.slice(-1)[0], 'ok');
    console.log(`KWABENA READS AFTER "ok" (D-376M)\n${textOf(done.reply)}`);
    expect(textOf(done.reply)).toMatch(/^Done\./);
    expect(k.kept.map((o) => o.name)).toEqual([
      ...CERTIFICATES.map((a) => a.aim), ...REFUNDS.map((a) => a.aim), ...LEDGERS.map((a) => a.aim),
    ]);
    /* Three items said back, three kept, and no copy written at any yes. */
    expect(k.proposals).toHaveLength(3);
    expect(k.proposals.every((p) => p.state === 'ACCEPTED')).toBe(true);
  });

  it('a yes keeps the item stored and shown, even when reading the yes again would give something else', async () => {
    const k = asKwabena();
    await k.s.aGoalChangeSaidBack('org-mba', 'x-kwabena', 'u-kwabena', null, THIRD);
    /* The stored item's own words are made to hold the first set, so a re-read gives the first set back. */
    k.proposals[0].payload.message = `${THIRD}\n${FIRST}`;
    const done = await k.s.theirAnswerToTheTargets('org-mba', 'x-kwabena', k.proposals[0], 'ok');
    expect(textOf(done.reply)).toMatch(/^Done\./);
    expect(k.kept.map((o) => o.target)).toEqual([40, 25, 15]);
    expect(k.proposals).toHaveLength(1);
  });
});

describe('B3: a waiting step is read only on its own door, the app included', () => {
  const rows = [
    { id: 'w', state: 'PARKED', payload: { door: 'whatsapp' }, createdAt: new Date(2) },
    { id: 'a', state: 'PARKED', payload: { door: 'web' }, createdAt: new Date(1) },
    { id: 'n', state: 'PARKED', payload: {}, createdAt: new Date(0) },
  ];
  const next = async (p: any) => (p.action === 'findMany' ? rows : rows[0]);
  const parkedFor = (action: 'findFirst' | 'findMany') => aWaitingStepIsReadOnItsDoor({ model: 'AssistantProposal', action, args: { where: { state: 'PARKED' } } }, next);

  it('D-14-03: in the app\'s Ask, a WhatsApp step is not read; the app\'s own step and a step with no door are', async () => {
    const first = await askedInTheApp(() => parkedFor('findFirst'));
    expect(first.id).toBe('a');
    const all = await askedInTheApp(() => parkedFor('findMany'));
    expect(all.map((r: any) => r.id)).toEqual(['a', 'n']);
  });

  it('on WhatsApp, a step said back in the app is not read', async () => {
    const all = await onWhatsApp(() => parkedFor('findMany'));
    expect(all.map((r: any) => r.id)).toEqual(['w', 'n']);
  });

  it('outside any door (a job, a button on a screen), everything waiting is read, as before', async () => {
    const all = await parkedFor('findMany');
    expect(all.map((r: any) => r.id)).toEqual(['w', 'a', 'n']);
  });

  it('a step said back in the app\'s Ask carries the app\'s door; one the product makes outside any door carries none', async () => {
    const make = () => aWaitingStepCarriesItsDoor({ model: 'AssistantProposal', action: 'create', args: { data: { payload: { x: 1 } } } });
    expect((await askedInTheApp(async () => make())).args.data.payload).toEqual({ x: 1, door: 'web' });
    expect(make().args.data.payload).toEqual({ x: 1 });
  });
});

describe('B3: a set-up finds everybody already in the organisation, and the lead is never somebody to invite', () => {
  const prisma = {
    person: { findMany: jest.fn(async () => [
      { externalId: 'x-amani', displayName: 'Amani Mwita', email: 'amani@tana.test', phone: null, linkedUserId: 'u-amani', active: true },
      { externalId: 'x-baraka', displayName: null, givenName: 'Baraka', familyName: null, email: null, phone: null, linkedUserId: 'u-baraka', active: true },
      { externalId: 'x-gone', displayName: 'Gone Person', email: 'gone@tana.test', phone: null, linkedUserId: 'u-gone', active: false },
    ]) },
    organizationMembership: { findMany: jest.fn(async () => [
      { userId: 'u-baraka', user: { firstName: 'Baraka', lastName: null, email: 'baraka@tana.test', phoneNumber: null } },
      { userId: 'u-kito', user: { firstName: 'Kito', lastName: 'Mwangi', email: 'kito@tana.test', phoneNumber: '+254700000001' } },
      { userId: 'u-gone', user: { firstName: 'Gone', lastName: 'Person', email: 'gone@tana.test', phoneNumber: null } },
    ]) },
  };

  it('D-08-05, D-09-03: Baraka (a first name only) and Kito (a member with no roster row) are on the list with their addresses; somebody taken off stays off', async () => {
    const { theRosterASetUpReads } = await import('./the-roster-a-set-up-reads');
    const roster = await theRosterASetUpReads(prisma, 'org-t');
    expect(roster).toEqual(expect.arrayContaining([
      expect.objectContaining({ externalId: 'x-amani', displayName: 'Amani Mwita', email: 'amani@tana.test' }),
      expect.objectContaining({ externalId: 'x-baraka', displayName: 'Baraka', email: 'baraka@tana.test' }),
      expect.objectContaining({ displayName: 'Kito Mwangi', email: 'kito@tana.test', phone: '+254700000001' }),
    ]));
    expect(roster.map((r) => r.displayName)).not.toContain('Gone Person');
  });

  it('a named team is the People page\'s: each person\'s line shows their team and who they report to, with or without a roster row', async () => {
    const { theRosterASetUpReads } = await import('./the-roster-a-set-up-reads');
    const { theTurnForTheModel, NOTHING_YET } = await import('./a-check-in-set-up-by-talking');
    const people = {
      person: { findMany: async () => [
        { externalId: 'x-amani', displayName: 'Amani Mwita', email: 'amani@tana.test', linkedUserId: 'u-amani', active: true },
        { externalId: 'x-baraka', displayName: 'Baraka Juma', email: 'baraka@tana.test', linkedUserId: 'u-baraka', department: 'Old department', active: true },
        { externalId: 'x-neema', displayName: 'Neema Said', email: 'neema@tana.test', department: 'Sales', managerExternalId: 'x-baraka', active: true },
      ] },
      organizationMembership: { findMany: async () => [
        { userId: 'u-amani', team: 'Water', reportsToUserId: null, user: { firstName: 'Amani', lastName: 'Mwita', email: 'amani@tana.test' } },
        { userId: 'u-baraka', team: 'Water', reportsToUserId: 'u-amani', user: { firstName: 'Baraka', lastName: 'Juma', email: 'baraka@tana.test' } },
        { userId: 'u-kito', team: 'Water', reportsToUserId: 'u-baraka', user: { firstName: 'Kito', lastName: 'Mwangi', email: 'kito@tana.test' } },
      ] },
    };
    const said = theTurnForTheModel(NOTHING_YET, await theRosterASetUpReads(people, 'org-t'), 'x-amani', 'Please open a weekly check-in with my Water team');
    expect(said).toContain('- id x-baraka: Baraka Juma, Water, reports to you');
    expect(said).toContain('- id member:u-kito: Kito Mwangi, Water, reports to Baraka Juma');
    expect(said).toContain('- id x-neema: Neema Said, Sales, reports to Baraka Juma');
  });

  it('D-08-01: the lead named among the people is in it as its lead, never held as somebody with no address', async () => {
    const { theRosterASetUpReads, withoutTheLeadAsSomebodyToInvite } = await import('./the-roster-a-set-up-reads');
    const roster = await theRosterASetUpReads(prisma, 'org-t');
    const so: any = { newOnes: [{ people: [{ name: 'Amani Mwita' }, { name: 'Baraka', email: 'baraka@tana.test' }] }], changes: [{ checkInId: 'g', add: [{ name: 'amani mwita' }] }] };
    const out = withoutTheLeadAsSomebodyToInvite(so, roster, 'x-amani');
    expect(out.newOnes[0].people).toEqual([{ name: 'Baraka', email: 'baraka@tana.test' }]);
    expect(out.changes[0].add).toEqual([]);
  });
});

describe('D-08-11, D-10-04: a rhythm with a length is that rhythm', () => {
  it('the set-up prompt says ONE_TIME only when they say once or one time, and "every two weeks for 60 days" is FORTNIGHTLY', async () => {
    const { CHECK_IN_SETUP_PROMPT } = await import('./a-check-in-set-up-by-talking');
    expect(CHECK_IN_SETUP_PROMPT).toContain('and only when they say once or one time');
    expect(CHECK_IN_SETUP_PROMPT).toContain('"every two weeks for 60 days" is FORTNIGHTLY');
  });
});

/** A database that answers what a test gives it, and nothing for the rest. */
function aDatabase(given: Record<string, Record<string, (a: any) => any>>): any {
  return new Proxy({}, { get: (_t, model: string) => new Proxy({}, { get: (_u, action: string) => jest.fn(async (a: any) => (given[model]?.[action] ? given[model][action](a) : action === 'findMany' ? [] : null)) }) });
}

describe('Ask lanes read what the person means and the record the page shows (D-18-08, D-06-10, D-03-09)', () => {
  const answered = { lane: 'answer_from_documents', composedBy: 'model', blocks: [{ type: 'text', body: 'Only Zuri, as the admin, can change the plan.' }] };

  it('D-18-08: "Move our company to the Business plan" moves no commitment; it is read by the model with the plan, never "You have no open commitments to move."', async () => {
    const s: any = Object.create(AssistantService.prototype);
    s.commitmentsIMayMove = async () => [];
    s.aColleagueNamedIn = async () => null;
    s.aQuestionAnsweredFromTheDocuments = jest.fn(async () => answered);
    const r = await s.moveADeadline('org', 'x-neema', 'u-neema', 'Move our company to the Business plan');
    expect(s.aQuestionAnsweredFromTheDocuments).toHaveBeenCalled();
    expect(textOf(r)).not.toMatch(/commitments to move/);
  });

  it('D-18-08: a member asking to switch WhatsApp on for everyone is answered with the plan, not told only an admin can connect Slack or Teams', async () => {
    const s: any = Object.create(AssistantService.prototype);
    s.prisma = aDatabase({ organizationMembership: { findUnique: () => ({ role: 'MEMBER' }) } });
    s.aQuestionAnsweredFromTheDocuments = jest.fn(async () => answered);
    const r = await s.connectingAPlatform('org', 'u-neema', 'switch WhatsApp on for everyone');
    expect(textOf(r)).toBe('Only Zuri, as the admin, can change the plan.');
  });

  it('D-06-10: with the spending rules approved and saved, who approves is answered from those rules, never "not switched on"', async () => {
    const s: any = Object.create(AssistantService.prototype);
    s.prisma = aDatabase({ organizationMembership: { findMany: () => [], findUnique: () => ({ role: 'MEMBER' }) } });
    s.spending = { checkForChat: async () => null };
    s.theRulesAsSaved = async () => [{ fileName: 'HOW SPENDING REQUESTS WORK HERE, AS SAVED IN GROUNDWORK', content: '- Above R50,000 it goes to the finance director.' }];
    s.aQuestionAnsweredFromTheDocuments = jest.fn(async () => ({ ...answered, blocks: [{ type: 'text', body: 'A R60,000 IT purchase goes to the finance director.' }] }));
    const r = await s.whoApprovesYours('org', 'u-zanele', 'Who approves a R60,000 IT purchase?');
    expect(textOf(r)).toBe('A R60,000 IT purchase goes to the finance director.');
  });

  it('D-03-09: the to-do My work shows from his check-in is found, and he is told where it is closed, never "Your list is empty"', async () => {
    const s: any = Object.create(AssistantService.prototype);
    s.signedInAs = async () => 'u-pieter';
    s.prisma = aDatabase({
      groundParticipant: { findMany: () => [{ id: 'pp-pieter', groundId: 'g-pump', ground: { label: 'S03 Pump tests' } }] },
      groundCommitment: { findMany: () => [{ id: 'gc1', groundId: 'g-pump', participantId: 'pp-pieter', text: 'Attach the pump test plan to the record today', status: 'UNKNOWN', createdAt: new Date() }] },
    });
    const r = await s.tickOffAToDo('org', 'x-pieter', 'my pump test plan to-do');
    console.log(`PIETER READS (D-03-09)\n${textOf(r)}`);
    expect(textOf(r)).not.toMatch(/Your list is empty/);
    expect(textOf(r)).toMatch(/pump test plan/);
  });
});

describe('the leave lanes answer for the person and the period asked (D-13-08, D-13-09)', () => {
  it('D-13-09: "Who is off in February, and are there any clashes?" reads February, and says whether leave overlaps', async () => {
    const { thePeriodAskedAbout, theClashesSaid } = await import('./the-period-asked-about');
    const w = thePeriodAskedAbout('Who is off in February, and are there any clashes?', new Date('2027-01-14T09:00:00Z'));
    expect(w.from.toISOString().slice(0, 10)).toBe('2027-02-01');
    expect(w.to.toISOString().slice(0, 10)).toBe('2027-02-28');
    expect(w.said).toBe('in February');
    expect(theClashesSaid([{ name: 'Brian', startsOn: '2027-02-08', endsOn: '2027-02-12' }, { name: 'Brian', startsOn: '2027-02-15', endsOn: '2027-02-24' }])).toBe('Nobody’s leave overlaps with anybody else’s.');
    expect(thePeriodAskedAbout('who is off next week', new Date('2027-01-14T09:00:00Z')).said).toBe('next week');
  });

  /* D-13-R4-03: "will I have two people out at once on any day?" got the list and not the clash; the clash is said with its days and who. */
  it('D-13-R4-03: who is off at the same time is said with the days, however the question is put', async () => {
    const { theClashesSaid } = await import('./the-period-asked-about');
    expect(theClashesSaid([
      { name: 'Brian Mugisha', startsOn: '2027-02-08', endsOn: '2027-02-11' },
      { name: 'Brian Mugisha', startsOn: '2027-02-15', endsOn: '2027-02-24' },
      { name: 'Daniel Ochieng', startsOn: '2027-02-10', endsOn: '2027-02-17' },
    ])).toBe('Brian Mugisha and Daniel Ochieng are both off from Wednesday 10 February to Thursday 11 February and from Monday 15 February to Wednesday 17 February.');
    expect(theClashesSaid([{ name: 'Daniel Ochieng', startsOn: '2027-02-10', endsOn: '2027-02-10' }])).toBe('');
  });

  it('D-13-08: "How many leave days does Brian have left?" says that is Brian\'s to see, then the reader\'s own days as hers', async () => {
    const s: any = Object.create(AssistantService.prototype);
    s.prisma = aDatabase({ organizationMembership: { findMany: () => [{ userId: 'u-daniel', user: { firstName: 'Daniel', lastName: 'Kim' } }, { userId: 'u-brian', user: { firstName: 'Brian', lastName: 'Otieno' } }] } });
    s.leave = { mine: async () => ({ kinds: [], daysLeft: 25, perYear: 25 }) };
    const r = await s.yourDaysOfLeaveLeft('org', 'u-daniel', 'How many leave days does Brian have left?');
    console.log(`DANIEL READS (D-13-08)\n${textOf(r)}`);
    expect(textOf(r)).toBe('How many days Brian has left is for Brian to see. You have 25 days of leave left this year, out of 25.');
  });

  it('D-13-R3-02: with two Brians in the organisation, whose days are asked about is read by the model, and Daniel is never told Brian\'s as his', async () => {
    const s: any = Object.create(AssistantService.prototype);
    s.prisma = aDatabase({ organizationMembership: { findMany: () => [
      { userId: 'u-daniel', user: { firstName: 'Daniel', lastName: 'Ochieng' } },
      { userId: 'u-brian', user: { firstName: 'Brian', lastName: 'Mugisha S13' } },
      { userId: 'u-brian-2', user: { firstName: 'Brian', lastName: 'Mugisha S3-13' } },
    ] } });
    s.prompts = null;
    s.engine = { extract: jest.fn(async (_p: string, h: any[]) => (/Do you know how many leave days Brian/.test(String(h[0]?.content)) ? { whose: 'Brian' } : null)) };
    s.leave = { mine: async () => ({ daysLeft: null, perYear: null, kinds: [{ key: 'annual', name: 'Annual leave', perYear: 21, daysLeft: 15 }, { key: 'sick', name: 'Sick leave', perYear: 7, daysLeft: 7 }] }) };
    const r = await s.yourDaysOfLeaveLeft('org', 'u-daniel', 'Do you know how many leave days Brian still has this year?');
    console.log(`DANIEL READS (D-13-R3-02)\n${textOf(r)}`);
    expect(textOf(r)).toBe('How many days Brian has left is for Brian to see. This year you have 15 days of annual leave and 7 days of sick leave left.');
  });

  it('D-13-R3-03: "is Daniel away any of those days?", asked beside a leave decision, reads that request\'s days, not the next two weeks', async () => {
    const { besideTheDecision } = await import('./the-decision-set-aside');
    const s: any = Object.create(AssistantService.prototype);
    s.prisma = aDatabase({ organizationMembership: { findUnique: () => ({ role: 'LEAD' }) } });
    const asked: any[] = [];
    s.leave = { board: async (_r: any, _t: Date, between: any) => { asked.push(between); return { off: [{ name: 'Daniel Ochieng', startsOn: '2027-01-14', endsOn: '2027-01-18' }] }; } };
    const parked = { kind: 'request_decision', payload: { request: { kind: 'leave', ref: 'l-brian', firstName: 'Brian', thing: "Brian's leave from Wednesday 24 March to Friday 26 March", startsOn: '2027-03-24', endsOn: '2027-03-26' } } };
    const r = await besideTheDecision(parked, () => s.whoIsAway('org', 'u-clare', 'Hold on, is Daniel away any of those days?'));
    console.log(`CLARE READS (D-13-R3-03)\n${textOf(r)}`);
    expect(asked[0].from.toISOString().slice(0, 10)).toBe('2027-03-24');
    expect(asked[0].to.toISOString().slice(0, 10)).toBe('2027-03-26');
    expect(textOf(r)).toBe('Nobody in your team is off from Wednesday 24 March to Friday 26 March, as far as approved leave goes.');
    /* Asked on its own, with no decision beside it, the same words still read the next two weeks. */
    await s.whoIsAway('org', 'u-clare', 'is Daniel away any of those days?');
    expect(Math.round((asked[1].to.getTime() - asked[1].from.getTime()) / 86_400_000)).toBe(13);
  });

  /* Retest 4: "Wait, which of those two days is Daniel actually out?" was read as neither yes nor no, so the decision was dropped, the question
     was answered for the next two weeks, and her yes found "Two requests are waiting". It is answered for the request's days, and waits. */
  it('D-13-R3-03: a question read as neither yes nor no is answered beside the decision, which is said again and still waits', async () => {
    const { theDaysInFront } = await import('./the-decision-set-aside');
    const s: any = Object.create(AssistantService.prototype);
    const states: string[] = [];
    s.prisma = { assistantProposal: {
      update: async (a: any) => { states.push(a.data.state); return {}; },
      findFirst: async () => ({ id: 'p-brian' }),
    } };
    s.theirAnswerToWhatWasAsked = async () => 'drop';
    let daysSeen: any = null;
    s.answer = async () => { daysSeen = theDaysInFront(); return { lane: 'who_is_away', composedBy: 'rules', blocks: [{ type: 'text', body: 'Daniel Ochieng is off on Wednesday 3 March.' }] }; };
    const summary = "You are approving Brian's leave from Wednesday 3 March to Thursday 4 March. Is that right?";
    const parked = { id: 'p-brian', kind: 'request_decision', summary, payload: { outcome: 'approved', request: { kind: 'leave', ref: 'l-brian', firstName: 'Brian', thing: "Brian's leave from Wednesday 3 March to Thursday 4 March", startsOn: '2027-03-03', endsOn: '2027-03-04' } } };
    const r = await s.resolveParked('org', 'p-clare', 'x-clare', parked, 'Wait, which of those two days is Daniel actually out?', { read: true });
    expect(daysSeen).toMatchObject({ startsOn: '2027-03-03', endsOn: '2027-03-04' });
    expect(states).toEqual(['DROPPED', 'PARKED']);
    expect(textOf(r)).toBe(`Daniel Ochieng is off on Wednesday 3 March.\nI have not done it yet. ${summary}`);
  });
});

describe('D-05-02: a peer asking about a colleague is told the check-ins they share', () => {
  it('Moses asking about Tomas reads that they are both in "S05 Reconciliations", and nothing of Tomas\'s other check-ins', async () => {
    const s: any = Object.create(AssistantService.prototype);
    let asked: any = null;
    s.prisma = aDatabase({
      organizationMembership: { findMany: () => [{ userId: 'u-moses', user: { firstName: 'Moses', lastName: 'Ndege' } }, { userId: 'u-tomas', user: { firstName: 'Tomas', lastName: 'Okello' } }] },
      ground: { findMany: (a: any) => { asked = a; return [{ label: 'S05 Reconciliations', participants: [{ userId: 'u-moses' }, { userId: 'u-tomas' }] }, { label: 'S05 Tomas alone', participants: [{ userId: 'u-tomas' }] }]; } },
    });
    const block = await s.theCheckInsYouShareWith('org', 'u-moses', 'How is Tomas getting on?');
    expect(block.content).toBe('Tomas Okello is in these check-ins with you, so these ask Tomas Okello for updates:\n- "S05 Reconciliations"');
    expect(JSON.stringify(asked.where.AND)).toContain('u-moses');
    expect(JSON.stringify(asked.where.AND)).toContain('u-tomas');
  });
});

describe('D-08-04: a lead the model reads among the people takes part herself', () => {
  it('her check-in is marked as one she takes part in, and she is not invited as somebody else', async () => {
    const { withoutTheLeadAsSomebodyToInvite } = await import('./the-roster-a-set-up-reads');
    const roster: any[] = [{ externalId: 'x-nadia', displayName: 'Nadia Uwase', email: 'nadia@umurage.test' }];
    const out: any = withoutTheLeadAsSomebodyToInvite({ newOnes: [{ people: [{ name: 'Jean-Paul Habimana', email: 'jp@umurage.test' }, { name: 'Nadia Uwase' }] }, { people: [{ name: 'Jean-Paul Habimana' }] }], changes: [] } as any, roster, 'x-nadia');
    expect(out.newOnes[0]).toMatchObject({ takesPart: true, people: [{ name: 'Jean-Paul Habimana', email: 'jp@umurage.test' }] });
    expect(out.newOnes[1].takesPart).toBeUndefined();
  });
});

describe('D-382M: an admin asking what waits is told the check-ins waiting for her to accept', () => {
  it('Efua reads the two check-ins waiting for her, never "You have no check-in waiting for you right now"', async () => {
    const { whenIsMyNextCheckIn } = await import('./about-your-check-ins-and-the-company');
    const prisma = aDatabase({
      organizationMembership: { findUnique: () => ({ role: 'ADMIN' }) },
      ground: { findMany: (a: any) => (a?.where?.status === 'AWAITING_APPROVAL' ? [{ label: 'D2Z Audit requests', status: 'AWAITING_APPROVAL' }, { label: 'D2U3 Payroll queries', status: 'AWAITING_APPROVAL' }] : []) },
      groundParticipant: { findMany: () => [] },
      checkIn: { findMany: () => [] },
    });
    const said = await whenIsMyNextCheckIn(prisma, 'org', 'u-efua', new Date('2027-01-14T09:00:00Z'), 'Is anything waiting for me?');
    console.log(`EFUA READS (D-382M)\n${said}`);
    expect(said).toContain('2 check-ins are waiting for you to accept them, as an admin: "D2Z Audit requests" and "D2U3 Payroll queries".');
    expect(said).not.toContain('You have no check-in waiting for you right now');
  });
});

describe('D-378M: a target date said while a set-up waits goes to the target, not into what the check-in is for', () => {
  it('Zainab\'s new date for her truck targets is said back as a goal change, and the set-up draft is let go', async () => {
    const s: any = Object.create(AssistantService.prototype);
    const updates: any[] = [];
    s.prisma = aDatabase({ assistantProposal: { update: (a: any) => { updates.push(a); return {}; } } });
    s.signedInAs = async () => 'u-zainab';
    const goal = { lane: 'set_an_objective', composedBy: 'rules', blocks: [{ type: 'text', body: 'I have that the targets on “D2S truck arrivals” are now due on Friday 19 March. Is that right?' }] };
    s.theGoalChangeSaidBackFirst = jest.fn(async () => goal);
    s.theNextSetUpTurn = jest.fn();
    const r = await s.resolveParkedCheckInSetup('org', 'p-zainab', 'x-zainab', { id: 'pr-setup', summary: 'What should change?', payload: { asked: 'talking', newOnes: [], changes: [{ checkInId: 'g-trucks' }] } }, 'The truck targets are due on 19 March, not 12 March.');
    expect(r).toBe(goal);
    expect(s.theNextSetUpTurn).not.toHaveBeenCalled();
    expect(updates[0]).toMatchObject({ where: { id: 'pr-setup' }, data: { state: 'DROPPED' } });
  });
});
