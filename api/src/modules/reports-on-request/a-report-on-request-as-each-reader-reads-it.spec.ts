import { theWordsOf } from '../email/a-mail-as-it-is-read-for-specs';
/**
 * A REPORT ON REQUEST, AS EACH READER READS IT (Batch S, S8).
 *
 * Read as a person reads it: the words of each step, for a department head, a member of the same department and the lead of another
 * department. The fake database holds only what the reads ask for; the model is a stand-in that answers the way a model would.
 */
jest.mock('../assistant/a-quarter-or-a-year-by-asking', () => ({
  theDeskInOneSentence: async () => 'the company’s priorities are "Ship the Lagos hub" and "Cut late deliveries".',
}));
import { ReportsOnRequestService, REPORT_ON_REQUEST_KIND, STILL_WRITING } from './reports-on-request.service';
import { inParts } from './the-report-on-request';
import { AForwardFromATeamMemberService } from '../public-api/a-forward-from-a-team-member.service';
import { LocalInboundMailController } from '../public-api/local-inbound-mail.controller';
import { TRANSLATE_A_FIXED_LINE } from '../public-api/the-language-they-write-in';

const ORG = 'org-1';
const T0 = new Date('2026-11-01T09:00:00Z');

function aWorld() {
  const users: any[] = [
    { id: 'u-ebele', role: 'LEAD', email: 'ebele@acme.test', firstName: 'Ebele', lastName: 'Dagogo' },
    { id: 'u-emeka', role: 'LEAD', email: 'emeka@acme.test', firstName: 'Emeka', lastName: 'Obi' },
    { id: 'u-ruth', role: 'LEAD', email: 'ruth@acme.test', firstName: 'Ruth', lastName: 'Achieng' },
    { id: 'u-amina', role: 'MEMBER', email: 'amina@acme.test', firstName: 'Amina', lastName: 'Bello' },
    { id: 'u-tunde', role: 'MEMBER', email: 'tunde@acme.test', firstName: 'Tunde', lastName: 'Ade' },
  ];
  const people: any[] = [
    { id: 'p-ebele', organizationId: ORG, linkedUserId: 'u-ebele', externalId: 'x-ebele', department: 'Operations', email: 'ebele@acme.test', givenName: 'Ebele', active: true },
    { id: 'p-emeka', organizationId: ORG, linkedUserId: 'u-emeka', externalId: 'x-emeka', department: 'Operations' },
    { id: 'p-ruth', organizationId: ORG, linkedUserId: 'u-ruth', externalId: 'x-ruth', department: 'Finance' },
    { id: 'p-amina', organizationId: ORG, linkedUserId: 'u-amina', externalId: 'x-amina', department: 'Operations' },
    { id: 'p-tunde', organizationId: ORG, linkedUserId: 'u-tunde', externalId: 'x-tunde', department: 'Operations' },
  ];
  const party = (id: string, userId: string, partyType: 'INITIATOR' | 'PARTICIPANT', n: number) => ({ id, userId, partyType, createdAt: new Date(T0.getTime() + n), email: users.find((u) => u.id === userId)!.email, nameGiven: null, organisationGiven: null, user: users.find((u) => u.id === userId) });
  const released = (sharedPicture: string) => ({ theOpening: null, sharedPicture, agreements: [], divergences: [], centralQuestion: '', releasedAt: T0 });
  const grounds: any[] = [
    /* Ebele's own check-in. */
    { id: 'g-dispatch', organizationId: ORG, label: 'Dispatch weekly', scenario: 'WORKPLAN', initiatorId: 'u-ebele', createdByUserId: 'u-ebele', overWhatsApp: true,
      participants: [party('pa-f', 'u-ebele', 'INITIATOR', 0), party('pa-t', 'u-tunde', 'PARTICIPANT', 1)],
      report: { ...released('The initiator and Participant A agree the Ikeja van is late twice a week.'), releasedAt: null } },
    /* Emeka runs it, and Emeka is in Operations, as Ebele is. Amina takes part. */
    { id: 'g-warehouse', organizationId: ORG, label: 'Warehouse daily', scenario: 'WORKPLAN', initiatorId: 'u-emeka', createdByUserId: 'u-emeka', overWhatsApp: true,
      participants: [party('pb-e', 'u-emeka', 'INITIATOR', 0), party('pb-a', 'u-amina', 'PARTICIPANT', 1)],
      report: released('Participant A says stock counts now match the system on four days out of five.') },
    /* An evaluation in Operations: never read by a lead of the same department. */
    { id: 'g-plan', organizationId: ORG, label: 'Performance plan for a driver', scenario: 'PIP', initiatorId: 'u-emeka', createdByUserId: 'u-emeka', overWhatsApp: true,
      participants: [party('pc-e', 'u-emeka', 'INITIATOR', 0)], report: released('Participant A missed three routes.') },
    /* Finance, run by Ruth, with Ebele taking part: she may read it, and it is still not her department's. */
    { id: 'g-budget', organizationId: ORG, label: 'Budget review', scenario: 'WORKPLAN', initiatorId: 'u-ruth', createdByUserId: 'u-ruth', overWhatsApp: true,
      participants: [party('pe-r', 'u-ruth', 'INITIATOR', 0), party('pe-f', 'u-ebele', 'PARTICIPANT', 1)], report: released('The budget is two weeks late.') },
    /* Finance, run by Ruth: not Ebele's department. */
    { id: 'g-finance', organizationId: ORG, label: 'Finance month-end', scenario: 'WORKPLAN', initiatorId: 'u-ruth', createdByUserId: 'u-ruth', overWhatsApp: true,
      participants: [party('pd-r', 'u-ruth', 'INITIATOR', 0)], report: released('The month-end close took nine days.') },
  ];
  const contextItems: any[] = [
    { groundId: 'g-dispatch', closedAt: null, audience: 'EVERYONE', kind: 'WAY_OF_WORKING', text: 'Every late van is logged before noon.', createdAt: T0 },
    { groundId: 'g-warehouse', closedAt: null, audience: 'EVERYONE', kind: 'COACHING', text: 'Coach the night shift on cycle counts.', createdAt: T0 },
    { groundId: 'g-dispatch', closedAt: null, audience: 'LEAD_ONLY', kind: 'PERSON_NOTE', text: 'Tunde is struggling.', createdAt: T0 },
  ];
  const requests: any[] = [];
  const materials: any[] = [];
  const proposals: any[] = [];
  const turns: any[] = [];
  let n = 0;
  const id = (p: string) => `${p}-${++n}`;
  const where = (row: any, w: any): boolean => Object.entries(w ?? {}).every(([k, v]: [string, any]) => {
    if (v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date)) {
      if ('in' in v) return v.in.includes(row[k]);
      if ('notIn' in v) return !v.notIn.includes(row[k]);
      if ('not' in v) return row[k] !== v.not;
      if ('lt' in v) return row[k] < v.lt;
      return where(row[k], v);
    }
    return row[k] === v;
  });
  const prisma: any = {
    /* A sign-in found by its id is live (people/who-this-is.ts reads that a sign-in was not turned off before it is anybody's). */
    user: { findUnique: async ({ where: w }: any) => users.find((u) => u.id === w.id) ?? null, findFirst: async ({ where: w }: any) => (w?.id ? users.find((u) => u.id === w.id) ?? null : null), findMany: async () => [] },
    inboundForward: { findUnique: async () => null, findFirst: async () => null, create: async ({ data }: any) => data, update: async ({ data }: any) => data },
    organization: { findUnique: async () => ({ id: ORG, slug: 'acme', name: 'Acme' }) },
    person: {
      findMany: async ({ where: w }: any) => people.filter((p) => p.organizationId === w.organizationId && (!w.linkedUserId?.in || w.linkedUserId.in.includes(p.linkedUserId)) && (!w.email || p.email === String(w.email.equals).toLowerCase())),
      findFirst: async ({ where: w }: any) => people.find((p) => p.organizationId === w.organizationId && p.linkedUserId === w.linkedUserId) ?? null,
    },
    ground: {
      findMany: async ({ where: w }: any) => grounds.filter((g) => where(g, w)).map((g) => ({ ...g, participants: g.participants.map((p: any) => ({ userId: p.userId })) })),
      findUnique: async ({ where: w }: any) => grounds.find((g) => g.id === w.id) ?? null,
    },
    groundContextItem: { findMany: async ({ where: w }: any) => contextItems.filter((c) => where(c, w)) },
    reportOnRequest: {
      findFirst: async ({ where: w }: any) => requests.filter((r) => where(r, w)).sort((a, b) => b.createdAt - a.createdAt)[0] ?? null,
      findUnique: async ({ where: w }: any) => requests.find((r) => r.id === w.id) ?? null,
      findMany: async ({ where: w }: any) => requests.filter((r) => where(r, w)),
      /* Stamped as Prisma's @updatedAt stamps it, by the clock now. */
      create: async ({ data }: any) => { const r = { id: id('req'), createdAt: new Date(T0.getTime() + n), updatedAt: new Date(), ...data }; requests.push(r); return r; },
      update: async ({ where: w, data }: any) => Object.assign(requests.find((r) => r.id === w.id), { updatedAt: new Date() }, data),
    },
    reportMaterial: {
      findUnique: async ({ where: w }: any) => (w.id ? materials.find((m) => m.id === w.id) : materials.find((m) => m.requestId === w.requestId_contentHash.requestId && m.contentHash === w.requestId_contentHash.contentHash)) ?? null,
      findMany: async ({ where: w }: any) => materials.filter((m) => where({ readAt: null, ...m }, w)),
      create: async ({ data }: any) => { const m = { id: id('mat'), receivedAt: new Date(T0.getTime() + n), readAt: null, ...data }; materials.push(m); return m; },
      update: async ({ where: w, data }: any) => Object.assign(materials.find((m) => m.id === w.id), data),
    },
    assistantTurn: { create: async ({ data }: any) => { turns.push(data); return data; } },
    assistantProposal: {
      findFirst: async ({ where: w }: any) => proposals.filter((p) => where(p, w)).slice(-1)[0] ?? null,
      findMany: async ({ where: w }: any) => proposals.filter((p) => where(p, w)),
      create: async ({ data }: any) => { const p = { id: id('prop'), state: 'PARKED', ...data }; proposals.push(p); return p; },
      update: async ({ where: w, data }: any) => Object.assign(proposals.find((p) => p.id === w.id), data),
    },
  };
  return { prisma, requests, materials, proposals, turns };
}

/** A stand-in for Gemini that reads the way a model would, and remembers what it was sent. */
function aModel() {
  const sent: { schema: string; content: string }[] = [];
  /* The short ids the writer was given for each source, by name, from every section it wrote: check-ins are C, documents D. */
  const ids = new Map<string, string>();
  const engine = {
    extract: async (_system: string, history: any[], schema: any) => {
      const content = String(history[0]?.content ?? '');
      sent.push({ schema: schema.name, content });
      const words = /<<<\n([\s\S]*?)\n>>>/.exec(content)?.[1] ?? content;
      if (schema.name === 'what_they_mean') return { kind: /report/i.test(content) ? 'report' : 'question', about: 'my departments' };
      if (schema.name === 'what_they_mean_about_the_report') {
        const formats = [/pdf/i.test(words) ? 'pdf' : '', /powerpoint|slides/i.test(words) ? 'pptx' : '', /excel/i.test(words) ? 'xlsx' : '', /\bword\b/i.test(words) ? 'docx' : ''].filter(Boolean);
        /* A file they sent, asked back: the one in the list of what they sent that fits by what it is and its day. */
        if (/I sent you/i.test(words)) {
          const listed = /Files they sent Groundwork themselves:\n([\s\S]*?)\n<<</.exec(content)?.[1] ?? '';
          const fits = [...listed.matchAll(/^(\d+)\. (.+)$/gm)].find((x) => /spending/i.test(x[2]) && /Friday/.test(x[2]));
          return { means: 'theirs', ...(fits ? { file: Number(fits[1]) } : {}) };
        }
        /* Where the report should come, read from their words whichever door they wrote on (R11-26). */
        const sendBy = /email is better/i.test(words) ? { sendBy: 'email' } : {};
        if (/exception report/i.test(words)) return { means: /Step: new/.test(content) ? 'writeNow' : 'new', formats, ...sendBy };
        /* A different report asked for while one is open is a new one (changed for run 6, R6-31: start no longer closes the open one unless its reading says so). */
        if (!/Step: new/.test(content) && /write me a short report|report on the warehouse/i.test(words)) return { means: 'new', formats };
        /* A fact for the report, or whether it should go in, is a change to the outline; asking for the final version is the yes. */
        if (/should that go in/i.test(words)) return { means: 'change' };
        /* A change to a report already written and sent, read from the reports listed with where each went (R11-27). */
        if (/Step: new/.test(content) && /add a page/i.test(words) && /Reports already written for them/.test(content)) return { means: 'revise' };
        /* A report that comes again, stopped or changed by saying so (R11-28). */
        if (/stop the quarterly report/i.test(words)) return { means: 'repeating', stopIt: true };
        if (/every month instead/i.test(words)) return { means: 'repeating', every: 'month' };
        if (/treasurer/i.test(words)) return { means: 'repeating', alsoTo: 'the treasurer' };
        /* A report again and again, with what it is and its first period (R11-28). */
        if (/every quarter/i.test(words)) return { means: 'new', every: 'quarter', whatItIs: 'a short report for the board', period: /January to March/i.test(words) ? { said: 'January to March 2027', from: '2027-01-01', to: '2027-03-31' } : { said: 'the fourth quarter of 2026', from: '2026-10-01', to: '2026-12-31' } };
        if (/final version/i.test(words)) return { means: 'approve', formats };
        if (/again/i.test(words)) return { means: 'again', formats };
        /* Her go-ahead at the first step, and asking where the report stands (R11-16). */
        if (/Step: gathering/.test(content) && /go ahead/i.test(words)) return { means: 'ready' };
        if (/how is the report coming along|not received the revised version/i.test(words)) return { means: 'where' };
        if (/^(yes|looks good)/i.test(words)) return { means: 'approve' };
        if (/drop|add/i.test(words)) return { means: 'change' };
        if (/Step: new/.test(content)) return { means: 'other', ...sendBy };
        if (/ready|outline/i.test(words)) return { means: 'ready' };
        if (/stop/i.test(words)) return { means: 'stop' };
        return { means: 'other' };
      }
      if (schema.name === 'the_outline') {
        /* The sources come as short ids (C1, D1...) with their names; a model names them back the same way. */
        const listed = [...content.matchAll(/^- ([CD]\d+): (.+)$/gm)].map((m) => ({ id: m[1], label: m[2] }));
        const ids = (test: (label: string, id: string) => boolean) => listed.filter((x) => test(x.label, x.id)).map((x) => x.id);
        const dropDesk = /drop the desk/i.test(content);
        return { sections: [
          { heading: 'How the warehouse and dispatch are doing', sourceIds: ids((l) => l.startsWith('the check-in "')) },
          { heading: 'What the March figures say', sourceIds: ids((_, id) => id.startsWith('D')) },
          ...(dropDesk ? [] : [{ heading: 'How this fits the company’s priorities', sourceIds: ids((l) => l.startsWith('the Desk')) }]),
          ...(/fix in February/i.test(content) ? [{ heading: 'What we should fix in February', sourceIds: ids((l) => l.startsWith('the check-in "')) }] : []),
          ...(/blocking us/i.test(content) ? [{ heading: 'What is blocking us', sourceIds: ids((l) => l.startsWith('the check-in "Dispatch weekly"')) }] : []),
          ...(/Kwale boreholes/i.test(content) ? [{ heading: 'The Kwale boreholes reached 1,300 households in January 2027, after the year the report covers', sourceIds: [] }] : []),
        ] };
      }
      if (schema.name === 'the_reading') {
        return { whatItIs: 'A forwarded email with the March delivery figures', period: 'March', from: 'Dispatch', summary: 'March deliveries were 412, up from 380 in February.',
          facts: [{ text: 'March deliveries were 412, up from 380 in February.', where: 'the first line' }], figures: [{ what: 'March deliveries', value: '412', where: 'the first line', working: '412 counted in the email' }],
          openMatters: [], notes: [], problems: [] };
      }
      if (schema.name === 'read_across') return { patterns: [{ text: 'The Ikeja van is late every week the reports cover.', sourceIds: ['C1'] }], disagreements: [], missing: [], gaps: [] };
      /* Each section from its own readings, then the frame (writing-the-report.ts). */
      if (schema.name === 'a_section_from_the_readings') {
        for (const m of content.matchAll(/^(?:SOURCE|DOCUMENT) ([CD]\d+): ([^\n]*)$/gm)) ids.set(m[2], m[1]);
        const short = (name: string) => [...ids.entries()].find(([label]) => label.includes(name))?.[1] ?? 'none';
        if (!/The section you write: How the warehouse and dispatch are doing/.test(content)) return { blocks: [], register: [], gaps: [] };
        return {
          blocks: [
            { kind: 'line', text: 'The Ikeja van is late twice a week', sourceIds: [short('Dispatch weekly')] },
            { kind: 'table', title: 'Deliveries reconciled', columns: ['Route', 'Planned', 'Delivered', 'Short'], rows: [{ cells: ['Ikeja', '1,200', '1,150', ''] }, { cells: ['Lekki', '800', '812', ''] }], totals: ['Planned', 'Delivered'], difference: { of: 'Planned', less: 'Delivered', heading: 'Short' }, sourceIds: [short('Dispatch weekly')] },
          ],
          register: [{ action: 'Log every late van before noon', owner: 'Dispatch lead', due: '30 November', priority: 'High', amount: '40,000', sourceIds: [short('Dispatch weekly')] }],
          gaps: [],
        };
      }
      if (schema.name === 'the_report_framed') {
        const short = (name: string) => [...ids.entries()].find(([label]) => label.includes(name))?.[1] ?? 'none';
        return {
          title: 'How my departments are doing',
          summary: [{ text: 'Deliveries are up and the van is still late', sourceIds: [short('Warehouse daily'), short('Dispatch weekly'), short('March')] }],
          knowFirst: [
            { text: 'Stock counts now match the system on four days out of five', sourceIds: [short('Warehouse daily')] },
            { text: 'March deliveries were 412, up from 380 in February', sourceIds: [short('March')] },
            { text: 'The new route will save money', sourceIds: ['checkin:g-finance'] },
          ],
          patterns: [], decisions: [{ text: 'Decide whether to replace the Ikeja van', when: 'this month', sourceIds: [short('Dispatch weekly')] }],
          gaps: [{ gap: 'No fuel costs were given', limits: 'The cost of the late van', recordsNeeded: 'the fuel receipts for March', who: 'Dispatch', beforeFinal: true, sourceIds: [] }],
        };
      }
      return null;
    },
  };
  return { engine, sent };
}

