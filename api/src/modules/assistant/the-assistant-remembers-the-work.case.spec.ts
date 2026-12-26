import { AssistantService } from './assistant.service';
import { aCheckInWithItsRounds } from './__fixtures__/a-check-in-with-its-rounds';
import { route } from './the-router-is-deterministic';
import { lines, recall, saidOf } from './what-the-last-round-produced';
import { targetsHiddenFrom, withoutHiddenTargetsIn } from '../board/a-hidden-target-stays-hidden';

/**
 * MEMORY OF THE WORK, NOT ONLY OF THE CONVERSATION.
 *
 * The assistant could recall what somebody typed at it and nothing about what their check-ins produced. These tests are about the read: which
 * reports are reached, which words cross, and what happens to a person who was in none of them.
 *
 * CHANGED 1 December 2026 (Halden round 3, group 5): the what_came_of_it lane and its composer are gone. "What did we agree?" reaches Ask's one
 * road, which reads the latest released report of each check-in this reader may read, as ReportsService.sessionReport serves it to them
 * ("THE LATEST REPORT OF ..."), and answers from the record. So these check what the model is given for each reader: the report's door is
 * asked as the reader, only released sessions are read, and the hidden-target rule the door runs (targetsHiddenFrom, withoutHiddenTargetsIn,
 * the real functions, as reports.service.ts runs them) keeps a colleague's number out of everything the model reads.
 */
type ARound = { id?: string; label: string; releasedAt: Date | null; centralQuestion: string; agreements: string[]; divergences: string[]; whoSeesTargets?: string; objectives?: any[]; participants?: any[]; initiatorId?: string };
const aRound = (over: Partial<ARound> = {}): ARound => ({
  id: over.id ?? `g-${(over.label ?? 'Atlas delivery').replace(/\W+/g, '-')}`,
  label: over.label ?? 'Atlas delivery',
  /* `??` would swallow an explicit null, which is exactly the case these tests need most. */
  releasedAt: 'releasedAt' in over ? (over.releasedAt as any) : new Date(Date.now() - 20 * 86_400_000),
  centralQuestion: over.centralQuestion ?? 'Whether Atlas ships this quarter or the scope changes.',
  agreements: over.agreements ?? ['Scope drops the reporting module.', 'Weekly written update from each side.'],
  divergences: over.divergences ?? ['Whether the delay was capacity or unclear requirements.'],
  whoSeesTargets: over.whoSeesTargets, objectives: over.objectives ?? [], participants: over.participants ?? [{ id: 'p-ada', userId: 'u-1', nameGiven: 'Ada' }], initiatorId: over.initiatorId ?? 'u-lead',
});

