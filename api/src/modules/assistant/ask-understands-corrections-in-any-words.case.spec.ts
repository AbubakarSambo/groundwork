import { AssistantService } from './assistant.service';
import { theOneReadingAsTheOldFakeMeantIt } from './the-one-reading-in-specs';
import { WhatIsTrueService } from './what-is-true.service';
import { whatTheModelSaid } from './ask-understands-with-the-model';
import { theVerdictMadeSafe, type WhatTheRecordHolds } from './a-correction-is-checked-like-a-claim';

/**
 * CORRECTIONS IN ANY WORDS (fix plan, pattern 2; quarter test, 30 November). Brian wrote in Ask "I have raised two fee notes this month."
 * and Peter "It says 4 of my check-ins were specific out of 6, but it should be 4 out of 14"; both read "I cannot answer that one yet".
 * The whole pattern: a correction that does not use the words a rule expects is shrugged at, and a backed one changes nothing.
 */
const ORG = 'org-mu';
const SHRUG = /^I cannot answer that one yet/;

function anAsk(said: { kind: string; lane?: string; parts?: number }, verdict: any) {
  const updates: any[] = [];
  const prisma: any = {
    person: { findFirst: jest.fn(async () => ({ externalId: null, linkedUserId: 'u-brian', email: 'brian@muchemi.test' })) },
    user: { findUnique: jest.fn(async () => ({ firstName: 'Brian' })), findFirst: jest.fn(async () => ({ id: 'u-brian' })) },
    organizationMembership: { findFirst: jest.fn(async () => ({ userId: 'u-brian' })) },
    groundParticipant: { findMany: jest.fn(async () => [{ id: 'p-brian', groundId: 'g-lit', ground: { id: 'g-lit', label: 'Litigation team daily', organizationId: ORG, kindOfWork: 'a law firm matter', workStages: null } }]) },
    groundCommitment: {
      findMany: jest.fn(async ({ where }: any) => (where?.id ? [{ id: 'c-fn' }] : [{ id: 'c-fn', groundId: 'g-lit', participantId: 'p-brian', text: 'I will raise the fee notes for the Kasarani filings', whenSaid: 'this month', status: 'UNKNOWN', createdAt: new Date('2026-11-02T08:00:00Z') }])),
      update: jest.fn(async (a: any) => { updates.push(['commitment', a]); return a; }),
    },
    personObjective: { findMany: jest.fn(async () => []), update: jest.fn(async (a: any) => { updates.push(['todo', a]); return a; }) },
    recordEntry: { findMany: jest.fn(async () => []), update: jest.fn(async (a: any) => { updates.push(['line', a]); return a; }), updateMany: jest.fn(async () => ({ count: 0 })) },
    groundObjective: { findMany: jest.fn(async () => []) },
    conversationTurn: { findMany: jest.fn(async () => []) },
    checkIn: { findMany: jest.fn(async () => []) },
    assistantProposal: { findFirst: jest.fn(async () => null), create: jest.fn(async ({ data }: any) => ({ id: 'pr', ...data })) },
    assistantTurn: { count: jest.fn(async () => 0), createMany: jest.fn(async () => ({ count: 2 })) },
    knowledgeCard: { findMany: jest.fn(async () => []) },
    subject: { findMany: jest.fn(async () => []) },
    organization: { findUnique: jest.fn(async () => ({ name: 'Muchemi & Co', release1SalesBoardOn: false })) },
  };
  /* CHANGED 1 December 2026 (Halden round 3, group 5): a message is read once, by the one reading, which carries what it means; this stand-in
     still says what it means, and the adapter gives that to the one reading. */
  const engine: any = theOneReadingAsTheOldFakeMeantIt({
    extract: jest.fn(async (_system: string, _messages: any[], tool: any) => {
      if (tool?.name === 'what_they_mean') return { kind: said.kind, lane: said.lane ?? 'none', about: 'fee notes', parts: said.parts ?? 1 };
      if (tool?.name === 'the_correction_checked') return verdict;
      /* Changed 23 December 2026 (BB4, e7aec11cc): the check says what it found, and the reply is written after the writes by its own step,
         from what was written and what the check found; this stand-in writes what the check found, as the reply step is asked to. */
      if (tool?.name === 'the_reply_to_a_correction') return verdict?.found ? { reply: verdict.found } : null;
      return null;
    }),
    respond: jest.fn(async () => { throw new Error('model off'); }),
  });
  const service = new AssistantService(
    prisma, engine, { retrieve: jest.fn(async () => ({ cards: [], truncated: false })) } as any,
    { waitingAcrossTheOrg: async () => ({ waiting: [], waitedOn: [] }), whoNeedsYouThisWeek: async () => ({ buckets: [] }) } as any,
    {} as any, { pendingFor: async () => [] } as any, {} as any,
    new WhatIsTrueService(prisma), {} as any, {} as any, {} as any,
  );
  const ask = async (q: string) => ((await service.respond(ORG, 'person-brian', q)) as any).blocks.filter((b: any) => b.type === 'text').map((b: any) => b.body).join('\n');
  return { ask, updates, engine };
}