const documents: any = { textOutOf: async (f: any) => (String(f.originalname).endsWith('.zip') ? '' : f.buffer.toString('utf8')) };

function aService(w = aWorld(), m = aModel()) {
  const mailed: { to: string; subject: string; text: string; files: { filename: string }[] }[] = [];
  const email: any = { sendTheYearEndFiles: async (to: string, subject: string, text: string, files: any[], _key?: string, _replyTo?: string, _now?: boolean, laidOut?: string) => { mailed.push({ to, subject, text: laidOut ? theWordsOf({ html: laidOut }) : text, files }); return 'sent'; } };
  return { w, m, mailed, svc: new ReportsOnRequestService(w.prisma, documents, m.engine as any, { getActive: async () => null } as any, null as any, email) };
}

/** Every document added is read before the outline, as it is in the product while they are still adding. */
async function allRead(svc: ReportsOnRequestService, w: ReturnType<typeof aWorld>) { for (const m of w.materials) await svc.readSoon(m.id); }

const COULD_NOT_START = 'I could not start the report, because I could not work out what on record it should be made from. Please ask me for it again, and tell me which work it is about. Nothing was changed.';

describe('a report on request, as each reader reads it', () => {
  it('a department head is told what she can draw on: her own check-in and her department’s, never an evaluation or another department’s', async () => {
    const { svc } = aService();
    const r = await svc.start({ organizationId: ORG, userId: 'u-ebele', message: 'Can you prepare a report on my departments?', channel: 'chat' });
    expect(r!.said).toContain('I can draw on the check-ins you can read, which are "Dispatch weekly" and "Warehouse daily".');
    expect(r!.said).toContain('I can also use the Desk, the files in the check-ins you run and anything you add.');
    expect(r!.said).toContain('Forward me the emails or upload the documents you want included.');
    expect(r!.said).toContain('forward emails to assistant+acme@myground.work');
    expect(r!.said).toContain("When you have added what you want, tell me, and I'll send you a first outline to check.");
    expect(r!.said).not.toMatch(/Finance month-end|Performance plan|Budget review/);
  });

  it('a member of the same department does not get the department’s check-ins this way, only the ones she takes part in', async () => {
    const { svc } = aService();
    const r = await svc.start({ organizationId: ORG, userId: 'u-amina', message: 'I need a report on my department', channel: 'chat' });
    expect(r!.said).toContain('which is "Warehouse daily"');
    expect(r!.said).not.toMatch(/Dispatch weekly|Finance month-end|Performance plan/);
    /* She takes part, so she reads the rules and decisions of it, never the lead's coaching lines. */
    expect(r!.said).not.toMatch(/Files for the check-ins|References and resources/);
  });

  it('a member who takes part in nothing is told plainly what it would be written from', async () => {
    const w = aWorld();
    w.prisma.ground.findMany = async () => [];
    const { svc } = aService(w);
    const r = await svc.start({ organizationId: ORG, userId: 'u-tunde', message: 'report please', channel: 'chat' });
    expect(r!.said).toContain('I cannot see any check-ins you can read yet, so I would write it from the Desk and anything you add.');
  });

  it('the whole exchange on the web: ask, a forwarded email read whole, the outline, a change, the yes, the report in the chat and its files by email', async () => {
    const { svc, w, m, mailed } = aService();
    const ask = { organizationId: ORG, userId: 'u-ebele' };
    await svc.start({ ...ask, message: 'Can you prepare a report on my departments and their check-ins?', channel: 'chat', about: 'your departments' });
    expect(w.proposals.filter((p) => p.kind === REPORT_ON_REQUEST_KIND && p.state === 'PARKED')).toHaveLength(1);

    const mail = await svc.byEmail({ ...ask, subject: 'Fwd: March figures', newWords: '', wholeBody: '---------- Forwarded message ---------\nMarch deliveries were 412, up from 380 in February.', hasFiles: true, files: async () => [{ name: 'routes.zip', mimeType: 'application/zip', bytes: Buffer.from('x') }] });
    expect(mail).toBe('Thank you. I have the email "March figures" you forwarded. I am reading all of it now, and I will use it in your report. I could not open routes.zip. Please send it again as a PDF, a Word file or plain text. Send me anything else, or reply when you are ready for the outline.');

    const again = await svc.byEmail({ ...ask, subject: 'Fwd: March figures', newWords: '', wholeBody: '---------- Forwarded message ---------\nMarch deliveries were 412, up from 380 in February.', hasFiles: false, files: async () => [] });
    expect(again).toContain('I already had the email "March figures" you forwarded, so I did not read it again.');
    expect(w.materials).toHaveLength(1);
    /* The outline waits for the readings, a while (R11-16): a reading still going after that wait is said so. */
    w.materials[0].readAt = null;
    const wait = ReportsOnRequestService.WAIT_FOR_READING_MS;
    ReportsOnRequestService.WAIT_FOR_READING_MS = 5;
    const stillGoing = jest.spyOn(svc, 'readSoon').mockReturnValue(new Promise<void>(() => undefined));
    const early = await svc.hear({ ...ask, message: "That's everything, send me the outline.", channel: 'chat' }).finally(() => { stillGoing.mockRestore(); ReportsOnRequestService.WAIT_FOR_READING_MS = wait; });
    expect(early!.said).toBe('I am still reading one of the 1 documents you gave me. I plan the outline from all of each document, so ask me for it again in a few minutes.');
    await allRead(svc, w);
    expect(w.materials[0].reading.summary).toBe('March deliveries were 412, up from 380 in February.');

    const outline = await svc.hear({ ...ask, message: "That's everything, send me the outline.", channel: 'chat' });
    expect(outline!.said).toContain('Here is a first outline to check. It has 3 sections.');
    /* Sections in plain words, with no sources recited (R11-27); the sources each uses are kept on the request for the writer. */
    expect(outline!.said).toContain('1. How the warehouse and dispatch are doing.\n\n2. What the March figures say.\n\n3. How this fits the company’s priorities.');
    expect(outline!.said).not.toContain('This would use');
    expect(w.requests[0].outline.sections.map((x: any) => x.sourceIds.map((id: string) => id.split(':')[0] + (id.startsWith('checkin:') ? `:${id.split(':')[1]}` : '')))).toEqual([['checkin:g-dispatch', 'checkin:g-warehouse'], ['material'], ['desk']]);
    /* Before it is released, a lead's own check-in reads its forming picture; Ebele runs Dispatch weekly. */
    expect(outline!.said).not.toMatch(/Finance|Performance plan/);

    const changed = await svc.hear({ ...ask, message: 'Drop the Desk please.', channel: 'chat' });
    expect(changed!.said).toContain('Here is the outline with your changes. It has 2 sections.');
    expect(changed!.said).not.toContain('Desk');
    expect(w.requests[0].outline.sections.flatMap((x: any) => x.sourceIds)).not.toContain('desk');

    const yes = await svc.hear({ ...ask, message: 'Yes, looks good.', channel: 'chat' });
    expect(yes!.said).toBe('Thank you. I am writing the report from your document now. I will put it here and email you the Word and Excel files when it is ready.');
    await svc.whenWritten(w.requests[0].id);
    const report = w.turns.slice(-1)[0].content as string;
    console.log(`EBELE READS IN ASK\n${report}`);
    /* Recording 15, F2.8: the report answers the "I am writing it" line by that line's own id, so Ask places it under it, after a reload too. */
    expect(yes!.comesLater).toBeTruthy();
    expect(w.turns.slice(-1)[0].answersTurnId).toBe(yes!.comesLater);
    expect(report).toContain('Here is your report, "How my departments are doing for Acme", written on');
    expect(report).toContain('1. Stock counts now match the system on four days out of five. This is from the check-in "Warehouse daily".');
    expect(report).toContain('2. March deliveries were 412, up from 380 in February. This is from March figures.');
    /* A source she may not read, named by the model, backs nothing. */
    expect(report).toContain('3. The new route will save money. I could not find this in any of the documents, so treat it as unverified.');
    expect(report).toContain('1. No fuel costs were given. Dispatch can supply the fuel receipts for March.');
    expect(report).toContain('If you want, I can set up check-ins to ask the people who can close these gaps for the updates.');
    expect(report).toContain('I have emailed both to ebele@acme.test.');
    expect(report).toContain('I have kept this report, so you can ask me for it again at any time.');
    /* The files go to her and nobody else. */
    expect(mailed).toHaveLength(1);
    expect(mailed[0].to).toBe('ebele@acme.test');
    expect(mailed[0].files.map((f) => f.filename)).toEqual(['How my departments are doing for Acme.docx', 'How my departments are doing for Acme - actions register and evidence.xlsx']);
    /* The Word file opens, and says what the chat says. */
    const word = await require('jszip').loadAsync((mailed[0].files[0] as any).content);
    expect(await word.file('word/document.xml').async('string')).toContain('Stock counts now match the system on four days out of five.');
    /* Only the chosen sources were sent to the model: not the Desk she dropped, nor Finance. */
    const toTheWriter = m.sent.filter((s) => s.schema === 'a_section_from_the_readings').map((s) => s.content).join('\n');
    expect(toTheWriter).not.toMatch(/month-end close|Ship the Lagos hub|missed three routes/);
    expect(w.requests[0].status).toBe('built');
    expect(w.proposals.find((p) => p.kind === REPORT_ON_REQUEST_KIND)!.state).toBe('ACCEPTED');

    /* Kept, so asked again it is sent again. */
    const later = await svc.start({ ...ask, message: 'Can you send me that report again?', channel: 'chat' });
    expect(later!.said).toBe(report);
  });

  it('a department head reads a colleague’s check-in without the names in it; the lead who runs it reads them', async () => {
    const { svc, m } = aService();
    await svc.start({ organizationId: ORG, userId: 'u-ebele', message: 'report on my departments', channel: 'chat' });
    await svc.hear({ organizationId: ORG, userId: 'u-ebele', message: 'ready for the outline', channel: 'chat' });
    const asked = m.sent.filter((s) => s.schema === 'the_outline').pop()!.content;
    expect(asked).toMatch(/C\d+: the check-in "Warehouse daily"\. a colleague says stock counts/i);
    expect(asked).not.toMatch(/Amina|Emeka/);
    expect(asked).not.toContain('Tunde is struggling');

    const lead = aService();
    await lead.svc.start({ organizationId: ORG, userId: 'u-emeka', message: 'report on my team', channel: 'chat' });
    await lead.svc.hear({ organizationId: ORG, userId: 'u-emeka', message: 'ready', channel: 'chat' });
    expect(lead.m.sent.filter((s) => s.schema === 'the_outline').pop()!.content).toContain('Amina');
  });

  it('whoever looks after finance draws on every shared check-in in the organisation, and never on one kept private, one about a person or a report not shared', async () => {
    const asTunde = async (finance: string | null) => {
      const w = aWorld();
      const rows = await w.prisma.ground.findMany({ where: { organizationId: ORG } });
      for (const r of rows) {
        const g = await w.prisma.ground.findUnique({ where: { id: r.id } });
        Object.assign(g, { status: 'ACTIVE', mode: r.id === 'g-budget' ? 'PRIVATE' : 'SHARED' });
      }
      w.prisma.organizationSuite = { findUnique: async () => ({ answers: finance ? { finance } : {} }) };
      w.prisma.organizationMembership = { findUnique: async () => ({ role: 'MEMBER', heldForASeat: false }) };
      /* Not in any of them. */
      (await w.prisma.ground.findUnique({ where: { id: 'g-dispatch' } })).participants.pop();
      const { svc, m } = aService(w);
      const r = await svc.start({ organizationId: ORG, userId: 'u-tunde', message: 'report on the organisation', channel: 'chat' });
      await svc.hear({ organizationId: ORG, userId: 'u-tunde', message: 'ready for the outline', channel: 'chat' });
      return { said: r!.said, asked: m.sent.filter((s) => s.schema === 'the_outline').pop()?.content ?? '' };
    };
    const holder = await asTunde('u-tunde');
    expect(holder.asked).toContain('The month-end close took nine days.');
    expect(holder.asked).toMatch(/stock counts now match the system/);
    /* Her own report is not shared by its lead yet, a private one is not read, nor is a performance plan, nor the lead's coaching. */
    expect(holder.asked).not.toMatch(/Ikeja van is late twice|budget is two weeks late|missed three routes|Coach the night shift|Tunde is struggling/);
    expect(holder.said).not.toMatch(/Budget review|Performance plan/);
    const nobody = await asTunde(null);
    expect(nobody.asked).not.toMatch(/month-end close|stock counts/);
  });

  it('the chief executive and finance get a cashflow report whose figures are the record’s: each payment and its month, what is at risk, the spending and the likely deals; nobody else gets the money, nor anything of a private check-in', async () => {
    jest.useFakeTimers({ now: new Date('2026-12-10T09:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'] });
    try {
      const cashflowFor = async (duties: Record<string, string>) => {
        const w = aWorld();
        for (const g of await w.prisma.ground.findMany({ where: { organizationId: ORG } })) Object.assign(await w.prisma.ground.findUnique({ where: { id: g.id } }), { status: 'ACTIVE', mode: 'SHARED' });
        const kept = [
          { id: 'g-bills', organizationId: ORG, label: 'What clients owe', scenario: 'COLLECTIONS', status: 'ACTIVE', mode: 'SHARED', kindOfWork: 'bills', initiatorId: 'u-ruth', participants: [] },
          { id: 'g-private', organizationId: ORG, label: 'A private matter', scenario: 'COLLECTIONS', status: 'ACTIVE', mode: 'PRIVATE', kindOfWork: 'bills', initiatorId: 'u-ruth', participants: [] },
          { id: 'g-sales', organizationId: ORG, label: 'Weekly sales', scenario: 'WORKPLAN', status: 'ACTIVE', mode: 'SHARED', kindOfWork: 'sales org', initiatorId: 'u-emeka', participants: [] },
        ];
        const { findMany, findUnique } = w.prisma.ground;
        w.prisma.ground.findMany = async (q: any) => [...await findMany(q), ...kept.filter((g) => (!q.where.scenario || g.scenario === q.where.scenario) && !q.where.kindOfWork && !q.where.id)];
        w.prisma.ground.findUnique = async (q: any) => kept.find((g) => g.id === q.where.id) ?? findUnique(q);
        const bills = [
          { id: 'b-1', groundId: 'g-bills', name: 'Savanna Foods, invoice 14', stage: 'Invoiced', dueAt: null, fields: { Client: 'Savanna Foods', Amount: 'KES 400,000', 'Falls due': '2027-01-20' } },
          { id: 'b-2', groundId: 'g-bills', name: 'Tembo Trust, invoice 9', stage: 'Chased', dueAt: null, fields: { Client: 'Tembo Trust', Amount: 'KES 250,000', 'Falls due': '2026-11-20' } },
          { id: 'b-3', groundId: 'g-private', name: 'Hidden Holdings, invoice 2', stage: 'Invoiced', dueAt: null, fields: { Client: 'Hidden Holdings', Amount: 'KES 777,000', 'Falls due': '2027-01-05' } },
        ];
        w.prisma.workItem = { findMany: async ({ where: q }: any) => (q.kind && q.kind !== 'bill' ? [] : bills.filter((b) => (q.id ? q.id.in.includes(b.id) : q.groundId.in.includes(b.groundId)))) };
        w.prisma.organizationSuite = { findUnique: async ({ where: q }: any) => (q.organizationId_suite.suite === 'duties' ? { answers: duties } : q.organizationId_suite.suite === 'spend' ? { isOn: true, answers: { currency: 'KES' } } : null) };
        w.prisma.organizationMembership = { findUnique: async () => ({ role: 'MEMBER', heldForASeat: false }) };
        w.prisma.spendRequest = { findMany: async () => [
          { userId: 'u-amina', team: 'Operations', category: 'Travel', status: 'declined', amount: 90000, paidOn: null, declineReason: 'It is too early' },
          { userId: 'u-amina', team: 'Operations', category: 'Travel', status: 'declined', amount: 5000, paidOn: null, declineReason: null },
          { userId: 'u-amina', team: 'Operations', category: 'Travel', status: 'approved', amount: 60000, paidOn: new Date('2026-12-08') },
          { userId: 'u-amina', team: 'Operations', category: 'Travel', status: 'approved', amount: 20000, paidOn: null },
        ] };
        /* The sales board as it is served: the board says which deals are likely. */
        const opened: string[] = [];
        const board: any = { get: async (id: string) => { opened.push(id); return { workRecords: [{ rows: [
          { id: 'd-1', kind: 'deal', name: 'Kilele Hotel', group: 'likely', buyingDate: '2027-01-28', fields: { Value: 'KES 900,000' } },
          { id: 'd-2', kind: 'deal', name: 'Greenfield Stores', group: 'possible', buyingDate: '2027-01-28', fields: { Value: 'KES 333,000' } },
        ] }] }; } };
        const m = aModel();
        const engine = { extract: async (system: string, history: any[], schema: any) => {
          const content = String(history[0]?.content ?? '');
          const id = /([CD]\d+): the payments expected/.exec(content)?.[1];
          if (schema.name === 'the_outline' && id) return { sections: [{ heading: 'Our cashflow', sourceIds: [id] }] };
          if (schema.name === 'a_section_from_the_readings' && id) {
            m.sent.push({ schema: schema.name, content });
            return { blocks: [
              { kind: 'line', text: 'Tembo Trust has not paid KES 250,000', sourceIds: [id] },
              /* A figure of the model's own, and a table it worked out itself. */
              { kind: 'line', text: 'In all you should have KES 1,450,000 by March', sourceIds: [id] },
              { kind: 'table', title: 'My own sums', columns: ['Month', 'Money'], rows: [{ cells: ['January', '1,310,000'] }], sourceIds: [id] },
            ], register: [], gaps: [] };
          }
          if (schema.name === 'the_report_framed') return { title: 'Cashflow', summary: [{ text: 'One payment is late', sourceIds: [] }], knowFirst: [], patterns: [], decisions: [], gaps: [] };
          return m.engine.extract(system, history, schema);
        } };
        const svc = new ReportsOnRequestService(w.prisma, documents, engine as any, { getActive: async () => null } as any, null as any, { sendTheYearEndFiles: async () => 'sent' } as any, undefined, undefined, board);
        const me = { organizationId: ORG, userId: 'u-tunde', channel: 'chat' as const };
        const opening = (await svc.start({ ...me, message: 'cashflow report' }))!.said;
        await svc.hear({ ...me, message: 'ready for the outline' });
        await svc.hear({ ...me, message: 'Yes, looks good.' });
        await svc.whenWritten(w.requests[0].id);
        return { opening, opened, section: w.requests[0].written?.sections?.find((s: any) => s.heading === 'Our cashflow'), asked: m.sent.map((s) => s.content).join('\n') };
      };
      for (const duty of ['chiefExecutive', 'finance']) {
        const r = await cashflowFor({ [duty]: 'u-tunde' });
        expect(r.opening).toContain('the payments expected, the spending and the likely deals');
        expect(new Set(r.opened)).toEqual(new Set(['g-sales']));
        const tables = Object.fromEntries(r.section.blocks.filter((b: any) => b.table).map((b: any) => [b.table.title, b.table.rows]));
        if (duty === 'finance') console.log(`THE CASHFLOW SECTION\n${r.section.blocks.map((b: any) => b.line?.text ?? `${b.table.title}\n${[b.table.columns, ...b.table.rows].map((x: string[]) => `  ${x.join(' | ')}`).join('\n')}`).join('\n')}`);
        expect(tables).toEqual({
          'Money expected in each month': [['December 2026', 'KES', '250,000', '0'], ['January 2027', 'KES', '400,000', '900,000']],
          'Each payment expected': [['Tembo Trust', 'Tembo Trust, invoice 9', 'KES', '250,000', 'December 2026'], ['Savanna Foods', 'Savanna Foods, invoice 14', 'KES', '400,000', 'January 2027']],
          'Payments at risk': [['Tembo Trust', 'Tembo Trust, invoice 9', 'KES', '250,000', expect.stringMatching(/^It was due on .*20 November.* and has not been paid\.$/)]],
          Spending: [['December 2026', 'KES', '80,000', '60,000', '0', '95,000']],
          /* 28 December Busara recording, B8.4: the update said a request was declined and asked why, when the reason had been given. */
          'Why requests to spend were declined': [['December 2026', 'KES 90,000', '“It is too early.”'], ['December 2026', 'KES 5,000', 'No reason was given']],
          'Likely deals': [['Kilele Hotel', 'KES', '900,000', 'January 2027']],
        });
        expect(r.section.blocks.filter((b: any) => b.line).map((b: any) => b.line.text)).toEqual(['Tembo Trust has not paid KES 250,000']);
        expect(JSON.stringify(r)).not.toMatch(/Hidden Holdings|777,000|Greenfield/);
        expect(r.asked).toContain('A request from staff to spend KES 90,000 in December 2026 was declined, and the reason given was “It is too early.”');
        expect(r.asked).toContain('A request from staff to spend KES 5,000 in December 2026 was declined, and no reason was given.');
        expect(r.asked).toContain('It is never a sale, a deal or a payment from a client');
      }
      /* Somebody with neither duty: once a duty is given to somebody else, the money goes with it. */
      const without = await cashflowFor({ chiefExecutive: 'u-ebele', finance: 'u-ruth' });
      expect(without.opening).not.toContain('payments');
      expect(without.opened).toEqual([]);
      expect(without.section).toBeUndefined();
      expect(without.asked).not.toMatch(/Tembo Trust|Savanna Foods|Kilele Hotel/);
    } finally { jest.useRealTimers(); }
  });

  it('stop stops it, and words about something else are left for the chat', async () => {
    const { svc, w } = aService();
    await svc.start({ organizationId: ORG, userId: 'u-ebele', message: 'report on my departments', channel: 'chat' });
    expect(await svc.hear({ organizationId: ORG, userId: 'u-ebele', message: 'When is my next check-in?', channel: 'chat' })).toBeNull();
    expect((await svc.hear({ organizationId: ORG, userId: 'u-ebele', message: 'Stop.', channel: 'chat' }))!.said).toBe('Understood. I have stopped work on that report, and nothing was written. Ask me again whenever you want one.');
    expect(w.requests[0].status).toBe('stopped');
  });

  it('by email, a mail that asks for a report starts one, and the opening says how to send things by mail', async () => {
    const { svc } = aService();
    /* Changed 30 November 2026 (Halden round 2, change A): the one reading of the mail says it asks for a report and starts it here; byEmail no longer reads it a second time. */
    expect(await svc.byEmail({ organizationId: ORG, userId: 'u-ebele', subject: 'Report', newWords: 'Please put together a report on my departments.', wholeBody: 'Please put together a report on my departments.', hasFiles: false, files: async () => [] })).toBeNull();
    const said = (await svc.start({ organizationId: ORG, userId: 'u-ebele', message: 'Report\n\nPlease put together a report on my departments.', channel: 'email' }))?.said;
    expect(said).toContain('You can reply to this email with them attached, or forward them to assistant+acme@myground.work.');
    /* Changed (channels week 1, run 3): "I read each one once." read oddly and told her nothing she needed. */
    expect(said).not.toContain('I read each one once.');
  });

  it('by email, a new report asked for while an outline waits starts its own, and the outline waiting still waits (release test 106; Halden round 2, change C)', async () => {
    const { svc, w } = aService();
    await svc.start({ organizationId: ORG, userId: 'u-ebele', message: 'report on my departments', channel: 'chat' });
    await svc.hear({ organizationId: ORG, userId: 'u-ebele', message: 'ready for the outline', channel: 'chat' });
    /* Changed 30 November 2026 (change C): start no longer re-parks a new request on the outline waiting (one outline of 10 November swallowed twelve requests). The new request is its own, and the old outline is closed in one line. */
    const said = (await svc.byEmail({ organizationId: ORG, userId: 'u-ebele', subject: 'report', newWords: 'can you write me a short report on how my departments are going this month?', wholeBody: 'can you write me a short report on how my departments are going this month?', hasFiles: false, files: async () => [] }))
      ?? (await svc.start({ organizationId: ORG, userId: 'u-ebele', message: 'can you write me a short report on how my departments are going this month?', channel: 'email' }))?.said;
    console.log(`EBELE EMAILS FOR A REPORT WHILE AN OUTLINE WAITS, AND READS\n${said}`);
    /* Changed for the 19 December demo run (issue 10): a newer ask closed the annual outline she was about to answer. It now waits beside the new one. */
    expect(said).not.toMatch(/closed/);
    expect(said).toContain('I can put that report together for you.');
    expect(w.requests.map((r) => r.status)).toEqual(['outline', 'gathering']);
  });

  it('on WhatsApp, a document is kept for the report, and a long report is sent in whole paragraphs', async () => {
    const { svc, w } = aService();
    await svc.start({ organizationId: ORG, userId: 'u-ebele', message: 'report', channel: 'whatsapp' });
    const said = await svc.onWhatsApp({ organizationId: ORG, userId: 'u-ebele', arrived: { kind: 'media', what: 'document', mediaId: 'm1', mimeType: 'text/plain', fileName: 'Budget.txt' }, fetchMedia: async () => ({ buffer: Buffer.from('The Q4 budget is 2.1 million naira.'), mimeType: 'text/plain' }) });
    expect(said).toBe('Thank you. I have the document Budget.txt you sent on WhatsApp. I am reading all of it now, and I will use it in your report. Add anything else, or tell me when you are ready for the outline.');
    expect(w.materials[0].via).toBe('whatsapp');
    const parts = inParts(['a'.repeat(3000), 'b'.repeat(3000), 'c'.repeat(100)].join('\n\n'));
    expect(parts).toHaveLength(2);
    expect(parts.every((p) => p.length <= 3800)).toBe(true);
    /* Halden rerun, N2: one paragraph of 9,000 characters reached Ebele cut off after 3,800, mid-sentence. Every sentence arrives, in parts. */
    const sayBack = Array.from({ length: 64 }, (_, i) => `I will write to Person ${i} on WhatsApp and ask about “the matter still open with them”, which is still open.`).join(' ');
    const inPieces = inParts(sayBack);
    expect(inPieces.length).toBeGreaterThan(1);
    expect(inPieces.every((p) => p.length <= 3800)).toBe(true);
    expect(inPieces.join(' ').replace(/\s+/g, ' ')).toBe(sayBack.replace(/\s+/g, ' '));
    expect(inPieces.every((p) => /\.$/.test(p))).toBe(true);
  });

  it('with no model it never writes a report on a guess', async () => {
    const w = aWorld();
    const svc = new ReportsOnRequestService(w.prisma, documents, undefined, undefined, null as any);
    await svc.start({ organizationId: ORG, userId: 'u-ebele', message: 'report', channel: 'chat' });
    expect((await svc.hear({ organizationId: ORG, userId: 'u-ebele', message: 'ready', channel: 'chat' }))!.said).toBe(COULD_NOT_START);
    /* Changed 31 December: with no model an outline was once made from every source she may read. Nothing is written from everything by default. */
    expect(w.requests[0]).toMatchObject({ status: 'gathering', outline: expect.objectContaining({ sections: null }) });
  });

  describe('an outline that cannot say what the report is made from', () => {
    /** The outline step answers each time from `answers`, in turn: nothing (a failed call), or an outline. The writer is the usual one. */
    const answering = (answers: any[]) => {
      const m = aModel(); const real = m.engine.extract; const outlined: string[] = [];
      m.engine.extract = (async (s: string, h: any[], schema: any, ...rest: any[]) => {
        if (schema.name !== 'the_outline') return (real as any)(s, h, schema, ...rest);
        outlined.push(h[0].content);
        const a = answers[Math.min(outlined.length, answers.length) - 1];
        if (a === 'fails') throw new Error('down');
        return a;
      }) as any;
      return { ...aService(aWorld(), m), outlined };
    };
    const NAMES_NOTHING = { sections: [{ heading: 'What happened', sourceIds: [] }] };
    const me = { organizationId: ORG, userId: 'u-ebele', channel: 'chat' as const };

    it.each([['the call fails', 'fails'], ['it names no source', NAMES_NOTHING]])('%s twice: she is told plainly, and nothing is kept or written', async (_what, answer) => {
      const { svc, w, m, mailed, outlined } = answering([answer]);
      const said = (await svc.start({ ...me, message: 'can you show me the outline first and add a section on what is blocking us' }))!.said;
      expect(said).toBe(COULD_NOT_START);
      expect(outlined).toHaveLength(2);
      expect(w.requests[0]).toMatchObject({ status: 'gathering', outline: expect.objectContaining({ sections: null }) });
      expect(m.sent.filter((x) => x.schema === 'a_section')).toEqual([]);
      expect(mailed).toEqual([]);
    });

    it('the second try names a source: the outline is made from that source and no other', async () => {
      const { svc, w, outlined } = answering(['fails', { sections: [{ heading: 'What happened', sourceIds: ['C1'] }] }]);
      expect((await svc.start({ ...me, message: 'can you show me the outline first and add a section on what is blocking us' }))!.said).toContain('Here is a first outline to check.');
      expect(outlined).toHaveLength(2);
      expect(w.requests[0].outline.sections).toHaveLength(1);
      expect(w.requests[0].outline.sections[0].sourceIds).toHaveLength(1);
    });

    it('a change it could not make leaves the outline she has as it was, and says so', async () => {
      const { svc, w } = answering([{ sections: [{ heading: 'What happened', sourceIds: ['C1'] }] }, 'fails']);
      await svc.start({ ...me, message: 'can you show me the outline first and add a section on what is blocking us' });
      const before = JSON.stringify(w.requests[0].outline.sections);
      expect((await svc.hear({ ...me, message: 'add a section on what is blocking us' }))!.said).toBe('I could not change the outline just now. The one I sent you is kept as it was, so please tell me the change again. Nothing was changed.');
      expect(w.requests[0].status).toBe('outline');
      expect(JSON.stringify(w.requests[0].outline.sections)).toBe(before);
    });

    it('a report that comes every quarter: she is emailed that this one could not be started, and the next is still set', async () => {
      const { svc, w, mailed } = answering([NAMES_NOTHING]);
      await svc.start({ ...me, channel: 'email', replyTo: { email: 'ebele@acme.test', subject: 'Re: Board meeting' }, message: 'Please send me a short report every quarter.' });
      expect(await svc.theReportsThatAreDue(new Date('2027-01-01T06:00:00Z'))).toBe(0);
      console.log(`A REPEAT THAT COULD NOT BE STARTED: ${mailed[0]?.subject}\n${mailed[0]?.text}`);
      expect(mailed).toHaveLength(1);
      expect(mailed[0]).toMatchObject({ to: 'ebele@acme.test', files: [] });
      expect(mailed[0].text).toMatch(/^I could not start your .* for 1 October to 31 December 2026, because/);
      expect(w.requests.map((r) => r.status)).toEqual(['scheduled', 'stopped']);
      expect(w.requests[0]).toMatchObject({ periodFrom: new Date('2027-01-01') });
    });
  });

  it('asked for the outline straight away, it sends one, with the section she asked for and how to add more (round 2, T8)', async () => {
    const { svc } = aService();
    const r = await svc.start({ organizationId: ORG, userId: 'u-ebele', message: 'can you show me the outline first and add a section on what is blocking us', channel: 'chat' });
    expect(r!.said).toContain('Here is a first outline to check.');
    expect(r!.said).toMatch(/\d\. What is blocking us\.\n/);
    expect(r!.said).toContain('Forward me the emails or upload the documents you want included.');
  });

  it('by email through POST dev/inbound-mail: ask, forward, outline, yes, and the report comes back as the reply (round 2, T8)', async () => {
    const { w, m, svc, mailed } = aService();
    const sent: { to: string; subject: string; text: string }[] = [];
    const email: any = { sendTheAssistantsReply: async (to: string, subject: string, text: string) => { sent.push({ to, subject, text }); return 'sent'; } };
    /* The one reading of the mail (change A, round 2), as the model reads her first mail: a request for a report. */
    const whatsapp: any = { openCheckInsFor: async () => [], theirCheckInAccount: async () => null, whatAMessageIs: async () => ({ is: 'document', checkInId: null, stops: false }), theirSessionsNow: async () => [], theCheckInsTheyRun: async () => [] };
    const client: any = { attachment: async (_id: any, a: any) => (a.contentBase64 ? Buffer.from(a.contentBase64, 'base64') : null), body: async () => null };
    const forwards = new AForwardFromATeamMemberService(w.prisma, email, documents, {} as any, whatsapp, client, {} as any, m.engine as any, undefined, undefined, svc);
    const route = new LocalInboundMailController({ applyEvent: (e: any) => forwards.handle(e) } as any);
    const before = { env: process.env.NODE_ENV, allow: process.env.ALLOW_LOCAL_INBOUND_MAIL };
    process.env.NODE_ENV = 'development'; process.env.ALLOW_LOCAL_INBOUND_MAIL = 'true';
    try {
      const from = 'ebele@acme.test';
      await route.inject({ from, organizationSlug: 'acme', subject: 'Report', text: 'Please put together a report on my departments.' });
      expect(sent[0].text).toContain('You can reply to this email with them attached, or forward them to assistant+acme@myground.work.');
      await route.inject({ from, organizationSlug: 'acme', subject: 'Fwd: March figures', text: '---------- Forwarded message ---------\nMarch deliveries were 412, up from 380 in February.' });
      expect(sent[1].text).toContain('I have the email "March figures" you forwarded. I am reading all of it now');
      await allRead(svc, w);
      await route.inject({ from, organizationSlug: 'acme', subject: 'Re: Report', text: "That's everything, send me the outline.\n\nOn Fri, Groundwork wrote:\n> earlier" });
      expect(sent[2].text).toContain('Here is a first outline to check.');
      await route.inject({ from, organizationSlug: 'acme', subject: 'Re: Report', text: 'Yes, looks good.' });
      expect(sent[3].subject).toBe('Re: Report');
      expect(sent[3].text).toContain('I will email it to you, with the Word and Excel files, when it is ready.');
      await svc.whenWritten(w.requests[0].id);
      /* Changed 30 December 2026: the email is short and the findings are in the attached files; what the report says is read from the record. */
      expect(mailed[0].text).toContain('It’s made from 1 document you gave me. The files are attached.');
      expect(w.requests[0].report).toContain('2. March deliveries were 412, up from 380 in February. This is from March figures.');
      expect(w.requests[0]).toMatchObject({ status: 'built', channel: 'email' });
    } finally {
      process.env.NODE_ENV = before.env;
      if (before.allow === undefined) delete process.env.ALLOW_LOCAL_INBOUND_MAIL; else process.env.ALLOW_LOCAL_INBOUND_MAIL = before.allow;
    }
  });
});