function svc(opts: { rounds?: ARound[]; userId?: string; role?: string } = {}) {
  const rounds = opts.rounds ?? [];
  const userId = opts.userId ?? 'u-1';
  const doorAsked: { groundId: string; session: number; userId: string }[] = [];
  const prisma: any = {
    person: { findFirst: jest.fn(async () => ({ id: 'p1', externalId: `x-${userId}`, email: `${userId}@northwind.test`, active: true, linkedUserId: userId })), findMany: jest.fn(async () => []) },
    organizationMembership: { findUnique: jest.fn(async () => ({ role: opts.role ?? 'MEMBER' })) },
    organization: { findUnique: jest.fn(async () => ({ name: 'Northwind', personJudgementsOn: true })) },
    ground: {
      findFirst: jest.fn(async () => null),
      /* Each check-in has a round 1 somebody finished, as the one count of the round reads it. */
      findUnique: jest.fn(async ({ where }: any) => { const r = rounds.find((x) => x.id === where.id); return r ? aCheckInWithItsRounds({ ...r, organizationId: 'org-a' } as any, [{ sessionNumber: 1, completedAt: new Date() }]) : null; }),
      findMany: jest.fn(async ({ where }: any) => {
        if (where?.id?.in) return rounds.filter((r) => where.id.in.includes(r.id)).map((r) => ({ id: r.id, report: { releasedAt: r.releasedAt, releasedSessions: null } }));
        if (where?.OR || where?.NOT || where?.initiatorId || where?.overWhatsApp === false) return [];
        return rounds.map((r) => ({ id: r.id, label: r.label, organizationId: 'org-a', scenario: null, initiatorId: r.initiatorId, createdByUserId: null, participants: (r.participants ?? []).map((p: any) => ({ userId: p.userId })) }));
      }),
    },
    checkIn: { findMany: jest.fn(async ({ where }: any) => (where?.status === 'COMPLETED' ? [{ sessionNumber: 1, completedAt: new Date() }] : [])), findFirst: jest.fn(async () => null) },
    groundParticipant: { findMany: jest.fn(async () => []), findFirst: jest.fn(async () => null) },
    groundDocument: { findMany: jest.fn(async () => []) },
    assistantTurn: { count: jest.fn(async () => 5), createMany: jest.fn(async () => ({ count: 2 })), findMany: jest.fn(async () => []) },
    assistantProposal: { findFirst: jest.fn(async () => null), findMany: jest.fn(async () => []), create: jest.fn(async () => ({})), update: jest.fn(async () => ({})) },
    coachingState: { findFirst: jest.fn(async () => null) },
    subject: { findMany: jest.fn(async () => []), count: jest.fn(async () => 0) },
    detectionQuietPeriod: { findMany: jest.fn(async () => []) },
  };
  /* The report's own door, standing in for ReportsService.sessionReport: it serves the report as this reader may read it, running the real hidden-target rule. */
  const reports: any = {
    sessionReport: jest.fn(async (groundId: string, session: number, asker: string) => {
      doorAsked.push({ groundId, session, userId: asker });
      const r = rounds.find((x) => x.id === groundId)!;
      const me = (r.participants ?? []).find((p: any) => p.userId === asker) ?? null;
      const names = (pid: string) => [((r.participants ?? []).find((p: any) => p.id === pid)?.nameGiven ?? '')].filter((n: string) => n.length > 1);
      const hidden = targetsHiddenFrom({ participantId: me?.id ?? null, isTheLead: r.initiatorId === asker }, r.whoSeesTargets, r.objectives ?? [], names, r.participants ?? []);
      return withoutHiddenTargetsIn({ position: r.centralQuestion, whereThingsStand: { settled: r.agreements, openWithReasons: r.divergences.map((d) => ({ topic: d })) } }, hidden);
    }),
  };
  const given: string[] = [];
  const engine: any = {
    respond: jest.fn(async () => { throw new Error('model off'); }),
    extract: jest.fn(async (_s: string, history: any[], tool: any) => {
      if (tool?.name === 'what_the_message_is') return { is: 'question' };
      if (tool?.name === 'answer_from_the_documents') { given.push(String(history[0].content)); return { found: true, lead: 'Here is what came of it.' }; }
      return null;
    }),
  };
  const none = (what: string) => async () => { throw new Error(`no ${what} in these tests`); };
  const service = new AssistantService(
    prisma, engine,
    { retrieve: jest.fn(async () => ({ cards: [], truncated: false })) } as any,
    { waitingAcrossTheOrg: async () => ({ waiting: [], waitedOn: [] }), whoNeedsYouThisWeek: async () => ({ buckets: [] }) } as any,
    { statusFor: async () => ({ roleName: null, gates: [], left: [] }) } as any,
    { pendingFor: async () => [], decide: none('suggestions') } as any,
    { start: none('drafting') } as any, { forPerson: none('assembly') } as any,
    { read: async () => ({ read: false, because: 'no reading in these tests' }) } as any,
    { sendRoundDigest: none('mail') } as any, { create: none('ground creation') } as any,
    reports,
  );
  const ask = async (q: string) => { given.length = 0; await service.respond('org-a', 'p1', q); return given.join('\n'); };
  return { service, ask, doorAsked };
}

describe('the assistant remembers the work', () => {
  it('recalls what a finished check-in came down to', async () => {
    /* CHANGED 1 December 2026 (Halden round 3, group 5): what came of it reaches the model as the report its door served, and the model answers from it. */
    const body = await aSvcAsk({ rounds: [aRound()] }, 'what did we agree?');
    expect(body).toContain('THE LATEST REPORT OF Atlas delivery, session 1');
    expect(body).toContain('Whether Atlas ships this quarter or the scope changes.');
    expect(body).toContain('Scope drops the reporting module.');
    /* The gap is the most useful part and the first thing a recollection loses. */
    expect(body).toContain('Whether the delay was capacity or unclear requirements.');
  });

  it('reaches a report only through the report\'s own door, asked as the reader', async () => {
    /* CHANGED 1 December 2026 (Halden round 3, group 5): the lane's own query is gone; the one road asks ReportsService.sessionReport as this
       reader for each check-in the one rule says they may read, so what is served is what the report page serves them. */
    const s = svc({ rounds: [aRound()] });
    await s.ask('what came out of the last one');
    expect(s.doorAsked).toEqual([{ groundId: 'g-Atlas-delivery', session: 1, userId: 'u-1' }]);
  });

  it('never recalls a report that has not been released to everybody in it', async () => {
    /* CHANGED 1 December 2026 (Halden round 3, group 5): an unreleased report is never asked for, so nothing of it reaches the model. */
    const s = svc({ rounds: [aRound({ releasedAt: null, label: 'NOT RELEASED YET', centralQuestion: 'The secret question.' })] });
    const body = await s.ask('what did we agree?');
    expect(body).not.toContain('NOT RELEASED YET');
    expect(body).not.toContain('The secret question.');
    expect(s.doorAsked).toEqual([]);
  });

  it('reads nothing of a check-in the reader is not in', async () => {
    /* CHANGED 1 December 2026 (Halden round 3, group 5): in place of "no finished check-ins of yours", the read itself is checked. */
    const s = svc({ rounds: [aRound({ participants: [{ id: 'p-bea', userId: 'u-bea', nameGiven: 'Bea' }] })] });
    const body = await s.ask('what did we agree?');
    expect(body).not.toContain('Scope drops the reporting module.');
    expect(s.doorAsked).toEqual([]);
  });

  it('reads the shapes agreements have actually been stored in, and renders no object at anybody', () => {
    expect(lines(['a', 'b'])).toEqual(['a', 'b']);
    expect(lines([{ text: 'from text' }, { statement: 'from statement' }])).toEqual(['from text', 'from statement']);
    expect(lines({ 'Party A': 'keyed by label' })).toEqual(['keyed by label']);
    /* The failure this is here for: an unrecognised shape is dropped, never stringified. */
    expect(lines([{ nothing: 'useful' }, 42, null])).toEqual([]);
    expect(lines(null)).toEqual([]);
    expect(JSON.stringify(lines([{ nested: { a: 1 } }]))).not.toContain('object Object');
  });

  it('names the check-in every recall came from, so it can be checked against the report', () => {
    const said = saidOf(recall({
      groundLabel: 'Atlas delivery',
      releasedAt: new Date(),
      centralQuestion: 'Q',
      agreements: ['one'],
      divergences: [],
    }), 'last week');
    expect(said[0]).toBe('Atlas delivery, last week.');
  });

  it('owns "what did I agree to", and no rule on the words places "what did we agree"', () => {
    /* CHANGED 1 December 2026 (Halden round 3, group 5): the what_came_of_it rule is gone; the one reading places "what did we agree". */
    for (const q of ['what did we agree?', 'what came out of the last check-in', 'our last check-in']) expect(route(q).lane).not.toBe('what_came_of_it');
    expect(route('what did I agree to').lane).toBe('what_did_i_commit_to');
    expect(route('my commitments').lane).toBe('what_did_i_commit_to');
    expect(route('what should we talk about').lane).toBe('what_should_we_talk_about');
    expect(route('how do I run a check-in').lane).toBe('how_we_work');
  });
});

