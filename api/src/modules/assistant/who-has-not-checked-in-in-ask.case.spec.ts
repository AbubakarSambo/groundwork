import { isTheCheck, NOTHING_FOUND } from '../account/the-writers-check.stand-in';
import { AssistantService } from './assistant.service';
import { route } from './the-router-is-deterministic';

/**
 * B-134: "Who has not checked in on Sales team, Q4?" was answered "I cannot answer that one yet." with a four-item menu. A lead is told, by name,
 * who has not answered what is open on the check-ins she runs, and nobody else is told those names.
 *
 * CHANGED 1 December 2026 (Halden round 3, group 5): the who_has_not_checked_in lane and its own sentence are gone. The question reaches Ask's
 * one road, which reads "WHO HAS NOT ANSWERED WHAT IS OPEN NOW" on the record of each check-in the asker runs (whoStillOwesAnAnswer, the count
 * the follow-up uses) and answers from the record. These check what each reader's answer is given to read, and that the names reach only the lead.
 */
const GROUNDS = [
  { id: 'g-sales', label: 'Sales team, Q4', initiatorId: 'u-wairimu', status: 'ACTIVE' },
  { id: 'g-ops', label: 'Warehouse rollout', initiatorId: 'u-wairimu', status: 'ACTIVE' },
];
const P = (id: string, groundId: string, userId: string, first: string) => ({ id, groundId, userId, email: `${first.toLowerCase()}@msingi.test`, nameGiven: null, partyType: 'PARTICIPANT', leftAt: null, managingOnly: false, user: { firstName: first, lastName: '' } });
const PEOPLE = [P('p-amani', 'g-sales', 'u-amani', 'Amani'), P('p-juma', 'g-sales', 'u-juma', 'Juma'), P('p-neema', 'g-sales', 'u-neema', 'Neema'), P('p-kito', 'g-ops', 'u-kito', 'Kito')];
const OPEN = [{ participantId: 'p-juma', groundId: 'g-sales', status: 'NOT_STARTED' }, { participantId: 'p-neema', groundId: 'g-sales', status: 'IN_PROGRESS' }];
/* Check-in 1 opened on 1 October; everybody else has finished it, as the one count of the round reads each check-in's own rows. */
const OPENED = new Date('2026-10-01T06:00:00Z');
const OPEN_NOW = new Map(OPEN.map((c) => [c.participantId, c.status]));
const withItsCheckIns = (id: string) => {
  const g = GROUNDS.find((x) => x.id === id);
  if (!g) return null;
  const people = PEOPLE.filter((p) => p.groundId === id);
  return { ...g, organizationId: 'o1', participants: [{ id: `p-lead-${id}`, userId: g.initiatorId, partyType: 'INITIATOR' }, ...people], checkIns: people.map((p: any) => ({ id: `c-${p.id}-1`, participantId: p.id, sessionNumber: 1, status: OPEN_NOW.get(p.id) ?? 'COMPLETED', createdAt: OPENED, availableFrom: OPENED, completedAt: OPEN_NOW.has(p.id) ? null : OPENED, turns: OPEN_NOW.has(p.id) ? [] : [{ id: `t-${p.id}` }] })) };
};

