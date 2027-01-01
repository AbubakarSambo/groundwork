/**
 * A REPORT IS WRITTEN FROM WHAT ASK READS (channels month, run 9, R9-30), AS AMANI, AND AS SOMEBODY WHO MAY NOT READ IT.
 *
 * Tumaini runs no check-in yet. Through January, Halima emailed her billing updates and Faith her customer care figures to Groundwork, and both
 * were passed on to Amani, who runs Groundwork there. On WhatsApp Ask answered "What did our departments do last month?" from them. Then
 * "Can you put together a report on January for me to read over the weekend? Email is better for that." read "I have nothing to write this
 * report from yet", because the report read only check-ins and documents. It now reads the same rows through the same function as Ask.
 */
jest.mock('../assistant/a-quarter-or-a-year-by-asking', () => ({ theDeskInOneSentence: async () => null }));
import { ReportsOnRequestService } from './reports-on-request.service';
import { theSourcesThisReaderMayUse } from './the-sources-this-reader-may-use';

const ORG = 'org-t';
const ASKED = 'Can you put together a report on January for me to read over the weekend? Email is better for that.';
const JANUARY = { said: 'January 2027', from: new Date('2027-01-01T00:00:00Z'), to: new Date('2027-01-31T00:00:00Z') };

function tumaini() {
  const users: any[] = [
    { id: 'u-amani', role: 'ADMIN', email: 'amani@tumaini.test', firstName: 'Amani', phoneNumber: '+254711200001' },
    { id: 'u-halima', role: 'MEMBER', email: 'halima@tumaini.test', firstName: 'Halima' },
  ];
  const memberships: Record<string, string> = { 'u-amani': 'ADMIN', 'u-halima': 'MEMBER' };
  const people: any[] = [
    { id: 'p-amani', organizationId: ORG, linkedUserId: 'u-amani', externalId: 'amani', displayName: 'Amani Otieno', email: 'amani@tumaini.test', phone: '+254711200001', department: null },
    { id: 'p-halima', organizationId: ORG, linkedUserId: 'u-halima', externalId: 'halima', displayName: 'Halima Said', email: 'halima@tumaini.test', phone: '+254711200002', department: null, managerExternalId: 'amani' },
    { id: 'p-faith', organizationId: ORG, linkedUserId: null, externalId: 'faith', displayName: 'Faith Wanjiku', email: 'faith@tumaini.test', phone: null, department: null, managerExternalId: 'amani' },
  ];
  const forwards: any[] = [
    { organizationId: ORG, personId: 'p-halima', fromAddress: 'halima@tumaini.test', toAddress: 'assistant+ce-tumaini@myground.work', status: 'NO_CHECK_IN', groundId: null, subject: 'Billing update', body: 'December bills went out for 12,400 accounts. Aged debtors list attached.', attachments: [{ fileName: 'aged-debtors-jan.csv' }], receivedAt: new Date('2027-01-25T07:00:00Z') },
    { organizationId: ORG, personId: 'p-faith', fromAddress: 'faith@tumaini.test', toAddress: 'assistant+ce-tumaini@myground.work', status: 'NO_CHECK_IN', groundId: null, subject: 'Customer care', body: 'We closed 14 complaints this week.', attachments: [], receivedAt: new Date('2027-01-15T09:00:00Z') },
    { organizationId: ORG, personId: 'p-halima', fromAddress: '+254711200002', toAddress: 'whatsapp', status: 'NO_CHECK_IN', groundId: null, subject: 'A message from Halima Said', body: 'February collections at 6.1m so far.', attachments: [], receivedAt: new Date('2027-02-08T07:00:00Z') },
    { organizationId: ORG, personId: 'p-faith', fromAddress: 'faith@tumaini.test', toAddress: 'assistant+ce-tumaini@myground.work', status: 'NO_CHECK_IN', groundId: null, subject: 'Customer care', body: 'We closed 9 complaints in the last week of December.', attachments: [], receivedAt: new Date('2026-12-30T09:00:00Z') },
    /* Held by a check-in: the check-in's own report carries it, so it is not read twice. */
    { organizationId: ORG, personId: 'p-halima', fromAddress: 'halima@tumaini.test', toAddress: 'assistant+ce-tumaini@myground.work', status: 'KEPT', groundId: 'g-other', subject: 'Kept', body: 'Kept in a check-in.', attachments: [], receivedAt: new Date('2027-01-20T07:00:00Z') },
  ];
  const requests: any[] = [];
  const proposals: any[] = [];
  let n = 0;
  const inRange = (d: Date, r: any) => (!r?.gte || d >= r.gte) && (!r?.lte || d <= r.lte);
  const prisma: any = {
    user: { findUnique: async ({ where }: any) => users.find((u) => u.id === where.id) ?? null, findMany: async () => [] },
    organizationMembership: { findUnique: async ({ where }: any) => (where.userId_organizationId.organizationId === ORG && memberships[where.userId_organizationId.userId] ? { role: memberships[where.userId_organizationId.userId] } : null) },
    organization: { findUnique: async () => ({ id: ORG, slug: 'ce-tumaini', name: 'Tumaini Water Services', timeZone: 'Africa/Nairobi' }) },
    person: {
      findFirst: async ({ where }: any) => people.find((p) => p.organizationId === where.organizationId && (where.linkedUserId ? p.linkedUserId === where.linkedUserId : where.id ? p.id === where.id : where.externalId ? p.externalId === where.externalId : false)) ?? null,
      findMany: async ({ where }: any) => people.filter((p) => p.organizationId === where.organizationId),
    },
    ground: { findMany: async () => [], findUnique: async () => null },
    groundContextItem: { findMany: async () => [] },
    groundDocument: { findMany: async () => [] },
    inboundForward: {
      findMany: async ({ where }: any) => forwards
        .filter((f) => f.organizationId === where.organizationId && (where.groundId !== null || f.groundId === null) && (!where.status?.in || where.status.in.includes(f.status)) && inRange(f.receivedAt, where.receivedAt))
        .filter((f) => !where.OR || where.OR.some((o: any) => (o.personId && f.personId === o.personId) || (o.fromAddress?.in && o.fromAddress.in.includes(f.fromAddress))))
        .sort((a, b) => b.receivedAt.getTime() - a.receivedAt.getTime()),
      findFirst: async () => null,
    },
    reportOnRequest: {
      findFirst: async ({ where }: any) => requests.filter((r) => r.userId === where.userId && (!where.status?.in || where.status.in.includes(r.status))).slice(-1)[0] ?? null,
      findUnique: async ({ where }: any) => requests.find((r) => r.id === where.id) ?? null,
      findMany: async ({ where }: any) => requests.filter((r) => r.userId === where.userId && (typeof where.status === 'string' ? r.status === where.status : !where.status?.in || where.status.in.includes(r.status))),
      create: async ({ data }: any) => { const r = { id: `req-${++n}`, createdAt: new Date(), updatedAt: new Date(), ...data }; requests.push(r); return r; },
      update: async ({ where, data }: any) => Object.assign(requests.find((r) => r.id === where.id), data),
    },
    reportMaterial: { findMany: async () => [] },
    assistantProposal: {
      findFirst: async () => null, findMany: async () => [],
      create: async ({ data }: any) => { proposals.push(data); return data; }, update: async ({ data }: any) => data,
    },
  };
  return { prisma, requests };
}

