import { AssistantService } from './assistant.service';
import { ANSWER_PROMPT } from '../executive-onboarding/her-answer';

/**
 * A YES TO A SAY-BACK, BOTH HALVES (20-day run, day 01, D-031; Hafsah, 14 December 2026).
 *
 * Where money is approved, declined or paid, only the fixed words act ("yes", "approve it", "go ahead" and close equivalents), never the
 * model: Wanjiru's "Yes, approve it." approves, with no model asked. Anything else to a money question gets the question once more in plainer
 * words and nothing is done; a second answer that is still neither lets it go. Sending a request to spend moves no money, since the approver
 * still decides, so its yes is read like every other say-back's (retest 4, D-125: Mercy's "Yeah send it to her." was asked again).
 * Every other say-back is read for what the person means, so "Yes, send it." to a question for a colleague still sends it.
 */
const SPEND_ASKED = 'You asked to spend KES 15,000 on a test phone for the app. There is no budget set for Product and engineering for January. This is over KES 10,000, so Wanjiru must approve it. Shall I still send it to Wanjiru to approve?';
const APPROVE_ASKED = "You are approving Aisha's request to spend KES 15,000 for a test phone for the app. Is that right?";

function aService(o: { parked: any; answer: 'yes' | 'no' | 'other' | null; spending: any }) {
  const proposals: any[] = [];
  const prisma: any = {
    person: {
      findFirst: jest.fn(async () => ({ id: 'p1', externalId: 'x-aisha', active: true, linkedUserId: 'u-aisha', email: 'aisha@kodilabs.test', phone: '+254711300013', displayName: 'Aisha Abdi' })),
      findMany: jest.fn(async () => []),
    },
    user: { findUnique: jest.fn(async () => ({ id: 'u-aisha', email: 'aisha@kodilabs.test', firstName: 'Aisha', phoneNumber: null })), findMany: jest.fn(async () => []) },
    organization: { findUnique: jest.fn(async () => ({ id: 'org-k', name: 'Kodi Labs', whatsappAddOnOn: false })) },
    organizationMembership: { findUnique: jest.fn(async () => ({ role: 'MEMBER' })) },
    ground: { findFirst: jest.fn(async () => null), findMany: jest.fn(async () => []) },
    groundParticipant: { findMany: jest.fn(async () => []) },
    groundDocument: { findMany: jest.fn(async () => []) },
    checkIn: { findFirst: jest.fn(async () => null) },
    assistantTurn: { count: jest.fn(async () => 0), createMany: jest.fn(async () => ({ count: 2 })), findMany: jest.fn(async () => []), findFirst: jest.fn(async () => null) },
    assistantProposal: {
      findFirst: jest.fn(async () => o.parked),
      findMany: jest.fn(async () => []),
      create: jest.fn(async ({ data }: any) => ({ id: 'pr-new', ...data })),
      update: jest.fn(async ({ data }: any) => { proposals.push(data); return data; }),
      updateMany: jest.fn(async () => ({ count: 1 })),
    },
    spendRequest: { findFirst: jest.fn(async () => null), findMany: jest.fn(async () => []) },
  };
  const asked: string[] = [];
  const engine: any = {
    respond: jest.fn(async () => { throw new Error('no free reply in these tests'); }),
    extract: jest.fn(async (prompt: string, messages: any[]) => {
      if (prompt === ANSWER_PROMPT) { asked.push(String(messages[0].content)); return o.answer ? { answer: o.answer } : null; }
      if (/who_it_is_for|Say who the message is for/.test(prompt)) return { for: 'the_check_in' };
      return null;
    }),
  };
  const none = { start: async () => { throw new Error('none'); } } as any;
  const service = new AssistantService(
    prisma, engine,
    { retrieve: jest.fn(async () => ({ cards: [], truncated: false })) } as any,
    { waitingAcrossTheOrg: async () => ({ waiting: [], waitedOn: [] }) } as any,
    { statusFor: async () => ({ roleName: null, gates: [], left: [] }) } as any,
    { pendingFor: async () => [], decide: async () => { throw new Error('none'); } } as any,
    none, { forPerson: async () => { throw new Error('none'); } } as any,
    { read: async () => ({ read: false, because: 'none' }) } as any,
    { sendRoundDigest: async () => { throw new Error('none'); } } as any,
    {} as any, undefined, undefined, undefined, undefined, o.spending,
  );
  return { service, prisma, asked, proposals };
}

const parked = (kind: string, payload: any, summary: string) => ({ id: 'pk', kind, state: 'PARKED', summary, payload, createdAt: new Date() });
const read = (r: any) => (r?.blocks ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.body).join('\n');

beforeAll(() => jest.useFakeTimers({ now: new Date('2027-01-11T09:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask', 'clearTimeout', 'clearInterval', 'clearImmediate', 'performance'] }));
afterAll(() => jest.useRealTimers());

