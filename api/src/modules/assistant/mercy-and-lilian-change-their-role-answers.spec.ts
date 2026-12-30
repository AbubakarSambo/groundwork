import { askGroundwork, textOf } from './request-92-harness';
import { INTERVIEW_INVITATION, THE_INTERVIEW_SCHEMA, theInterviewOnToday, theSayBackWaitingFor } from './the-role-interview';
import { theRoleMapTheyMayRead } from './a-question-is-answered-from-the-documents';
import { whatNeedsYouSaidOnce } from '../grounds/what-needs-you-said-once';

/**
 * MERCY AND LILIAN CHANGE AN ANSWER, AND JANET IS TOLD WHAT THEY SAID (20-day run, day 16, retest 8, D-16-R8-02 and D-16-R8-01).
 *
 * Janet Atieno, the admin of Mavuno Water, sent the role interview to Mercy Naliaka (Human resource management officer) and Lilian Chebet
 * (Deputy director, operations and maintenance). Each changed an earlier answer. Mercy: "Payroll isn't mine any more, George's team took it
 * back in December." Lilian: "The spare parts store is not mine yet, it only moves to me in February." Only the changed answers were kept,
 * so Janet's Ask said Mercy "did not mention payroll" and Lilian "did not mention the spare parts store", and that nothing showed either had
 * changed an answer. Each line below is what a person reads now: Mercy and Lilian in their own Ask, and Janet in what her Ask answers from.
 */

/* The model's reading of each message, as it read them in the run (proposals 889a0342 and 48f0925a). Only the interview's reading. */
function theModelAsItRead(readings: Record<string, any>) {
  return {
    extract: jest.fn(async (_system: string, history: any[], tool: any) => {
      if (tool?.name !== THE_INTERVIEW_SCHEMA.name) return null;
      const content = String(history?.[0]?.content ?? '');
      const message = content.slice(content.indexOf('Their message: ') + 'Their message: '.length).trim();
      return readings[message] ?? null;
    }),
    respond: jest.fn(async () => { throw new Error('model off for these tests'); }),
  };
}

function herInterview(role: string, readings: Record<string, any>) {
  const h = askGroundwork({ userId: 'u-her', engine: theModelAsItRead(readings) });
  const proposals: any[] = [{
    id: 'iv1', state: 'PARKED', kind: 'role_interview', organizationId: 'org-m', personExternalId: 'u-1', createdAt: new Date(0),
    summary: INTERVIEW_INVITATION(role), payload: { roleName: role, answered: 0, answers: {}, sentByUserId: 'u-janet' },
  }];
  const kindFits = (k: any, kind: string) => k == null || (typeof k === 'string' ? k === kind : (k.not == null || k.not !== kind) && (!k.in || k.in.includes(kind)) && (!k.notIn || !k.notIn.includes(kind)));
  h.prisma.assistantProposal.findFirst = jest.fn(async ({ where }: any) =>
    [...proposals].reverse().find((p) => (!where.id || p.id === where.id) && (!where.state || p.state === where.state) && (!where.personExternalId || p.personExternalId === where.personExternalId) && kindFits(where.kind, p.kind)) ?? null);
  h.prisma.assistantProposal.findMany = jest.fn(async ({ where, take }: any) =>
    [...proposals].reverse().filter((p) => p.state === where.state && p.personExternalId === where.personExternalId && kindFits(where.kind, p.kind)).slice(0, take ?? 50));
  h.prisma.assistantProposal.findUnique = jest.fn(async ({ where }: any) => proposals.find((p) => p.id === where.id) ?? null);
  h.prisma.assistantProposal.update = jest.fn(async ({ where, data }: any) => Object.assign(proposals.find((x) => x.id === where.id)!, data));
  h.prisma.assistantProposal.updateMany = jest.fn(async ({ where, data }: any) => {
    const p = proposals.find((x) => x.id === where.id && (!where.state || x.state === where.state));
    if (p) Object.assign(p, data);
    return { count: p ? 1 : 0 };
  });
  h.prisma.person.count = jest.fn(async () => 6);
  h.prisma.organizationMembership.findMany = jest.fn(async ({ where }: any) => (where?.role === 'ADMIN' ? [{ user: { firstName: 'Janet', lastName: 'Atieno' } }] : []));
  (h.prisma as any).user = { ...((h.prisma as any).user ?? {}), findUnique: jest.fn(async ({ where }: any) => (where?.id === 'u-janet' ? { firstName: 'Janet', lastName: 'Atieno' } : null)) };
  h.prisma.todo = { findMany: jest.fn(async () => []) };
  const rows: any[] = [];
  h.prisma.roleInterviewAnswer = { create: jest.fn(async ({ data }: any) => { rows.push({ ...data, createdAt: new Date() }); return data; }) };
  return { ...h, proposals, rows, say: (m: string) => h.service.respond('org-m', 'p1', m) };
}