/* A stand-in for the model: the reading of his words gives the period, and the outline names what people sent (changed 31 December: with no
   outline from the model, one was once made from every source he may read). */
const engine = {
  extract: async (_s: string, _h: any[], schema: any) => (schema.name === 'what_they_mean_about_the_report' ? { means: 'ready', formats: [], period: { said: 'January 2027', from: '2027-01-01', to: '2027-01-31' } }
    : schema.name === 'the_outline' ? { sections: [{ heading: 'What people sent you outside the check-ins', sourceIds: [..._h[0].content.matchAll(/^- (D\d+):/gm)].map((m) => m[1]) }] } : null),
};

describe('a report on request reads what Ask reads (R9-30)', () => {
  it('Amani, an admin with no check-in running, asks for a January report on WhatsApp and is sent an outline made from what his people sent', async () => {
    const { prisma, requests } = tumaini();
    const svc = new ReportsOnRequestService(prisma, {} as any, engine as any, { getActive: async () => null } as any, null as any, { sendTheYearEndFiles: async () => 'sent' } as any);
    const said = (await svc.start({ organizationId: ORG, userId: 'u-amani', message: ASKED, channel: 'whatsapp', replyTo: { phone: '+254711200001' } }))!.said;
    console.log(`AMANI ASKS FOR A JANUARY REPORT, AND READS\n${said}`);
    expect(said).not.toContain('I have nothing to write this report from yet');
    expect(said).toBe([
      'Here is a first outline to check. It has one section.',
      '1. What people sent you outside the check-ins.',
      'Tell me what to change, for example to drop a section, add one or add an email. If it looks right, say so and I will write the report.',
      'Forward me the emails or upload the documents you want included. You can send documents to me here, or forward emails to assistant+ce-tumaini@myground.work.',
    ].join('\n\n'));
    expect(requests[0].periodSaid).toBe('January 2027');
    /* What each section is written from stays on the request, not recited to him (R11-27). */
    expect(requests[0].outline.sections[0].sourceIds).toEqual(['message:from:Halima Said', 'message:from:Faith Wanjiku']);
  });

  /* What was sent after January began may be about January ("December bills went out", sent in January, is about December), so February's
     message reaches the writer too, told the period; what was sent before January began does not (the 19 December demo recording, 18 December 2026:
     this used to leave out everything sent after the period, so a quarter's letters sent in the next month were never read). */
  it('what each sender sent once the period began reaches the writer whole, named, and nothing from before it or from a check-in', async () => {
    const { prisma } = tumaini();
    const sources = await theSourcesThisReaderMayUse(prisma, null, { userId: 'u-amani', organizationId: ORG, role: 'ADMIN', email: 'amani@tumaini.test' }, { requestId: null, channel: 'whatsapp', period: JANUARY });
    const messages = sources.filter((s) => s.kind === 'message');
    expect(messages.map((s) => s.label)).toEqual(['what Halima Said sent you outside the check-ins', 'what Faith Wanjiku sent you outside the check-ins']);
    expect(messages[0].text).toBe('On Monday 25 January 2027, Halima Said sent an email with the subject "Billing update", with the file aged-debtors-jan.csv. It said, "December bills went out for 12,400 accounts. Aged debtors list attached."\nOn Monday 8 February 2027, Halima Said sent a WhatsApp message. It said, "February collections at 6.1m so far."');
    expect(messages[1].text).toBe('On Friday 15 January 2027, Faith Wanjiku sent an email with the subject "Customer care". It said, "We closed 14 complaints this week."');
    const all = sources.map((s) => s.text).join('\n');
    expect(all).not.toContain('9 complaints in the last week of December');
    expect(all).not.toContain('Kept in a check-in');
  });

  it('Halima, who is not an admin, reads only what she sent herself, never what anybody else sent', async () => {
    const { prisma } = tumaini();
    const sources = await theSourcesThisReaderMayUse(prisma, null, { userId: 'u-halima', organizationId: ORG, role: 'MEMBER', email: 'halima@tumaini.test' }, { requestId: null, channel: 'whatsapp', period: JANUARY });
    expect(sources.map((s) => s.label)).toEqual(['what you sent outside the check-ins']);
    const hers = sources[0].text;
    expect(hers).toContain('December bills went out for 12,400 accounts.');
    expect(hers).not.toContain('complaints');
  });
});
