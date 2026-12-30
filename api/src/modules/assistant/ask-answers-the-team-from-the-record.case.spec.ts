import { isTheCheck, NOTHING_FOUND } from '../account/the-writers-check.stand-in';
import { askGroundwork, textOf } from './request-92-harness';
import { ANSWER_FROM_THE_DOCUMENTS_PROMPT } from './a-question-is-answered-from-the-documents';
import { SALES_RUN, SALES_PEOPLE, answered, type Setup } from '../board/the-switchboards-sections-harness';

/**
 * ASK ANSWERS ABOUT THE TEAM FROM THE RECORD, FOR EVERY READER (release test, 22 November evening, R-8 and R-9).
 *
 * R-8: Amani, in Wairimu's sales check-in at Msingi Foods, asked "whats the team goal now?" and read the company's priorities. The
 * model placed her question on the nearest thing in the guide it was given, the company's priorities, because the guide had nothing
 * for a team's goal. Wairimu's same question was answered from the goal rows. Both now read the same goals on record, as each may.
 *
 * R-9: Wairimu asked "How is my sales team doing?" the day session 3 opened, and read "Nobody has answered yet.", over five people
 * who had answered sessions 1 and 2. The answer now says this round as this round, and the team's targets as the board counts them.
 */

/* ---------------------------------------------------------------- R-8 */

const people = [
  { id: 'p-wairimu', groundId: 'g', userId: 'u-wairimu', email: 'wairimu@msingi.test', nameGiven: null },
  { id: 'p-amani', groundId: 'g', userId: 'u-amani', email: 'amani@msingi.test', nameGiven: null },
  { id: 'p-chidi', groundId: 'g', userId: 'u-chidi', email: 'chidi@msingi.test', nameGiven: null },
];
const users = [
  { id: 'u-wairimu', firstName: 'Wairimu', lastName: 'Njoroge' },
  { id: 'u-amani', firstName: 'Amani', lastName: 'Wekesa' },
  { id: 'u-chidi', firstName: 'Chidi', lastName: 'Okeke' },
];
const goals = [
  { id: 'o-team', name: 'Each person builds a waitlist of 15 shops by 31 December', target: 15, count: 0, ownerParticipantId: null, setByParticipantId: 'p-wairimu' },
  { id: 'o-chidi', name: 'Chidi signs 5 new shops', target: 5, count: 1, ownerParticipantId: 'p-chidi', setByParticipantId: 'p-wairimu' },
];
const groundAuditLog = {
  timeline: [],
  targetChanges: [{
    objectiveId: 'o-team', from: 40, to: 15, fromNames: ['the team’s “Freezers sold by the team this quarter”'], toName: goals[0].name,
    because: 'The freezers we sell are out of stock until January', stopsTheWork: true, byParticipantId: 'p-wairimu', said: null, at: '2026-11-22T10:00:00Z',
  }],
};

/** Gemini as it read these: the question placed on the thing in the guide that answers it, the closest one where none does. */
function gemini() {
  const given: string[] = [];
  return {
    given,
    respond: jest.fn(async () => { throw new Error('no composing here'); }),
    extract: jest.fn(async (prompt: string, history: any[], tool?: any) => {
      if (isTheCheck(tool)) return NOTHING_FOUND;
      const content = String(history?.[0]?.content ?? '');
      if (/You read one message/.test(prompt)) {
        if (!/team goal/i.test(content)) return { kind: 'other' };
        const things = [...content.matchAll(/^(\w+): (.+?)\. For example/gm)].map((m) => ({ key: m[1], does: m[2] }));
        const theTeams = things.find((t) => /\bteam\b/.test(t.does) && /\b(aiming|goal)\b/.test(t.does));
        return { kind: 'question', guide: theTeams?.key ?? 'company_priorities' };
      }
      if (prompt === ANSWER_FROM_THE_DOCUMENTS_PROMPT) {
        given.push(content);
        const line = content.split('\n').find((l) => l.startsWith('- The team’s goal is'));
        return line ? { found: true, answer: line.replace(/^- /, '') } : { found: false, whyNot: 'nothing' };
      }
      return null;
    }),
  };
}