describe('a correction in any words is checked like a claim', () => {
  it('Brian’s "I have raised two fee notes this month." is asked for its proof, not shrugged at, and nothing changes yet', async () => {
    const reply = 'You said you raised two fee notes this month, but nothing on your record shows them yet. Could you add the two fee notes, or the email you sent them with? Once they are in, I will put it right.';
    /* Changed 23 December 2026 (BB4): what the check found is `found`; the check no longer writes the reply. */
    const { ask, updates } = anAsk({ kind: 'correction' }, { verdict: 'needs_proof', found: reply, promises: [{ id: 'c-fn', is: 'DONE' }] });
    const said = await ask('I have raised two fee notes this month.');
    expect(said).not.toMatch(SHRUG);
    expect(said).toBe(reply);
    expect(updates).toEqual([]);
  });

  it('a backed correction changes the promise itself, so every page reads it as done', async () => {
    const { ask, updates } = anAsk({ kind: 'correction' }, { verdict: 'backed', found: 'You are right. Your fee notes for the Kasarani filings are on your record now, so that promise is marked done.', promises: [{ id: 'c-fn', is: 'DONE' }] });
    await ask('That is wrong, I raised the Kasarani fee notes on Monday and the document is on the check-in.');
    expect(updates).toEqual([['commitment', expect.objectContaining({ where: { id: 'c-fn' }, data: expect.objectContaining({ status: 'DONE', settledBy: 'SAID' }) })]]);
  });

  it('the model can never pick a lane that writes, approves or sends: it picks no lane at all (1 November 2026)', () => {
    for (const lane of ['ask_to_spend', 'ask_for_leave', 'decide_a_request', 'add_a_to_do', 'tick_off_a_to_do', 'lead_note', 'log_hours', 'start_a_check_in', 'what_is_due', 'what_you_can_see']) {
      const read = whatTheModelSaid({ kind: 'question', lane }) as any;
      /* parts (7 November, staging check S12): how many things a question asks, 1 unless the model says more. */
      expect(read).toEqual({ kind: 'question', about: null, parts: 1 });
      expect('lane' in read).toBe(false);
    }
  });

  it('a two-part question goes to the whole answer from the record and the documents, never to one lane (staging check S12)', async () => {
    const { ask, engine } = anAsk({ kind: 'question', parts: 2 }, null);
    await ask('What did I say I would do tomorrow, and who still owes us money?');
    const tools = engine.extract.mock.calls.map((c: any[]) => c[2]?.name);
    /* CHANGED 1 December 2026 (Halden round 3, group 5): the first call is the one reading of the message, which now says what it means. */
    expect(tools[0]).toBe('what_the_message_is');
    expect(tools).not.toContain('what_they_mean');
    expect(tools).not.toContain('the_correction_checked');
  });

  it('a question that asks two things is read as two parts, so it is answered whole (staging check S12)', () => {
    expect(whatTheModelSaid({ kind: 'question', parts: 2 })).toEqual({ kind: 'question', about: null, parts: 2 });
    expect(whatTheModelSaid({ kind: 'question', parts: 'two' })).toEqual({ kind: 'question', about: null, parts: 1 });
  });

  it('only an id the check was handed can change, and only on "backed"', () => {
    const record: WhatTheRecordHolds = { firstName: 'Peter', promises: [{ id: 'c1', table: 'commitment', text: 'call Upper Hill', status: 'UNKNOWN', checkIn: 'Sales team, Q4', madeOn: 'Monday 12 October' }], lines: [], numbers: [], documents: [] };
    /* Every promise a correction settles is named now, not one (Halden round 3, group 8): the same walls hold for each. */
    expect(theVerdictMadeSafe({ verdict: 'backed', found: 'Done.', promises: [{ id: 'c-other', is: 'DONE' }] }, record)?.promises).toEqual([]);
    expect(theVerdictMadeSafe({ verdict: 'needs_proof', found: 'Could you add it?', promises: [{ id: 'c1', is: 'DONE' }] }, record)?.promises).toEqual([]);
    expect(theVerdictMadeSafe({ verdict: 'backed', found: 'Done.', promises: [{ id: 'c1', is: 'DONE' }, { id: 'c-other', is: 'DONE' }] }, record)?.promises).toEqual([{ id: 'c1', nowIs: 'DONE' }]);
  });
});
