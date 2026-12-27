import { AssistantService } from './assistant.service';
import { ANSWER_FROM_THE_DESK_PROMPT } from '../knowledge/the-desk';

/**
 * PROPOSE, CONFIRM, RE-VERIFY, DELEGATE, AUDIT, READ BACK - at the service, not at the regexes.
 *
 * The pure functions are tested next door and they are not where this goes wrong. The first-turn
 * rule and the drop both live here, and BOTH SURVIVED BEING DELETED while the suite stayed green -
 * because every test at the time exercised the words rather than the flow. That is the third time
 * this session a guard of mine has held for the wrong reason.
 */
function svc(opts: { turns?: number; parked?: any; person?: any } = {}) {
  const proposals: any[] = [];
  const commitments: any[] = [];
  const prisma: any = {
    person: {
      /*
       * TWO DIFFERENT LOOKUPS, AND THE SCENARIO IS THE DIFFERENCE BETWEEN THEM. Resolving who is
       * asking is by id. Re-verifying at execution filters on `active`. Somebody deprovisioned
       * between the offer and the yes is still found by the first and not by the second, which is
       * precisely the case this is here to cover - so the fake has to tell them apart.
       */
      findFirst: jest.fn(async ({ where }: any) => {
        if (where?.active === true && opts.person === null) return null;
        return { id: 'p1', externalId: 'u-1', active: true, ...(opts.person ?? {}) };
      }),
      count: jest.fn(async () => 1),
      findMany: jest.fn(async () => []),
      update: jest.fn(async () => ({})),
    },
    assistantTurn: {
      count: jest.fn(async () => opts.turns ?? 5),
      createMany: jest.fn(async () => ({ count: 2 })),
    },
    assistantProposal: {
      findFirst: jest.fn(async () => opts.parked ?? null),
      create: jest.fn(async ({ data }: any) => { const p = { id: 'pr1', ...data }; proposals.push(p); return p; }),
      update: jest.fn(async ({ where, data }: any) => { proposals.push({ id: where.id, ...data }); return data; }),
    },
    commitment: {
      create: jest.fn(async ({ data }: any) => { const c = { id: 'c1', ...data }; commitments.push(c); return c; }),
      findUnique: jest.fn(async () => commitments[commitments.length - 1] ?? null),
      findMany: jest.fn(async () => []),
    },
    subject: { findMany: jest.fn(async () => []), count: jest.fn(async () => 0) },
    detectionQuietPeriod: { findMany: jest.fn(async () => []) },
  };
  /* Retrieval is only reached by the handbook lane; these suites do not use it. */
  const knowledge: any = { retrieve: jest.fn(async () => ({ cards: [], truncated: false })) };
  const engine: any = { respond: jest.fn(async () => { throw new Error('model off for these tests'); }) };
  return { service: new AssistantService(prisma, engine, knowledge, { waitingAcrossTheOrg: async () => ({ waiting: [], waitedOn: [] }) } as any, { statusFor: async () => ({ roleName: null, gates: [], left: [] }) } as any, { pendingFor: async () => [], decide: async () => { throw new Error('no suggestions in these tests'); } } as any, { start: async () => { throw new Error('no drafting in these tests'); } } as any, { forPerson: async () => { throw new Error('no assembly in these tests'); } } as any, { read: async () => ({ read: false, because: 'no reading in these tests' }) } as any, { sendRoundDigest: async () => { throw new Error('no mail in these tests'); } } as any, { create: async () => { throw new Error('no ground creation in these tests'); }, addParticipant: async () => { throw new Error('no ground creation in these tests'); } } as any), prisma, proposals, commitments };
}

const PARKED = {
  id: 'pr1', kind: 'commitment',
  summary: 'Shall I note that down: "send the comparison"?',
  payload: { text: 'send the comparison', dueSaid: null },
};

