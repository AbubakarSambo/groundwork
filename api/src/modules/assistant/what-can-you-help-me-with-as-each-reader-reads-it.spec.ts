import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { AssistantService } from './assistant.service';

/**
 * "WHAT CAN YOU HELP ME WITH?" IS ANSWERED, FOR EACH READER, WITH WHAT THEY CAN DO HERE (4 October 2026).
 * review, items A2 and A3). Each used to get "I cannot answer that one yet". Read here as what the person
 * is told, for a member, a lead, an admin and a guest. Today is Thursday 1 October 2026.
 */
jest.mock('../suites/who-approves', () => ({
  whoApprovesFor: jest.fn(async (_p: any, input: any) => (input.suite === 'time' ? { kind: 'admin' } : { kind: 'manager', userId: 'u-boss', firstName: 'Wairimu' })),
}));

interface Opts {
  role?: 'MEMBER' | 'LEAD' | 'ADMIN' | 'GUEST';
  leaveOff?: boolean;
  spendOff?: boolean;
  kinds?: { key: string; name: string; perYear: number | null; daysLeft: number | null }[];
  daysLeft?: number | null;
  perYear?: number | null;
  leaveRequests?: any[];
  spendRequests?: any[];
  waitingLeave?: any[];
  waitingSpend?: any[];
  off?: any[];
  limit?: number | null;
  commitments?: any[];
  toDos?: any[];
}

function svc(o: Opts = {}) {
  const role = o.role ?? 'MEMBER';
  const off = () => { throw new NotFoundException('off'); };
  const leave = {
    mine: jest.fn(async () => {
      if (o.leaveOff) off();
      if (role === 'GUEST') throw new ForbiddenException('Only people in this organisation can ask for leave here.');
      return { perYear: o.perYear === undefined ? 20 : o.perYear, daysLeft: o.daysLeft === undefined ? 17 : o.daysLeft, kinds: o.kinds ?? [], requests: o.leaveRequests ?? [] };
    }),
    board: jest.fn(async () => {
      if (o.leaveOff) off();
      if (role !== 'ADMIN' && role !== 'LEAD') throw new ForbiddenException('Only an admin or a lead can open this board.');
      return { reader: role.toLowerCase(), waiting: o.waitingLeave ?? [], off: o.off ?? [], toldToHr: [] };
    }),
  };
  const spending = {
    mine: jest.fn(async () => { if (o.spendOff) off(); if (role === 'GUEST') throw new ForbiddenException('Only people in this organisation can ask to spend here.'); return { currency: 'KES', requests: o.spendRequests ?? [] }; }),
    board: jest.fn(async () => { if (o.spendOff) off(); return { currency: 'KES', waiting: o.waitingSpend ?? [] }; }),
    checkForChat: jest.fn(async (_org: string, _u: string, amount: number) => {
      if (o.spendOff) off();
      const above = o.limit != null && amount > o.limit;
      return { currency: 'KES', team: 'Operations', left: 38000, fits: true, approver: 'manager', limit: o.limit ?? null, approverFirstName: above ? 'Grace' : 'Wairimu', ...(above ? { bar: o.limit, thenTo: ['Omar in finance'] } : {}) };
    }),
  };
  const timeSheets = { forChat: jest.fn(async () => ({ clients: ['Atlas'], approverFirstName: null })), board: jest.fn(async () => ({ weeks: [] })) };
  const prisma: any = {
    person: { findFirst: jest.fn(async () => ({ id: 'p1', externalId: 'u-1', active: true, linkedUserId: 'u-me', department: 'Operations' })), findMany: jest.fn(async () => []) },
    organizationMembership: { findUnique: jest.fn(async () => ({ role })) },
    ground: { findFirst: jest.fn(async () => null), findMany: jest.fn(async () => []) },
    assistantTurn: { count: jest.fn(async () => 5), createMany: jest.fn(async () => ({ count: 2 })) },
    assistantProposal: { findFirst: jest.fn(async () => null), create: jest.fn(async ({ data }: any) => ({ id: 'pr1', ...data })), update: jest.fn(async () => ({})) },
    commitment: { create: jest.fn(async () => ({})), findUnique: jest.fn(async () => null), findMany: jest.fn(async () => o.commitments ?? []) },
    todo: { findMany: jest.fn(async () => o.toDos ?? []) },
    subject: { findMany: jest.fn(async () => []), count: jest.fn(async () => 0) },
    detectionQuietPeriod: { findMany: jest.fn(async () => []) },
    organizationMemory: { findMany: jest.fn(async () => []) },
    organizationSuite: { findUnique: jest.fn(async () => null) },
  };
  const service = new AssistantService(
    prisma, { respond: jest.fn(async () => { throw new Error('model off for these tests'); }) } as any,
    { retrieve: jest.fn(async () => ({ cards: [], truncated: false })) } as any,
    { waitingAcrossTheOrg: async () => ({ waiting: [], waitedOn: [] }) } as any,
    { statusFor: async () => ({ roleName: null, gates: [], left: [] }) } as any,
    { pendingFor: async () => [], decide: async () => { throw new Error('none'); } } as any,
    { start: async () => { throw new Error('none'); } } as any, { forPerson: async () => { throw new Error('none'); } } as any,
    { read: async () => ({ read: false, because: 'none' }) } as any,
    { sendRoundDigest: async () => { throw new Error('none'); } } as any,
    {} as any, undefined, undefined, o.leaveOff && false ? undefined : (leave as any), (timeSheets as any), (spending as any),
  );
  return { service, prisma, leave, spending };
}
const said = async (s: ReturnType<typeof svc>, q: string) => {
  const r: any = await s.service.respond('org-a', 'p1', q);
  return { lane: r.lane, text: r.blocks.filter((b: any) => b.type === 'text').map((b: any) => b.body).join('\n') };
};

