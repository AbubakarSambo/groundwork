import { hearACarry, type TheCarryDoors } from './a-message-is-carried';
import { AssistantService } from './assistant.service';
import { whatTheRiskWriterReads } from '../board/the-risk-writer';
import { aModelWhoseCheckFindsNothing } from '../account/the-writers-check.stand-in';

/*
 * The model reading the documents, standing in. It writes the "paid without approval" line the run read, unless it was given Amani's own
 * go-ahead to Zawadi; then it says what he told her, as his go-ahead.
 */
const shownToAsk: string[] = [];
jest.mock('./a-question-is-answered-from-the-documents', () => {
  const real = jest.requireActual('./a-question-is-answered-from-the-documents');
  return {
    ...real,
    answerFromTheDocuments: async (_doors: any, a: { also: { fileName: string; content: string }[] }) => {
      const read = a.also.map((d) => `${d.fileName}\n${d.content}`).join('\n\n');
      shownToAsk.push(read);
      return /you told Zawadi Achieng: "Approve the 84,000 for the pickup\. Zawadi can pay it today\."/.test(read)
        ? 'On 26 January you gave Zawadi your go-ahead to pay the KES 84,000 pickup repair, and she paid it on 27 January with the Mwembe Motors receipt.'
        : 'Recording your decision on the KES 84,000.00 pickup repair paid without approval.';
    },
  };
});
jest.mock('../knowledge/the-desk', () => ({ ...jest.requireActual('../knowledge/the-desk'), answerFromTheDesk: async () => null }));

/**
 * A LEAD'S GO-AHEAD IN ASK IS ON THE RECORD WHEN THE PAYMENT IS MADE (channels month, run 12, R12-12).
 *
 * The whole order, as it happened in run 12. On 26 January Zawadi said in her check-in that the Mwembe Motors invoice of 84,000 for the
 * pickup needed approval before she paid. The same day Amani wrote in Ask "Approve the 84,000 for the pickup. Zawadi can pay it today."
 * On 27 January Zawadi paid and sent the receipt. On 7 February Amani asked "What do I need to deal with this week?" and read that he had
 * to record "your decision on the KES 84,000.00 pickup repair paid without approval". His go-ahead went to Zawadi by the carry's one road
 * (R12-9), and the risk writer read it there (R11-13), but Ask, which answered him, never read what he had sent: only his last eight turns.
 * Now Ask reads the messages he sent through Groundwork where the carry keeps them, the one store the risk writer and the reader of waits
 * read. No approval is recorded: money is approved only on a spending request. It is said as his go-ahead.
 */
const ORG = 'org-tumaini';
const RAISED = new Date('2027-01-26T05:30:00Z');
const GO_AHEAD_ON = new Date('2027-01-26T10:00:00Z');
const PAID = new Date('2027-01-27T08:10:00Z');
const HIS_GO_AHEAD = 'Approve the 84,000 for the pickup. Zawadi can pay it today.';
const QUESTION = 'What do I need to deal with this week?';

