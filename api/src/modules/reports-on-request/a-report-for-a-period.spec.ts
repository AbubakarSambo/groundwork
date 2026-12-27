/**
 * A REPORT FOR THE PERIOD THEY ASKED FOR (Hafsah's list, gap A).
 *
 * "A report for January" used to read the latest report, every reference and every document, whatever their dates. The period is read from
 * their words by the same reading that gives the kinds of file, kept on the request row, and every source is held to it. Read as the lead
 * reads it: the words she is sent, and what the model is given to write from.
 */
jest.mock('../assistant/a-quarter-or-a-year-by-asking', () => ({
  theDeskInOneSentence: async () => 'the company’s priority is "Open the Kisumu depot".',
}));
jest.mock('../assistant/a-question-is-answered-from-the-documents', () => ({
  theDocumentsTheyMayOpen: async (_db: any, a: { groundId: string }) => [
    { id: 'd-ledger', groundId: 'g-stalls', fileName: 'the January cash book', content: 'Cash book for January 2026.', sentOn: new Date('2026-03-02T09:00:00Z') },
    { id: 'd-march', groundId: 'g-stalls', fileName: 'the March stock count', content: 'Stock count, March.', sentOn: new Date('2026-03-10T09:00:00Z') },
    { id: 'd-jan', groundId: 'g-stalls', fileName: 'the stall rota', content: 'Who opens each stall.', sentOn: new Date('2026-01-12T09:00:00Z') },
    { id: 'd-feb', groundId: 'g-stalls', fileName: 'the February cash book', content: 'Cash book for February 2026.', sentOn: new Date('2026-03-02T09:00:00Z') },
    { id: 'd-nov', groundId: 'g-stalls', fileName: 'the November price list', content: 'Prices from November.', sentOn: new Date('2025-11-20T09:00:00Z') },
  ].filter((d) => d.groundId === a.groundId),
}));
import { ReportsOnRequestService } from './reports-on-request.service';
import { theSourcesThisReaderMayUse } from './the-sources-this-reader-may-use';
import { aPeriodMadeSafe, theTitleWithItsPeriod, theAskWithItsPeriod, THE_OUTLINE_PROMPT } from './the-report-on-request';
import { FRAME_THE_REPORT_PROMPT } from './writing-the-report';

const ORG = 'org-1';

function aWorld() {
  const users = [{ id: 'u-wanjiru', role: 'LEAD', email: 'wanjiru@acme.test', firstName: 'Wanjiru', lastName: 'Kamau' }];
  const lead = { id: 'pa-w', userId: 'u-wanjiru', partyType: 'INITIATOR', createdAt: new Date('2025-12-01'), email: 'wanjiru@acme.test', nameGiven: null, organisationGiven: null, user: users[0] };
  const report = (sharedPicture: string, createdAt: string, builtAt: string) => ({ theOpening: null, sharedPicture, agreements: [], divergences: [], centralQuestion: '', releasedAt: new Date(builtAt), createdAt: new Date(createdAt), builtAt: new Date(builtAt), updatedAt: new Date(builtAt) });
  const grounds: any[] = [
    { id: 'g-stalls', organizationId: ORG, label: 'Market stalls, weekly', scenario: 'WORKPLAN', initiatorId: 'u-wanjiru', createdByUserId: 'u-wanjiru', overWhatsApp: true,
      participants: [lead], report: report('Stall takings rose every week in January.', '2025-12-15T09:00:00Z', '2026-02-02T09:00:00Z') },
    { id: 'g-depot', organizationId: ORG, label: 'Kisumu depot', scenario: 'WORKPLAN', initiatorId: 'u-wanjiru', createdByUserId: 'u-wanjiru', overWhatsApp: true,
      participants: [lead], report: report('The depot lease was signed in May.', '2026-04-20T09:00:00Z', '2026-05-30T09:00:00Z') },
  ];
  const contextItems: any[] = [
    { groundId: 'g-stalls', closedAt: null, audience: 'EVERYONE', kind: 'DECISION', text: 'Stalls opened at eight in December.', createdAt: new Date('2025-12-10T09:00:00Z') },
    { groundId: 'g-stalls', closedAt: null, audience: 'EVERYONE', kind: 'DECISION', text: 'Stalls open at seven from January.', createdAt: new Date('2026-01-05T09:00:00Z') },
    { groundId: 'g-stalls', closedAt: null, audience: 'EVERYONE', kind: 'DECISION', text: 'The Saturday stall closes in April.', createdAt: new Date('2026-03-20T09:00:00Z') },
  ];
  const documents = [{ id: 'd-ledger', holds: { ledger: { kind: 'cash book', from: '2026-01-01', to: '2026-01-31' } } }, { id: 'd-march', holds: null }, { id: 'd-jan', holds: null }, { id: 'd-feb', holds: { ledger: { kind: 'cash book', from: '2026-02-01', to: '2026-02-28' } } }, { id: 'd-nov', holds: null }];
  const requests: any[] = [];
  const where = (row: any, w: any): boolean => Object.entries(w ?? {}).every(([k, v]: [string, any]) => (v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date) ? ('in' in v ? v.in.includes(row[k]) : where(row[k], v)) : row[k] === v));
  const prisma: any = {
    user: { findUnique: async ({ where: w }: any) => users.find((u) => u.id === w.id) ?? null, findMany: async () => [] },
    organization: { findUnique: async () => ({ id: ORG, slug: 'acme' }) },
    person: { findFirst: async () => null, findMany: async () => [] },
    ground: {
      findMany: async ({ where: w }: any) => grounds.filter((g) => where(g, w)).map((g) => ({ ...g, participants: g.participants.map((p: any) => ({ userId: p.userId })) })),
      findUnique: async ({ where: w }: any) => grounds.find((g) => g.id === w.id) ?? null,
    },
    groundContextItem: { findMany: async ({ where: w }: any) => contextItems.filter((c) => where(c, w)) },
    groundDocument: { findMany: async ({ where: w }: any) => documents.filter((d) => w.id.in.includes(d.id)) },
    reportOnRequest: {
      findFirst: async ({ where: w }: any) => requests.filter((r) => where(r, w)).slice(-1)[0] ?? null,
      findUnique: async ({ where: w }: any) => requests.find((r) => r.id === w.id) ?? null,
      findMany: async ({ where: w }: any) => requests.filter((r) => where(r, w)),
      create: async ({ data }: any) => { const r = { id: `req-${requests.length + 1}`, createdAt: new Date(), updatedAt: new Date(), ...data }; requests.push(r); return r; },
      update: async ({ where: w, data }: any) => Object.assign(requests.find((r) => r.id === w.id), data),
    },
    reportMaterial: { findMany: async () => [] },
    assistantProposal: { findFirst: async () => null, findMany: async () => [], create: async ({ data }: any) => data, update: async ({ data }: any) => data },
  };
  return { prisma, requests };
}