/*
 * CHANGED (channels month, run 9, R9-17): a promise in their own words is written down as they said it, with no yes asked for. Halima's "I'll
 * send you the aged debtors list by Wednesday" was offered back for a yes she never gave, so Ask later told her she had promised nothing. These
 * three tests checked the old offer: that it was offered, never on the first turn, and that nothing was written. They now check what she reads.
 */
describe('a promise said in passing', () => {
  it('is written down as they said it, and they are told so', async () => {
    const { service, proposals, commitments } = svc();
    const r = await service.respond('org-a', 'p1', "I'll send the comparison by Wednesday");
    expect(r.lane).toBe('confirm_commitment');
    expect((r.blocks[0] as any).body).toBe('You said you would send the comparison by Wednesday, and I have written that down.');
    expect(r.blocks.some((b) => b.type === 'proposal')).toBe(false);
    expect(proposals).toHaveLength(0);
    expect(commitments).toHaveLength(1);
    expect(commitments[0]).toMatchObject({ text: 'send the comparison by Wednesday', dueSaid: 'by Wednesday', dueAt: null, source: 'said_in_a_message' });
  });

  it('is written down on the first turn too, because it is what they said', async () => {
    const { service, commitments } = svc({ turns: 0 });
    await service.respond('org-a', 'p1', "I'll send the comparison by Wednesday");
    expect(commitments).toHaveLength(1);
  });
});

describe('confirm', () => {
  it('a plain yes writes it, and the answer is read back off the record', async () => {
    const { service, commitments } = svc({ parked: PARKED });
    const r = await service.respond('org-a', 'p1', 'yes');
    expect(r.lane).toBe('confirm_commitment');
    expect(commitments).toHaveLength(1);
    expect(commitments[0].text).toBe('send the comparison');
    /* Never inferred from words. */
    expect(commitments[0].dueAt).toBeNull();
    expect((r.blocks[0] as any).body).toContain('send the comparison');
  });

  it('a plain no writes nothing and says so briefly', async () => {
    const { service, commitments } = svc({ parked: PARKED });
    const r = await service.respond('org-a', 'p1', 'no');
    expect(commitments).toHaveLength(0);
    expect((r.blocks[0] as any).body).toMatch(/left it/i);
  });

  it('ANYTHING ELSE DROPS IT, and still answers what they actually said', async () => {
    /*
     * The property this whole design exists for. A proposal that survives the subject changing is
     * the one that fires on somebody's later "yes" about something entirely different, and leaves
     * them with a record they believe they never agreed to.
     */
    const { service, proposals, commitments } = svc({ parked: PARKED });
    const r = await service.respond('org-a', 'p1', 'what can you see?');
    expect(proposals.some((p) => p.state === 'DROPPED')).toBe(true);
    expect(commitments).toHaveLength(0);
    /* Their question is answered rather than swallowed by the confirmation machinery. */
    expect(r.lane).toBe('what_you_can_see');
  });

  it('and a yes with anything attached is not a plain yes', async () => {
    const { service, commitments, proposals } = svc({ parked: PARKED });
    await service.respond('org-a', 'p1', 'yes but Thursday instead');
    expect(commitments).toHaveLength(0);
    expect(proposals.some((p) => p.state === 'DROPPED')).toBe(true);
  });
});

describe('re-verify at execution', () => {
  it('refuses to write for somebody who has left between the offer and the yes', async () => {
    /*
     * A parked action carries the authorisation it had when it was offered, and that is exactly
     * what must not be trusted: between the two turns the person may have been deprovisioned.
     */
    const { service, commitments } = svc({ parked: PARKED, person: null });
    const r = await service.respond('org-a', 'p1', 'yes');
    expect(commitments).toHaveLength(0);
    expect((r.blocks[0] as any).body).toMatch(/no longer see you/i);
  });

  it('and marks the proposal resolved rather than leaving it parked forever', async () => {
    const { service, proposals } = svc({ parked: PARKED, person: null });
    await service.respond('org-a', 'p1', 'yes');
    expect(proposals.some((p) => p.state === 'DROPPED')).toBe(true);
  });
});

