import { AssistantService } from './assistant.service';
import { whatAFileIsFor, type WhereAFileCouldGo } from './what-a-file-is-for';

/**
 * A YES IS READ AGAINST THE QUESTION WAITING (the 21 December demo run, F4.D5).
 *
 * Ngozi sent her list of bills on WhatsApp and read "“bills-we-follow.pdf” is here. What is it for? It can go with the history of Halden.
 * Tell me which, in your own words." She answered "Yes." Her yes was read alone, as if it were a caption, so it named no place: the question
 * was let go, and her yes was met against the message before it ("nothing is waiting for an answer from you") with "Sounds good. Have a good
 * day." Two causes, one each:
 *   - the reader of what a file is for (whatAFileIsFor) now reads their words with the question they answer, so a yes to a question that
 *     offered one place is that place;
 *   - what was said about a file is kept with what Ask said (aFileArrived, by the one place files arrive), so anything that later reads the
 *     last thing said to her reads that question, not an older message.
 */
const ASKED = '“bills-we-follow.pdf” is here. What is it for? It can go with the history of Halden. Tell me which, in your own words.';
const BILLS = { fileName: 'bills-we-follow.pdf', named: true, what: 'document', words: 'Bills we follow. Customs and Excise Tariff (Amendment) Bill 2026, second reading.' };

function ngozi(o: { parked?: any; modelReads: (content: string) => string }) {
  const proposals: any[] = [];
  const turns: any[] = [];
  const prisma: any = {
    person: { findFirst: jest.fn(async () => ({ id: 'p-ngozi', externalId: 'ext-ngozi', active: true, linkedUserId: 'u-ngozi', email: null })), findMany: jest.fn(async () => []) },
    organizationMembership: { findUnique: jest.fn(async () => ({ role: 'MEMBER' })), findMany: jest.fn(async () => []) },
    organization: { findUnique: jest.fn(async () => ({ name: 'Halden' })) },
    organizationSuite: { findUnique: jest.fn(async () => ({ isOn: false })) },
    assistantProposal: {
      findFirst: jest.fn(async () => o.parked ?? null),
      findMany: jest.fn(async () => []),
      create: jest.fn(async ({ data }: any) => { const p = { id: `pr${proposals.length + 1}`, ...data }; proposals.push(p); return p; }),
      update: jest.fn(async ({ where, data }: any) => { proposals.push({ id: where.id, ...data }); return data; }),
      updateMany: jest.fn(async () => ({ count: 0 })),
    },
    assistantTurn: { count: jest.fn(async () => 5), createMany: jest.fn(async ({ data }: any) => { turns.push(...data); return { count: data.length }; }), findMany: jest.fn(async () => []) },
  };
  const db: any = new Proxy(prisma, { get: (t: any, k: string) => t[k] ?? new Proxy({}, { get: (_x: any, m: string) => jest.fn(async () => (m === 'findMany' ? [] : m === 'count' ? 0 : null)) }) });
  const seen: string[] = [];
  const engine = {
    respond: jest.fn(async () => { throw new Error('model off'); }),
    extract: jest.fn(async (_s: string, messages: any[], tool: any) => {
      const content = String(messages?.[0]?.content ?? '');
      if (tool?.name !== 'what_the_file_is_for') return null;
      seen.push(content);
      return { for: o.modelReads(content) };
    }),
  };
  const none = { start: async () => { throw new Error('none'); } } as any;
  const service = new AssistantService(
    db, engine as any, { retrieve: jest.fn(async () => ({ cards: [], truncated: false })) } as any,
    { waitingAcrossTheOrg: async () => ({ waiting: [], waitedOn: [] }) } as any,
    { statusFor: async () => ({ roleName: null, gates: [], left: [] }) } as any,
    { pendingFor: async () => [], decide: async () => { throw new Error('none'); } } as any,
    none, { forPerson: async () => { throw new Error('none'); } } as any,
    { read: async () => ({ read: false, because: 'none' }) } as any,
    { sendRoundDigest: async () => { throw new Error('none'); } } as any,
    {} as any, undefined, undefined, undefined, undefined, { checkForChat: async () => ({ currency: 'NGN' }) } as any,
  );
  return { service, proposals, turns, seen };
}
const textOf = (r: any) => (r?.blocks ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.body).join('\n');
/* As a model reads it: a bare yes alone names no place; with the question that offered one place, it is that place. */
const aModelThatReadsTheQuestion = (content: string) => (/What they answered: "Yes\."/.test(content) && content.includes('What is it for? It can go with the history') ? 'history' : 'unclear');

describe("Ngozi's list of bills, and her yes", () => {
  it('the question about her file is kept as the last thing Ask said to her, with what she sent', async () => {
    const n = ngozi({ modelReads: () => 'unclear' });
    const got = await n.service.aFileArrived('org-halden', 'p-ngozi', 'u-ngozi', { ...BILLS, caption: '', mimeType: 'application/pdf', buffer: Buffer.from('x') }, { checkIn: null });
    expect(got.for).toBe('unclear');
    expect(textOf(got.reply)).toBe(ASKED);
    expect(n.turns.map((t) => [t.role, t.content])).toEqual([['person', 'I sent “bills-we-follow.pdf”.'], ['assistant', ASKED]]);
  });

  it('her "Yes." is read with the question it answers, so the file goes to the one place it offered, and the question is answered', async () => {
    const n = ngozi({ parked: { id: 'pr-bills', kind: 'a_file_sent', state: 'PARKED', summary: ASKED, createdAt: new Date(), payload: { ...BILLS, caption: '', purpose: null } }, modelReads: aModelThatReadsTheQuestion });
    const after = await n.service.respond('org-halden', 'p-ngozi', 'Yes.');
    console.log(`WHAT NGOZI READS AFTER HER YES\n${textOf(after)}`);
    expect(n.seen.some((c) => c.includes(`The question they were asked about it: "${ASKED}"`) && c.includes('What they answered: "Yes."'))).toBe(true);
    expect(n.proposals.find((p) => p.id === 'pr-bills')?.state).toBe('ACCEPTED');
    expect(textOf(after)).not.toMatch(/Sounds good|Have a good day|nothing is waiting/i);
    expect(textOf(after)).toMatch(/bills-we-follow|list of bills|kept/i);
  });

  it('a yes to a question that offered several places names none of them, and a caption is read as before', async () => {
    const could: WhereAFileCouldGo = { checkIn: null, receipt: null, report: false, desk: null, spending: true, history: { organisation: 'Halden' } };
    const model = jest.fn(async () => ({ for: 'unclear' }));
    await whatAFileIsFor(model as any, could, { ...BILLS, caption: 'the bills we follow', asked: undefined });
    const plain = String((model.mock.calls[0] as any)[1][0].content);
    expect(plain).toContain('What they wrote with it: "the bills we follow".');
    expect(plain).not.toContain('The question they were asked');
    expect(String((model.mock.calls[0] as any)[0])).toContain('A yes to a question that offered one place means that place. A yes to a question that offered several places names none of them.');
  });
});
