import { ForbiddenException } from '@nestjs/common';
import { AssistantService } from './assistant.service';
import { READ_THE_REQUEST_PROMPT } from './a-request-read-by-the-model';
import { WHAT_A_MESSAGE_IS_PROMPT } from './who-a-message-is-for';
import { ANSWER_PROMPT } from '../executive-onboarding/her-answer';
import { NOTHING_TO_PAY } from '../suites/a-request-in-words';

/**
 * FINANCE MARKS A REQUEST TO SPEND PAID BY TALKING (20-day run, day 01, D-032).
 *
 * Tomas looks after finance at Kodi Labs. He wrote "Aisha's test phone was bought today, receipt number 4471. Please mark it paid." and read
 * "I have passed this on to Wanjiru Mbugua.": the request stayed approved and unpaid, and his words went to Wanjiru as news. The one reading
 * now takes a payment he asks to be recorded as a request; the model reads which approved request he means and that he has had the receipt;
 * it is said back, and on his yes finance's own service, which checks again that he may, checks it, notes the receipt and marks it paid.
 */
const TOMAS_SAID = "Aisha's test phone was bought today, receipt number 4471. Please mark it paid.";

function aWorld(o: { finance: boolean; model: any }) {
  const request = { id: 'sr-1', name: 'Aisha Abdi', amount: 15000, what: 'a test phone for the app', checked: null as any, evidenceNeeded: ['receipt'], evidenceGiven: [] as string[], paidOn: null as string | null };
  const writes: string[] = [];
  const desk = {
    view: jest.fn(async () => { if (!o.finance) throw new ForbiddenException('Only whoever looks after finance, or an admin, can do this.'); return { reader: 'finance', currency: 'KES', toPay: request.paidOn ? [] : [request], paid: [], lines: [] }; }),
    verify: jest.fn(async () => { writes.push('verified'); request.checked = { by: 'you', on: '11 January 2027' }; }),
    evidenceGiven: jest.fn(async (_r: any, _id: string, what: string) => { writes.push(`evidence ${what}`); request.evidenceGiven.push(what); }),
    code: jest.fn(async (_r: any, _id: string, code: string) => { writes.push(`coded ${code}`); }),
    paid: jest.fn(async (_r: any, _id: string, on: string, _today?: Date, reference?: string | null) => { writes.push(`paid ${on}${reference ? ` with ${reference}` : ''}`); request.paidOn = on; }),
  };
  const proposals: any[] = [];
  const prisma: any = {
    person: { findFirst: jest.fn(async () => ({ id: 'p-tomas', externalId: 'tomas', active: true, linkedUserId: 'u-tomas', email: 'tomas@kodilabs.test', phone: '+256772400099', displayName: 'Tomas Okello' })), findMany: jest.fn(async () => []) },
    user: { findUnique: jest.fn(async () => ({ id: 'u-tomas', email: 'tomas@kodilabs.test', firstName: 'Tomas' })), findMany: jest.fn(async () => []) },
    organization: { findUnique: jest.fn(async () => ({ id: 'org-k', name: 'Kodi Labs' })) },
    organizationMembership: { findUnique: jest.fn(async () => ({ role: 'MEMBER' })) },
    organizationSuite: { findUnique: jest.fn(async () => null), findMany: jest.fn(async () => []) },
    assistantProposal: {
      findFirst: jest.fn(async () => proposals[proposals.length - 1] ?? null),
      findMany: jest.fn(async () => []),
      create: jest.fn(async ({ data }: any) => { const p = { id: `pr-${proposals.length + 1}`, state: 'PARKED', createdAt: new Date(), ...data }; proposals.push(p); return p; }),
      update: jest.fn(async ({ data }: any) => data),
    },
  };
  const engine: any = {
    respond: jest.fn(async () => { throw new Error('no free reply in these tests'); }),
    extract: jest.fn(async (prompt: string) => (prompt === READ_THE_REQUEST_PROMPT ? o.model : prompt === ANSWER_PROMPT ? { answer: 'yes' } : null)),
  };
  const none = { start: async () => { throw new Error('none'); } } as any;
  const service = new AssistantService(
    prisma, engine, { retrieve: jest.fn(async () => ({ cards: [], truncated: false })) } as any,
    { waitingAcrossTheOrg: async () => ({ waiting: [], waitedOn: [] }) } as any,
    { statusFor: async () => ({ roleName: null, gates: [], left: [] }) } as any,
    { pendingFor: async () => [], decide: async () => { throw new Error('none'); } } as any,
    none, { forPerson: async () => { throw new Error('none'); } } as any,
    { read: async () => ({ read: false, because: 'none' }) } as any,
    { sendRoundDigest: async () => { throw new Error('none'); } } as any,
    {} as any,
  );
  (service as any).moduleRef = { get: () => desk };
  (service as any).waitingForYouToDecide = async () => [];
  return { service, desk, writes, proposals };
}

const read = (r: any) => (r?.blocks ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.body).join('\n');

beforeAll(() => jest.useFakeTimers({ now: new Date('2027-01-11T09:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask', 'clearTimeout', 'clearInterval', 'clearImmediate', 'performance'] }));
afterAll(() => jest.useRealTimers());