describe('a yes that moves money is the fixed words, never the model', () => {
  it.each(['Yes, send it.', 'Yeah send it to her.'])('"%s" sends Aisha\'s request to spend, read like any say-back, and she reads that it was sent (D-125)', async (words) => {
    const ask = jest.fn(async () => ({ id: 'sr-1' }));
    const s = aService({
      parked: parked('spend_request', { amount: 15000, what: 'a test phone for the app', currency: 'KES' }, SPEND_ASKED),
      answer: 'yes',
      spending: { checkForChat: jest.fn(async () => ({ currency: 'KES', approverFirstName: 'Wanjiru' })), ask },
    });
    const said = read(await (s.service as any).resolveParked('org-k', 'p1', 'x-aisha', await s.prisma.assistantProposal.findFirst(), words, { userId: 'u-aisha' }));
    console.log(`WHAT AISHA READS\n${said}`);
    expect(ask).toHaveBeenCalledTimes(1);
    expect(said).toBe('I have sent your request to spend KES 15,000 on a test phone for the app to Wanjiru. It is not approved until they decide, and nothing is spent until then.');
  });

  it('"Yes, approve it." approves the request Wanjiru was asked about, with no model asked, through the suite\'s own check of who may decide', async () => {
    const decide = jest.fn(async () => ({}));
    const s = aService({
      parked: parked('request_decision', { request: { kind: 'spend', ref: 'sr-1', personUserId: 'u-aisha', firstName: 'Aisha', what: 'KES 15,000 for a test phone for the app', thing: "Aisha's request to spend KES 15,000 for a test phone for the app" }, outcome: 'approved' }, APPROVE_ASKED),
      answer: 'no',
      spending: { decide, nowWaitingFor: jest.fn(async () => null) },
    });
    const said = read(await (s.service as any).resolveParked('org-k', 'p1', 'x-wanjiru', await s.prisma.assistantProposal.findFirst(), 'Yes, approve it.', { userId: 'u-wanjiru' }));
    console.log(`WHAT WANJIRU READS\n${said}`);
    expect(s.asked).toHaveLength(0);
    expect(decide).toHaveBeenCalledWith(expect.objectContaining({ organizationId: 'org-k' }), 'sr-1', 'approved');
    expect(said).toBe("Aisha's request to spend KES 15,000 for a test phone for the app is approved now. I have let Aisha know.");
  });

  it.each(['yes', 'Yes.', 'Approve it', 'send it', 'Go ahead.', 'Yes, go ahead', 'Yes please', 'OK, approve it.', 'Please send it.', 'Mark it paid', 'Yes, mark it paid.', 'yes send it', 'Yes, that is right.', 'Yes, correct'])(
    '"%s" is a yes that moves money',
    async (words) => {
      const s = aService({ parked: parked('request_decision', { request: { kind: 'spend', ref: 'sr-1', thing: "Aisha's request to spend KES 15,000 for a test phone for the app" }, outcome: 'approved' }, APPROVE_ASKED), answer: 'no', spending: {} });
      expect(await (s.service as any).theirAnswerToWhatWasAsked(await s.prisma.assistantProposal.findFirst(), words)).toBe('accept');
      expect(s.asked).toHaveLength(0);
    },
  );

  /* Changed with D-097: the model is now asked whether these are a no, since a no moves nothing; a yes it reads is still not a yes that moves money. */
  it.each(['Yes, but make it 12,000.', 'Sounds good to me', 'I suppose so', 'Yes if Brian agrees', 'Sure, why not, send it to Brian instead', 'approve it for 10,000'])(
    '"%s" is not, even when the model reads it as a yes',
    async (words) => {
      const s = aService({ parked: parked('request_decision', { request: { kind: 'spend', ref: 'sr-1', thing: "Aisha's request to spend KES 15,000 for a test phone for the app" }, outcome: 'approved' }, APPROVE_ASKED), answer: 'yes', spending: {} });
      expect(await (s.service as any).theirAnswerToWhatWasAsked(await s.prisma.assistantProposal.findFirst(), words)).toBe('drop');
    },
  );

  it.each(['No, not yet.', 'Not now, maybe next week.', 'Hold off on that for now'])(
    '"%s" is read by the model as the no it is, and nothing is sent (D-097)',
    async (words) => {
      const s = aService({ parked: parked('request_decision', { request: { kind: 'spend', ref: 'sr-1', thing: "Aisha's request to spend KES 15,000 for a test phone for the app" }, outcome: 'approved' }, APPROVE_ASKED), answer: 'no', spending: {} });
      expect(await (s.service as any).theirAnswerToWhatWasAsked(await s.prisma.assistantProposal.findFirst(), words)).toBe('decline');
      expect(s.asked).toHaveLength(1);
    },
  );

  it('anything else is asked once more in plainer words and nothing is approved; a second answer that is still neither lets it go', async () => {
    const decide = jest.fn(async () => ({}));
    const row = parked('request_decision', { request: { kind: 'spend', ref: 'sr-1', thing: "Aisha's request to spend KES 15,000 for a test phone for the app" }, outcome: 'approved' }, APPROVE_ASKED);
    const s = aService({ parked: row, answer: 'yes', spending: { decide } });
    const first = await (s.service as any).resolveParked('org-k', 'p1', 'x-wanjiru', row, 'Sounds good to me', { userId: 'u-wanjiru' });
    const said = read(first);
    console.log(`WHAT WANJIRU READS AFTER "Sounds good to me"\n${said}`);
    expect(said).toBe("I have not approved anything yet. Do you want me to approve Aisha's request to spend KES 15,000 for a test phone for the app? Please answer yes or no.");
    expect(first.blocks.some((b: any) => b.type === 'proposal' && b.proposalId === 'pk')).toBe(true);
    expect(decide).not.toHaveBeenCalled();
    /* The model was asked only whether it is a no (D-097); its yes moved nothing. */
    expect(s.asked).toHaveLength(1);
    expect(s.proposals[0]).toEqual(expect.objectContaining({ summary: said, payload: expect.objectContaining({ askedAgain: true }) }));
    const again = { ...row, summary: said, payload: { ...row.payload, askedAgain: true } };
    jest.spyOn(s.service as any, 'answer').mockResolvedValue({ lane: 'x', composedBy: 'rules', blocks: [] });
    await (s.service as any).resolveParked('org-k', 'p1', 'x-wanjiru', again, 'Sounds good to me', { userId: 'u-wanjiru' });
    expect(s.proposals[1]).toEqual(expect.objectContaining({ state: 'DROPPED' }));
    expect(decide).not.toHaveBeenCalled();
  });

  it('Wanjiru, Tomas and a decline each read a plainer question for their own step', async () => {
    const thing = "Aisha's request to spend KES 15,000 for a test phone for the app";
    const { theMoneyQuestionAgain } = await import('./a-yes-that-moves-money');
    expect(theMoneyQuestionAgain({ kind: 'request_decision', payload: { request: { kind: 'spend', thing }, outcome: 'approved' } }))
      .toBe(`I have not approved anything yet. Do you want me to approve ${thing}? Please answer yes or no.`);
    expect(theMoneyQuestionAgain({ kind: 'request_decision', payload: { request: { kind: 'spend', thing }, outcome: 'paid' } }))
      .toBe(`I have not marked anything paid yet. Do you want me to mark ${thing} as paid? Please answer yes or no.`);
    expect(theMoneyQuestionAgain({ kind: 'request_decision', payload: { request: { kind: 'spend', thing }, outcome: 'declined' } }))
      .toBe(`I have not declined anything yet. Do you want me to decline ${thing}? Please answer yes or no.`);
  });

  it('a no is a no, and nothing is sent', async () => {
    const s = aService({ parked: parked('request_decision', { request: { kind: 'spend', ref: 'sr-1', thing: "Aisha's request to spend KES 15,000 for a test phone for the app" }, outcome: 'approved' }, APPROVE_ASKED), answer: 'yes', spending: {} });
    expect(await (s.service as any).theirAnswerToWhatWasAsked(await s.prisma.assistantProposal.findFirst(), 'No')).toBe('decline');
  });
});