/** A stand-in for Gemini: it names the period when the words name one, worked out from the day it is given, as the prompt asks. */
function aModel() {
  const sent: { schema: string; content: string }[] = [];
  const engine = {
    extract: async (_system: string, history: any[], schema: any) => {
      const content = String(history[0]?.content ?? '');
      sent.push({ schema: schema.name, content });
      const words = /<<<\n([\s\S]*?)\n>>>/.exec(content)?.[1] ?? content;
      if (schema.name === 'what_they_mean_about_the_report') {
        const year = /Today: (\d{4})/.exec(content)?.[1];
        const period = /january/i.test(words) ? { said: `January ${year}`, from: `${year}-01-01`, to: `${year}-01-31` } : undefined;
        return { means: /ready/i.test(words) ? 'ready' : 'other', formats: [], ...(period ? { period } : {}) };
      }
      if (schema.name === 'the_outline') return { sections: [{ heading: 'What happened', sourceIds: [...content.matchAll(/^- ([CD]\d+):/gm)].map((m) => m[1]) }] };
      return null;
    },
  };
  return { engine, sent };
}

const reader = { userId: 'u-wanjiru', organizationId: ORG, role: 'LEAD', email: 'wanjiru@acme.test' };
const JANUARY = aPeriodMadeSafe({ said: 'January 2026', from: '2026-01-01', to: '2026-01-31' });

