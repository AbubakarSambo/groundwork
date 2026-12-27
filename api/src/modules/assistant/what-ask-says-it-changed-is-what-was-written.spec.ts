import { AssistantService } from './assistant.service';
import { theOneReadingAsTheOldFakeMeantIt } from './the-one-reading-in-specs';
import { WhatIsTrueService } from './what-is-true.service';

/**
 * WHAT ASK SAYS IT CHANGED IS WHAT WAS WRITTEN (20-day run, retest 21, D-02-R21-01).
 *
 * Achieng runs the Kitengela cold room check-in. She told Ask "the Naivas order Wairimu re-picked from Mombasa stock was delivered this
 * afternoon, their buyer emailed me the signed delivery note. So that one's done." Ask answered "I have marked the re-picked Naivas order
 * from Mombasa stock as settled", and Wairimu's promise stayed open on every page: only Achieng's own promises were handed to the check,
 * so there was nothing it could write, and its reply was served anyway.
 *
 * Now the check is handed every open promise in the check-ins she runs, by whose it is, and a correction that holds settles Wairimu's
 * through the one writer of promises. And the reply that says what changed is served only when something was written; otherwise she is
 * answered from the record as it stands, and never told it was marked.
 */
const ORG = 'org-baraka';
const HER_UPDATE = "Cold room: the Naivas order Wairimu re-picked from Mombasa stock was delivered this afternoon, their buyer emailed me the signed delivery note. So that one's done.";
const MARKED = 'You are right. I have marked Wairimu Kamau’s promise to re-pick the Naivas order from Mombasa stock as done.';

function anAsk(verdict: any) {
  const writes: any[] = [];
  const prisma: any = {
    person: { findFirst: jest.fn(async () => ({ externalId: null, linkedUserId: 'u-achieng', email: 'achieng@baraka.test' })) },
    user: { findUnique: jest.fn(async () => ({ firstName: 'Achieng' })), findFirst: jest.fn(async () => ({ id: 'u-achieng' })) },
    organizationMembership: { findFirst: jest.fn(async () => ({ userId: 'u-achieng' })) },
    groundParticipant: {
      findMany: jest.fn(async () => [{ id: 'p-achieng', groundId: 'g-cold', ground: { id: 'g-cold', label: 'Kitengela cold room', organizationId: ORG, kindOfWork: null, workStages: null, initiatorId: 'u-achieng' } }]),
      findFirst: jest.fn(async () => null),
    },
    groundCommitment: {
      findMany: jest.fn(async ({ where }: any) => {
        if (where?.id) return [];
        /* The team's open promises, in the check-ins she runs: Wairimu's, never her own. */
        if (where?.OR?.some((o: any) => o?.participantId?.notIn)) return [{ id: 'c-naivas', text: 'We are re-picking the Naivas order from Mombasa stock for Monday', groundId: 'g-cold', createdAt: new Date('2027-01-16T05:03:00Z'), status: 'UNKNOWN', participant: { nameGiven: null, user: { firstName: 'Wairimu', lastName: 'Kamau' } } }];
        return [];
      }),
      update: jest.fn(async (a: any) => { writes.push(['promise', a.where.id, a.data.status]); return a; }),
    },
    groundDependency: { findMany: jest.fn(async () => []) },
    workItem: { findMany: jest.fn(async () => []) },
    personObjective: { findMany: jest.fn(async () => []), update: jest.fn() },
    recordEntry: { findMany: jest.fn(async () => []), update: jest.fn(), updateMany: jest.fn(async () => ({ count: 0 })) },
    groundObjective: { findMany: jest.fn(async () => []) },
    conversationTurn: { findMany: jest.fn(async () => []) },
    checkIn: { findMany: jest.fn(async () => []) },
    assistantProposal: { findFirst: jest.fn(async () => null), create: jest.fn(async ({ data }: any) => ({ id: 'pr', ...data })) },
    assistantTurn: { count: jest.fn(async () => 0), createMany: jest.fn(async () => ({ count: 2 })) },
    knowledgeCard: { findMany: jest.fn(async () => []) },
    subject: { findMany: jest.fn(async () => []) },
    organization: { findUnique: jest.fn(async () => ({ name: 'Baraka', release1SalesBoardOn: false })) },
  };
  let asked = '';
  const engine: any = theOneReadingAsTheOldFakeMeantIt({
    extract: jest.fn(async (_system: string, messages: any[], tool: any) => {
      if (tool?.name === 'what_they_mean') return { kind: 'correction', lane: 'none', about: 'the Naivas order', parts: 1 };
      if (tool?.name === 'the_correction_checked') { asked = String(messages[0]?.content ?? ''); return verdict; }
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
  const ask = async (q: string) => ((await service.respond(ORG, 'person-achieng', q)) as any).blocks.filter((b: any) => b.type === 'text').map((b: any) => b.body).join('\n');
  return { ask, writes, asked: () => asked };
}

describe('Achieng, in Ask, about a promise of Wairimu\'s in the check-in she runs', () => {
  it('the check is handed Wairimu\'s open promise by name, settles it through the one writer, and Achieng reads what was written', async () => {
    const { ask, writes, asked } = anAsk({ verdict: 'backed', found: MARKED, promises: [{ id: 'c-naivas', is: 'DONE' }] });
    const said = await ask(HER_UPDATE);
    expect(asked()).toContain('- c-naivas: Wairimu Kamau promised "We are re-picking the Naivas order from Mombasa stock for Monday", said in Kitengela cold room');
    expect(writes).toEqual([['promise', 'c-naivas', 'DONE']]);
    /* Changed 22 December (BB4, D-02-R22-01): she reads the reply written after the writes, from the row changed (as the product says it when
       the model is not reached), never the check's words. */
    expect(said).toBe('Wairimu Kamau\'s promise "We are re-picking the Naivas order from Mombasa stock for Monday" in Kitengela cold room is now marked done.');
  });

  it('a reply that says it marked something is never served when nothing was written', async () => {
    const { ask, writes } = anAsk({ verdict: 'backed', found: 'I have marked the re-picked Naivas order from Mombasa stock as settled. I will not ask Wairimu or anyone else about that delivery again.', promises: [] });
    const said = await ask(HER_UPDATE);
    expect(writes).toEqual([]);
    expect(said).not.toMatch(/marked|settled/i);
    expect(said).toBe('I have not changed anything.');
  });
});