describe('every other say-back is read for what the person means', () => {
  const QUESTION_ASKED = 'You want to ask Aisha: "Which shop is the phone from?" Shall I send it to her?';
  const question = () => parked('request_question', { request: { kind: 'spend', ref: 'sr-1', personUserId: 'u-aisha', firstName: 'Aisha', what: 'KES 15,000 for a test phone for the app' }, question: 'Which shop is the phone from?' }, QUESTION_ASKED);

  it('"Yes, send it." to a question for a colleague is read by the model against the very question, and sends it', async () => {
    const askAQuestion = jest.fn(async () => ({}));
    const s = aService({ parked: question(), answer: 'yes', spending: { askAQuestion } });
    const said = read(await (s.service as any).resolveParked('org-k', 'p1', 'x-wanjiru', await s.prisma.assistantProposal.findFirst(), 'Yes, send it.', { userId: 'u-wanjiru' }));
    console.log(`WHAT WANJIRU READS AFTER HER QUESTION\n${said}`);
    expect(s.asked[0]).toContain(QUESTION_ASKED);
    expect(askAQuestion).toHaveBeenCalledWith(expect.objectContaining({ organizationId: 'org-k' }), 'sr-1', 'Which shop is the phone from?');
    expect(said).toBe('I have sent your question to Aisha. The request is still waiting for you to decide.');
  });

  it('a yes with a change in it is not a yes', async () => {
    const s = aService({ parked: question(), answer: 'other', spending: {} });
    expect(await (s.service as any).theirAnswerToWhatWasAsked(await s.prisma.assistantProposal.findFirst(), 'Yes, but ask about the receipt too.')).toBe('drop');
  });

  it('with the model off, nothing is done on a guess', async () => {
    const s = aService({ parked: question(), answer: null, spending: {} });
    expect(await (s.service as any).theirAnswerToWhatWasAsked(await s.prisma.assistantProposal.findFirst(), 'Yes, send it.')).toBe('drop');
  });

  it('a bare yes still never asks the model', async () => {
    const s = aService({ parked: question(), answer: 'no', spending: {} });
    expect(await (s.service as any).theirAnswerToWhatWasAsked(await s.prisma.assistantProposal.findFirst(), 'Yes')).toBe('accept');
    expect(s.asked).toHaveLength(0);
  });
});