function asksAs(userId: string) {
  const engine = gemini();
  const h = askGroundwork({ userId, role: 'MEMBER', engine, participants: [{ groundId: 'g', partyType: userId === 'u-wairimu' ? 'INITIATOR' : 'PARTICIPANT' }] });
  h.prisma.person.findFirst = jest.fn(async () => ({ id: 'p1', externalId: userId, displayName: users.find((u) => u.id === userId)!.firstName, active: true, linkedUserId: userId, email: `${userId}@msingi.test` }));
  h.prisma.ground.findMany = jest.fn(async () => [{ id: 'g', label: 'Sales team, Q4', initiatorId: 'u-wairimu', organizationId: 'org-a', groundAuditLog, participants: people.filter((p) => p.userId === userId).map((p) => ({ id: p.id })) }]);
  h.prisma.groundParticipant.findMany = jest.fn(async ({ where }: any = {}) => people.filter((p) => !where?.userId || p.userId === where.userId).map((p) => ({ ...p, partyType: p.userId === 'u-wairimu' ? 'INITIATOR' : 'PARTICIPANT' })));
  h.prisma.user.findMany = jest.fn(async ({ where }: any) => users.filter((u) => where?.id?.in?.includes(u.id)));
  h.prisma.groundObjective = { findMany: jest.fn(async () => goals.map((o) => ({ ...o }))) };
  h.prisma.personObjective = { findMany: jest.fn(async () => []) };
  h.prisma.organization.findUnique = jest.fn(async () => ({ name: 'Msingi Foods', personJudgementsOn: true }));
  (h.service as any).truth = { forPerson: async () => ({ person: { externalId: userId }, sessions: { value: [] } }) };
  return { say: async (m: string) => { const r: any = await h.service.respond('org-a', 'p1', m); return { lane: r.lane, text: textOf(r) }; }, given: engine.given };
}

describe('R-8: "whats the team goal now?", as each reader reads it', () => {
  it('Amani, in the team, reads the team’s goal as it is now and why it changed, never the company’s priorities or Chidi’s own goal', async () => {
    const amani = asksAs('u-amani');
    const r = await amani.say('whats the team goal now?');
    expect(r.lane).toBe('answer_from_documents');
    expect(r.text).toContain('Each person builds a waitlist of 15 shops by 31 December');
    expect(r.text).toContain('On 22 November the goal changed, because the freezers we sell are out of stock until January.');
    expect(r.text).not.toMatch(/priorities/);
    expect(amani.given.join('\n')).not.toMatch(/Chidi signs|Freezers sold by the team/);
  });

  it('Wairimu, who leads it, reads the same goal from the same rows, with what it was before', async () => {
    const wairimu = asksAs('u-wairimu');
    const r = await wairimu.say('whats the team goal now?');
    expect(r.lane).toBe('answer_from_documents');
    expect(r.text).toContain('Each person builds a waitlist of 15 shops by 31 December');
    expect(r.text).toMatch(/Before that, the goal was the team’s “?Freezers sold by the team this quarter”?\./);
  });
});

/* ---------------------------------------------------------------- R-9 */

/** The sales run on the day its third session opened: everybody answered sessions 1 and 2, nobody has answered session 3 yet. */
const THE_THIRD_DAY: Setup = {
  ...SALES_RUN,
  kindOfWork: 'sales team',
  clock: { timelineDays: 84, cadence: 'FORTNIGHTLY', createdAt: new Date('2026-09-01T08:00:00Z'), startsAt: new Date('2026-09-01T08:00:00Z') },
  checkIns: [
    ...(SALES_RUN.checkIns ?? []),
    ...['p-femi', 'p-ngozi', 'p-kwame'].map((p) => ({ ...answered(p, 3), status: 'NOT_STARTED', completedAt: null, availableFrom: new Date('2026-09-30T06:00:00Z') })),
  ],
  objectives: [{ id: 'o-team', groundId: 'g-1', name: 'Credit sales closed this quarter', target: 40, count: 12, prevCount: 7, ownerParticipantId: null, setByParticipantId: 'p-bisi', sortOrder: 0, addedAtSession: null }],
};

/*
 * CHANGED 1 December 2026 (Halden round 3, group 5): the how_is_the_team lane and its fixed sentences are gone. "How is my sales team doing?" is a
 * question answered on Ask's one road, from the record. What N5 asked for is now checked in what the model is given: this round is said as still
 * open, the two rounds already answered are on record, and the team's target is counted as the board counts it. Femi, who only checks in, is
 * given nobody else's record; an admin who runs it not is given who has not answered as her boards count it.
 */