const MERCY = {
  start: 'Hello. I see Janet left some questions about my job for me. I can do them now.',
  owns: 'Staff records and leave for the whole department, payroll changes before they go to George, and since October all the casual labour contracts for the field teams.',
  asks: 'Wait, before that one. Does Janet see these exactly as I type them, or does someone tidy them up first?',
  decides: 'Leave dates for anyone below deputy director, and which casual labourers get rehired for the next contract.',
  fixesOwns: 'Sorry, going back to the first one. Payroll isn\'t mine any more, George\'s team took it back in December. Take payroll out of what I own.',
  dependsOn: 'The deputy directors, to send me the field team lists on time, and George in finance to release the casual wages.',
  dependedOnBy: 'Every casual labourer waiting on a contract before they can start, and the deputy directors when they need someone\'s leave approved.',
  fixesDecides: 'Almost. One fix before you save: I don\'t decide leave dates for everyone below deputy director, only for the support staff. The deputies sign off leave for their own field teams.',
};
const MERCY_READ: Record<string, any> = {
  [MERCY.start]: { begins: true },
  [MERCY.owns]: { answer: MERCY.owns },
  [MERCY.asks]: { reply: 'Nothing is saved until you say yes to what I say back to you, and once saved, Janet Atieno reads the answers on the role map.' },
  [MERCY.decides]: { answer: MERCY.decides },
  [MERCY.fixesOwns]: { changes: { owns: 'Staff records and leave for the whole department, and since October all the casual labour contracts for the field teams.' } },
  [MERCY.dependsOn]: { answer: MERCY.dependsOn },
  [MERCY.dependedOnBy]: { answer: MERCY.dependedOnBy },
  [MERCY.fixesDecides]: { changes: { decides: 'Leave dates only for the support staff, and which casual labourers get rehired for the next contract. The deputies sign off leave for their own field teams' } },
};

const LILIAN = {
  owns: 'Keeping every borehole, pipeline and kiosk in the county running, the repair crews and their crew leads, and now the spare parts store at the depot.',
  decides: 'Which repair goes first when two schemes break the same week, and whether a crew works over the weekend.',
  fixesOwns: 'Hold on, I need to fix my first answer. The spare parts store is not mine yet, it only moves to me in February. For now I own the boreholes, pipelines and kiosks and the repair crews.',
  dependsOn: 'Procurement for parts and fuel, the crew leads calling me early when something breaks, and George releasing the repair money.',
  dependedOnBy: 'The water committees and the people who fetch from the kiosks, and Daniel\'s team, who can\'t hand a new scheme over until my crews take it on.',
  fixesTwo: 'No, not quite. Two things are off. Weekend work isn\'t my call, Peter signs off overtime. And on who I depend on, add the surveyors, I need their site data before any big repair.',
};
const LILIAN_READ: Record<string, any> = {
  start: { begins: true },
  [LILIAN.owns]: { answer: LILIAN.owns },
  [LILIAN.decides]: { answer: LILIAN.decides },
  [LILIAN.fixesOwns]: { changes: { owns: 'the boreholes, pipelines and kiosks and the repair crews' } },
  [LILIAN.dependsOn]: { answer: LILIAN.dependsOn },
  [LILIAN.dependedOnBy]: { answer: LILIAN.dependedOnBy },
  [LILIAN.fixesTwo]: { changes: { decides: 'which repair goes first when two schemes break the same week', dependsOn: 'Procurement for parts and fuel, the crew leads calling me early when something breaks, George releasing the repair money, and the surveyors, I need their site data before any big repair' } },
};