const aSvcAsk = (o: Parameters<typeof svc>[0], q: string) => svc(o).ask(q);

/**
 * A COLLEAGUE'S HIDDEN TARGET STAYS OUT OF WHAT IS RECALLED, TOO.
 *
 * `whatCameOfIt` reads a report straight off the ground rather than through reports.service.ts's
 * `get`, which is where `targetsHiddenFrom` / `withoutHiddenTargetsIn` already run for the report
 * page. On a check-in where each person sees only their own target (`whoSeesTargets: THEIR_OWN`),
 * this lane had no idea that rule existed, and would recall a colleague's number straight out of the
 * shared agreements and divergences - the same incident `a-hidden-target-stays-hidden.ts` documents
 * for the report page and the board, reached by a different door.
 */
/* CHANGED 1 December 2026 (Halden round 3, group 5): ported from the deleted lane to the one road. Every assertion is kept, on what the model is given. */
describe('a colleague\'s hidden target is never recalled here either', () => {
  const sales = (over: Partial<ARound> = {}) => aRound({
    id: 'g-sales', label: 'Sales floor Q3', initiatorId: 'user-amaka', whoSeesTargets: 'THEIR_OWN',
    objectives: [{ ownerParticipantId: 'participant-kwame', target: 14 }],
    participants: [
      { id: 'participant-kwame', userId: 'user-kwame', nameGiven: 'Kwame Mensah', partyType: 'PARTICIPANT' },
      { id: 'participant-ngozi', userId: 'user-ngozi', nameGiven: 'Ngozi Eze', partyType: 'PARTICIPANT' },
      { id: 'participant-amaka', userId: 'user-amaka', nameGiven: 'Amaka', partyType: 'INITIATOR' },
    ],
    releasedAt: new Date(Date.now() - 3 * 86_400_000),
    centralQuestion: 'Whether the region hits its facilities target this quarter.',
    agreements: ['Kwame Mensah is working towards a target of 14 approved facilities this quarter.', 'Everybody agreed to send a written update every Friday.'],
    divergences: ['Whether fourteen approved facilities is realistic for Kwame Mensah given the team size.'],
    ...over,
  });

  it('takes a colleague\'s target sentence out for a colleague, in figures and in words, but keeps the rest', async () => {
    const body = await aSvcAsk({ rounds: [sales()], userId: 'user-ngozi' }, 'what did we agree?');
    expect(body).not.toContain('14 approved facilities');
    expect(body).not.toContain('fourteen approved facilities');
    expect(body).toContain('Everybody agreed to send a written update every Friday.');
  });

  it('keeps the target\'s own owner reading their own number', async () => {
    const body = await aSvcAsk({ rounds: [sales()], userId: 'user-kwame' }, 'what did we agree?');
    expect(body).toContain('14 approved facilities');
  });

  it('keeps everything for the lead who ran the check-in', async () => {
    const body = await aSvcAsk({ rounds: [sales()], userId: 'user-amaka', role: 'LEAD' }, 'what did we agree?');
    expect(body).toContain('14 approved facilities');
    expect(body).toContain('fourteen approved facilities');
  });

  it('an admin who only reads, and was never a participant, is never given the number', async () => {
    const body = await aSvcAsk({ rounds: [sales()], userId: 'user-admin', role: 'ADMIN' }, 'what did we agree?');
    expect(body).not.toContain('14 approved facilities');
    expect(body).not.toContain('fourteen approved facilities');
  });
});
