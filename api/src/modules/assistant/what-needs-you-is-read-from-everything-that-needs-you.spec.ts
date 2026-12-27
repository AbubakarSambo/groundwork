import { AssistantService } from './assistant.service';
import { withNothing } from '../board/the-persons-record-bed';
import { route } from './the-router-is-deterministic';

/**
 * R9-25 (channels month, run 9). Amani, the lead and admin of Tumaini, asked on WhatsApp "What do I need to deal with this week?" and read
 * "Nothing is due. You have no open commitments or to-dos with a date, and nothing is waiting for you to decide." His Monday check-in was
 * waiting for his yes, Halima's courier expense and Zawadi's 84,000 pickup payment were waiting for him, and Juma's locked gate had been
 * passed on to him. The model placed the question on "what is due", and that lane answered from his commitments, to-dos and requests alone.
 * Now "what needs me", "what is waiting for me" and "what is due" are answered by the model from everything that could need him: his Today
 * page, which holds what his morning summary says under "Needs you today", the set-up waiting on him, and the messages passed on to him.
 */
const ORG = 'org-tumaini';
const AMANI = { id: 'pe-amani', externalId: 'amani', email: 'amani@tumaini.test', linkedUserId: 'u-amani' };
const QUESTION = 'What do I need to deal with this week?';
const THE_MORNING_SAYS = 'Zawadi Achieng is waiting on you for an approval of the 84,000 garage invoice for the field operations pickup.';
const said = (reply: any) => (reply.blocks ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.body).join('\n');

function amanisAssistant() {
  const prisma = withNothing({
    person: { findFirst: jest.fn(async () => AMANI), findMany: jest.fn(async () => []) },
    commitment: { findMany: jest.fn(async () => []) },
    todo: { findMany: jest.fn(async () => []) },
    user: { findUnique: jest.fn(async () => ({ email: AMANI.email })) },
    organizationMembership: { findUnique: jest.fn(async () => ({ role: 'ADMIN' })), findMany: jest.fn(async () => []) },
    ground: { findMany: jest.fn(async () => []) },
    assistantProposal: {
      findFirst: jest.fn(async () => null),
      findMany: jest.fn(async ({ where }: any = {}) => (where?.kind === 'check_in_setup' ? [{ id: 'su-1', kind: 'check_in_setup', state: 'PARKED', summary: 'Your Monday check-in is ready. Shall I start it?', payload: {} }] : [])),
    },
    inboundForward: {
      findMany: jest.fn(async () => [{ fromAddress: '+254711200003', subject: null, body: 'Gate at Mtwapa Estate locked again today. Can someone talk to the estate office?', receivedAt: new Date('2027-02-01T04:00:00Z') }]),
    },
  });
  const svc: any = Object.create(AssistantService.prototype);
  const today = jest.fn(async () => ({ needs: [{ title: THE_MORNING_SAYS, detail: null, organizationId: ORG }] }));
  const forReader = jest.fn(async () => ({ needs: [] }));
  Object.assign(svc, {
    prisma,
    logger: { warn: () => undefined, log: () => undefined },
    board: { whoNeedsYouThisWeek: async () => ({ buckets: [] }), waitingAcrossTheOrg: async () => ({ waiting: [], waitedOn: [] }) },
    whatNeedsYou: { today, forReader },
    onboarding: { statusFor: async () => ({ roleName: null }) },
    isAnAdminHere: async () => true,
    theBoardLeavesOut: async () => ({ leaveOut: new Set() }),
    waitingForYouToDecide: async () => [],
    compose: async (r: any) => r,
  });
  return { svc, today, forReader };
}

describe('what Amani needs to deal with is read from everything that needs him (R9-25)', () => {
  it('the question is answered by the model from the whole record, never "Nothing is due" from his commitments and to-dos', async () => {
    const { svc } = amanisAssistant();
    const asked: string[] = [];
    svc.aQuestionAnsweredFromTheDocuments = jest.fn(async (_org: string, _who: string, _u: string, _g: string | null, q: string) => {
      asked.push(q);
      return { lane: 'answer_from_documents', composedBy: 'model', blocks: [{ type: 'text', body: 'The model answered.' }] };
    });
    const reply = await svc.doItForYou(ORG, AMANI.id, AMANI.externalId, AMANI.linkedUserId, 'what_is_due', QUESTION);
    console.log(`AMANI ASKS "${QUESTION}" AND READS\n${said(reply)}`);
    expect(said(reply)).not.toMatch(/Nothing is due|nothing is waiting/i);
    expect(asked).toEqual([QUESTION]);
  });

  it('the model is given what his morning summary says needs him, the set-up waiting for his yes and the message passed on to him', async () => {
    const { svc, today, forReader } = amanisAssistant();
    const given = (await svc.whereYouStand(ORG, AMANI.externalId, AMANI.linkedUserId, QUESTION)).map((d: any) => `${d.fileName}\n${d.content}`).join('\n\n');
    console.log(`AMANI ASKS "${QUESTION}", AND THE MODEL IS GIVEN\n${given}`);
    expect(today).toHaveBeenCalled();
    expect(forReader).not.toHaveBeenCalled();
    expect(given).toContain('WHAT WAITS FOR YOU ON YOUR TODAY PAGE');
    expect(given).toContain(THE_MORNING_SAYS);
    expect(given).toContain('Your Monday check-in is ready. Shall I start it?');
    expect(given).toContain('Gate at Mtwapa Estate locked again today.');
    /* What is due is one block among them, saying only what it read: never that nothing waits for him. */
    expect(given).toContain('You have no open commitments or to-dos with a date, and no request is waiting for you to approve or decline.');
    expect(given).not.toMatch(/Nothing is due|nothing is waiting for you to decide/i);
  });

  it('"What is waiting?" asks about everything that waits, so it is read the same way, not as the requests to approve alone', () => {
    expect(route('What is waiting?').lane).toBe('what_is_due');
    expect(route("What's waiting for me?").lane).toBe('what_is_due');
    expect(route('What is waiting for me to approve?').lane).toBe('your_requests');
  });
});
