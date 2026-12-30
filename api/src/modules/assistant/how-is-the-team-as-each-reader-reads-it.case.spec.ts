import { isTheCheck, NOTHING_FOUND } from '../account/the-writers-check.stand-in';
import { AssistantService } from './assistant.service';
import { route } from './the-router-is-deterministic';

/**
 * "HOW IS THE TEAM DOING?" (4 October 2026, the user journeys). A lead who asked it was given "I cannot answer that one yet" with options.
 *
 * CHANGED 1 December 2026 (Halden round 3, group 5): the how_is_the_team lane, which read one board sentence and a count, is gone. The question
 * reaches Ask's one road and is answered from the whole record each reader may read. Read here as what each person's answer is given: the lead
 * reads her team's record, who has not answered and what each person sent; somebody who takes part reads only their own place; and no board is
 * opened for anybody on this road (nothing is rebuilt by asking).
 */
const SALES = { id: 'g-sales', label: 'Sales team, last quarter', initiatorId: 'u-wairimu', status: 'ACTIVE' };
const P = (id: string, userId: string, first: string) => ({ id, groundId: 'g-sales', userId, email: `${first.toLowerCase()}@msingi.test`, nameGiven: null, partyType: 'PARTICIPANT', leftAt: null, managingOnly: false, user: { firstName: first, lastName: '' } });
const PEOPLE = [P('p-amani', 'u-amani', 'Amani'), P('p-baraka', 'u-baraka', 'Baraka')];
/* Check-in 1 opened on 1 October; Amani has finished it and Baraka has not started, as the one count of the round reads its rows. */
const OPENED = new Date('2026-10-01T06:00:00Z');
const OPEN_NOW = new Map([['p-baraka', 'NOT_STARTED']]);
const withItsCheckIns = () => ({ ...SALES, organizationId: 'o1', participants: [{ id: 'p-wairimu', userId: SALES.initiatorId, partyType: 'INITIATOR' }, ...PEOPLE], checkIns: PEOPLE.map((p: any) => ({ id: `c-${p.id}-1`, participantId: p.id, sessionNumber: 1, status: OPEN_NOW.get(p.id) ?? 'COMPLETED', createdAt: OPENED, availableFrom: OPENED, completedAt: OPEN_NOW.has(p.id) ? null : OPENED, turns: OPEN_NOW.has(p.id) ? [] : [{ id: `t-${p.id}` }] })) });
const FILES: Record<string, any[]> = {
  'p-amani': [{ fileName: 'green-mart-proposal-draft.docx', createdAt: new Date('2026-10-02T09:00:00Z') }],
  'p-baraka': [{ fileName: 'warehouse-sales-promises.xlsx', createdAt: new Date('2026-10-03T09:00:00Z') }],
};

