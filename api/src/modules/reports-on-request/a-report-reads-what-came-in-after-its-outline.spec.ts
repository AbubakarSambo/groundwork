/**
 * A REPORT READS WHAT CAME IN AFTER ITS OUTLINE WAS MADE (the 21 December demo run, F3.7).
 *
 * Every report Hajiya Fatima asked for was outlined before Comfort's stock list existed. The report was written from the sources its outline
 * named, so none of them said a word about stock, though the list was there when each was written. Now the outline keeps which sources there
 * were when it was made, and a source there at writing time that was not there then gets a section where the outline step says it belongs
 * (changed 31 December: code added every one, so a client's report on one study held the government relations office). A
 * source that was there and that the outline left out stays out. Shown here with Amani's January report in Tumaini (the fixture of
 * a-report-is-written-from-what-ask-reads.spec.ts), and the stock list switched on between the outline and his yes.
 */
jest.mock('../assistant/a-quarter-or-a-year-by-asking', () => ({ theDeskInOneSentence: async () => null }));
import { ReportsOnRequestService } from './reports-on-request.service';
import { StockService } from '../suites/the-stock.service';
import { whatCameSinceTheOutline, whatTheOutlineSaw, type ASection, type ASource } from './the-report-on-request';

const ORG = 'org-t';
const ASKED = 'Can you put together a report on January for me to read over the weekend? Email is better for that.';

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
  const stock: { suite: any; items: any[] } = { suite: null, items: [] };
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
    /* The office stock list, off until Comfort's list arrives after the outline. */
    organizationSuite: { findUnique: async () => stock.suite },
    stockItem: { findMany: async () => stock.items },
    stockMove: { findMany: async () => [] },
    assistantProposal: {
      findFirst: async () => null, findMany: async () => [],
      create: async ({ data }: any) => { proposals.push(data); return data; }, update: async ({ data }: any) => data,
    },
  };
  return { prisma, requests, stock };
}

/** The outline step, asked about what came in since: by default the stock belongs to a report on everything. */
let belongs = [{ heading: 'The office stock list', sourceIds: ['C1'] }];
const askedSince: string[] = [];
const engine = {
  extract: async (_s: string, _h: any[], schema: any) => (schema.name === 'the_outline' && /came in or changed since they approved/.test(_h[0].content) ? (askedSince.push(_h[0].content), { sections: belongs })
    : schema.name === 'the_outline' ? { sections: [['What people sent you outside the check-ins', 'D'], ['The office stock list', 'C']].map(([heading, k]) => ({ heading, sourceIds: [..._h[0].content.matchAll(new RegExp(`^- (${k}\\d+):`, 'gm'))].map((m: any) => m[1]) })).filter((x) => x.sourceIds.length) }
    : schema.name === 'what_they_mean_about_the_report' ? { means: 'ready', formats: [], period: { said: 'January 2027', from: '2027-01-01', to: '2027-01-31' } } : null),
};

/** Amani's outline, made before the stock list was switched on; then the list, and his yes. What the writer is handed is returned. */
async function writtenAfterTheStockListCame(change: (outline: any) => void = () => undefined, onButEmpty = false) {
  const { prisma, requests, stock } = tumaini();
  if (onButEmpty) stock.suite = { isOn: true, answers: { keeper: 'u-halima' } };
  const svc: any = new ReportsOnRequestService(prisma, {} as any, engine as any, { getActive: async () => null } as any, null as any, { sendTheYearEndFiles: async () => 'sent' } as any);
  await svc.start({ organizationId: ORG, userId: 'u-amani', message: ASKED, channel: 'whatsapp', replyTo: { phone: '+254711200001' } });
  const row = requests[0];
  expect(row.outline.seen.map((x: string) => x.split('#')[0])).toEqual(['message:from:Halima Said', 'message:from:Faith Wanjiku', ...(onButEmpty ? ['stock'] : [])]);
  change(row.outline);
  stock.suite = { isOn: true, answers: { keeper: 'u-halima' } };
  stock.items = [{ id: 's-1', name: 'Printer paper (A4)', count: 17, unit: 'boxes', place: 'Store room', lowAt: null, details: {} }];
  const handed: { kept: any; chosen: ASource[] }[] = [];
  svc.writeItNow = jest.fn(async (_open: any, kept: any, chosen: ASource[]) => { handed.push({ kept, chosen }); return null; });
  await svc.write(row, row.outline, 'whatsapp');
  await svc.whenWritten(row.id);
  return handed[0];
}