describe('a report for the period they asked for', () => {
  const OLD = process.env;
  beforeEach(() => { process.env = { ...OLD, NODE_ENV: 'test', LOCAL_TEST_CLOCK_ALLOWED: 'true', LOCAL_TEST_CLOCK: '2026-06-10T09:00:00+01:00' }; });
  afterAll(() => { process.env = OLD; });

  it('keeps the period they named on the request, worked out from today, and says it back', async () => {
    const w = aWorld(); const m = aModel();
    const svc = new ReportsOnRequestService(w.prisma, undefined, m.engine as any, { getActive: async () => null } as any, null as any);
    const said = (await svc.start({ organizationId: ORG, userId: 'u-wanjiru', message: 'I need a report for January', channel: 'chat' }))!.said;
    expect(m.sent[0].content).toContain('Today: 2026-06-10');
    expect(w.requests[0]).toMatchObject({ periodSaid: 'January 2026', periodFrom: new Date('2026-01-01T00:00:00Z'), periodTo: new Date('2026-01-31T00:00:00Z') });
    expect(said).toContain('I can draw on the check-ins you can read, which are "Market stalls, weekly" and "Kisumu depot".');
    expect(said).toContain('The report will cover January 2026, from 1 January to 31 January 2026. I will use only what is dated in that time, and anything you add.');
    expect(said).toContain('To start, tell me who will read it, and I will suggest what it should cover.');
    /* The depot's check-in was built after January began, so what was said in it may be about January: it is a source, and the writer keeps to the period. */
    /* The outline is planned from what may be about January, and told the period. */
    await svc.hear({ organizationId: ORG, userId: 'u-wanjiru', message: 'ready', channel: 'chat' });
    const planned = m.sent.find((s) => s.schema === 'the_outline')!.content;
    expect(planned).toContain('The period the report covers: January 2026, from 1 January to 31 January 2026.');
    expect(planned).toContain('the January cash book');
    expect(planned).toContain('the stall rota');
    expect(planned).not.toContain('the February cash book');
    expect(planned).not.toContain('the November price list');
  });

  /*
   * the 19 December demo recording (18 December 2026): a report for October to December asked for in January read "I have nothing to write this report
   * from yet", because the letters about October were sent in on 4 January and every line about them was said that week. What was said or sent
   * after a period began may be about it, so it is a source; only what states its own span (a ledger's dates) is held to that span, and what was
   * said or sent before the period began is left out. This used to check that a document sent in March was left out of a January report, which
   * was the defect.
   */
  it('leaves out what was over before the period began, and keeps what may be about it', async () => {
    const w = aWorld();
    const sources = await theSourcesThisReaderMayUse(w.prisma, null, reader, { requestId: null, channel: 'chat', period: JANUARY });
    const all = sources.map((s) => `${s.label}: ${s.text}`).join('\n');
    expect(all).toContain('Stall takings rose every week in January.');
    expect(all).toContain('Stalls open at seven from January.');
    expect(all).toContain('The Saturday stall closes in April.');
    expect(all).toContain('The depot lease was signed in May.');
    expect(all).not.toContain('Stalls opened at eight in December.');
    /* A cash book counts by the period it covers: January's is in, February's is not, though both were sent in March. Any other document
       counts when it was sent once the period had begun. */
    expect(sources.map((s) => s.name)).toEqual(expect.arrayContaining(['the January cash book', 'the stall rota', 'the March stock count']));
    expect(sources.map((s) => s.name)).not.toContain('the February cash book');
    expect(sources.map((s) => s.name)).not.toContain('the November price list');
  });

  /*
   * The 20 December demo run (F5.E7): "Send me the report for October to December." went to the outline on the web and WhatsApp, and by email,
   * asked again beside the outline already sent, was read as "send it again" a report never written, and was answered "tell me who will read
   * it". Asking for a report itself, however it is read, gets the outline, on every door.
   */
  it('a report asked for again before any was written gets the outline by email, as on every other door', async () => {
    for (const channel of ['email', 'whatsapp', 'chat'] as const) {
      const w = aWorld(); const m = aModel();
      const read = m.engine.extract;
      m.engine.extract = async (system: string, history: any[], schema: any) => (schema.name === 'what_they_mean_about_the_report'
        ? { means: 'again', formats: [], period: { said: 'January 2026', from: '2026-01-01', to: '2026-01-31' } }
        : read(system, history, schema));
      const svc = new ReportsOnRequestService(w.prisma, undefined, m.engine as any, { getActive: async () => null } as any, null as any);
      const said = (await svc.start({ organizationId: ORG, userId: 'u-wanjiru', message: 'Send me the report for January.', channel }))!.said;
      expect(said).toMatch(/^Here is a first outline to check\. It has one section\./);
      expect(said).toContain('1. What happened.');
      expect(said).toContain('If it looks right, say so and I will write the report.');
      expect(said).not.toContain('tell me who will read it');
    }
  });

  it('with no period named, nothing changes', async () => {
    const w = aWorld(); const m = aModel();
    const svc = new ReportsOnRequestService(w.prisma, undefined, m.engine as any, { getActive: async () => null } as any, null as any);
    const said = (await svc.start({ organizationId: ORG, userId: 'u-wanjiru', message: 'I need a report on the stalls', channel: 'chat' }))!.said;
    expect(w.requests[0].periodFrom).toBeUndefined();
    expect(said).toContain('I can draw on the check-ins you can read, which are "Market stalls, weekly" and "Kisumu depot".');
    expect(said).toContain('To start, tell me who will read it and which period it covers, and I will suggest what it should cover.');
    const sources = await theSourcesThisReaderMayUse(w.prisma, null, reader, { requestId: null, channel: 'chat', period: null });
    expect(sources.map((s) => s.name)).toEqual(expect.arrayContaining(['the January cash book', 'the stall rota', 'the March stock count', 'Kisumu depot']));
    expect(sources.map((s) => s.text).join('\n')).toContain('The Saturday stall closes in April.');
  });

  it('the title names the period once, and a period that is not a real one is no period', () => {
    expect(theTitleWithItsPeriod('Market stalls report', JANUARY)).toBe('Market stalls report, January 2026');
    expect(theTitleWithItsPeriod('Market stalls, January 2026', JANUARY)).toBe('Market stalls, January 2026');
    expect(theTitleWithItsPeriod('Market stalls report', null)).toBe('Market stalls report');
    expect(aPeriodMadeSafe({ said: 'x', from: '2026-02-30', to: '2026-03-01' })).toBeNull();
    expect(aPeriodMadeSafe({ said: 'x', from: '2026-03-01', to: '2026-01-01' })).toBeNull();
  });

  /* The 21 December demo run, F4.E6: one report named "Halden Abuja (demo)", the next named nobody. The organisation's short name is put in by
     code, once, before the period; the model is told never to write it. */
  it('the title names the organisation by its short name, once, before the period', () => {
    expect(theTitleWithItsPeriod('Government liaison and office operations report', JANUARY, 'Halden (demo)')).toBe('Government liaison and office operations report for Halden, January 2026');
    expect(theTitleWithItsPeriod('Halden annual report', JANUARY, 'Halden (demo)')).toBe('Halden annual report, January 2026');
    expect(theTitleWithItsPeriod('Office snapshot report', null, 'Halden')).toBe('Office snapshot report for Halden');
    expect(theTitleWithItsPeriod('Office snapshot report', null, "Wanjiru's workspace")).toBe('Office snapshot report');
    expect(FRAME_THE_REPORT_PROMPT).toContain("Never the organisation's name either");
  });

  /* D-048 (20-day run): the model was asked to say the period in the title and wrote "Freight operations report: 8 December 2026 to 5 January 2027".
     The model now writes a plain title with no period and no colon, and the period is added after a comma by theTitleWithItsPeriod alone. */
  it('a report title is plain, with no colon: the model never writes the period, and the period follows after a comma', () => {
    const DECEMBER = { said: '8 December 2026 to 5 January 2027', from: new Date('2026-12-08T00:00:00Z'), to: new Date('2027-01-05T00:00:00Z') } as any;
    expect(theTitleWithItsPeriod('Freight operations report', DECEMBER)).toBe('Freight operations report, 8 December 2026 to 5 January 2027');
    expect(theAskWithItsPeriod({ asked: 'A report on freight' }, DECEMBER)).toContain('never put it in the title');
    expect(theAskWithItsPeriod({ asked: 'A report on freight' }, DECEMBER)).not.toMatch(/say the period in the title/);
    expect(FRAME_THE_REPORT_PROMPT).toMatch(/- title: a plain title for the report[^\n]*Never a colon, and never the dates or the period/);
  });

  /* R12-16, run 12 m-amani-14: "Add a page on what we should fix in February" became "What to fix in February (outside January)",
     because the outline was told to say in a section's heading when it fell outside the period. The heading is what the lead asked for. */
  it('keeps the period out of a page heading the lead asked for', () => {
    expect(THE_OUTLINE_PROMPT).not.toMatch(/heading when it falls outside the period/);
    expect(THE_OUTLINE_PROMPT).toMatch(/period stays out of it/);
  });
  /* D-128: a report made from Ask's answer a minute after it said 71 clearances over four weeks said 49 over three, because only her words reached it. */
  it('a report made from an answer carries that answer, whole, to every step that writes it', () => {
    const answer = 'From 14 December to 4 January, Wairimu Kamau reported 71 Kenya shipments cleared across four weeks.';
    const asked = theAskWithItsPeriod({ asked: 'Good, make that into a proper report I can share.', outline: { about: 'a report on Kenya clearances', answer } }, { said: '14 December 2026 to 4 January 2027', from: new Date('2026-12-14'), to: new Date('2027-01-04') });
    expect(asked).toContain(`which this report is made from. It was written from the same record, so the report covers what it covers, with its figures:\n${answer}`);
    expect(asked).toContain('The period the report covers: 14 December 2026 to 4 January 2027, from 14 December 2026 to 4 January 2027.');
    expect(theAskWithItsPeriod({ asked: 'A report on freight' }, null)).not.toContain('made from');
  });
});