/** Janet's role map, read from the rows the two interviews saved, as her Ask reads it (theRoleMapTheyMayRead, the board's own read). */
function janetsRoleMap(rows: { who: string; row: any }[]) {
  const people = [
    { externalId: 'naliaka', displayName: 'Mercy Naliaka', givenName: 'Mercy', familyName: 'Naliaka', title: 'Human resource management officer' },
    { externalId: 'chebet', displayName: 'Lilian Chebet', givenName: 'Lilian', familyName: 'Chebet', title: 'Deputy director, operations and maintenance' },
  ];
  return {
    organizationSuite: { findUnique: jest.fn(async () => ({ isOn: true })) },
    organizationMembership: { findUnique: jest.fn(async () => ({ role: 'ADMIN' })) },
    role: { findMany: jest.fn(async () => []) },
    roleAssignment: { findMany: jest.fn(async () => []) },
    person: { findMany: jest.fn(async () => people) },
    roleInterviewAnswer: { findMany: jest.fn(async () => rows.map(({ who, row }) => ({ ...row, personExternalId: who, source: 'interview' }))) },
    roleGapNote: { findMany: jest.fn(async () => []) },
    assistantProposal: { findMany: jest.fn(async () => []) },
  };
}

describe('Mercy and Lilian change an answer in the role interview, and Janet is told what they said (D-16-R8-02)', () => {
  beforeEach(() => jest.useFakeTimers({ now: new Date('2027-01-16T01:40:00Z'), doNotFake: ['setTimeout', 'setInterval', 'setImmediate', 'nextTick', 'queueMicrotask', 'clearTimeout', 'clearInterval', 'clearImmediate'] }));
  afterEach(() => jest.useRealTimers());

  async function mercy() {
    const h = herInterview('Human resource management officer', MERCY_READ);
    for (const m of [MERCY.start, MERCY.owns, MERCY.asks, MERCY.decides]) await h.say(m);
    const changed = textOf(await h.say(MERCY.fixesOwns));
    for (const m of [MERCY.dependsOn]) await h.say(m);
    const sayBack = textOf(await h.say(MERCY.dependedOnBy));
    const fixed = textOf(await h.say(MERCY.fixesDecides));
    const saved = textOf(await h.service.answerAProposal('org-m', 'p1', 'iv1', 'yes'));
    return { h, changed, sayBack, fixed, saved };
  }

  async function lilian() {
    const h = herInterview('Deputy director, operations and maintenance', LILIAN_READ);
    for (const m of ['start', LILIAN.owns, LILIAN.decides]) await h.say(m);
    const changed = textOf(await h.say(LILIAN.fixesOwns));
    await h.say(LILIAN.dependsOn);
    await h.say(LILIAN.dependedOnBy);
    const fixed = textOf(await h.say(LILIAN.fixesTwo));
    const saved = textOf(await h.service.answerAProposal('org-m', 'p1', 'iv1', 'yes'));
    return { h, changed, fixed, saved };
  }

  it('Mercy reads that her answer changed, and the say-back tells her what she said when she changed it is kept with it', async () => {
    const { changed, sayBack, fixed, saved } = await mercy();
    expect(changed).toBe('I have changed what you own.\nWho do you depend on to do your job?');
    expect(sayBack).toBe('You said you own "Staff records and leave for the whole department, and since October all the casual labour contracts for the field teams", you decide "Leave dates for anyone below deputy director, and which casual labourers get rehired for the next contract", you depend on "the deputy directors, to send me the field team lists on time, and George in finance to release the casual wages", and "every casual labourer waiting on a contract before they can start, and the deputy directors when they need someone\'s leave approved" depend on you. You changed what you own, and I keep what you said when you changed it. Shall I save this for the role map?');
    expect(fixed).toContain('I have changed what you decide yourself.');
    expect(fixed).toContain('you decide "Leave dates only for the support staff, and which casual labourers get rehired for the next contract. The deputies sign off leave for their own field teams"');
    expect(fixed).toContain('You changed what you own and what you decide yourself, and I keep what you said when you changed them. Shall I save this for the role map?');
    expect(saved).toBe('I have saved this for the role map. It shows what the Human resource management officer job owns. It is about the job and not about you.');
  });

  it('the saved row holds the four answers and each change, with what it said before, her words and when, as one record', async () => {
    const { h } = await mercy();
    expect(h.rows).toHaveLength(1);
    expect(h.rows[0].owns).toBe('Staff records and leave for the whole department, and since October all the casual labour contracts for the field teams.');
    expect(h.rows[0].corrections).toEqual([
      { on: '2027-01-16T01:40:00.000Z', changed: ['owns'], before: { owns: MERCY.owns }, said: MERCY.fixesOwns },
      { on: '2027-01-16T01:40:00.000Z', changed: ['decides'], before: { decides: MERCY.decides }, said: MERCY.fixesDecides },
    ]);
  });

  it('a no at the say-back saves nothing, and the changes go with the answers', async () => {
    const h = herInterview('Human resource management officer', MERCY_READ);
    for (const m of [MERCY.start, MERCY.owns, MERCY.decides, MERCY.fixesOwns, MERCY.dependsOn, MERCY.dependedOnBy]) await h.say(m);
    await h.service.answerAProposal('org-m', 'p1', 'iv1', 'no');
    expect(h.rows).toHaveLength(0);
    expect(h.proposals[0].payload.corrections).toEqual([]);
  });

  it('Janet\'s Ask reads what Mercy and Lilian said when they changed an answer, from the same record as the role map', async () => {
    const m = await mercy();
    const l = await lilian();
    expect(l.changed).toBe('I have changed what you own.\nWho do you depend on to do your job?');
    expect(l.fixed).toContain('I have changed what you decide yourself and who you depend on.');
    const prisma = janetsRoleMap([{ who: 'naliaka', row: m.h.rows[0] }, { who: 'chebet', row: l.h.rows[0] }]);
    const doc = await theRoleMapTheyMayRead(prisma, { organizationId: 'org-m', userId: 'u-janet' });
    const said = doc!.content;

    expect(said).toContain('On 16 January 2027, before saving, Mercy Naliaka changed what they own. Their first answer about what they own was "Staff records and leave for the whole department, payroll changes before they go to George, and since October all the casual labour contracts for the field teams". When changing it, Mercy Naliaka said "Sorry, going back to the first one. Payroll isn\'t mine any more, George\'s team took it back in December. Take payroll out of what I own".');
    expect(said).toContain('On 16 January 2027, before saving, Lilian Chebet changed what they own. Their first answer about what they own was "Keeping every borehole, pipeline and kiosk in the county running, the repair crews and their crew leads, and now the spare parts store at the depot". When changing it, Lilian Chebet said "Hold on, I need to fix my first answer. The spare parts store is not mine yet, it only moves to me in February. For now I own the boreholes, pipelines and kiosks and the repair crews".');
    expect(said).toContain('On 16 January 2027, before saving, Lilian Chebet changed what they decide themselves and who they depend on. Their first answer about what they decide themselves was "Which repair goes first when two schemes break the same week, and whether a crew works over the weekend". Their first answer about who they depend on was "Procurement for parts and fuel, the crew leads calling me early when something breaks, and George releasing the repair money". When changing them, Lilian Chebet said "No, not quite. Two things are off. Weekend work isn\'t my call, Peter signs off overtime.');
    /* What they said may be quoted to Janet as theirs. */
    expect(doc!.mayBeQuoted).toEqual(expect.arrayContaining([MERCY.fixesOwns.replace(/\.$/, ''), LILIAN.fixesOwns.replace(/\.$/, '')]));
    /* Nothing reads as never said. */
    expect(said).toMatch(/payroll/i);
    expect(said).toMatch(/spare parts store/i);
  });
});