function svc(me: { userId: string; role: string }) {
  const runs = (userId: string) => GROUNDS.filter((g) => g.initiatorId === userId);
  const inIt = (userId: string) => GROUNDS.filter((g) => g.initiatorId === userId || PEOPLE.some((p) => p.groundId === g.id && p.userId === userId));
  const prisma: any = {
    person: { findFirst: jest.fn(async () => ({ id: 'p1', externalId: `x-${me.userId}`, linkedUserId: me.userId, email: `${me.userId}@msingi.test` })), findMany: jest.fn(async () => []), count: jest.fn(async () => 2) },
    organizationMembership: { findUnique: jest.fn(async () => ({ role: me.role })) },
    organization: { findUnique: jest.fn(async () => ({ name: 'Msingi', personJudgementsOn: true })) },
    ground: {
      findFirst: jest.fn(async () => null),
      findUnique: jest.fn(async ({ where }: any) => withItsCheckIns(where.id)),
      findMany: jest.fn(async ({ where }: any) => {
        if (where?.overWhatsApp === false || where?.NOT) return [];
        if (where?.initiatorId && !where?.OR) return runs(where.initiatorId).map((g) => ({ ...g, participants: PEOPLE.filter((p) => p.groundId === g.id) }));
        if (where?.OR) return inIt(me.userId);
        return [];
      }),
    },
    groundParticipant: { findMany: jest.fn(async ({ where }: any) => PEOPLE.filter((p) => (!where?.groundId || p.groundId === where.groundId) && (!where?.userId || p.userId === where.userId))), findFirst: jest.fn(async () => null) },
    user: { findMany: jest.fn(async () => []), findUnique: jest.fn(async () => null) },
    checkIn: { findMany: jest.fn(async ({ where }: any) => (where?.status?.notIn ? OPEN.filter((c) => c.groundId === where.groundId) : [])), findFirst: jest.fn(async () => null) },
    conversationTurn: { findMany: jest.fn(async () => []) },
    groundDocument: { findMany: jest.fn(async () => []) },
    workItem: { findMany: jest.fn(async () => []) }, itemEvidence: { findMany: jest.fn(async () => []) },
    assistantProposal: { findFirst: jest.fn(async () => null), findMany: jest.fn(async () => []), create: jest.fn(async (a: any) => ({ id: 'pr1', ...a.data })), update: jest.fn(async () => ({})) },
    assistantTurn: { count: jest.fn(async () => 5), createMany: jest.fn(async () => ({ count: 2 })), findMany: jest.fn(async () => []) },
    subject: { findMany: jest.fn(async () => []), count: jest.fn(async () => 0) },
    detectionQuietPeriod: { findMany: jest.fn(async () => []) },
    coachingState: { findFirst: jest.fn(async () => null) },
  };
  const given: string[] = [];
  const engine: any = {
    respond: jest.fn(async () => { throw new Error('no composing in this test'); }),
    extract: jest.fn(async (_s: string, history: any[], tool: any) => {
      if (isTheCheck(tool)) return NOTHING_FOUND;
      if (tool?.name === 'what_the_message_is') return { is: 'question' };
      if (tool?.name === 'answer_from_the_documents') { given.push(String(history[0].content)); return { found: true, lead: 'Juma and Neema have not answered yet.' }; }
      return null;
    }),
  };
  const knowledge: any = { retrieve: jest.fn(async () => ({ cards: [], truncated: false })) };
  const service = new AssistantService(prisma, engine, knowledge, { waitingAcrossTheOrg: async () => ({ waiting: [], waitedOn: [] }), whoNeedsYouThisWeek: async () => ({ buckets: [] }) } as any, { statusFor: async () => ({ roleName: null, gates: [], left: [] }) } as any, { pendingFor: async () => [], decide: async () => { throw new Error('none'); } } as any, { start: async () => { throw new Error('none'); } } as any, { forPerson: async () => { throw new Error('none'); } } as any, { read: async () => ({ read: false, because: 'none' }) } as any, { sendRoundDigest: async () => { throw new Error('none'); } } as any, {} as any);
  return { service, given };
}

describe('who has not checked in', () => {
  it('is placed by no rule on the words: the one reading sends it to the one road', () => {
    for (const q of ['Who has not checked in on Sales team, Q4?', 'who has not checked in', "who hasn't answered yet?"]) expect(route(q).lane).not.toBe('who_has_not_checked_in');
    expect(route('Who is Femi?').lane).toBe('who_is');
  });

  it('Wairimu, who runs both check-ins, is answered from a record that names who has not answered in each', async () => {
    const s = svc({ userId: 'u-wairimu', role: 'LEAD' });
    const r: any = await s.service.respond('org-a', 'p1', 'Who has not checked in on Sales team, Q4?');
    expect(r.lane).toBe('answer_from_documents');
    expect(r.blocks[0].body).toBe('Juma and Neema have not answered yet.');
    expect(s.given).toHaveLength(1);
    expect(s.given[0]).toContain('WHO HAS NOT ANSWERED WHAT IS OPEN NOW: Juma, Neema.');
    expect(s.given[0]).toContain('the record of Warehouse rollout');
    expect(s.given[0]).toContain('WHO HAS NOT ANSWERED WHAT IS OPEN NOW: nobody.');
  });

  it('Amani, who takes part and runs nothing, is never given who has not answered', async () => {
    const s = svc({ userId: 'u-amani', role: 'MEMBER' });
    await s.service.respond('org-a', 'p1', 'Who has not checked in?');
    expect(s.given).toHaveLength(1);
    expect(s.given[0]).not.toContain('WHO HAS NOT ANSWERED');
    expect(s.given[0]).not.toMatch(/Juma|Neema|Kito/);
  });
});