describe("a person history is their own", () => {
  it('remembers both halves of the turn', async () => {
    const { service, prisma } = svc();
    await service.respond('org-a', 'p1', 'what can you see?');
    const rows = prisma.assistantTurn.createMany.mock.calls[0][0].data;
    expect(rows.map((r: any) => r.role)).toEqual(['person', 'assistant']);
    for (const r of rows) expect(r.personExternalId).toBe('u-1');
  });

  it('and failing to remember never costs somebody their answer', async () => {
    const { service, prisma } = svc();
    prisma.assistantTurn.createMany = jest.fn(async () => { throw new Error('write failed'); });
    await expect(service.respond('org-a', 'p1', 'what can you see?')).resolves.toBeTruthy();
  });
});

describe('a policy goes out as written', () => {
  /*
   * The handbook lane is deliberately NOT composed, and this exists because it briefly was. One
   * live reply turned "Anything under 100 pounds you can just claim" into "Claim anything under
   * £100" - perfectly good English and nobody's actual policy. Somebody acting on a paraphrase has
   * been told something nobody wrote.
   */
  function withCard() {
    const { service, prisma } = svc();
    (service as any).knowledge = {
      retrieve: jest.fn(async () => ({
        cards: [{ id: 'k1', key: 'expenses', kind: 'HANDBOOK', title: 'Expenses', body: 'Anything under 100 pounds you can just claim.' }],
        truncated: false,
      })),
    };
    return { service, prisma };
  }

  it('quotes the card rather than rewording it', async () => {
    const { service } = withCard();
    const r = await service.respond('org-a', 'p1', 'how do we do expenses?');
    expect(r.lane).toBe('how_we_work');
    expect(r.composedBy).toBe('rules');
    expect((r.blocks[0] as any).body).toContain('Anything under 100 pounds you can just claim.');
  });

  /*
   * Changed 2 December 2026: since Batch S (round 2, T4, 20 November 2026, knowledge/the-desk.ts) a company question is answered from the
   * Desk's passages by the model, in a sentence or two that names the document, so the policy does reach the model now. What is kept is
   * that it reaches it as written: the card's own words, with the instruction to answer from them and nothing else; and with no answer
   * from the model, the card itself goes out, word for word (the test above).
   */
  it('and is given to the model only in its own words, to answer from and nothing else', async () => {
    const { service } = withCard();
    const engine = (service as any).engine;
    await service.respond('org-a', 'p1', 'how do we do expenses?');
    const [system, history] = (engine.respond as jest.Mock).mock.calls[0];
    expect(system).toBe(ANSWER_FROM_THE_DESK_PROMPT);
    expect(system).toContain('from nothing else');
    expect(history[0].content).toContain('Anything under 100 pounds you can just claim.');
  });

  it('searches the topic, not the whole question', async () => {
    /* "how do I swap" scores against nothing and drags the rest down - it failed to match "swap
       oncall" to a card titled "The on-call rota" until the question words were stripped. */
    const { service } = withCard();
    await service.respond('org-a', 'p1', 'how do we do expenses?');
    const arg = ((service as any).knowledge.retrieve as jest.Mock).mock.calls[0][2];
    /*
     * The property is that the QUESTION WORDS are gone, not that the topic is one word. "how do we
     * do expenses" leaves "do expenses", and retrieval's own word filter drops the two-letter "do"
     * - which is why it matches in practice. Asserting the tidier "expenses" was asserting an
     * implementation detail of the regex rather than the thing that matters.
     */
    expect(arg).not.toMatch(/how do|what is|where do/i);
    expect(arg).toContain('expenses');
  });

  it('says nothing rather than inventing a policy the company does not have', async () => {
    const { service } = svc();
    (service as any).knowledge = { retrieve: jest.fn(async () => ({ cards: [], truncated: false })) };
    const r = await service.respond('org-a', 'p1', 'how do we handle parental leave?');
    expect((r.blocks[0] as any).body).toMatch(/has not written anything down/i);
  });
});