describe('Lilian\'s Today says the four questions once (D-16-R8-01)', () => {
  it('the interview and the lead\'s summary line about the same request are one item', async () => {
    const prisma = {
      person: { findFirst: jest.fn(async () => ({ externalId: 'chebet' })) },
      user: { findUnique: jest.fn(async () => ({ firstName: 'Janet', lastName: 'Atieno' })) },
      assistantProposal: { findMany: jest.fn(async () => [{ id: '48f0925a', payload: { roleName: 'Deputy director, operations and maintenance', answered: 0, answers: {}, sentByUserId: 'u-janet' } }]) },
    };
    const interview = await theInterviewOnToday(prisma, 'org-m', 'u-lilian');
    const needs = whatNeedsYouSaidOnce({
      organizationId: 'org-m', first: interview, needs: [], forTheLead: null,
      outstanding: {
        needsYou: [`You have not answered this yet. ${INTERVIEW_INVITATION('Deputy director, operations and maintenance')}`], overdueOnYourTeam: [], risks: [],
        about: { needsYou: [{ kind: 'set-up', ids: ['48f0925a'] } as any], overdueOnYourTeam: [], risks: [] },
      },
    });
    expect(needs.map((n) => n.title)).toEqual(['Janet Atieno asked you four short questions about your job as Deputy director, operations and maintenance.']);
  });
});

