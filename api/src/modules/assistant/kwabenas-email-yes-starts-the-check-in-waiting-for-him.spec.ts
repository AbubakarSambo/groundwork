import { AssistantService } from './assistant.service';
import { byEmail } from './a-check-in-kept-in-the-app-is-not-read-on-whatsapp';

/**
 * D-244M, DAY 02 RETEST 4, AS KWABENA, BY EMAIL. He replied "Had a look. Fine by me, start it. K" to the mail asking him to lead D2U Client
 * billing. It was read as agreement, no lane answered it, and the model wrote "Great, it is already in place for the next check-in." while
 * the check-in stayed AWAITING_LEAD. His agreement now goes to the set-up, which reads the check-in waiting for him and the mail he replied
 * to, says the start back for his yes, and on "Yes, confirm it." starts it through confirmLead. The set-up model is a stand-in that confirms
 * only when it is handed the mail he replied to; what is checked is what he reads and that confirmLead runs.
 */
const LEAD_MAIL = 'Hi Kwabena, Efua set up D2U Client billing on Groundwork and named you to lead it. You decide when to begin. Nobody in it is invited until you confirm it, and then each of them is invited. You can also reply to this email to confirm it.';

function theBed() {
  const proposals: any[] = [];
  const confirmed: string[] = [];
  let status = 'AWAITING_LEAD';
  const prisma: any = {
    person: {
      findFirst: async () => ({ linkedUserId: 'u-kwabena', email: 'kwabena.boateng@mba-advisory.test', phone: '+233244500002', externalId: 'x-kwabena' }),
      findMany: async () => [],
    },
    ground: {
      /* Changed 20 December 2026: a check-in waits for the person it was set up for, read from its initiatorId, since an admin now reads every
         check-in in the organisation (the 19 December demo run, issue 5), so the row names Kwabena as the one who runs it, as the database does. */
      findMany: async () => [{
        id: 'g-billing', label: 'D2U Client billing', brief: 'Who billed what this week.', cadence: 'WEEKLY', cadenceAnchorDay: 3, status, initiatorId: 'u-kwabena',
        checkIns: [], participants: [{ id: 'p-k', userId: 'u-kwabena', email: 'kwabena.boateng@mba-advisory.test', nameGiven: null, user: { firstName: 'Kwabena', lastName: 'Boateng' } }, { id: 'p-e', userId: 'u-esi', email: 'esi@mba-advisory.test', nameGiven: 'Esi Owusu', user: null }],
      }],
    },
    organization: { findUnique: async () => ({ timeZone: 'Africa/Accra', whatsappAddOnOn: false }) },
    user: { findUnique: async () => null },
    assistantProposal: {
      findFirst: async ({ where }: any) => proposals.find((p) => (!where?.id || p.id === where.id) && (!where?.state || p.state === where.state)) ?? null,
      findMany: async () => [],
      create: async ({ data }: any) => { const row = { id: `pr${proposals.length + 1}`, state: 'PARKED', createdAt: new Date(), ...data }; proposals.push(row); return row; },
      update: async ({ where, data }: any) => Object.assign(proposals.find((p) => p.id === where.id) ?? {}, data),
    },
    assistantTurn: { findMany: async () => [] },
    organizationMembership: { findUnique: async () => ({ role: 'MEMBER' }), findMany: async () => [] },
  };
  const engine = {
    extract: async (_system: string, messages: any[], tool?: any) => {
      const content = String(messages?.[0]?.content ?? '');
      if (tool?.name && !/setup|set_up|check_in/i.test(String(tool.name))) return { does: 'yes', answer: 'yes', means: 'yes' };
      return content.includes('You can also reply to this email to confirm it')
        ? { reply: 'x', plainlyAsked: true, changes: [{ checkIn: 1, confirm: true }] }
        : { reply: 'Great, it is already in place for the next check-in.' };
    },
  };
  const service: any = Object.create(AssistantService.prototype);
  Object.assign(service, {
    prisma, engine, prompts: { getActive: async () => null }, logger: { log: () => undefined, warn: () => undefined, error: () => undefined },
    grounds: { confirmLead: async (id: string) => { confirmed.push(id); status = 'ACTIVE'; }, mayOpenHere: async () => ({ may: true }) },
  });
  return { service, proposals, confirmed };
}

describe('Kwabena’s email yes starts the check-in that waits for him (D-244M)', () => {
  /* Changed 20 December 2026: the start line says when the WhatsApp invitations go, and at night in Accra they wait for seven (D-138), so the
     test runs at ten in the morning, as the other set-up specs do, rather than at whatever time the suite happens to run. */
  beforeAll(() => jest.useFakeTimers({ now: new Date('2026-12-16T10:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask', 'clearTimeout', 'clearInterval', 'clearImmediate', 'performance'] }));
  afterAll(() => jest.useRealTimers());
  /* Changed for D-361M (retest 8): his plain start was asked "Shall I make this change?" a second time. His confirm is the yes he was asked
     for, so it starts the check-in at once, said from what confirmLead returned, and never as already in place. */
  it('"Had a look. Fine by me, start it. K" starts it at once, said from what was done, never as already in place', async () => {
    const { service, confirmed } = theBed();
    const reply = await byEmail(() => service.anAgreementAnswered('org-mb', 'person-k', 'x-kwabena', 'u-kwabena', 'Had a look. Fine by me, start it. K'), LEAD_MAIL);
    const reads = (reply as any).blocks.filter((b: any) => b.type === 'text').map((b: any) => b.body).join('\n');
    console.log(`WHAT KWABENA READS\n${reads}`);
    expect(reads).toBe('You have confirmed "D2U Client billing", so it has started and the people in it are sent their invitations now.');
    expect(reads).not.toMatch(/already in place|Shall I/);
    expect(confirmed).toEqual(['g-billing']);
  });

  it('with no check-in waiting for him, an agreement is met as before and nothing is started', async () => {
    const { service, confirmed } = theBed();
    service.prisma.ground.findMany = async () => [];
    const reply = await byEmail(() => service.anAgreementAnswered('org-mb', 'person-k', 'x-kwabena', 'u-kwabena', 'Fine.'), 'Some other mail.');
    expect((reply as any).lane).toBe('an_agreement');
    expect(confirmed).toEqual([]);
  });
});