function tumaini() {
  const people: any[] = [
    { id: 'pe-amani', organizationId: ORG, externalId: 'amani', displayName: 'Amani Otieno', givenName: 'Amani', email: 'amani@tumaini.test', phone: '+254711200001', active: true, linkedUserId: 'u-amani' },
    { id: 'pe-zawadi', organizationId: ORG, externalId: 'zawadi', displayName: 'Zawadi Achieng', givenName: 'Zawadi', email: 'zawadi@tumaini.test', phone: '+254711200005', active: true, linkedUserId: 'u-zawadi', managerExternalId: 'amani' },
  ];
  const users: Record<string, any> = {
    'u-amani': { id: 'u-amani', firstName: 'Amani', lastName: 'Otieno', email: 'amani@tumaini.test', phoneNumber: '+254711200001' },
    'u-zawadi': { id: 'u-zawadi', firstName: 'Zawadi', lastName: 'Achieng', email: 'zawadi@tumaini.test', phoneNumber: '+254711200005' },
  };
  const participants = [
    { id: 'gp-amani', groundId: 'g-monday', userId: 'u-amani', email: 'amani@tumaini.test', nameGiven: null, leftAt: null, partyType: 'INITIATOR', managingOnly: true, createdAt: RAISED, user: users['u-amani'] },
    { id: 'gp-zawadi', groundId: 'g-monday', userId: 'u-zawadi', email: 'zawadi@tumaini.test', nameGiven: null, leftAt: null, partyType: 'PARTICIPANT', managingOnly: false, createdAt: RAISED, user: users['u-zawadi'] },
  ];
  const monday = {
    id: 'g-monday', organizationId: ORG, label: 'Monday check-in', initiatorId: 'u-amani', scenario: 'PULSE_CHECK', peersVisibleToEachOther: true, whoSeesTargets: 'EVERYONE',
    brief: 'What you did last week and where you need help.', whatACompleteAnswerHolds: null, initiator: users['u-amani'], participants,
  };
  /* What Zawadi said in her check-in: the invoice raised, then paid with the receipt. */
  const lines = [
    { id: 'e-1', participantId: 'gp-zawadi', text: 'The Mwembe Motors invoice for the pickup is 84,000. It needs approval before I pay.', type: 'BLOCKER', aboutParticipantId: null, standing: null, disputedAt: null, createdAt: RAISED, checkIn: null },
    { id: 'e-2', participantId: 'gp-zawadi', text: 'Paid Mwembe Motors 84,000 this morning. Receipt attached.', type: 'PROGRESS', aboutParticipantId: null, standing: null, disputedAt: null, createdAt: PAID, checkIn: null },
  ];
  const fits = (r: any, where: any): boolean => Object.entries(where ?? {}).every(([k, v]: [string, any]) => (v && typeof v === 'object' && 'in' in v ? v.in.includes(r[k]) : v && typeof v === 'object' ? true : r[k] === v));
  const jobs: any[] = [];
  const tables: any = {
    person: { findFirst: async ({ where }: any) => people.find((r) => fits(r, where)) ?? null, findMany: async ({ where }: any) => people.filter((r) => fits(r, where)) },
    user: { findUnique: async ({ where }: any) => users[where?.id] ?? null, findFirst: async () => null, findMany: async ({ where }: any = {}) => Object.values(users).filter((u) => !where?.id?.in || where.id.in.includes(u.id)) },
    organizationMembership: { findUnique: async ({ where }: any) => (where?.userId_organizationId?.userId === 'u-amani' ? { role: 'ADMIN' } : { role: 'MEMBER' }), findMany: async () => [] },
    organization: { findUnique: async () => ({ name: 'Tumaini Water Services', country: 'KE', timeZone: 'Africa/Nairobi' }), findMany: async () => [{ id: ORG }] },
    ground: { findMany: async () => [monday], findUnique: async () => monday, findFirst: async () => monday },
    groundParticipant: { findMany: async () => participants },
    workItem: { findMany: async () => [{ id: 'i-pickup', kind: 'field task', groundId: 'g-monday', name: 'Pickup repair at Mwembe Motors', stage: 'Done', dueAt: null, ownerParticipantId: 'gp-zawadi', sourceEntryId: 'e-1', fields: { Amount: '84,000' } }] },
    recordEntry: { findMany: async () => lines },
    assistantProposal: { findMany: async () => [], findFirst: async () => null, create: async ({ data }: any) => ({ id: 'pr-1', ...data }) },
    persistentJob: {
      findMany: async ({ where }: any) => jobs.filter((j) => (!where.principalUserId || j.principalUserId === where.principalUserId)
        && (!where.OR || where.OR.some((o: any) => (o.principalUserId ? j.principalUserId === o.principalUserId : j.details?.to?.userId === o.details?.equals))) && j.state === where.state
        && (!where.organizationId || j.organizationId === where.organizationId) && (!where.kind?.startsWith || String(j.kind).startsWith(where.kind.startsWith))),
      create: async ({ data }: any) => { const row = { id: `job-${jobs.length + 1}`, createdAt: GO_AHEAD_ON, ...data }; jobs.push(row); return row; },
      update: async ({ where, data }: any) => Object.assign(jobs.find((j) => j.id === where.id), data),
    },
    platformSetting: { findUnique: async () => null, create: async ({ data }: any) => data },
  };
  const prisma: any = new Proxy(tables, { get: (t, m: string) => t[m] ?? new Proxy({}, { get: (_x, method: string) => async () => (/^findMany|groupBy/.test(method) ? [] : /count/.test(method) ? 0 : null) }) });
  return { prisma, jobs };
}

/** The carry's model, standing in: his go-ahead names Zawadi as the one to act on it, so it is for her, as he wrote it. */
function theCarry(prisma: any) {
  const sent: { to: string; text: string }[] = [];
  const doors: TheCarryDoors = {
    prisma, prompts: { getActive: async () => null },
    engine: aModelWhoseCheckFindsNothing({
      extract: async (_s: string, messages: any[], schema: any) => {
        /* The stand-in for the model's read of their reply to the say-back, the only read that sends it (fix round 29, D-12-R29-01). */ if (schema?.name === 'what_they_do') return { does: /Their message: no\b/i.test(String(messages?.[0]?.content)) ? 'no' : 'yes' };
        const content = String(messages?.[0]?.content ?? '');
        const who = /^(\d+)\. Zawadi Achieng/m.exec(content);
        return who ? { to: Number(who[1]), words: HIS_GO_AHEAD, lines: [], share: false, said: [] } : null;
      },
    }) as any,
    send: {
      prisma,
      whatsapp: { isEnabled: async () => true, hasSaidStop: async () => false, sendFor: async (_o: string, phone: string, text: string) => { sent.push({ to: phone, text }); return { sent: true }; } },
      email: { sendTheMessageByEmail: async () => 'sent' },
      frontendUrl: 'https://app.myground.work',
    } as any,
  };
  return { doors, sent };
}