describe('Mercy\'s say-back is served with her Ask while it waits for her yes (D-16-R8-03)', () => {
  it('her Ask serves the say-back she reads, and nothing once it is saved', async () => {
    const h = herInterview('Human resource management officer', MERCY_READ);
    for (const m of [MERCY.start, MERCY.owns, MERCY.decides]) await h.say(m);
    expect(await theSayBackWaitingFor(h.prisma, 'org-m', 'u-1')).toBeNull();
    for (const m of [MERCY.dependsOn]) await h.say(m);
    const sayBack = textOf(await h.say(MERCY.dependedOnBy));
    expect(await theSayBackWaitingFor(h.prisma, 'org-m', 'u-1')).toEqual({ proposalId: 'iv1', summary: sayBack });
    await h.service.answerAProposal('org-m', 'p1', 'iv1', 'yes');
    expect(await theSayBackWaitingFor(h.prisma, 'org-m', 'u-1')).toBeNull();
  });
});

/* D-07-R10-07 (20-day run, retest 10): Thandiwe reopened the side panel and her say-back of who must agree was there without its Yes and No,
   because only the role interview's say-back was served with her Ask. Any request said back for her yes is served now. */
describe('any say-back waiting for a yes is served with her Ask, not only the role interview (D-07-R10-07)', () => {
  const SAID = 'These 5 people must agree to what the direction means for them. Each of them is asked on their Today page. Shall I keep this?';
  const thePrisma = (rows: any[], lastSaid: string) => ({
    assistantProposal: {
      findFirst: async ({ where }: any) => rows.find((r) => (!where.id || r.id === where.id) && r.personExternalId === (where.personExternalId ?? r.personExternalId) && r.state === where.state
        && (!where.kind || (typeof where.kind === 'string' ? r.kind === where.kind : !(where.kind.notIn ?? []).includes(r.kind)))) ?? null,
      findMany: async () => [],
    },
    assistantTurn: { findMany: async () => [{ content: lastSaid }] },
    person: { findFirst: async () => null },
  });

  it('Thandiwe\'s say-back of who must agree comes back with its Yes and No', async () => {
    const { theYesAndNoWaitingFor } = await import('./a-check-in-set-up-by-talking');
    const rows = [{ id: 'p-who', kind: 'direction_who_agrees', state: 'PARKED', personExternalId: 'u-thandiwe', summary: SAID }];
    expect(await theYesAndNoWaitingFor(thePrisma(rows, SAID), 'org-o', 'u-thandiwe')).toEqual({ proposalId: 'p-who', summary: SAID });
  });

  it('once something else was said since, or it was answered, there is nothing to draw buttons for', async () => {
    const { theYesAndNoWaitingFor } = await import('./a-check-in-set-up-by-talking');
    const rows = [{ id: 'p-who', kind: 'direction_who_agrees', state: 'PARKED', personExternalId: 'u-thandiwe', summary: SAID }];
    expect(await theYesAndNoWaitingFor(thePrisma(rows, 'Only 1 of the 5 people has agreed so far.'), 'org-o', 'u-thandiwe')).toBeNull();
    expect(await theYesAndNoWaitingFor(thePrisma([{ ...rows[0], state: 'ACCEPTED' }], SAID), 'org-o', 'u-thandiwe')).toBeNull();
  });
});