describe('a finding in the chat names the documents it rests on (the documents test, 24 November 2026)', () => {
  it('names up to three documents, counts the rest, and says plainly when nothing backs a line', async () => {
    const { theReportInTheChat } = await import('./the-report-files');
    const doc = (n: number) => ({ id: `material:${n}`, kind: 'material' as const, label: `the document R${n}.docx you uploaded`, name: `R${n}.docx`, text: '' });
    const w: any = {
      title: 'The year', summary: [{ text: 'It was a busy year', sources: [doc(1)] }],
      knowFirst: [
        { text: 'The same error came back in fifteen weeks', sources: [doc(1), doc(2), doc(3), doc(4), doc(5)] },
        { text: 'The fair was paid twice', sources: [doc(1), doc(2)] },
        { text: 'The van is booked for April', sources: [] },
      ],
      patterns: [], sections: [], decisions: [], register: [], gaps: [], evidence: [], sources: [doc(1)],
    };
    const said = theReportInTheChat(w, { on: new Date('2026-11-20T09:00:00Z'), documents: 5, went: { emailedTo: 'ebele@acme.test', sentHere: [] }, channel: 'chat' });
    expect(said).toContain('1. The same error came back in fifteen weeks. This is from R1.docx, R2.docx and 3 other documents.');
    expect(said).toContain('2. The fair was paid twice. This is from R1.docx and R2.docx.');
    expect(said).toContain('3. The van is booked for April. I could not find this in any of the documents, so treat it as unverified.');
    expect(said).toContain('written on 20 November 2026 from all 5 documents you gave me.');
  });

  /* 20-day run, D-062: a decision with no date read "This is needed no date recorded." */
  it('a decision with no date says so in a full sentence, and one with a date says when', async () => {
    const { theReportInTheChat } = await import('./the-report-files');
    const doc = { id: 'material:1', kind: 'material' as const, label: 'the document R1.docx you uploaded', name: 'R1.docx', text: '' };
    const w: any = {
      title: 'The year', summary: [], knowFirst: [], patterns: [], sections: [], register: [], gaps: [], evidence: [], sources: [doc],
      decisions: [
        { text: 'Move the paper checks for the vessels due on 6 and 8 January earlier', when: '', sources: [doc] },
        { text: 'Decide whether to replace the Ikeja van', when: 'by Friday 8 January', sources: [doc] },
      ],
    };
    const said = theReportInTheChat(w, { on: new Date('2027-01-05T09:00:00Z'), documents: 1, went: { emailedTo: 'achieng@mawefarms.test', sentHere: [] }, channel: 'chat' });
    expect(said).toContain('1. Move the paper checks for the vessels due on 6 and 8 January earlier. No date for this is on record.');
    expect(said).toContain('2. Decide whether to replace the Ikeja van. This is needed by Friday 8 January.');
    expect(said).not.toMatch(/This is needed no date/i);
  });

  /* The 21 December demo run, F2.8 and F4.E6: the title read "Abuja Government Liaison Office report", a name taken from a letter, for Halden Abuja. */
  /* Changed in round 9 (the 21 December demo run, F4.E6): the title's organisation is put in by code (theTitleWithItsPeriod), so the frame is
     told never to write it; the name from the organisation's own row still reaches the frame for the report's lines. */
  it('the frame is given the organisation\'s name from its own row, and told the title never names it', async () => {
    const { theFrameAsked, FRAME_THE_REPORT_PROMPT } = await import('./writing-the-report');
    expect(theFrameAsked({ today: new Date('2027-01-07T09:00:00Z'), organisation: 'Halden Abuja', asked: 'The quarterly report', sections: [], across: null, index: [] })).toContain("The organisation's name: Halden Abuja\nWhat they asked for: The quarterly report");
    expect(FRAME_THE_REPORT_PROMPT).toContain("Never the organisation's name either");
  });

  /* The 21 December demo run, F4.E6: Fatima's own report called her "the Head of Office"; the writers were never told who asked. */
  it('the sections and the frame are told who asked, and write to them as "you"', async () => {
    const { aSectionAsked, theFrameAsked, FRAME_THE_REPORT_PROMPT, WRITE_A_SECTION_PROMPT } = await import('./writing-the-report');
    const today = new Date('2027-01-11T09:00:00Z');
    const who = 'Fatima Bello, Head of Office';
    expect(aSectionAsked({ today, who, asked: 'A report', outline: [{ heading: 'Federal' }], heading: 'Federal', readings: [], across: null, index: [] })).toContain('Who asked for it, and reads it: Fatima Bello, Head of Office\nWhat they asked for: A report');
    expect(theFrameAsked({ today, who, asked: 'A report', sections: [], across: null, index: [] })).toContain('Who asked for it, and reads it: Fatima Bello, Head of Office');
    for (const p of [WRITE_A_SECTION_PROMPT, FRAME_THE_REPORT_PROMPT]) expect(p).toContain('they are "you", never their name, their role or "the leader" in the third person');
    /* Nobody known: nothing is said, and the request reads as before. */
    expect(theFrameAsked({ today, asked: 'A report', sections: [], across: null, index: [] })).not.toContain('Who asked');
  });

  /* The 21 December demo run, F4.E6: Halden Abuja began on 4 January 2027, and its October to December report listed the quarter's logs as gaps. */
  it('a period before the organisation began is told as where the record starts, never as gaps', async () => {
    const { theAskWithItsPeriod } = await import('./the-report-on-request');
    const quarter = { said: 'October to December 2026', from: new Date('2026-10-01T00:00:00Z'), to: new Date('2026-12-31T00:00:00Z') };
    const began = new Date('2027-01-04T09:00:16Z');
    const told = theAskWithItsPeriod({ asked: 'Send me the report for October to December.' }, quarter, [], began);
    expect(told).toContain('The organisation began using Groundwork on 4 January 2027, so its record starts that day.');
    expect(told).toContain('Never list what came before that day as a gap, as missing, or as records needed.');
    /* A period wholly after it says nothing of the sort. */
    expect(theAskWithItsPeriod({ asked: 'A report for this week.' }, { said: 'this week', from: new Date('2027-01-11T00:00:00Z'), to: new Date('2027-01-15T00:00:00Z') }, [], began)).not.toContain('record starts');
  });

  /*
   * CHANGED (the 21 December demo run, recording 9, F5.E7): the writers were told to say where the record starts themselves. They said it in
   * three sections with no source behind it, and the Word file printed "I could not find this in any of the documents, so treat it as
   * unverified." under one. Groundwork now says it once, at the top of the chat, the Word and PDF files and the first slide, and the writers
   * are told not to.
   */
  it('where the record starts is said once, at the top, and never as an unverified line', async () => {
    const { theAskWithItsPeriod, theRecordStartsSaid } = await import('./the-report-on-request');
    const { theReportAsBlocks, theReportInTheChat, theReportAsSlides, UNVERIFIED } = await import('./the-report-files');
    const quarter = { said: 'October to December 2026', from: new Date('2026-10-01T00:00:00Z'), to: new Date('2026-12-31T00:00:00Z') };
    const began = new Date('2027-01-08T09:00:16Z');
    expect(theAskWithItsPeriod({ asked: 'Send me the report for October to December.' }, quarter, [], began)).toContain('Groundwork says so once, at the top of the report, so never say it yourself.');
    const doc = { id: 'material:1', kind: 'material' as const, label: "Tunde's letter from the ministry", name: "Tunde's letter from the ministry", text: '' };
    const w: any = { title: 'Government liaison report, October to December 2026', summary: [{ text: 'Two duty exemption requests are open', sources: [doc] }], knowFirst: [], patterns: [], sections: [], decisions: [], register: [], gaps: [], evidence: [], sources: [doc], recordStarts: theRecordStartsSaid(quarter, began) };
    const on = new Date('2027-01-11T09:00:00Z');
    /* Changed in recording 14, F4.E6: the day alone, with no "the day your organisation began using Groundwork". */
    const top = "Your organisation's record starts on 8 January 2027, so anything earlier is known only from the documents people gave.";
    for (const said of [theReportAsBlocks(w, on).map((b) => b.text).join('\n'), theReportInTheChat(w, { on, documents: 1, went: { emailedTo: 'fatima@halden.test', sentHere: [] }, channel: 'chat' })]) expect(said).not.toMatch(/Groundwork/);
    const word = theReportAsBlocks(w, on).map((b) => b.text).join('\n');
    const chat = theReportInTheChat(w, { on, documents: 1, went: { emailedTo: 'fatima@halden.test', sentHere: [] }, channel: 'chat' });
    console.log(`THE TOP OF HER WORD FILE\n${word.split('\n').slice(0, 2).join('\n')}\n\nTHE FIRST LINE IN THE CHAT\n${chat.split('\n')[0]}`);
    for (const said of [word, chat, theReportAsSlides(w, on)[0].lines.join('\n')]) expect(said.split(top).length - 1).toBe(1);
    expect(word).not.toContain(UNVERIFIED);
    /* A period after it began says nothing of it. */
    expect(theRecordStartsSaid({ said: 'this week', from: new Date('2027-01-11T00:00:00Z'), to: new Date('2027-01-15T00:00:00Z') }, began)).toBeNull();
  });

  /* 20-day run, D-140: written on 13 January, a decision asked for "by Wednesday 6 January 2027", and every decision with no date said so twice. */
  it('the writer is given today, a passed date reads as passed, and a missing date is said once', async () => {
    const { theReportInTheChat } = await import('./the-report-files');
    const { aSectionAsked, theFrameAsked, FRAME_THE_REPORT_PROMPT } = await import('./writing-the-report');
    const today = new Date('2027-01-13T09:00:00Z');
    expect(aSectionAsked({ today, asked: 'A report', outline: [{ heading: 'Freight' }], heading: 'Freight', readings: [], across: null, index: [] })).toContain('Today: Wednesday, 13 January 2027 (2027-01-13)');
    expect(theFrameAsked({ today, asked: 'A report', sections: [], across: null, index: [] })).toContain('Today: Wednesday, 13 January 2027 (2027-01-13)');
    expect(FRAME_THE_REPORT_PROMPT).toContain('A date before today has passed, so it is never when something is needed');
    expect(FRAME_THE_REPORT_PROMPT).toContain('do not say in the text that there is no date: Groundwork says that once, after the text.');
    const doc = { id: 'material:1', kind: 'material' as const, label: 'the document R1.docx you uploaded', name: 'R1.docx', text: '' };
    const w: any = {
      title: 'Freight operations report', summary: [], knowFirst: [], patterns: [], sections: [], register: [], gaps: [], evidence: [], sources: [doc],
      decisions: [
        { text: 'Have Musa Kiprono check the vessel papers before each arrival', when: 'now, as it was due on Wednesday 6 January 2027', sources: [doc] },
        { text: 'Decide whether the carriers are paid on their verbal word', when: '', sources: [doc] },
      ],
    };
    const said = theReportInTheChat(w, { on: today, documents: 1, went: { emailedTo: 'achieng@mawefarms.test', sentHere: [] }, channel: 'chat' });
    expect(said).toContain('1. Have Musa Kiprono check the vessel papers before each arrival. This is needed now, as it was due on Wednesday 6 January 2027.');
    expect(said).toContain('2. Decide whether the carriers are paid on their verbal word. No date for this is on record.');
    expect(said.match(/No date for this is on record\./g)).toHaveLength(1);
  });
});