beforeAll(() => jest.useFakeTimers({ now: new Date('2026-10-01T09:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask', 'clearTimeout', 'clearInterval', 'clearImmediate', 'performance'] }));

const ASKED = ['What can you help me with?', 'help', 'what can you do', 'What can I ask you?', 'How can you help', 'how do I use this'];

/* Batch S, S5 (19 November): the answer is now read from the one guide in what-the-assistant-can-do.ts, so its sentences changed. The answer used to
   begin "Here is what you can ask me." and count check-ins; it now says what the reader can do, with an example each, and no longer ends with a privacy
   note (no privacy notes in messages). What each reader may and may not be offered is checked as before. */
describe('what can you help me with', () => {
  it.each(ASKED)('"%s" is answered, never "I cannot answer that one yet"', async (q) => {
    const s = svc({});
    const r = await said(s, q);
    expect(r.lane).toBe('what_can_you_do');
    expect(r.text).not.toContain('cannot answer');
    expect(r.text).toMatch(/^Here is what I can help you with\./);
  });

  it('a member in a check-in with leave and spending on reads them, with an example each, and nothing a lead does', async () => {
    const s = svc({ waitingLeave: [], role: 'MEMBER' });
    s.prisma.groundParticipant = { findMany: jest.fn(async () => [{ groundId: 'g1', partyType: 'PARTICIPANT' }]) };
    const r = await said(s, 'What can you help me with?');
    expect(r.text).toContain('You can ask what you said you would do. For example, say "What did I say I would do?"');
    expect(r.text).toContain('You can ask for leave. For example, say "I would like leave on 20 and 21 October."');
    expect(r.text).not.toContain('how your team is doing');
    expect(r.text).not.toContain('stays between you and me');
  });

  it('a lead who runs two check-ins is offered the lead things first, and is told what waits', async () => {
    const s = svc({ role: 'LEAD', waitingLeave: [{ id: 'w1', name: 'Amina Otieno', startsOn: '2026-10-08', endsOn: '2026-10-09', mayDecide: true }] });
    s.prisma.groundParticipant = { findMany: jest.fn(async () => [{ groundId: 'g1', partyType: 'INITIATOR' }, { groundId: 'g2', partyType: 'INITIATOR' }]) };
    const r = await said(s, 'what can you do');
    expect(r.text.split('\n\n')[1]).toBe('1 request waits for you to approve. Ask me what is waiting for you to approve, or tell me to approve or decline one.');
    expect(r.text.split('\n\n')[2]).toBe('You can set up a check-in to hear from people regularly about their work. For example, say "Get updates from my team on deals, payments and visits."');
    expect(r.text).toContain('You can ask how your team is doing.');
  });

  it('a person in check-ins reads them first: which is open now, which waits, and which she runs (Ebele, 10 December 2026)', async () => {
    const s = svc({ role: 'MEMBER' });
    s.prisma.groundParticipant = { findMany: jest.fn(async () => [
      { groundId: 'g1', partyType: 'PARTICIPANT', ground: { label: 'County expansion' } },
      { groundId: 'g2', partyType: 'PARTICIPANT', ground: { label: 'Agent activation' } },
      { groundId: 'g3', partyType: 'INITIATOR', ground: { label: 'Kisumu field team' } },
    ]) };
    s.prisma.checkIn = { ...(s.prisma.checkIn ?? {}), findMany: jest.fn(async () => [{ participant: { groundId: 'g1' } }]) };
    const r = await said(s, 'help');
    expect(r.lane).toBe('what_can_you_do');
    expect(r.text.split('\n\n').slice(0, 2)).toEqual([
      'Your check-in for County expansion is open now. Say "start my check-in" to answer it. You also take part in Agent activation. It is not open for you right now, and I will tell you when it opens. You run Kisumu field team. Ask me how your team is doing on it, or say "start my check-in" to do your own.',
      'Here is what else I can help you with.',
    ]);
  });

  it('a person with every suite off and no check-in is not offered what is not there', async () => {
    const s = svc({ leaveOff: true, spendOff: true });
    (s as any).service.timeSheets = undefined;
    const r = await said(s, 'help');
    expect(r.text).not.toMatch(/ask for leave|ask to spend|hours you worked|what you said you would do/);
    expect(r.text).not.toContain('waits for you');
  });

  it('a guest is not offered leave or spending', async () => {
    const s = svc({ role: 'GUEST' });
    (s as any).service.timeSheets = undefined;
    const r = await said(s, 'what can you help me with');
    expect(r.text).not.toMatch(/ask for leave|ask to spend/);
  });

  it('help with something specific still goes where it went', async () => {
    const s = svc({});
    const r = await said(s, 'help me think through the Q4 target');
    expect(r.lane).not.toBe('what_can_you_do');
  });
});