const SALES_USERS = SALES_PEOPLE.map((p: any) => ({ id: p.userId, firstName: p.user?.firstName ?? p.firstName, lastName: p.user?.lastName ?? p.lastName }));
function asksHowTheTeamIs(userId: string, role: 'MEMBER' | 'ADMIN') {
  const given: string[] = [];
  const engine = {
    respond: jest.fn(async () => { throw new Error('no composing here'); }),
    extract: jest.fn(async (prompt: string, history: any[], tool?: any) => {
      if (isTheCheck(tool)) return NOTHING_FOUND;
      if (/You read one message/.test(prompt)) return { kind: 'question' };
      if (prompt === ANSWER_FROM_THE_DOCUMENTS_PROMPT) { given.push(String(history[0].content)); return { found: true, lead: 'Nobody has answered this round yet.' }; }
      return null;
    }),
  };
  const h = askGroundwork({ userId, role, engine, participants: [{ groundId: 'g-1', partyType: userId === 'u-bisi' ? 'INITIATOR' : 'PARTICIPANT' }] });
  h.prisma.person.findFirst = jest.fn(async () => ({ id: 'p1', externalId: userId, displayName: userId, active: true, linkedUserId: userId, email: `${userId}@sales.test` }));
  const theGround = { id: 'g-1', label: THE_THIRD_DAY.label, initiatorId: 'u-bisi', organizationId: 'org-a', kindOfWork: 'sales team', cadence: 'FORTNIGHTLY' };
  const inIt = (uid: string) => SALES_PEOPLE.some((p: any) => p.userId === uid);
  h.prisma.ground.findMany = jest.fn(async ({ where }: any = {}) => {
    if (where?.NOT) return [];
    if (where?.initiatorId !== undefined) return where.initiatorId === theGround.initiatorId ? [theGround] : [];
    if (where?.OR) return inIt(userId) ? [theGround] : [];
    return role === 'ADMIN' ? [theGround] : [];
  });
  h.prisma.ground.findUnique = jest.fn(async () => ({ organizationId: 'org-a', timelineDays: 84, cadence: 'FORTNIGHTLY' }));
  h.prisma.groundParticipant.findMany = jest.fn(async ({ where }: any = {}) => SALES_PEOPLE.filter((p: any) => !where?.userId || p.userId === where.userId).map((p: any) => ({ id: p.id, groundId: 'g-1', userId: p.userId, email: `${p.userId}@sales.test`, nameGiven: null, partyType: p.partyType })));
  h.prisma.user.findMany = jest.fn(async ({ where }: any) => SALES_USERS.filter((u) => where?.id?.in?.includes(u.id)));
  const rows = (THE_THIRD_DAY.checkIns ?? []).map((c: any) => ({ ...c, groundId: 'g-1', availableFrom: c.availableFrom ?? null, createdAt: c.completedAt ?? new Date('2026-09-30T06:00:00Z'), turns: [], participant: SALES_PEOPLE.find((p: any) => p.id === c.participantId) }));
  h.prisma.checkIn.findMany = jest.fn(async () => rows.map((r: any) => ({ ...r })));
  h.prisma.groundObjective = { findMany: jest.fn(async () => (THE_THIRD_DAY.objectives ?? []).map((o: any) => ({ ...o, createdAt: new Date('2026-09-01T08:00:00Z') }))) };
  h.prisma.personObjective = { findMany: jest.fn(async () => []) };
  h.prisma.workItem = { findMany: jest.fn(async () => []) };
  h.prisma.organization.findUnique = jest.fn(async () => ({ name: 'Sales org', personJudgementsOn: true }));
  (h.service as any).truth = { forPerson: async () => ({ person: { externalId: userId }, sessions: { value: [] } }) };
  return async () => {
    const r: any = await h.service.respond('org-a', 'p1', 'How is my sales team doing?');
    return { lane: r.lane, text: textOf(r), given: given.join('\n') };
  };
}

describe('R-9: "How is my sales team doing?" the day a new round opens', () => {
  it('Bisi, who leads it, is answered from a record that says this round is open, the two before were answered, and the target as the board counts it', async () => {
    const r = await asksHowTheTeamIs('u-bisi', 'MEMBER')();
    console.log(`WHAT BISI'S ANSWER IS WRITTEN FROM\n${r.given}`);
    expect(r.lane).toBe('answer_from_documents');
    expect(r.given).toMatch(/session 1 answered on .*session 2 answered on .*session 3 still open since/);
    expect(r.given).not.toMatch(/session 3 not answered/);
    expect(r.given).toContain('“Credit sales closed this quarter”');
    expect(r.given).toContain('Its target is 40, and 12 is counted against it so far.');
    expect(r.text).not.toMatch(/^Nobody has answered yet\./);
  });

  it('an admin who runs it not, and is not in it, is given who has not answered this round, as her boards count it', async () => {
    const admin = await asksHowTheTeamIs('u-admin', 'ADMIN')();
    console.log(`WHAT THE ADMIN'S ANSWER IS WRITTEN FROM\n${admin.given}`);
    expect(admin.given).toContain('WHO HAS NOT ANSWERED, IN THE CHECK-INS YOU READ AS AN ADMIN');
    expect(admin.given).toMatch(/In .*Credit sales against this quarter target.*Femi, Ngozi and Kwame/);
  });

  it('Femi, who only checks in, is given nobody else’s record', async () => {
    const femi = await asksHowTheTeamIs('u-femi', 'MEMBER')();
    expect(femi.given).not.toMatch(/Ngozi|Kwame/);
    expect(femi.given).not.toContain('WHO HAS NOT ANSWERED WHAT IS OPEN NOW');
  });
});