describe('finance marks a request to spend paid by talking', () => {
  it('says it back, and on Tomas\'s yes checks it, notes the receipt and marks it paid, saying only what was written', async () => {
    const w = aWorld({ finance: true, model: { decision: 'paid', which: 'sr-1', evidence: 'receipt' } });
    const asked = read(await (w.service as any).doItForYou('org-k', 'p-tomas', 'tomas', 'u-tomas', 'approve_a_request', TOMAS_SAID));
    console.log(`WHAT TOMAS READS\n${asked}`);
    expect(asked).toBe("You are recording that Aisha's request to spend KES 15,000 for a test phone for the app was paid on Monday 11 January. Marking it paid also records it as checked by you. You are also recording that you have had its receipt. Is that right?");
    expect(w.writes).toEqual([]);
    const done = read(await (w.service as any).resolveParked('org-k', 'p-tomas', 'tomas', w.proposals[0], 'Yes, that is right.', { userId: 'u-tomas' }));
    console.log(`WHAT TOMAS READS\n${done}`);
    expect(w.writes).toEqual(['verified', 'evidence receipt', 'paid 2027-01-11']);
    expect(done).toBe("Aisha's request to spend KES 15,000 for a test phone for the app is marked paid on Monday 11 January, and I have recorded that you checked it and you had its receipt.");
  });

  /* 20-day run, D-055: "receipt number 4471" was read as having had the receipt and then kept nowhere. The number goes with the payment. */
  it('keeps the receipt number Tomas gave with the payment, and says so', async () => {
    const w = aWorld({ finance: true, model: { decision: 'paid', which: 'sr-1', evidence: 'receipt', reference: '4471' } });
    const asked = read(await (w.service as any).doItForYou('org-k', 'p-tomas', 'tomas', 'u-tomas', 'approve_a_request', TOMAS_SAID));
    console.log(`WHAT TOMAS READS\n${asked}`);
    expect(asked).toBe("You are recording that Aisha's request to spend KES 15,000 for a test phone for the app was paid on Monday 11 January. Marking it paid also records it as checked by you. You are also recording that you have had its receipt. Its receipt or payment number is 4471. Is that right?");
    const done = read(await (w.service as any).resolveParked('org-k', 'p-tomas', 'tomas', w.proposals[0], 'Yes, that is right.', { userId: 'u-tomas' }));
    console.log(`WHAT TOMAS READS\n${done}`);
    expect(w.writes).toEqual(['verified', 'evidence receipt', 'paid 2027-01-11 with 4471']);
    expect(done).toBe("Aisha's request to spend KES 15,000 for a test phone for the app is marked paid on Monday 11 January, and I have recorded that you checked it and you had its receipt. I have kept its receipt or payment number, 4471, with it.");
  });

  /* 20-day run, D-14-06: "code it to NF-2026-114" was dropped; the reply named only paid, the receipt and the number. */
  it('keeps the budget line Tomas gave with the payment, says it back, and records it on his yes', async () => {
    const w = aWorld({ finance: true, model: { decision: 'paid', which: 'sr-1', evidence: 'receipt', reference: '4471', code: 'NF-2026-114' } });
    const asked = read(await (w.service as any).doItForYou('org-k', 'p-tomas', 'tomas', 'u-tomas', 'approve_a_request', `${TOMAS_SAID} Code it to NF-2026-114.`));
    expect(asked).toBe("You are recording that Aisha's request to spend KES 15,000 for a test phone for the app was paid on Monday 11 January. Marking it paid also records it as checked by you. You are also recording that you have had its receipt. It is paid from the budget line NF-2026-114. Its receipt or payment number is 4471. Is that right?");
    const done = read(await (w.service as any).resolveParked('org-k', 'p-tomas', 'tomas', w.proposals[0], 'Yes, that is right.', { userId: 'u-tomas' }));
    expect(w.writes).toEqual(['verified', 'evidence receipt', 'coded NF-2026-114', 'paid 2027-01-11 with 4471']);
    expect(done).toBe("Aisha's request to spend KES 15,000 for a test phone for the app is marked paid on Monday 11 January, and I have recorded that you checked it and you had its receipt and it is paid from the budget line NF-2026-114. I have kept its receipt or payment number, 4471, with it.");
  });

  it('tells somebody who does not look after finance that nothing waits for them to pay, and writes nothing', async () => {
    const w = aWorld({ finance: false, model: { decision: 'paid' } });
    const said = read(await (w.service as any).doItForYou('org-k', 'p-tomas', 'tomas', 'u-tomas', 'approve_a_request', TOMAS_SAID));
    expect(said).toBe(NOTHING_TO_PAY);
    expect(w.proposals).toHaveLength(0);
    expect(w.writes).toEqual([]);
  });

  it('the one reading is told a payment asked to be recorded is a request, not news to pass on', () => {
    expect(WHAT_A_MESSAGE_IS_PROMPT).toContain('an approved request to spend that they, looking after finance, want marked paid');
    expect(WHAT_A_MESSAGE_IS_PROMPT).toContain('A payment they ask Groundwork to record on a request is request, not this.');
    expect(READ_THE_REQUEST_PROMPT).toContain('"paid" when they say a request in the list has been paid for or bought');
    expect(READ_THE_REQUEST_PROMPT).toContain('reference: the receipt, invoice or transfer number they give for a payment, exactly as they wrote it');
  });
});