function svc(me: { userId: string; role: string }) {
  const inIt = (u: string) => (SALES.initiatorId === u || PEOPLE.some((p) => p.userId === u) ? [SALES] : []);
  const board = { get: jest.fn(async () => ({ renders: true })), waitingAcrossTheOrg: async () => ({ waiting: [], waitedOn: [] }), whoNeedsYouThisWeek: async () => ({ buckets: [] }) };
  const prisma: any = {
    person: { findFirst: jest.fn(async () => ({ id: 'p1', externalId: `x-${me.userId}`, active: true, linkedUserId: me.userId, email: `${me.userId}@msingi.test`, department: 'Sales' })), findMany: jest.fn(async () => []) },
    organizationMembership: { findUnique: jest.fn(async () => ({ role: me.role })) },
    organization: { findUnique: jest.fn(async () => ({ name: 'Msingi', personJudgementsOn: true })) },
    ground: {
      findFirst: jest.fn(async () => null),
      findUnique: jest.fn(async ({ where }: any) => (where.id === SALES.id ? withItsCheckIns() : null)),
      findMany: jest.fn(async ({ where }: any) => {
        if (where?.overWhatsApp === false || where?.NOT || where?.id?.in) return [];
        if (where?.initiatorId && !where?.OR) return where.initiatorId === SALES.initiatorId ? [{ ...SALES, participants: PEOPLE }] : [];
        if (where?.OR) return inIt(me.userId);
        return [];
      }),
    },
    groundParticipant: { findMany: jest.fn(async ({ where }: any) => PEOPLE.filter((p) => (!where?.groundId || p.groundId === where.groundId) && (!where?.userId || p.userId === where.userId))), findFirst: jest.fn(async () => null) },
    user: { findMany: jest.fn(async () => []), findUnique: jest.fn(async () => null) },
    checkIn: { findMany: jest.fn(async ({ where }: any) => (where?.status?.notIn ? [{ participantId: 'p-baraka', groundId: 'g-sales', status: 'NOT_STARTED' }] : [])), findFirst: jest.fn(async () => null) },
    conversationTurn: { findMany: jest.fn(async () => []) },
    groundDocument: { findMany: jest.fn(async ({ where }: any) => (where?.participantId ? FILES[where.participantId] ?? [] : [])) },
    workItem: { findMany: jest.fn(async () => []) }, itemEvidence: { findMany: jest.fn(async () => []) },
    assistantTurn: { count: jest.fn(async () => 5), createMany: jest.fn(async () => ({ count: 2 })), findMany: jest.fn(async () => []) },
    assistantProposal: { findFirst: jest.fn(async () => null), findMany: jest.fn(async () => []), create: jest.fn(async ({ data }: any) => ({ id: 'pr1', ...data })), update: jest.fn(async () => ({})) },
    commitment: { findMany: jest.fn(async () => []) }, todo: { findMany: jest.fn(async () => []) },
    coachingState: { findFirst: jest.fn(async () => null) },
    subject: { findMany: jest.fn(async () => []), count: jest.fn(async () => 0) },
    detectionQuietPeriod: { findMany: jest.fn(async () => []) }, organizationMemory: { findMany: jest.fn(async () => []) },
    organizationSuite: { findUnique: jest.fn(async () => null) },
  };
  const given: string[] = [];
  const engine: any = {
    respond: jest.fn(async () => { throw new Error('model off for these tests'); }),
    extract: jest.fn(async (_s: string, history: any[], tool: any) => {
      if (isTheCheck(tool)) return NOTHING_FOUND;
      if (tool?.name === 'what_the_message_is') return { is: 'question' };
      if (tool?.name === 'answer_from_the_documents') { given.push(String(history[0].content)); return { found: true, lead: 'Here is how the team is doing.' }; }
      return null;
    }),
  };
  const service = new AssistantService(
    prisma, engine,
    { retrieve: jest.fn(async () => ({ cards: [], truncated: false })) } as any, board as any,
    { statusFor: async () => ({ roleName: null, gates: [], left: [] }) } as any,
    { pendingFor: async () => [], decide: async () => { throw new Error('none'); } } as any,
    { start: async () => { throw new Error('none'); } } as any, { forPerson: async () => { throw new Error('none'); } } as any,
    { read: async () => ({ read: false, because: 'none' }) } as any, { sendRoundDigest: async () => { throw new Error('none'); } } as any, {} as any,
  );
  return { service, board, given };
}

describe('how is the team doing', () => {
  it.each(['How is the team doing?', 'how is my team getting on', "how's the team", 'How is everyone doing', 'How is the sales team doing?'])('"%s" is placed by no rule on the words', (q) => {
    expect(route(q).lane).not.toBe('how_is_the_team');
  });

  it('Wairimu, who runs Sales team, is answered from her team\'s whole record: who has not answered, and what each person sent', async () => {
    const s = svc({ userId: 'u-wairimu', role: 'LEAD' });
    const r: any = await s.service.respond('org-a', 'p1', 'How is the team doing?');
    expect(r.lane).toBe('answer_from_documents');
    expect(r.blocks[0].body).toBe('Here is how the team is doing.');
    expect(s.given[0]).toContain('the record of Sales team, last quarter');
    expect(s.given[0]).toContain('WHO HAS NOT ANSWERED WHAT IS OPEN NOW: Baraka.');
    expect(s.given[0]).toContain('green-mart-proposal-draft.docx');
    expect(s.given[0]).toContain('warehouse-sales-promises.xlsx');
  });

  it('Amani, who takes part and runs nothing, is given only her own place, and nobody\'s board is opened for her', async () => {
    const s = svc({ userId: 'u-amani', role: 'MEMBER' });
    await s.service.respond('org-a', 'p1', 'How is the team doing?');
    expect(s.given[0]).toContain('green-mart-proposal-draft.docx');
    expect(s.given[0]).not.toContain('warehouse-sales-promises.xlsx');
    expect(s.given[0]).not.toContain('Baraka');
    expect(s.given[0]).not.toContain('WHO HAS NOT ANSWERED');
    expect(s.board.get).not.toHaveBeenCalled();
  });

  it('Grace, an admin who runs nothing and is in nothing, is given no check-in\'s record by this road, and no board is opened', async () => {
    const s = svc({ userId: 'u-grace', role: 'ADMIN' });
    await s.service.respond('org-a', 'p1', 'How is the sales team doing?');
    for (const g of s.given) {
      expect(g).not.toContain('warehouse-sales-promises.xlsx');
      expect(g).not.toContain('green-mart-proposal-draft.docx');
    }
    expect(s.board.get).not.toHaveBeenCalled();
  });
});