function amanisAsk(prisma: any) {
  const svc: any = Object.create(AssistantService.prototype);
  Object.assign(svc, {
    prisma,
    logger: { warn: () => undefined, log: () => undefined },
    knowledge: { retrieve: async () => ({ cards: [] }) },
    board: { whoNeedsYouThisWeek: async () => ({ buckets: [] }), waitingAcrossTheOrg: async () => ({ waiting: [], waitedOn: [] }) },
    whatNeedsYou: { today: async () => ({ needs: [] }), forReader: async () => ({ needs: [] }) },
    onboarding: { statusFor: async () => ({ roleName: null }) },
    isAnAdminHere: async () => true,
    theBoardLeavesOut: async () => ({ leaveOut: new Set() }),
    waitingForYouToDecide: async () => [],
  });
  return svc;
}

describe('a lead\'s go-ahead in Ask is on the record when the payment is made (R12-12)', () => {
  it('Zawadi raises the invoice, Amani gives his go-ahead in Ask, she pays, and "what do I need to deal with" reads his go-ahead, never "paid without approval"', async () => {
    const t = tumaini();
    const { doors, sent } = theCarry(t.prisma);

    /* 26 January: his go-ahead, by the road Ask sends it on when nothing was filed to approve. */
    /* Changed 30 December 2026: said back first like every message, and sent on his yes. */
    const back = await hearACarry(doors, { organizationId: ORG, userId: 'u-amani', message: HIS_GO_AHEAD, now: GO_AHEAD_ON, oneOfSeveral: true });
    expect(back).toContain(`“${HIS_GO_AHEAD}” Shall I send it?`);
    expect(sent).toHaveLength(0);
    expect(await hearACarry(doors, { organizationId: ORG, userId: 'u-amani', message: 'Yes', now: GO_AHEAD_ON })).toMatch(/^I have sent Zawadi your message on WhatsApp/);
    expect(sent.map((s) => s.to)).toEqual(['+254711200005']);

    /* 27 January, after she paid: the risk writer reads it as his own word, in his reading only. */
    const reading = await whatTheRiskWriterReads({ prisma: t.prisma, anthropic: null } as any, 'g-monday', new Date('2027-01-27T10:00:00Z'));
    /* Changed 24 December 2026 (the 20-day rebuild on 3ec7c5025): the lead is named by her real id, never "[lead]", which the writer copied into its sentences' refs and the cut then dropped for every reader. */
    expect(reading!.content).toContain(`[gp-amani] Amani told [gp-zawadi] Zawadi: ${HIS_GO_AHEAD}`);
    expect(reading!.forTheTeam).not.toContain('Approve the 84,000');

    /* 7 February: what he needs to deal with. */
    const reply = await amanisAsk(t.prisma).whatNeedsYouAnswered(ORG, 'amani', 'u-amani', QUESTION);
    const read = reply.blocks.filter((b: any) => b.type === 'text').map((b: any) => b.body).join('\n');
    const given = shownToAsk.join('\n\n');
    console.log(`WHAT ASK IS GIVEN ABOUT WHAT HE SENT\n${given.split('\n\n').find((b) => b.startsWith('WHAT YOU TOLD PEOPLE')) ?? '(nothing)'}\n\nWHAT AMANI READS\n${read}`);
    expect(given).toContain('WHAT YOU TOLD PEOPLE THROUGH GROUNDWORK');
    expect(given).toContain(`On 26 January you told Zawadi Achieng: "${HIS_GO_AHEAD}"`);
    expect(read).not.toMatch(/without approval/);
    expect(read).toContain('you gave Zawadi your go-ahead');
  });

  /* Changed 25 December: what somebody told Amani through Groundwork is Amani's to read, and is read to them. What stays private is a message
     between two other people, which is what this now holds. */
  it('what somebody sent to somebody else is never read to Amani, and what they sent Amani is', async () => {
    const t = tumaini();
    t.jobs.push({ id: 'job-y', organizationId: ORG, kind: 'carry:1', state: 'done', principalUserId: 'u-zawadi', createdAt: PAID, details: { words: 'Please keep the logbook safe for me.', to: { userId: 'u-baraka' } } });
    t.jobs.push({ id: 'job-z', organizationId: ORG, kind: 'carry:1', state: 'done', principalUserId: 'u-zawadi', createdAt: PAID, details: { words: 'Paid it, receipt sent.', to: { userId: 'u-amani' } } });
    shownToAsk.length = 0;
    await amanisAsk(t.prisma).whatNeedsYouAnswered(ORG, 'amani', 'u-amani', QUESTION);
    expect(shownToAsk.join('\n')).not.toContain('Please keep the logbook safe for me.');
    expect(shownToAsk.join('\n')).toContain('Zawadi Achieng told you through Groundwork: "Paid it, receipt sent."');
  });
});