describe('a report reads what came in after its outline was made (F3.7)', () => {
  it('the stock list, switched on after Amani\'s outline, is a section of the report he is written', async () => {
    const { kept, chosen } = await writtenAfterTheStockListCame();
    console.log(`THE SECTIONS AMANI'S REPORT IS WRITTEN FROM\n${kept.sections.map((s: ASection) => s.heading).join('\n')}\n\nTHE STOCK LIST AS THE WRITER READS IT\n${chosen.find((s) => s.kind === 'stock')?.text}`);
    expect(kept.sections.map((s: ASection) => s.heading)).toEqual(['What people sent you outside the check-ins', 'The office stock list']);
    expect(chosen.map((s) => s.id)).toEqual(['message:from:Halima Said', 'message:from:Faith Wanjiku', 'stock']);
    expect(chosen.find((s) => s.kind === 'stock')!.text).toContain('The store room has 17 boxes of printer paper (A4).');
  });

  /* As in the run: the list was switched on, with nothing on it, when Hajiya Fatima's outlines were made, and the outline left it out. */
  it('a stock list that was empty when the outline left it out, and has counts now, is read', async () => {
    const { kept, chosen } = await writtenAfterTheStockListCame((o) => { o.sections = o.sections.map((x: ASection) => ({ ...x, sourceIds: x.sourceIds.filter((id) => id !== 'stock') })).filter((x: ASection) => x.sourceIds.length); }, true);
    expect(kept.sections.map((s: ASection) => s.heading)).toEqual(['What people sent you outside the check-ins', 'The office stock list']);
    expect(chosen.find((s) => s.kind === 'stock')!.text).toContain('The store room has 17 boxes of printer paper (A4)');
  });

  it('a source that was there when the outline was made, and that it left out, stays out', async () => {
    const { kept, chosen } = await writtenAfterTheStockListCame((o) => { o.sections = [{ heading: 'What Halima sent', sourceIds: ['message:from:Halima Said'] }]; });
    expect(kept.sections.map((s: ASection) => s.heading)).toEqual(['What Halima sent', 'The office stock list']);
    expect(chosen.map((s) => s.id)).toEqual(['message:from:Halima Said', 'stock']);
  });

  it('an outline kept before it recorded what it saw is written as it was', () => {
    const outline: ASection[] = [{ heading: 'One', sourceIds: ['a'] }];
    const now = [{ id: 'a', kind: 'message', name: 'a', label: 'a', text: 'a' }, { id: 'stock', kind: 'stock', name: 'the office stock list', label: 'the office stock list', text: 'x' }] as ASource[];
    expect(whatCameSinceTheOutline(outline, undefined, now)).toEqual([]);
    expect(whatCameSinceTheOutline(outline, now.map(whatTheOutlineSaw), now)).toEqual([]);
    expect(whatCameSinceTheOutline(outline, ['a', 'stock'], now).map((s) => s.id)).toEqual(['stock']);
  });

  /* 31 December: Adam's client report on one study was given the government relations check-in, which somebody had answered since its outline. */
  it('what came in since that has nothing to do with what they asked for never reaches the writer', async () => {
    const before = belongs; belongs = []; askedSince.length = 0;
    try {
      const { kept, chosen } = await writtenAfterTheStockListCame((o) => { o.sections = [{ heading: 'Billing', sourceIds: ['message:from:Halima Said'] }]; });
      expect(kept.sections.map((s: ASection) => s.heading)).toEqual(['Billing']);
      expect(chosen.map((s) => s.id)).toEqual(['message:from:Halima Said']);
      /* It is asked with the outline approved and only what came in. */
      expect(askedSince[0]).toContain('1. Billing\nWhat came in or changed since they approved the outline:\n- C1: the office stock list.');
      expect(askedSince[0]).not.toContain('- D1');
    } finally { belongs = before; }
  });

  /*
   * THE SECTIONS READ THE RECORD AS IT STANDS WHEN THEY ARE WRITTEN (the 21 December demo run, F4.E6). Hajiya Fatima said yes at 07:25; the reading
   * across her sources took seven minutes, Comfort filled the stock list at 07:32, and the report still said twice that the list had no item counts.
   * Here the list is switched on and empty at Amani's yes, and filled while the writer reads across the sources: the stock section is written
   * from the counts.
   */
  it('a stock list filled while the report is being written is written with its counts', async () => {
    const { prisma, requests, stock } = tumaini();
    stock.suite = { isOn: true, answers: { keeper: 'u-halima' } };
    const asked: Record<string, string[]> = {};
    const writing = {
      extract: async (_s: string, h: any[], schema: any) => {
        (asked[schema.name] ??= []).push(String(h?.[0]?.content ?? ''));
        if (schema.name === 'read_across') stock.items = [{ id: 's-1', name: 'Printer paper (A4)', count: 17, unit: 'boxes', place: 'Store room', lowAt: null, details: {} }];
        return engine.extract(_s, h, schema);
      },
    };
    const svc: any = new ReportsOnRequestService(prisma, {} as any, writing as any, { getActive: async () => null } as any, null as any, { sendTheYearEndFiles: async () => 'sent' } as any);
    await svc.start({ organizationId: ORG, userId: 'u-amani', message: ASKED, channel: 'whatsapp', replyTo: { phone: '+254711200001' } });
    const row = requests[0];
    const chosen: ASource[] = (await svc.sources(ORG, 'u-amani', row.id, 'whatsapp', null)).filter((x: ASource) => row.outline.sections.some((s: ASection) => s.sourceIds.includes(x.id)));
    expect(chosen.find((x) => x.kind === 'stock')?.text ?? '').not.toContain('17 boxes');
    await svc.writeItNow(row, row.outline, chosen, 'whatsapp').catch(() => null);
    const stockSection = (asked.a_section_from_the_readings ?? []).find((a) => a.includes('The section you write: The office stock list')) ?? '';
    console.log(`THE STOCK SECTION IS ASKED WITH\n${stockSection.slice(0, 1500)}`);
    expect(stockSection).toContain('The store room has 17 boxes of printer paper (A4).');
  });

  /* Recording 10, F4.E6: Comfort's sheet was still being read when the sections were written, and the PDF said the counts were not ready. */
  it('a stock sheet being read while the report is written is waited for, and the section has its counts', async () => {
    const { prisma, requests, stock } = tumaini();
    stock.suite = { isOn: true, answers: { keeper: 'u-halima' } };
    const asked: Record<string, string[]> = {};
    const writing = {
      extract: async (_s: string, h: any[], schema: any) => {
        (asked[schema.name] ??= []).push(String(h?.[0]?.content ?? ''));
        if (schema.name === 'read_across') {
          const read = new StockService(prisma).aSheetIsBeingRead(ORG, 'u-halima');
          setTimeout(() => { stock.items = [{ id: 's-1', name: 'Printer paper (A4)', count: 17, unit: 'boxes', place: 'Store room', lowAt: null, details: {} }]; read(); }, 30);
        }
        return engine.extract(_s, h, schema);
      },
    };
    const svc: any = new ReportsOnRequestService(prisma, {} as any, writing as any, { getActive: async () => null } as any, null as any, { sendTheYearEndFiles: async () => 'sent' } as any);
    await svc.start({ organizationId: ORG, userId: 'u-amani', message: ASKED, channel: 'whatsapp', replyTo: { phone: '+254711200001' } });
    const row = requests[0];
    const chosen: ASource[] = (await svc.sources(ORG, 'u-amani', row.id, 'whatsapp', null)).filter((x: ASource) => row.outline.sections.some((s: ASection) => s.sourceIds.includes(x.id)));
    await svc.writeItNow(row, row.outline, chosen, 'whatsapp').catch(() => null);
    const stockSection = (asked.a_section_from_the_readings ?? []).find((a) => a.includes('The section you write: The office stock list')) ?? '';
    expect(stockSection).toContain('The store room has 17 boxes of printer paper (A4).');
    expect(stockSection).not.toContain('being read');
  });

  /* Recording 18, F4.E6: Comfort changed the paper while the sections were written, and the PDF said the count from before. */
  it('a count that changes while the sections are written is written again from the record, with the frame, before it is put together', async () => {
    const { prisma, requests, stock } = tumaini();
    stock.suite = { isOn: true, answers: { keeper: 'u-halima' } };
    stock.items = [{ id: 's-1', name: 'Printer paper (A4)', count: 12, unit: 'boxes', place: 'Store room', lowAt: null, details: {} }];
    const asked: Record<string, string[]> = {};
    const writing = {
      extract: async (_s: string, h: any[], schema: any) => {
        (asked[schema.name] ??= []).push(String(h?.[0]?.content ?? ''));
        if (schema.name === 'a_section_from_the_readings') stock.items = [{ id: 's-1', name: 'Printer paper (A4)', count: 17, unit: 'boxes', place: 'Store room', lowAt: null, details: {} }];
        return engine.extract(_s, h, schema);
      },
    };
    const svc: any = new ReportsOnRequestService(prisma, {} as any, writing as any, { getActive: async () => null } as any, null as any, { sendTheYearEndFiles: async () => 'sent' } as any);
    await svc.start({ organizationId: ORG, userId: 'u-amani', message: ASKED, channel: 'whatsapp', replyTo: { phone: '+254711200001' } });
    const row = requests[0];
    const chosen: ASource[] = (await svc.sources(ORG, 'u-amani', row.id, 'whatsapp', null)).filter((x: ASource) => row.outline.sections.some((s: ASection) => s.sourceIds.includes(x.id)));
    await svc.writeItNow(row, row.outline, chosen, 'whatsapp').catch(() => null);
    const stockAsks = (asked.a_section_from_the_readings ?? []).filter((a) => a.includes('The section you write: The office stock list'));
    expect(stockAsks).toHaveLength(2);
    expect(stockAsks[0]).toContain('12 boxes of printer paper (A4)');
    expect(stockAsks[1]).toContain('The store room has 17 boxes of printer paper (A4).');
    expect(asked.the_report_framed).toHaveLength(2);
    /* A section that reads none of what moved is not written again. */
    expect((asked.a_section_from_the_readings ?? []).length).toBe(row.outline.sections.length + 1);
  });
});