/*
 * CHANGE C OF FIX-PLAN-ROUND-2 (Halden quarter test, 30 November 2026). Twelve requests and six revisions, by WhatsApp and by email, made no
 * file: one outline of 10 November took every later request, requests could only be Word and Excel, Excel had no formulas, and nothing was
 * sent on WhatsApp. Read here as Ebele reads it, on the phone and in her mail, with every file she gets opened.
 */
describe('a report request is its own, and the file is built and delivered (Halden round 2, change C)', () => {
  const { execFileSync } = require('child_process');
  const JSZip = require('jszip');
  const XLSX = require('xlsx');
  const pdfText = (b: Buffer): string => execFileSync(process.execPath, ['-e', `const {PDFParse}=require(${JSON.stringify(require.resolve('pdf-parse'))});(async()=>{const p=new PDFParse({data:Buffer.from(process.argv[1],'base64')});const r=await p.getText();process.stdout.write(r.text);await p.destroy();})()`, b.toString('base64')], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

  function onThePhone(sends: { ok: boolean } = { ok: true }) {
    const w = aWorld();
    const m = aModel();
    const mailed: { to: string; subject: string; text: string; files: { filename: string; content: Buffer }[] }[] = [];
    const email: any = { sendTheYearEndFiles: async (to: string, subject: string, text: string, files: any[], _key?: string, _replyTo?: string, _now?: boolean, laidOut?: string) => { mailed.push({ to, subject, text: laidOut ? theWordsOf({ html: laidOut }) : text, files }); return 'sent'; } };
    const phone: { files: { to: string; filename: string; caption: string; content: Buffer }[]; said: string[] } = { files: [], said: [] };
    const whatsapp: any = {
      lastWroteTo: async () => 'ours',
      sendFileOn: async (_via: string, _org: string, to: string, f: any, caption: string) => { if (!sends.ok) return { sent: false, error: 'Meta did not take the file' }; phone.files.push({ to, filename: f.filename, caption, content: f.content }); return { sent: true }; },
      sendOn: async (_via: string, _org: string, _to: string, text: string) => { phone.said.push(text); return { sent: true }; },
    };
    const svc = new ReportsOnRequestService(w.prisma, documents, m.engine as any, { getActive: async () => null } as any, null as any, email, whatsapp);
    return { w, m, mailed, phone, svc };
  }

  /* Asked outright, she is shown the outline first and her yes writes it (D-17-01): the first ask is never taken as the yes. */
  async function outrightThenYes(svc: any, a: any) {
    const first = await svc.start(a);
    expect(first!.said).toContain('Here is a first outline to check.');
    return svc.hear({ organizationId: a.organizationId, userId: a.userId, message: 'yes', channel: a.channel, replyTo: a.replyTo });
  }

  it('asked in Swahili on WhatsApp, the line that says it is ready comes out in Swahili, through the one translator (run 6, R6-27)', async () => {
    const { w, m, phone, svc } = onThePhone();
    const asked: string[] = [];
    (m.engine as any).respond = async (system: string, h: any[]) => { asked.push(system); return `[sw] ${h[0].content}`; };
    await outrightThenYes(svc, { organizationId: ORG, userId: 'u-ebele', message: 'Make me an exception report as an Excel file', channel: 'whatsapp', replyTo: { phone: '+2348000000001', language: 'sw' } });
    await svc.whenWritten(w.requests[0].id);
    expect(phone.said).toHaveLength(1);
    expect(phone.said[0].startsWith('[sw] Your report "')).toBe(true);
    expect(asked[0]).toBe(TRANSLATE_A_FIXED_LINE('Swahili'));
  });

  it('asked in English, the line goes as it is, with no call to put it into another language', async () => {
    const { w, m, phone, svc } = onThePhone();
    (m.engine as any).respond = async () => { throw new Error('no translation for English'); };
    await outrightThenYes(svc, { organizationId: ORG, userId: 'u-ebele', message: 'Make me an exception report as an Excel file', channel: 'whatsapp', replyTo: { phone: '+2348000000001', language: 'en' } });
    await svc.whenWritten(w.requests[0].id);
    expect(phone.said[0].startsWith('Your report "')).toBe(true);
  });

  /*
   * ASKED ON WHATSAPP, FOR EMAIL (channels month, run 11, R11-26). Amani wrote on WhatsApp "Can you put together a report on January for me to
   * read over the weekend? Email is better for that." and read that the files would come "here", on WhatsApp, after a line reciting the
   * check-in's long name twice. Where it goes is read from his words; the door he wrote on decides only when his words say nowhere.
   */
  it('asked on WhatsApp to have it by email, she is told plainly it will be emailed, and it goes by email only', async () => {
    const { w, mailed, phone, svc } = onThePhone();
    const r = await outrightThenYes(svc, { organizationId: ORG, userId: 'u-ebele', message: 'Can you put together an exception report on my departments for me to read over the weekend? Email is better for that.', channel: 'whatsapp', replyTo: { phone: '+2348000000001' } });
    console.log(`ASKED ON WHATSAPP FOR EMAIL, SHE READS\n${r!.said}`);
    expect(r!.said).toBe('Thank you. I am writing the report now. I will email it to you, with the Word and Excel files, when it is ready.');
    expect(w.requests[0].replyTo).toEqual({ phone: '+2348000000001', sendBy: 'email' });
    await svc.whenWritten(w.requests[0].id);
    expect(mailed.map((m) => m.to)).toEqual(['ebele@acme.test']);
    expect(phone.files).toEqual([]);
  });

  it('asked on WhatsApp to have it by email, with no email address on record, it still comes on WhatsApp and says so', async () => {
    const { w, phone, svc } = onThePhone();
    const had = w.prisma.user.findUnique;
    w.prisma.user.findUnique = async (q: any) => { const u = await had(q); return u ? { ...u, email: null } : u; };
    const r = await outrightThenYes(svc, { organizationId: ORG, userId: 'u-ebele', message: 'Can you put together an exception report on my departments? Email is better for that.', channel: 'whatsapp', replyTo: { phone: '+2348000000001' } });
    /* On a phone, with no kind of file named, it is a PDF, which a phone opens as it is (the 19 December demo recording, 18 December 2026; it was the Word and Excel files). */
    expect(r!.said).toBe('Thank you. I am writing the report now. I will send you the PDF file here when it is ready.');
    await svc.whenWritten(w.requests[0].id);
    expect(phone.files).toHaveLength(1);
  });

  /* the 19 December demo recording (18 December 2026): the quarterly report came back "I could not write the report just now" on her yes, and the same yes a
     minute later wrote it. A write that fails is tried once more before she is told; only a second failure is said. */
  it('a write that fails is tried again before she is told, and only a second failure is said', async () => {
    const was = ReportsOnRequestService.TRY_AGAIN_AFTER_MS;
    ReportsOnRequestService.TRY_AGAIN_AFTER_MS = 0;
    try {
      const once = onThePhone();
      const write = once.svc.writeItNow.bind(once.svc);
      let tries = 0;
      once.svc.writeItNow = (...a: any[]) => (++tries === 1 ? Promise.reject(new Error('the model was busy')) : (write as any)(...a));
      await outrightThenYes(once.svc, { organizationId: ORG, userId: 'u-ebele', message: 'Make me an exception report on my departments', channel: 'whatsapp', replyTo: { phone: '+2348000000001' } });
      await once.svc.whenWritten(once.w.requests[0].id);
      expect(tries).toBe(2);
      expect(once.phone.files).toHaveLength(1);
      expect(once.phone.said.join('\n')).not.toContain('I could not write the report just now');
      expect(once.w.requests[0].status).toBe('built');

      const twice = onThePhone();
      twice.svc.writeItNow = () => Promise.reject(new Error('the model was busy'));
      await outrightThenYes(twice.svc, { organizationId: ORG, userId: 'u-ebele', message: 'Make me an exception report on my departments', channel: 'whatsapp', replyTo: { phone: '+2348000000001' } });
      await twice.svc.whenWritten(twice.w.requests[0].id);
      expect(twice.phone.said.filter((x) => x.startsWith('I could not write the report just now'))).toHaveLength(1);
      expect(twice.w.requests[0].status).toBe('outline');
    } finally {
      ReportsOnRequestService.TRY_AGAIN_AFTER_MS = was;
    }
  });

  it('asked for outright on WhatsApp, it is written from her check-ins, sent there as each file she named, emailed too, and every file opens with its formulas', async () => {
    const { w, mailed, phone, svc } = onThePhone();
    const r = await outrightThenYes(svc, { organizationId: ORG, userId: 'u-ebele', message: 'Make me an exception report on my departments as a PDF, a PowerPoint and an Excel file', channel: 'whatsapp', replyTo: { phone: '+2348000000001' } });
    console.log(`EBELE ASKS ON WHATSAPP, AND READS AT ONCE\n${r!.said}`);
    expect(r!.said).toBe('Thank you. I am writing the report now. I will send you the PDF, PowerPoint and Excel files here when it is ready.');
    expect(w.requests[0]).toMatchObject({ formats: ['pdf', 'pptx', 'xlsx'], replyTo: { phone: '+2348000000001' } });
    await svc.whenWritten(w.requests[0].id);
    expect(w.requests[0].status).toBe('built');

    expect(phone.files.map((f) => [f.to, f.filename, f.caption])).toEqual([
      ['+2348000000001', 'How my departments are doing for Acme.pdf', 'Your report "How my departments are doing for Acme", as a PDF.'],
      ['+2348000000001', 'How my departments are doing for Acme.pptx', 'Your report "How my departments are doing for Acme", as a PowerPoint file.'],
      ['+2348000000001', 'How my departments are doing for Acme - actions register and evidence.xlsx', 'Your report "How my departments are doing for Acme", as an Excel file.'],
    ]);
    console.log(`AND THEN READS ON WHATSAPP\n${phone.said.join('\n')}`);
    /* The offer of check-ins for the gaps is said on WhatsApp too, where her yes is read against it (D-092). */
    expect(phone.said).toEqual(['Your report "How my departments are doing for Acme" is ready, as the PDF, PowerPoint and Excel files. I have sent them all to you here. I have emailed them to ebele@acme.test. I have kept this report, so you can ask me for it again at any time.\n\nThe report lists one gap your team should close before the final version. If you want, I can set up check-ins to ask the people who can close it for the updates. Tell me who should be asked, or say yes and I will start with the people named in the report.']);
    expect(mailed).toHaveLength(1);
    expect(mailed[0]).toMatchObject({ to: 'ebele@acme.test', subject: 'Your report: How my departments are doing for Acme' });
    expect(mailed[0].text).toContain('The files are attached');

    const [pdf, pptx, xlsx] = phone.files.map((f) => f.content);
    expect(pdfText(pdf)).toContain('How my departments are doing for Acme');
    const deck = await JSZip.loadAsync(pptx);
    const slides = await Promise.all(Object.keys(deck.files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).map((n) => deck.file(n).async('string')));
    expect(slides.join('')).toContain('Deliveries reconciled');
    expect(slides.join('')).toContain('<a:tbl>');
    const book = XLSX.read(xlsx, { type: 'buffer', cellFormula: true });
    /* Group 15: the register is counted by priority on a sheet of its own, by formula (the one register layout, R82). */
    /* Changed 27 December 2026 (recording 21, F2.8A): this report worked out no figures, so its evidence sheet would be a header row alone, and is left out. */
    expect(book.SheetNames).toEqual(['Deliveries reconciled', 'Actions register', 'How many, by priority', 'Gaps', 'Documents read']);
    /* Changed for the report style (D-045): each sheet opens with its point in a title row, so the register's table and the counts start on row 3. */
    expect([book.Sheets['How many, by priority'].B4.f, book.Sheets['How many, by priority'].B4.v]).toEqual([`COUNTIF('Actions register'!$F$4:$F$4,"High")`, 1]);
    const rec = book.Sheets['Deliveries reconciled'];
    /* The difference on every row, and the totals under the figures, are formulas over the rows they come from, with their values set. */
    expect([rec.D4.f, rec.D4.v, rec.D5.f, rec.D5.v]).toEqual(['B4-C4', 50, 'B5-C5', -12]);
    expect([rec.A6.v, rec.B6.f, rec.B6.v, rec.C6.f, rec.C6.v, rec.D6.f, rec.D6.v]).toEqual(['Total', 'SUM(B4:B5)', 2000, 'SUM(C4:C5)', 1962, 'SUM(D4:D5)', 38]);
    /* Changed 27 December 2026 (recording 22, F2.8A): the register keeps each amount as a number and has no total, because two actions on one item counted its amount twice. */
    expect([book.Sheets['Actions register'].G4.t, book.Sheets['Actions register'].G4.v]).toEqual(['n', 40000]);
    expect(book.Sheets['Actions register'].G5).toBeUndefined();
  });

  it('a new request while an outline waits starts its own on WhatsApp, and the outline waiting still waits', async () => {
    const { w, svc } = onThePhone();
    await svc.start({ organizationId: ORG, userId: 'u-ebele', message: 'report on my departments', channel: 'whatsapp' });
    await svc.hear({ organizationId: ORG, userId: 'u-ebele', message: 'ready for the outline', channel: 'whatsapp' });
    expect(w.requests[0].status).toBe('outline');
    const said = await svc.onWhatsApp({ organizationId: ORG, userId: 'u-ebele', arrived: { kind: 'text', text: 'Now I need an exception report as a PowerPoint' }, fetchMedia: async () => null, from: '+2348000000001' });
    console.log(`EBELE ASKS FOR ANOTHER REPORT WHILE AN OUTLINE WAITS, AND READS\n${said}`);
    /* Changed for the 19 December demo run (issue 10): the outline she has not answered yet is kept, not closed. */
    expect(said).toMatch(/^Here is a first outline to check\./);
    /* The new one waits at its outline for her yes (D-17-01). */
    expect(w.requests.map((r) => [r.status, r.formats])).toEqual([['outline', []], ['outline', ['pptx']]]);
  });

  it('an outline nobody answered for two days says how long it waited when the next request comes', async () => {
    const { w, svc } = onThePhone();
    await svc.start({ organizationId: ORG, userId: 'u-ebele', message: 'report on my departments', channel: 'chat' });
    await svc.hear({ organizationId: ORG, userId: 'u-ebele', message: 'ready for the outline', channel: 'chat' });
    w.requests[0].updatedAt = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
    const said = (await svc.start({ organizationId: ORG, userId: 'u-ebele', message: 'report on the warehouse', channel: 'chat' }))!.said;
    expect(said).toMatch(/^The outline for the report you asked for on \d+ \w+ 2026 waited 3 days without an answer, so I have closed it and started on this one\./);
  });

  it('when WhatsApp does not take the file, she is never told it went there', async () => {
    const { w, phone, svc } = onThePhone({ ok: false });
    await outrightThenYes(svc, { organizationId: ORG, userId: 'u-ebele', message: 'Make me an exception report as an Excel file', channel: 'whatsapp', replyTo: { phone: '+2348000000001' } });
    await svc.whenWritten(w.requests[0].id);
    expect(phone.said).toEqual(['Your report "How my departments are doing for Acme" is ready, as the Excel file. I could not send the file to you here. I have emailed it to ebele@acme.test. I have kept this report, so you can ask me for it again at any time.\n\nThe report lists one gap your team should close before the final version. If you want, I can set up check-ins to ask the people who can close it for the updates. Tell me who should be asked, or say yes and I will start with the people named in the report.']);
  });

  it('asked by email, the file comes back as the reply in her thread, attached', async () => {
    const { w, mailed, phone, svc } = onThePhone();
    const r = await outrightThenYes(svc, { organizationId: ORG, userId: 'u-ebele', message: 'Report\n\nPlease make an exception report as an Excel file.', channel: 'email', replyTo: { email: 'ebele.dagogo@acme.test', subject: 'Re: Report' } });
    expect(r!.said).toContain('I will email it to you, with the Excel file, when it is ready.');
    await svc.whenWritten(w.requests[0].id);
    expect(phone.files).toHaveLength(0);
    expect(mailed).toHaveLength(1);
    expect(mailed[0]).toMatchObject({ to: 'ebele.dagogo@acme.test', subject: 'Re: Report' });
    expect(mailed[0].files.map((f) => f.filename)).toEqual(['How my departments are doing for Acme.xlsx']);
    console.log(`EBELE READS IN HER MAIL\n${mailed[0].text}`);
    expect(mailed[0].text).toContain('The files are attached.');
    /* What she reads afterwards in the record says it was emailed, because it was. */
    expect(w.requests[0].report).toContain('I have emailed it to ebele.dagogo@acme.test.');
  });

  it('a report already written is sent again as the kind of file she asks for now, made from the one record kept', async () => {
    const { w, phone, svc } = onThePhone();
    await outrightThenYes(svc, { organizationId: ORG, userId: 'u-ebele', message: 'Make me an exception report as an Excel file', channel: 'whatsapp', replyTo: { phone: '+2348000000001' } });
    await svc.whenWritten(w.requests[0].id);
    const again = await svc.start({ organizationId: ORG, userId: 'u-ebele', message: 'Send me that again as a PDF', channel: 'whatsapp', replyTo: { phone: '+2348000000001' } });
    expect(phone.files.map((f) => f.filename).slice(-1)).toEqual(['How my departments are doing for Acme.pdf']);
    expect(again!.said).toBe('Your report "How my departments are doing for Acme" is ready, as the PDF file. I have sent it to you here. I have emailed it to ebele@acme.test. I have kept this report, so you can ask me for it again at any time.\n\nThe report lists one gap your team should close before the final version. If you want, I can set up check-ins to ask the people who can close it for the updates. Tell me who should be asked, or say yes and I will start with the people named in the report.');
    expect(w.requests).toHaveLength(1);
    expect(w.requests[0].formats).toEqual(['pdf']);
  });
});

/*
 * THE DOCUMENTS ALREADY IN HER CHECK-INS ARE SOURCES (Halden round 3, group 15; R102). Ebele asked for a report and was told "I do not have the
 * cash book" and "Please forward the documents", while the cash book was in her own check-in. Every document in a check-in she runs or takes
 * part in is a source, through the one rule for who may open a document: a file shared with the check-in, never somebody's own file, never a
 * file only another lead may open, and nothing from a check-in she is not in.
 */
describe('the documents already in her check-ins', () => {
  function withDocuments() {
    const w = aWorld();
    const sent = new Date('2026-11-03T09:00:00Z');
    const docs: any[] = [
      { id: 'd-cash', groundId: 'g-dispatch', participantId: 'pa-t', visibility: 'OPEN', fileName: 'image-wamid.in.f377295b3b194180.jpeg', isConversation: false, createdAt: sent,
        holds: { called: 'cash book for week 13', sentBy: { participantId: 'pa-t', name: 'Tunde Ade' }, sentOn: sent.toISOString() }, content: 'Cash book, week 13. Closing balance ₦1,205,400.' },
      { id: 'd-own', groundId: 'g-dispatch', participantId: 'pa-t', visibility: 'OWN', fileName: 'tunde-notes.txt', isConversation: false, createdAt: sent, holds: null, content: 'My own notes about the van.' },
      { id: 'd-closed', groundId: 'g-budget', participantId: 'pe-r', visibility: 'CLOSED', fileName: 'budget-lead-only.pdf', isConversation: false, createdAt: sent, holds: null, content: 'Only Ruth reads this.' },
      { id: 'd-finance', groundId: 'g-finance', participantId: 'pd-r', visibility: 'OPEN', fileName: 'month-end.pdf', isConversation: false, createdAt: sent, holds: null, content: 'Month-end close.' },
    ];
    const grounds = [...['g-dispatch', 'g-warehouse', 'g-plan', 'g-budget', 'g-finance']];
    const all = (w.prisma.ground.findUnique as any);
    const original = w.prisma.ground.findMany;
    /* The documents' read asks which check-ins she runs or takes part in (an OR the fake's plain match does not read), with her own place in each. */
    w.prisma.ground.findMany = async (q: any) => {
      if (!q?.where?.OR) return original(q);
      const out: any[] = [];
      for (const id of grounds) {
        const g = await all({ where: { id } });
        if (q.where.id && q.where.id !== g.id) continue;
        const mine = g.participants.filter((p: any) => p.userId === 'u-ebele');
        if (g.initiatorId === 'u-ebele' || mine.length) out.push({ id: g.id, initiatorId: g.initiatorId, participants: mine.map((p: any) => ({ id: p.id })) });
      }
      return out;
    };
    w.prisma.groundDocument = {
      findMany: async ({ where: q }: any) => docs.filter((d) => d.groundId === q.groundId && (!q.OR || q.OR.some((c: any) => Object.entries(c).every(([k, v]) => d[k] === v)))),
    };
    return w;
  }

  it('Ebele is told she already has the cash book from her check-in, by what it is, and is not asked to send it', async () => {
    const { svc } = aService(withDocuments());
    const r = await svc.start({ organizationId: ORG, userId: 'u-ebele', message: 'Can you prepare a report on my departments?', channel: 'chat' });
    expect(r!.said).toContain('I already have the one document sent in the check-ins you can read, which is Tunde\'s cash book for week 13, 3 November, so you do not need to send it again.');
    expect(r!.said).toContain('If you want anything else included, forward me the emails or send me the documents.');
    expect(r!.said).not.toMatch(/image-wamid|tunde-notes|budget-lead-only|month-end/);
  });

  it('the outline and the writer are given the cash book, and never a file she may not open', async () => {
    const w = withDocuments();
    const { svc, m } = aService(w);
    const r = await svc.start({ organizationId: ORG, userId: 'u-ebele', message: 'can you show me the outline first and add a section on what is blocking us', channel: 'chat' });
    expect(r!.said).toContain('What the March figures say.');
    expect(r!.said).not.toContain('cash book');
    expect(w.requests[0].outline.sections.find((x: any) => x.heading.startsWith('What the March figures')).sourceIds.some((id: string) => id.startsWith('document:'))).toBe(true);
    const asked = m.sent.filter((x) => x.schema === 'the_outline').map((x) => x.content).join('\n');
    expect(asked).toMatch(/- D1: Tunde's cash book for week 13, 3 November, in "Dispatch weekly"\. Cash book, week 13\. Closing balance ₦1,205,400\./);
    expect(asked).not.toMatch(/My own notes|Only Ruth reads this|Month-end close/);
  });

  it('Amina, who is not in that check-in, never gets it', async () => {
    const w = withDocuments();
    const { svc } = aService(w);
    const amina = await svc.start({ organizationId: ORG, userId: 'u-amina', message: 'I need a report on my department', channel: 'chat' });
    expect(amina!.said).not.toMatch(/cash book|already have the/);
  });
});

/*
 * HER ANSWER TO THE OUTLINE IS HER ANSWER (channels month, run 6, R6-31). Wairimu asked by email for an annual report, sent a document, and got
 * an outline of 6 sections. Six days later she answered it: "This is much better. One thing: since you wrote it, the Kwale boreholes reached
 * 1,300 households in January. Should that go in, even though it is after December?" The reading took her question as not about the report,
 * so the door after it called start, which closed her outline ("waited 5 days without an answer") and began again from nothing; that one sent
 * "It has 0 sections." and her "send me the final version as a PDF or Word file" got no report. Her words here are hers, word for word.
 */
describe('her answer to the outline changes it, and her yes writes it (run 6, R6-31)', () => {
  const KWALE = 'Hello,\n\nThis is much better. One thing: since you wrote it, the Kwale boreholes reached 1,300 households in January. Should that go in, even though it is after December?\n\nWairimu';
  const FINAL = 'Hello,\n\nPlease send me the final version as a PDF or Word file. I need to print copies for Friday.\n\nWairimu';
  const ask = { organizationId: ORG, userId: 'u-ebele' };
  const thread = { email: 'ebele@acme.test', subject: 'Re: Annual report' };
  const mail = (newWords: string) => ({ ...ask, subject: 'Re: Annual report', newWords, wholeBody: newWords, hasFiles: false, files: async () => [], replyTo: thread });

  async function toHerOutline() {
    const { svc, w, m, mailed } = aService();
    await svc.start({ ...ask, message: "Annual report\n\nI need to put together an annual report and don't know where to start.", channel: 'email', replyTo: thread });
    await svc.byEmail({ ...ask, subject: 'Annual report', newWords: 'Here is what we did this year.', wholeBody: 'Here is what we did this year.', hasFiles: true, files: async () => [{ name: 'kijani-projects-2026.docx', mimeType: 'text/plain', bytes: Buffer.from('March deliveries were 412.') }], replyTo: thread });
    await allRead(svc, w);
    const first = await svc.byEmail(mail('Hello,\n\nThank you. Please make it more about outcomes than activities, and add a one-page executive summary at the start. The donors care most about how many households and pupils now have water.\n\nWairimu'));
    expect(first).toContain('Here is a first outline to check.');
    /* Six days pass before she answers. */
    w.requests[0].updatedAt = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000);
    return { svc, w, m, mailed };
  }

  it('her question about the Kwale figure, six days on, changes the outline she has, and nothing is closed', async () => {
    const { svc, w } = await toHerOutline();
    const said = await svc.byEmail(mail(KWALE));
    console.log(`WAIRIMU ANSWERS HER OUTLINE SIX DAYS ON, AND READS\n${said}`);
    expect(said).toContain('Here is the outline with your changes.');
    expect(said).toContain('The Kwale boreholes reached 1,300 households in January 2027, after the year the report covers.');
    expect(said).not.toMatch(/closed|0 sections|I can put that report together/);
    expect(w.requests.map((r) => r.status)).toEqual(['outline']);
  });

  it('the door after the reading never closes her outline: words the open report reads as about something else are left for Ask', async () => {
    const { svc, w } = await toHerOutline();
    expect(await svc.start({ ...ask, message: 'When is my next check-in?', channel: 'email', replyTo: thread })).toBeNull();
    expect(w.requests.map((r) => r.status)).toEqual(['outline']);
  });

  it('"send me the final version as a PDF or Word file" writes the report with her answer in it, and emails her both files', async () => {
    const { svc, w, m, mailed } = await toHerOutline();
    await svc.byEmail(mail(KWALE));
    const said = await svc.byEmail(mail(FINAL));
    console.log(`WAIRIMU ASKS FOR THE FINAL VERSION, AND READS\n${said}`);
    expect(said).toBe('Thank you. I am writing the report from both your documents now. I will email it to you, with the PDF and Word files, when it is ready.');
    await svc.whenWritten(w.requests[0].id);
    expect(w.requests[0].status).toBe('built');
    expect(mailed).toHaveLength(1);
    expect(mailed[0].to).toBe('ebele@acme.test');
    expect(mailed[0].subject).toBe('Re: Annual report');
    expect(mailed[0].files.map((f) => f.filename.split('.').pop())).toEqual(['pdf', 'docx']);
    /* What she said since she asked reaches the writer, not only the outline's headings. */
    const toTheWriter = m.sent.filter((s) => s.schema === 'a_section_from_the_readings').map((s) => s.content).join('\n');
    expect(toTheWriter).toContain('the Kwale boreholes reached 1,300 households in January');
    expect(toTheWriter).toContain('Please make it more about outcomes than activities');
  });

  it('an outline with nothing to write from is never sent or kept: she is told what to send', async () => {
    const { svc, w } = aService();
    await svc.start({ ...ask, message: "Annual report\n\nI need to put together an annual report and don't know where to start.", channel: 'email', replyTo: thread });
    (svc as any).sources = async () => [];
    const said = await svc.byEmail(mail('Hello,\n\nI am ready for the outline.\n\nWairimu'));
    console.log(`WITH NOTHING TO WRITE FROM, SHE READS\n${said}`);
    expect(said).toBe("I have nothing to write this report from yet, so I have no outline to send you.\n\nForward me the emails or send me the documents you want included. You can reply to this email with them attached, or forward them to assistant+acme@myground.work.\n\nWhen you have sent them, tell me, and I'll send you a first outline to check.");
    expect(said).not.toMatch(/0 sections/);
    expect(w.requests[0].status).toBe('gathering');
  });
});

/*
 * HER OWN FILE, SENT BACK (channels month, run 6, R6-30). Zawadi emailed her Friday spending sheet on 22 January, and on 11 February wrote on
 * WhatsApp "Send me the spending sheet I sent you the other Friday." She got the opening of a new report. The reading is now given the files
 * she sent, so it tells "send me back what I sent" from "write me a report", and the file goes back to her, the person who sent it.
 */
describe('a file she sent, asked back, is sent back to her (run 6, R6-30)', () => {
  const ASKED = 'Send me the spending sheet I sent you the other Friday.';
  const zawadi = { organizationId: ORG, userId: 'u-zawadi', channel: 'whatsapp' as const, replyTo: { phone: '+254711200005' } };

  function herPhone(bytes: Buffer | null, forwards?: any[]) {
    const w = aWorld();
    const m = aModel();
    const users = w.prisma.user.findUnique;
    w.prisma.user.findUnique = async (q: any) => (q.where.id === 'u-zawadi' ? { id: 'u-zawadi', role: 'MEMBER', email: 'zawadi@tumaini.test', firstName: 'Zawadi', phoneNumber: '+254711200005' } : users(q));
    const rows = forwards ?? [
      { id: 'f-2', providerId: 'em-2', fromAddress: 'zawadi@tumaini.test', userId: 'u-zawadi', subject: 'Garage payment', attachments: [{ id: 'a2', fileName: 'mwembe-receipt.jpg', mimeType: 'image/jpeg' }], receivedAt: new Date('2027-01-27T08:10:00Z') },
      { id: 'f-1', providerId: 'em-1', fromAddress: 'zawadi@tumaini.test', userId: 'u-zawadi', subject: 'Friday spending report', attachments: [{ id: 'a1', fileName: 'spending-breakdown.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }], receivedAt: new Date('2027-01-22T12:40:00Z') },
    ];
    w.prisma.inboundForward.findMany = async () => rows;
    const phone: { to: string; filename: string; content: Buffer }[] = [];
    const whatsapp: any = { lastWroteTo: async () => 'ours', sendFileOn: async (_v: string, _o: string, to: string, f: any) => { phone.push({ to, filename: f.filename, content: f.content }); return { sent: true }; }, sendOn: async () => ({ sent: true }) };
    const mailClient: any = { attachment: async (emailId: string, meta: any) => (emailId === 'em-1' && meta.id === 'a1' ? bytes : null), body: async () => null };
    const svc = new ReportsOnRequestService(w.prisma, documents, m.engine as any, { getActive: async () => null } as any, null as any, { sendTheYearEndFiles: async () => 'sent' } as any, whatsapp, mailClient);
    return { w, m, phone, svc };
  }

  it('the spending sheet she emailed on Friday 22 January goes back to her on WhatsApp, and no report starts', async () => {
    const { w, m, phone, svc } = herPhone(Buffer.from('the spending sheet'));
    const said = (await svc.start({ ...zawadi, message: ASKED }))!.said;
    console.log(`ZAWADI ASKS FOR HER SPENDING SHEET BACK, AND READS\n${said}`);
    expect(said).toBe('Here is spending-breakdown.xlsx, which you emailed me on Friday 22 January 2027 with "Friday spending report".');
    expect(phone).toEqual([{ to: '+254711200005', filename: 'spending-breakdown.xlsx', content: Buffer.from('the spending sheet') }]);
    expect(w.requests).toHaveLength(0);
    /* The reading was given what she sent, each with its day, so "the other Friday" can be read. */
    expect(m.sent.find((s) => s.schema === 'what_they_mean_about_the_report')!.content).toContain('Files they sent Groundwork themselves:\n1. mwembe-receipt.jpg, which you emailed me on Wednesday 27 January 2027 with "Garage payment"\n2. spending-breakdown.xlsx, which you emailed me on Friday 22 January 2027 with "Friday spending report"');
  });

  it('when the file itself cannot be had, she is told plainly which one it found', async () => {
    const { phone, svc } = herPhone(null);
    const said = (await svc.start({ ...zawadi, message: ASKED }))!.said;
    expect(said).toBe('The file you mean is spending-breakdown.xlsx, which you emailed me on Friday 22 January 2027 with "Friday spending report". I kept what it says, but not the file itself, so I cannot send it back. You will find it in the email you sent me that day.');
    expect(phone).toHaveLength(0);
  });

  it('when she has sent nothing, she is told so, and no report starts', async () => {
    const { w, svc } = herPhone(null, []);
    const said = (await svc.start({ ...zawadi, message: ASKED }))!.said;
    expect(said).toBe('I cannot find any file you have sent me, so I have nothing to send back. If you send it again, I will keep it.');
    expect(w.requests).toHaveLength(0);
  });
});

/*
 * HER GO-AHEAD IS THE GO-AHEAD, AND HER REPORT IS NEVER LOST (channels month, run 11, R11-16). Wairimu asked by email for an annual report and
 * was asked who would read it and which period it covers. She answered both, attached her projects document and wrote "Please go ahead.", and
 * was told to reply again when she was ready for the outline. A week later "How is the report coming along?" was answered "I do not have any
 * details about that report yet." Her words here are hers, word for word.
 */
describe('her go-ahead with her document starts the outline, and asking where it stands says so (run 11, R11-16)', () => {
  const ask = { organizationId: ORG, userId: 'u-ebele' };
  const thread = { email: 'ebele@acme.test', subject: 'Re: Annual report' };
  const GO_AHEAD = 'Hello,\n\nComing back to the annual report. It is for our board meeting on Friday 12 February, and it will be read by the board and our two main donors. It should cover January to December 2026.\n\nI have attached the summary of our three projects for the year. Please go ahead.\n\nWairimu';
  const HOW_IS_IT = 'Hello,\n\nHow is the report coming along? The board meets on 12 February and I would like to read a draft next week.\n\nWairimu';
  const withHerDocument = (newWords: string) => ({ ...ask, subject: 'Re: Annual report', newWords, wholeBody: newWords, hasFiles: true, files: async () => [{ name: 'kijani-projects-2026.docx', mimeType: 'text/plain', bytes: Buffer.from('Three projects: Kwale boreholes, Kilifi schools, Taita clinics.') }], replyTo: thread });
  const words = (newWords: string) => ({ ...ask, subject: 'Re: Annual report', newWords, wholeBody: newWords, hasFiles: false, files: async () => [], replyTo: thread });

  it('"Please go ahead" with her document attached gets the outline in the same reply, and her words are not kept as an email she forwarded', async () => {
    const { svc, w } = aService();
    await svc.start({ ...ask, message: "Annual report\n\nI need to put together an annual report and don't know where to start.", channel: 'email', replyTo: thread });
    const said = await svc.byEmail(withHerDocument(GO_AHEAD));
    console.log(`WAIRIMU SAYS GO AHEAD WITH HER DOCUMENT, AND READS\n${said}`);
    expect(said).toMatch(/^Thank you\. I have the document kijani-projects-2026\.docx you emailed\.\n\nHere is a first outline to check\./);
    expect(said).not.toMatch(/ready for the outline|you forwarded|I am reading/);
    expect(w.requests.map((r) => r.status)).toEqual(['outline']);
    expect(w.materials.map((m) => m.name)).toEqual(['kijani-projects-2026.docx']);
  });

  it('a week later, "How is the report coming along?" is told the outline waits for her, and is sent it again', async () => {
    const { svc, w } = aService();
    await svc.start({ ...ask, message: "Annual report\n\nI need to put together an annual report and don't know where to start.", channel: 'email', replyTo: thread });
    await svc.byEmail(withHerDocument(GO_AHEAD));
    const said = await svc.byEmail(words(HOW_IS_IT));
    console.log(`WAIRIMU ASKS HOW HER REPORT IS COMING ALONG, AND READS\n${said}`);
    expect(said).toContain('The report you asked for is still waiting for you to check its outline. It has 3 sections.');
    expect(said).not.toMatch(/do not have any details/);
    expect(w.requests.map((r) => r.status)).toEqual(['outline']);
  });

  /* R13-13: her second ask, that she has not had the revised version, was sent the same outline message word for word. */
  const NOT_RECEIVED = 'Hello,\n\nI have not received the revised version yet. Could you send it by Monday?\n\nWairimu';
  it('"I have not received the revised version yet" is answered by the model from where it stands, and what it is told is her words and the last message', async () => {
    const { svc, m } = aService();
    const told: string[] = [];
    const extract = m.engine.extract;
    (m.engine as any).extract = async (system: string, history: any[], schema: any): Promise<any> => {
      if (schema.name !== 'a_reply_while_the_outline_waits') return extract(system, history, schema);
      told.push(String(history[0]?.content ?? ''));
      if (!/revised version/.test(String(history[0]?.content ?? ''))) return null;
      return { reply: "No changes have come from you, so there is no revised version yet. If the outline I sent is right, say so and you'll have the report well before Monday." };
    };
    await svc.start({ ...ask, message: "Annual report\n\nI need to put together an annual report and don't know where to start.", channel: 'email', replyTo: thread });
    await svc.byEmail(withHerDocument(GO_AHEAD));
    const first = await svc.byEmail(words(HOW_IS_IT));
    const second = await svc.byEmail(words(NOT_RECEIVED));
    console.log(`WAIRIMU SAYS SHE HAS NOT HAD THE REVISED VERSION, AND READS\n${second}`);
    expect(second).toBe("No changes have come from you, so there is no revised version yet. If the outline I sent is right, say so and you'll have the report well before Monday.");
    expect(second).not.toBe(first);
    expect(told[told.length - 1]).toContain('I have not received the revised version yet. Could you send it by Monday?');
    expect(told[told.length - 1]).toContain(`The last message Groundwork sent them:\n${first}`);
  });

  it('with no reply from the model, asking twice is never answered twice in the same words', async () => {
    const { svc } = aService();
    await svc.start({ ...ask, message: "Annual report\n\nI need to put together an annual report and don't know where to start.", channel: 'email', replyTo: thread });
    await svc.byEmail(withHerDocument(GO_AHEAD));
    const first = await svc.byEmail(words(HOW_IS_IT));
    const second = await svc.byEmail(words(NOT_RECEIVED));
    expect(second).not.toBe(first);
    expect(second).toBe('Nothing has changed since the outline I sent you, because no changes have come from you. If it is right, say so and I will write the report straight away. If not, tell me what to change.');
  });

  it('asked where it stands before any go-ahead, the report moves on to its outline', async () => {
    const { svc, w } = aService();
    await svc.start({ ...ask, message: "Annual report\n\nI need to put together an annual report and don't know where to start.", channel: 'email', replyTo: thread });
    const said = await svc.byEmail(words(HOW_IS_IT));
    expect(said).toContain('Here is a first outline to check.');
    expect(w.requests.map((r) => r.status)).toEqual(['outline']);
  });
});

/*
 * A CHANGE TO A REPORT ALREADY SENT, AND A REPORT AGAIN AND AGAIN (channels month, run 11, R11-27 and R11-28), as the lead reads them.
 *
 * Amani's January report was emailed as the Word and Excel files. "Got it. Add a page on what we should fix in February." read "Here is a first
 * outline to check. It has 5 sections", with every section's sources recited. Wairimu wrote that the board want "a short report every quarter
 * from now on, starting with January to March" and was asked who would read it.
 */
describe('a report already sent is changed and sent again, and a report can come every quarter (R11-27, R11-28)', () => {
  it('asked on WhatsApp for a page more, the report is written again with it and emailed again, the way it went, saying what changed', async () => {
    const { svc, w, m, mailed } = aService();
    const ask = { organizationId: ORG, userId: 'u-ebele', channel: 'whatsapp' as const, replyTo: { phone: '+2348000000001' } };
    await svc.start({ ...ask, message: 'Can you prepare a report on my departments? Email is better for that.' });
    await svc.hear({ ...ask, message: "That's everything, send me the outline." });
    await svc.hear({ ...ask, message: 'Yes, looks good.' });
    await svc.whenWritten(w.requests[0].id);
    expect(mailed).toHaveLength(1);

    const said = (await svc.start({ ...ask, message: 'Got it. Add a page on what we should fix in February.' }))!.said;
    console.log(`EBELE ASKS FOR A PAGE MORE, AND READS\n${said}`);
    /* The reading of his words saw the report, where it went and as which files. */
    const reading = m.sent.filter((x) => x.schema === 'what_they_mean_about_the_report').slice(-1)[0].content;
    expect(reading).toMatch(/Reports already written for them, newest first:\n1\. "How my departments are doing for Acme", written on \d+ \w+ \d{4} and sent by email, as the Word and Excel files/);
    expect(said).toBe('Thank you. I am writing your report "How my departments are doing for Acme" again, with a new page, "What we should fix in February", from the same record. I will email it to you again, with the Word and Excel files, when it is ready.');
    expect(said).not.toContain('outline');
    await svc.whenWritten(w.requests[0].id);
    /* The same request, written again, and emailed to the same address, the email saying first what changed. */
    expect(w.requests).toHaveLength(1);
    expect(w.requests[0].status).toBe('built');
    expect(w.requests[0].outline.sections.map((x: any) => x.heading)).toContain('What we should fix in February');
    expect(mailed).toHaveLength(2);
    expect(mailed[1].to).toBe('ebele@acme.test');
    expect(mailed[1].text).toContain('This is your report "How my departments are doing for Acme" again, with a new page, "What we should fix in February".');
    expect(mailed[1].files.map((f) => f.filename)).toEqual(['How my departments are doing for Acme.docx', 'How my departments are doing for Acme - actions register and evidence.xlsx']);
    /* Said once: the line is cleared, so sending it again later does not say it changed. */
    expect(w.requests[0].outline.revised).toBeNull();
  });

  it('the board want a short report every quarter from January to March: it is set up, said back plainly, and the reader is not asked for', async () => {
    const { svc, w } = aService();
    const said = (await svc.start({ organizationId: ORG, userId: 'u-ebele', channel: 'email', replyTo: { email: 'ebele@acme.test', subject: 'Re: Board meeting' },
      message: 'The board meeting went well, thank you. They want a short report every quarter from now on, starting with January to March. Can you do that?' }))!.said;
    console.log(`EBELE ASKS FOR A REPORT EVERY QUARTER, AND READS\n${said}`);
    expect(said).toBe('Yes, I can do that. I will write you a short report for the board every quarter. The first one covers January to March 2027, from 1 January to 31 March 2027. I will write it from what happened in that time and send it to you by email to ebele@acme.test on Thursday 1 April 2027, the day after that quarter ends. After that, a new one comes every quarter the same way, each on the day after its quarter ends.');
    expect(said).not.toContain('who will read it');
    expect(w.requests).toHaveLength(1);
    expect(w.requests[0]).toMatchObject({ status: 'scheduled', outline: expect.objectContaining({ every: 'quarter' }) });
    /* Scheduled is not a report waiting on her: a new request does not close it. */
    expect(await svc.openRequestOf(ORG, 'u-ebele')).toBeNull();
  });

  it('when the quarter has ended, its report is written from that quarter and emailed, once, and the next quarter is set', async () => {
    const { svc, w, mailed } = aService();
    await svc.start({ organizationId: ORG, userId: 'u-ebele', channel: 'email', replyTo: { email: 'ebele@acme.test', subject: 'Re: Board meeting' }, message: 'Please send me a short report every quarter.' });
    expect(await svc.theReportsThatAreDue(new Date('2026-12-31T12:00:00Z'))).toBe(0);
    expect(await svc.theReportsThatAreDue(new Date('2027-01-01T06:00:00Z'))).toBe(1);
    await svc.whenWritten(w.requests[1].id);
    expect(w.requests[1]).toMatchObject({ status: 'built', periodFrom: new Date('2026-10-01'), periodTo: new Date('2026-12-31') });
    expect(w.requests[0]).toMatchObject({ status: 'scheduled', periodFrom: new Date('2027-01-01'), periodTo: new Date('2027-03-31') });
    expect(mailed).toHaveLength(1);
    expect(mailed[0].to).toBe('ebele@acme.test');
    /* Its own email, not a reply in the thread she asked in months before. */
    expect(mailed[0].subject).not.toBe('Re: Board meeting');
    expect(await svc.theReportsThatAreDue(new Date('2027-01-01T07:00:00Z'))).toBe(0);
  });
});

/* THE CASHFLOW REPORT COMES WITH NOBODY ASKING (the Busara run, B4.5). */
describe('the monthly cashflow report, for whoever holds the duty', () => {
  const money = (duties: Record<string, string>) => {
    const s = aService();
    const kept = new Map<string, any>();
    const holds: { now: Record<string, string> } = { now: duties };
    const byDuty: any[] = [];
    Object.assign(s.w.prisma, {
      organizationSuite: { findMany: async () => [{ organizationId: ORG, answers: holds.now }], findUnique: async ({ where: q }: any) => (q.organizationId_suite.suite === 'duties' ? { answers: holds.now } : null) },
      organizationMembership: { findUnique: async () => ({ role: 'MEMBER', heldForASeat: false }) },
      spendRequest: { findFirst: async () => ({ id: 's-1' }), findMany: async () => [] },
      platformSetting: {
        findUnique: async ({ where: q }: any) => kept.get(q.key) ?? null,
        create: async ({ data }: any) => { if (kept.has(data.key)) throw new Error('unique'); kept.set(data.key, data); return data; },
        delete: async ({ where: q }: any) => { kept.delete(q.key); },
      },
    });
    (s.svc as any).email.sendTheCashflowReport = async (to: string, subject: string, text: string, files: any[]) => { byDuty.push({ to, subject, text, files }); return 'held'; };
    return { ...s, holds, byDuty };
  };

  it('is set up once for each, written on the first of the next month, and says why it came and how to stop it', async () => {
    const { svc, w, byDuty, mailed } = money({ chiefExecutive: 'u-ebele', finance: 'u-ruth' });
    expect(await svc.theReportsThatAreDue(new Date('2027-01-10T06:00:00Z'))).toBe(0);
    await svc.theReportsThatAreDue(new Date('2027-01-10T07:00:00Z'));
    expect(w.requests.map((r) => [r.userId, r.status, r.channel, r.outline.every])).toEqual([['u-ebele', 'scheduled', 'email', 'month'], ['u-ruth', 'scheduled', 'email', 'month']]);
    expect(await svc.theReportsThatAreDue(new Date('2027-02-01T06:00:00Z'))).toBe(2);
    for (const r of w.requests.slice(2)) await svc.whenWritten(r.id);
    expect(byDuty.map((m) => m.to).sort()).toEqual(['ebele@acme.test', 'ruth@acme.test']);
    expect(byDuty[0].files.length).toBeGreaterThan(0);
    expect(byDuty[0].text).toContain('I write this for you every month, because you look after finance or are the chief executive. To change it or stop it, tell me so in Ask or on WhatsApp.');
    /* Never by the way a report somebody asked for goes, which no count holds. */
    expect(mailed).toEqual([]);
    expect(w.requests[0]).toMatchObject({ periodFrom: new Date('2027-02-01'), periodTo: new Date('2027-02-28') });
  });

  it('stopped, it never comes back; when the duty passes on, theirs stops and the next holder has it', async () => {
    const { svc, w, holds, byDuty } = money({ finance: 'u-ebele' });
    await svc.theReportsThatAreDue(new Date('2027-01-10T06:00:00Z'));
    w.requests[0].status = 'stopped';
    await svc.theReportsThatAreDue(new Date('2027-02-01T06:00:00Z'));
    expect(w.requests).toHaveLength(1);

    holds.now = { finance: 'u-ruth' };
    await svc.theReportsThatAreDue(new Date('2027-02-10T06:00:00Z'));
    holds.now = { finance: 'u-tunde' };
    await svc.theReportsThatAreDue(new Date('2027-03-01T06:00:00Z'));
    expect(w.requests.map((r) => [r.userId, r.status])).toEqual([['u-ebele', 'stopped'], ['u-ruth', 'stopped'], ['u-tunde', 'scheduled']]);
    expect(byDuty).toEqual([]);
  });

  it('nothing is set up where the organisation has no money on record', async () => {
    const { svc, w } = money({ finance: 'u-ebele' });
    w.prisma.spendRequest.findFirst = async () => null;
    await svc.theReportsThatAreDue(new Date('2027-01-10T06:00:00Z'));
    expect(w.requests).toEqual([]);
  });
});

describe('a report that comes again is changed or stopped by saying so (R11-28)', () => {
  const ask = { organizationId: ORG, userId: 'u-ebele', channel: 'email' as const, replyTo: { email: 'ebele@acme.test', subject: 'Re: Board meeting' } };
  const setUp = async (svc: ReportsOnRequestService) => svc.start({ ...ask, message: 'They want a short report every quarter from now on, starting with January to March.' });

  it('made monthly, it says the next one and when; asked to go to the treasurer too, it says plainly it goes only to her; stopped, none is written', async () => {
    const { svc, w } = aService();
    await setUp(svc);
    const monthly = (await svc.start({ ...ask, message: 'Make it every month instead.' }))!.said;
    console.log(`EBELE MAKES IT MONTHLY, AND READS\n${monthly}`);
    expect(monthly).toBe('From now on your short report for the board comes every month. The next one covers 1 January to 31 January 2027, and I will send it on Monday 1 February 2027.');
    expect(w.requests).toHaveLength(1);
    expect(w.requests[0]).toMatchObject({ status: 'scheduled', periodFrom: new Date('2027-01-01'), periodTo: new Date('2027-01-31'), outline: expect.objectContaining({ every: 'month' }) });

    const treasurer = (await svc.start({ ...ask, message: 'Send it to the treasurer too.' }))!.said;
    expect(treasurer).toBe('I send these reports only to you, so I have not added the treasurer. You can pass each one on to the treasurer when it comes.');

    const stopped = (await svc.start({ ...ask, message: 'Stop the quarterly report.' }))!.said;
    expect(stopped).toBe('I have stopped your short report for the board. No more will be written or sent. Ask me again whenever you want one.');
    expect(w.requests.map((r) => r.status)).toEqual(['stopped']);
    expect(await svc.theReportsThatAreDue(new Date('2027-04-01T06:00:00Z'))).toBe(0);
  });

  it('the reading of her words sees the report that comes again, and with none set up she is told so, and nothing new is started', async () => {
    const { svc, w, m } = aService();
    await setUp(svc);
    await svc.start({ ...ask, message: 'Send it to the treasurer too.' });
    const reading = m.sent.filter((x) => x.schema === 'what_they_mean_about_the_report').slice(-1)[0].content;
    expect(reading).toContain('Reports set up to come again for them:\n1. your short report for the board, every quarter, sent by email, the next covering 1 January to 31 March 2027');

    const none = aService();
    expect((await none.svc.start({ ...ask, message: 'Stop the quarterly report.' }))!.said).toBe('You have no report set up to come again, so there is nothing to change or stop. Ask me for one whenever you want it, and say how often.');
    expect(none.w.requests).toHaveLength(0);
    expect(w.requests).toHaveLength(1);
  });
});

/*
 * A REPORT BEING WRITTEN IS NEVER LEFT AT "WRITING" (fix round 2, C1: D-17-01). Lilian's and Peter's annual reports stayed "writing" for 45
 * minutes and more after a restart, nothing was delivered, and every message was told "I am still writing the report you asked for".
 */
describe('a report left at writing with nothing writing it', () => {
  it('is written again when the app starts, and delivered', async () => {
    const { svc, w, m } = aService();
    const ask = { organizationId: ORG, userId: 'u-ebele', channel: 'chat' as const };
    await svc.start({ ...ask, message: 'Prepare our annual report on my departments for the board by Friday.' });
    await svc.hear({ ...ask, message: 'It is for the board, and covers this year. Send me the outline.' });
    expect(w.requests[0].status).toBe('outline');
    await svc.hear({ ...ask, message: 'Yes, write it.' });
    await svc.whenWritten(w.requests[0].id);
    expect(w.requests[0].status).toBe('built');
    /* The app stopped while it was being written: the row says writing, and nothing in the new process is writing it. */
    w.requests[0].status = 'writing';
    const afterARestart = new ReportsOnRequestService(w.prisma, documents, m.engine as any, { getActive: async () => null } as any, null as any, { sendTheYearEndFiles: async () => 'sent' } as any);
    expect(await afterARestart.writeAgainWhatWasBeingWritten()).toBe(1);
    await afterARestart.whenWritten(w.requests[0].id);
    expect(w.requests[0].status).toBe('built');
  });

  it('asked about it, starts writing it again and says so, or says plainly it could not be written', async () => {
    const { svc, w, m } = aService();
    const ask = { organizationId: ORG, userId: 'u-ebele', channel: 'chat' as const };
    await svc.start({ ...ask, message: 'Prepare our annual report on my departments for the board by Friday.' });
    await svc.hear({ ...ask, message: 'It is for the board, and covers this year. Send me the outline.' });
    await svc.hear({ ...ask, message: 'Yes, write it.' });
    await svc.whenWritten(w.requests[0].id);
    expect(w.requests[0].status).toBe('built');
    w.requests[0].status = 'writing';
    const afterARestart = new ReportsOnRequestService(w.prisma, documents, m.engine as any, { getActive: async () => null } as any, null as any, { sendTheYearEndFiles: async () => 'sent' } as any);
    const r = await afterARestart.hear({ ...ask, message: 'Is my report ready yet?' });
    console.log(`ASKED AFTER A RESTART, SHE READS\n${r!.said}`);
    expect(r!.said).toBe(STILL_WRITING);
    await afterARestart.whenWritten(w.requests[0].id);
    expect(w.requests[0].status).toBe('built');
  });
  /* The 20 December demo run, F5.I5: her question about the stock, sent while her report was being written, was told "I am still writing". */
  it('while it is being written, a question about something else is left for Ask to answer, and asking where it stands is told it is coming', async () => {
    const { svc, w, m } = aService();
    const ask = { organizationId: ORG, userId: 'u-ebele', channel: 'email' as const };
    await svc.start({ ...ask, message: 'Prepare our annual report on my departments for the board by Friday.' });
    await svc.hear({ ...ask, message: 'It is for the board, and covers this year. Send me the outline.' });
    await svc.hear({ ...ask, message: 'Yes, write it.' });
    await svc.whenWritten(w.requests[0].id);
    w.requests[0].status = 'writing';
    const writing = new ReportsOnRequestService(w.prisma, documents, m.engine as any, { getActive: async () => null } as any, null as any, { sendTheYearEndFiles: async () => 'sent' } as any);
    expect(await writing.hear({ ...ask, message: 'How much printer paper do we have?' })).toBeNull();
    expect((await writing.hear({ ...ask, message: 'Is my report ready yet?' }))!.said).toBe(STILL_WRITING);
    await writing.whenWritten(w.requests[0].id);
  });
});
