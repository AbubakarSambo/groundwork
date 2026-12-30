import { aClosedProjectIsHistory } from './a-closed-project-is-history';
import { AssistantService } from '../assistant/assistant.service';
import { MemoryWriter } from './the-memory-writer';
import { Librarian } from './the-librarian';
import { theReaderOf, theSectionsFor } from './who-reads-memory';
import { answerFromTheDocuments } from '../assistant/a-question-is-answered-from-the-documents';
import { whatTheMessageIs } from '../assistant/who-a-message-is-for';
import { whatAFileIsFor } from '../assistant/what-a-file-is-for';
import { checkTheFile } from './the-memory-format';
import { buildTheHistoryFile, HISTORY_KEY_PREFIX, type AHistoryDocument } from './the-organisations-history';
import { readTheDesk } from '../knowledge/the-desk';
import { ResolutionService } from '../resolution/resolution.service';
import { whatWeSayWhenThePastWasKept, whatWeSayWhenAFileIsMissing } from '../email/a-forward-from-a-team-member';
import { AForwardFromATeamMemberService } from '../public-api/a-forward-from-a-team-member.service';
import { aModelWhoseCheckFindsNothing } from '../account/the-writers-check.stand-in';

/**
 * LAST YEAR'S FILES ARE REMEMBERED (Halden round 3, group 9; h-01 to h-05, x-w01-off-05, -06 and -08).
 *
 * Ebele Dagogo Tamuno runs the IDEC check-in at Halden; Musa and Zainab are on it; Hajiya is an admin. The day before the quarter, Ebele sent
 * last year's files by email and two photos on WhatsApp. Every email was refused, both photos waited behind a yes for the Desk, nothing was
 * kept, and in November Ask said it had "nothing from last year". These read what each person is sent back and what Ask is given and says,
 * as Ebele, Musa, Zainab and Hajiya.
 */

const ORG = 'org-halden';
const GROUND = 'g-idec';
const EBELE = { personId: 'p-ebele', externalId: 'ext-ebele', userId: 'u-ebele', role: 'LEAD' };
const MUSA = { personId: 'p-musa', externalId: 'ext-musa', userId: 'u-musa', role: 'MEMBER', participantId: 'gp-musa' };
const ZAINAB = { personId: 'p-zainab', externalId: 'ext-zainab', userId: 'u-zainab', role: 'MEMBER', participantId: 'gp-zainab' };
const HAJIYA = { personId: 'p-hajiya', externalId: 'ext-hajiya', userId: 'u-hajiya', role: 'ADMIN' };
const PEOPLE = [EBELE, MUSA, ZAINAB, HAJIYA];
const NOW = new Date('2026-11-30T17:20:00Z');

const BONNY_SPIRIT = 'The MV Bonny Spirit arrived at Apapa on 4 August 2025 before its certificate was out, and waited 16 days.';
const THE_21_DAY_RULE = 'When a ship has an arrival date and the certificate is not out 21 days before that date, the IDEC officer tells Ebele that same day, in writing.';

/** What the model reads from each file, as the model would: the history in it, and whether a line is one already kept. */
function theModel() {
  const read: string[] = [];
  const extract = jest.fn(async (_system: string, history: any[], tool: any) => {
    const content = String(history?.[0]?.content ?? '');
    if (tool?.name === 'what_the_file_is_for') return { for: /petition|Bonny|Seabridge|PET\/HR|2024|2025/i.test(content.split('The file begins')[1] ?? '') ? 'history' : 'unclear' };
    if (tool?.name === 'what_the_project_was_about_and_taught') {
      return { topic: 'savings groups', lessons: ['Groups that met weekly saved more than groups that met monthly', 'Musa was slow with the field data.'] };
    }
    if (tool?.name !== 'the_history_in_it') return null;
    if (content.includes('nile-savings-final-report-2024')) {
      return { name: 'the final report on the Nile savings study', summary: 'It reports what the study found.', period: { said: 'January to June 2024', from: '2024-01-01', to: '2024-06-30' }, project: { partner: 'Nile Foundation', country: 'Uganda', topic: 'savings groups', team: ['Amina Diallo'], done: ['The team interviewed 400 members of 32 groups'], results: 'Members who were reminded saved 18% more.' } };
    }
    read.push(content);
    if (content.includes('lessons-note-bonny-spirit-2025')) {
      return { name: 'the note on the Bonny Spirit demurrage', summary: 'Ebele wrote it on 3 September 2025 after the Bonny Spirit demurrage.', period: { said: 'August and September 2025', from: '2025-08-01', to: '2025-09-30' }, incidents: [{ what: BONNY_SPIRIT, on: '2025-08-04', cost: 'N40,000,000', kind: 'ship that arrived before its certificate', kinds: 'ships that arrived before their certificates' }], rules: [{ rule: THE_21_DAY_RULE, agreed_on: '2025-09-03' }], lessons: ['A desk officer saying "next week" is not a plan.'] };
    }
    if (content.includes('demurrage-invoice-bonny-spirit-2025')) {
      /* The same event, told again: the model names the line already kept. */
      const id = /(\S+#i1): The MV Bonny Spirit/.exec(content)?.[1];
      return { name: 'the Seabridge invoice for the Bonny Spirit demurrage', summary: 'Seabridge Shipping Lines charged 16 days at N2,500,000 a day.', period: { said: 'August 2025', from: '2025-08-01', to: '2025-08-31' }, incidents: [{ what: 'Seabridge charged demurrage on the MV Bonny Spirit for 16 days from 4 August 2025.', on: '2025-08-22', cost: 'N40,000,000', kind: 'ship that arrived before its certificate', kinds: 'ships that arrived before their certificates', same_as: id }] };
    }
    if (content.includes('petition-pet0088-2024-closure')) {
      return { name: 'the closure letter for petition PET/HR/0088/2024', summary: 'The House Committee on Public Petitions struck the petition out after Halden Sugar settled it.', period: { said: 'November 2024', from: '2024-11-01', to: '2024-11-30' }, incidents: [{ what: 'Petition PET/HR/0088/2024 against Halden Sugar was adjourned once and settled on 20 November 2024.', on: '2024-11-20', cost: 'N7,500,000', kind: 'petition', kinds: 'petitions' }] };
    }
    if (content.includes('musa-escalation-petition-2025')) {
      return { name: "Musa's note on the 2025 petition", summary: 'Musa wrote down how the 2025 petition was escalated.', period: { said: 'March 2025', from: '2025-03-01', to: '2025-03-31' }, incidents: [{ what: 'Petition PET/HR/0141/2025 against Halden Sugar was escalated to the Committee on 12 March 2025.', on: '2025-03-12', cost: '', kind: 'petition', kinds: 'petitions' }] };
    }
    if (content.includes('zainab-federal-notes-2025')) {
      return { name: "Zainab's notes on the 2025 federal replies", summary: 'Zainab kept a note of each federal reply in 2025.', period: { said: '2025', from: '2025-01-01', to: '2025-12-31' }, incidents: [{ what: 'The reply to the Ministry of Finance in October 2025 went two days late.', on: '2025-10-14', cost: '', kind: 'late federal reply', kinds: 'late federal replies' }] };
    }
    return null;
  });
  return { extract, read };
}

/** Halden, as the assistant, the memory writer and the librarian read it: no database, the same calls. */
function halden() {
  const desk: any[] = [];
  const files: any[] = [];
  const proposals: any[] = [];
  const ingested: any[] = [];
  const prisma: any = {
    person: { findFirst: jest.fn(async ({ where }: any) => { const p = PEOPLE.find((x) => (where.id ? x.personId === where.id : x.externalId === where.externalId)); return p ? { id: p.personId, externalId: p.externalId, active: true, linkedUserId: p.userId, email: `${p.userId}@halden.test` } : null; }), findMany: jest.fn(async () => []) },
    organizationMembership: { findUnique: jest.fn(async ({ where }: any) => { const p = PEOPLE.find((x) => x.userId === where.userId_organizationId.userId); return p && where.userId_organizationId.organizationId === ORG ? { role: p.role } : null; }), findMany: jest.fn(async () => []) },
    organization: { findUnique: jest.fn(async ({ where }: any) => (where.id === ORG || where.slug === 'halden' ? { id: ORG, name: 'Halden', slug: 'halden' } : null)) },
    ground: { findMany: jest.fn(async ({ where }: any) => (where?.OR && where.organizationId === ORG && where.OR.some((c: any) => c.initiatorId === EBELE.userId) ? [{ id: GROUND, initiatorId: EBELE.userId, createdByUserId: null }] : [])) },
    groundParticipant: { findMany: jest.fn(async ({ where }: any) => [MUSA, ZAINAB].filter((p) => p.userId === where.userId).map((p) => ({ id: p.participantId, groundId: GROUND }))) },
    deskDocument: {
      findMany: jest.fn(async ({ where }: any) => desk.filter((d) => d.organizationId === where.organizationId && (!where.key?.startsWith || d.key.startsWith(where.key.startsWith)) && (where.forEveryone === undefined || d.forEveryone === where.forEveryone))),
      findUnique: jest.fn(async ({ where }: any) => desk.find((d) => d.organizationId === where.organizationId_key.organizationId && d.key === where.organizationId_key.key) ?? null),
      upsert: jest.fn(async ({ where, create, update }: any) => {
        const at = desk.find((d) => d.organizationId === where.organizationId_key.organizationId && d.key === where.organizationId_key.key);
        if (at) { Object.assign(at, update); return at; }
        const row = { id: `dd-${desk.length + 1}`, createdAt: NOW, ...create };
        desk.push(row);
        return row;
      }),
    },
    assistantProposal: {
      findFirst: jest.fn(async ({ where }: any) => [...proposals].reverse().find((p) => p.state === 'PARKED' && (!where?.personExternalId || p.personExternalId === where.personExternalId)) ?? null),
      findMany: jest.fn(async () => []),
      create: jest.fn(async ({ data }: any) => { const p = { id: `pr-${proposals.length + 1}`, createdAt: new Date(), ...data }; proposals.push(p); return p; }),
      update: jest.fn(async ({ where, data }: any) => Object.assign(proposals.find((p) => p.id === where.id) ?? {}, data)),
      updateMany: jest.fn(async ({ where, data }: any) => { for (const p of proposals.filter((x) => x.state === where.state && x.kind === where.kind && x.personExternalId === where.personExternalId)) Object.assign(p, data); return { count: 0 }; }),
    },
    assistantTurn: { count: jest.fn(async () => 5), createMany: jest.fn(async () => ({ count: 2 })) },
    memoryFile: {
      findFirst: async ({ where }: any) => files.filter((f) => f.organizationId === where.organizationId && f.path === where.path).sort((a, b) => b.version - a.version)[0] ?? null,
      findMany: async ({ where }: any) => {
        const newest = new Map<string, any>();
        for (const f of files.filter((x) => x.organizationId === where.organizationId)) if (!newest.has(f.path) || newest.get(f.path).version < f.version) newest.set(f.path, f);
        return [...newest.values()];
      },
      create: async ({ data }: any) => { files.push({ id: `f-${files.length + 1}`, ...data }); return data; },
    },
  };
  const db: any = new Proxy(prisma, { get: (t: any, k: string) => t[k] ?? new Proxy({}, { get: (_x: any, m: string) => jest.fn(async () => (m === 'findMany' ? [] : m === 'count' ? 0 : null)) }) });
  const model = theModel();
  const engine = aModelWhoseCheckFindsNothing({ extract: model.extract });
  /* Putting a document on the Desk goes through the one way it goes there; this stands in for it, and makes the row everyone's as it does. */
  const knowledge = {
    retrieve: jest.fn(async () => ({ cards: [], truncated: false })),
    ingestDocument: jest.fn(async (_org: string, input: any) => { ingested.push(input); const row = desk.find((d) => d.key === input.key); if (row) row.forEveryone = true; return { key: input.key, chunks: 1, retired: 0, summary: null }; }),
  };
  const none = { start: async () => { throw new Error('none'); } } as any;
  const assistant = new AssistantService(
    db, engine as any, knowledge as any,
    { waitingAcrossTheOrg: async () => ({ waiting: [], waitedOn: [] }) } as any,
    { statusFor: async () => ({ roleName: null, gates: [], left: [] }) } as any,
    { pendingFor: async () => [], decide: async () => { throw new Error('none'); } } as any,
    none, { forPerson: async () => { throw new Error('none'); } } as any,
    { read: async () => ({ read: false, because: 'none' }) } as any,
    { sendRoundDigest: async () => { throw new Error('none'); } } as any,
    {} as any,
  );
  const writer = new MemoryWriter(db);
  const told: string[] = [];
  /* The memory writer hears that something was kept, as it does in the app. */
  (assistant as any).events = { emit: (name: string, e: any) => { told.push(name); if (name === 'history.kept') void writer.rebuildTheHistory(e.organizationId, NOW); } };
  return { db, desk, files, proposals, ingested, assistant, writer, model, told };
}

const textOf = (r: any) => (r?.blocks ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.body).join('\n');
const PETITION_PHOTO = { fileName: 'petition-pet0088-2024-closure.jpg', named: false, what: 'photo', caption: 'Our petition from 2024. Sugar settled it.', mimeType: 'image/jpeg', buffer: Buffer.from('x'), words: 'House of Representatives. Committee on Public Petitions. PET/HR/0088/2024. Struck out.' };
const IDEC_FILES = [
  { fileName: 'lessons-note-bonny-spirit-2025.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', words: 'Lessons from the Bonny Spirit demurrage, 3 September 2025.' },
  { fileName: 'demurrage-invoice-bonny-spirit-2025.pdf', mimeType: 'application/pdf', words: 'Seabridge Shipping Lines. Invoice SBL/INV/25/4471. 16 days x N2,500,000.' },
];

/** Ask, as one person: what the assistant is given from memory, and what it then says. The model answers from what it was given. */
async function askAs(h: ReturnType<typeof halden>, who: { userId: string }, question: string) {
  const given: string[] = [];
  const engine = aModelWhoseCheckFindsNothing({
    extract: jest.fn(async (_p: string, history: any[]) => {
      const content = String(history[0].content);
      given.push(content);
      if (!content.includes('Bonny Spirit')) return { found: false, whyNot: 'You asked about last year, and there is nothing from last year in the record you can read.' };
      return { found: true, lead: 'Yes, in August 2025 the MV Bonny Spirit arrived at Apapa before its certificate was out and waited 16 days, which cost N40,000,000.', points: ['After it, Ebele set the 21-day rule on 3 September 2025. This is from the note on the Bonny Spirit demurrage.', 'There is one past petition, which is too little to call a pattern.'] };
    }),
  });
  const said = await answerFromTheDocuments({ prisma: h.db, engine, memory: new Librarian(h.db) }, { organizationId: ORG, userId: who.userId, question });
  const fromMemory = given.join('\n').split('DOCUMENT "').filter((d) => d.startsWith('What Groundwork has kept about the history of Halden')).join('\n');
  return { said, fromMemory };
}

/** history.md as one person opens it, through the librarian, with only what they may read. */
async function readsTheHistory(h: ReturnType<typeof halden>, who: { userId: string }): Promise<string> {
  const books = await new Librarian(h.db).open(await theReaderOf(h.db, who.userId, ORG), ['history.md']);
  return books[0]?.markdown ?? '';
}

async function ebeleSendsLastYear(h: ReturnType<typeof halden>) {
  const photo = await h.assistant.aFileArrived(ORG, EBELE.personId, EBELE.userId, PETITION_PHOTO, { checkIn: null });
  const mail = await h.assistant.filesAboutThePast(ORG, EBELE.personId, EBELE.userId, IDEC_FILES, 'The IDEC side: the note I wrote after the Bonny Spirit demurrage and the shipping line\'s invoice.');
  await h.writer.rebuildTheHistory(ORG, NOW);
  return { photo, mail };
}

describe('what Ebele sends about last year is kept at once, and only the Desk waits for her yes', () => {
  it('her WhatsApp photo of the 2024 petition is kept with the history before any yes, and she reads what was kept and the one question', async () => {
    const h = halden();
    const got = await h.assistant.aFileArrived(ORG, EBELE.personId, EBELE.userId, PETITION_PHOTO, { checkIn: null });
    expect(got.for).toBe('history');
    expect(textOf(got.reply)).toBe('I have kept the closure letter for petition PET/HR/0088/2024 with the history of Halden. It describes November 2024. Only you, the leads and the admins can read it, and I will use it when you ask about the past. Shall I also put it on the Desk, so everyone at Halden can read it?');
    /* Kept before she says anything: private, with the period it describes. */
    expect(h.desk).toHaveLength(1);
    expect(h.desk[0]).toMatchObject({ key: expect.stringMatching(new RegExp(`^${HISTORY_KEY_PREFIX}`)), forEveryone: false, addedByUserId: EBELE.userId, periodSaid: 'November 2024', title: 'the closure letter for petition PET/HR/0088/2024' });
    expect(h.desk[0].periodFrom.toISOString().slice(0, 10)).toBe('2024-11-01');
    expect(h.told).toContain('history.kept');
    /* The one thing waiting is the Desk. */
    expect(h.proposals.filter((p) => p.state === 'PARKED').map((p) => p.summary)).toEqual(['Put the closure letter for petition PET/HR/0088/2024 on the Desk for everyone?']);
  });

  it('her email of the IDEC history is answered with what was kept, the period each describes, and the Desk question', async () => {
    const h = halden();
    const kept = await h.assistant.filesAboutThePast(ORG, EBELE.personId, EBELE.userId, IDEC_FILES, 'The IDEC side.');
    expect(kept!.left).toEqual([]);
    expect(whatWeSayWhenThePastWasKept('Ebele', textOf(kept!.reply), kept!.left)).toBe([
      'Hello Ebele,',
      '',
      'I have kept the two documents you sent with the history of Halden. The note on the Bonny Spirit demurrage describes August and September 2025. The Seabridge invoice for the Bonny Spirit demurrage describes August 2025. Only you, the leads and the admins can read them, and I will use them when you ask about the past. Shall I also put them on the Desk, so everyone at Halden can read them?',
    ].join('\n'));
    expect(h.desk.map((d) => d.forEveryone)).toEqual([false, false]);
  });

  it('Zainab, who may not add to the Desk, is told hers is kept and is asked nothing', async () => {
    const h = halden();
    const kept = await h.assistant.filesAboutThePast(ORG, ZAINAB.personId, ZAINAB.userId, [{ fileName: 'zainab-federal-notes-2025.docx', mimeType: 'application/msword', words: 'Federal replies, 2025.' }], 'My notes from 2025.');
    expect(textOf(kept!.reply)).toBe("I have kept Zainab's notes on the 2025 federal replies with the history of Halden. It describes 2025. Only you, the leads and the admins can read it, and I will use it when you ask about the past.");
    expect(h.proposals).toHaveLength(0);
  });

  it('her no keeps it with the history, and her yes puts it on the Desk through the one way a document goes there', async () => {
    const no = halden();
    await no.assistant.aFileArrived(ORG, EBELE.personId, EBELE.userId, PETITION_PHOTO, { checkIn: null });
    expect(textOf(await no.assistant.respond(ORG, EBELE.personId, 'no'))).toBe('All right. It stays with the history, and only you, the leads and the admins can read it.');
    expect(no.desk[0].forEveryone).toBe(false);
    expect(no.ingested).toHaveLength(0);

    const yes = halden();
    await yes.assistant.aFileArrived(ORG, EBELE.personId, EBELE.userId, PETITION_PHOTO, { checkIn: null });
    expect(textOf(await yes.assistant.respond(ORG, EBELE.personId, 'yes'))).toBe('I have put the closure letter for petition PET/HR/0088/2024 on the Desk, where everyone at Halden can read it.');
    expect(yes.ingested[0]).toMatchObject({ key: yes.desk[0].key, title: 'the closure letter for petition PET/HR/0088/2024', addedByUserId: EBELE.userId });
    expect(yes.desk[0].forEveryone).toBe(true);
  });

  it('a file whose caption is not about the past is not taken for history', async () => {
    const could = { checkIn: null, receipt: null, report: false, desk: null, spending: false, history: { organisation: 'Halden' } };
    const model = jest.fn(async () => ({ for: 'unclear' }));
    expect(await whatAFileIsFor(model as any, could, { fileName: 'menu.pdf', named: true, what: 'document', caption: 'lunch on Friday', words: 'Rice and stew' })).toBe('unclear');
    expect((model.mock.calls[0] as any)[1][0].content).toContain('history (with the history of Halden)');
  });
});

describe('the memory writer builds one history from them, every line citing its documents', () => {
  it('a thing told in two documents is one line that names both, the rule and the lesson are kept, and one petition is said to be too little', async () => {
    const h = halden();
    await ebeleSendsLastYear(h);
    const history = h.files.filter((f) => f.path === 'history.md').sort((a, b) => b.version - a.version)[0];
    expect(history.kind).toBe('history');
    const lines = history.sections.flatMap((s: any) => s.statements.map((x: any) => x.text));
    expect(lines).toContain(`${BONNY_SPIRIT} It cost N40,000,000. This is from the note on the Bonny Spirit demurrage and the Seabridge invoice for the Bonny Spirit demurrage.`);
    expect(lines.filter((l: string) => l.includes('Bonny Spirit arrived'))).toHaveLength(1);
    expect(lines).toContain(`${THE_21_DAY_RULE} This is from the note on the Bonny Spirit demurrage.`);
    expect(lines).toContain('A desk officer saying "next week" is not a plan. This is from the note on the Bonny Spirit demurrage.');
    /* How much history there is is not kept in the file: it is counted when somebody reads it, over what they may read (below). */
    expect(lines.join(' ')).not.toMatch(/too little to call a pattern|Nothing before/);
    const ebele = await readsTheHistory(h, EBELE);
    expect(ebele).toContain('There is one past petition, which is too little to call a pattern.');
    expect(ebele).toContain('The documents describe November 2024 to September 2025. Nothing before November 2024 is kept.');
    /* Every line cites the documents it was read from, as checkTheFile requires, and is read by Ebele (who sent it), the leads and the admins. */
    for (const s of history.sections) {
      expect(s.readers).toEqual(['leaders', 'sent-it']);
      expect(s.sentBy).toEqual([EBELE.userId]);
      for (const st of s.statements) expect(st.cites.every((c: string) => /^r:desk-documents:dd-\d+$/.test(c))).toBe(true);
    }
    const bonny = history.sections.flatMap((s: any) => s.statements).find((x: any) => x.text.startsWith(BONNY_SPIRIT));
    expect(bonny.cites).toHaveLength(2);
    expect(bonny.asOf).toBe('2025-08-04');
  });

  it('two past instances of a kind are counted, with their years, and never called too little', () => {
    const doc = (id: string, on: string): AHistoryDocument => ({ id, title: `the report ${id}`, summary: null, periodSaid: null, periodFrom: null, periodTo: null, forEveryone: true, addedByUserId: null, createdAt: NOW, history: { incidents: [{ id: `${id}#i1`, what: `Halden Fertilizer paid late, on ${on}.`, on, cost: null, kind: 'late payment by Halden Fertilizer', kinds: 'late payments by Halden Fertilizer', sameAs: null }], rules: [], lessons: [] } });
    const file = buildTheHistoryFile([doc('a', '2024-08-15'), doc('b', '2025-09-17')], 'Halden', NOW)!;
    expect(checkTheFile(file)).toEqual([]);
    /* Counted at the read: anybody in the organisation reads these two, as both are on the Desk. */
    const anybody = { userId: 'u-anybody', organizationId: ORG, isAdmin: false, runs: new Set<string>(), takesPartIn: new Map<string, string>() };
    const lines = theSectionsFor(anybody, file as any).flatMap((s: any) => s.statements.map((x: any) => x.text));
    expect(lines).toContain('There are two past late payments by Halden Fertilizer, in 2024 and 2025.');
    expect(lines.join(' ')).not.toMatch(/too little/);
    expect(file.sections.every((s) => s.readers.join() === 'everyone')).toBe(true);
  });

  it('Ebele reads one count over everything she may read, and Musa, who sent one document, reads only the count of his', async () => {
    const h = halden();
    await ebeleSendsLastYear(h);
    await h.assistant.filesAboutThePast(ORG, MUSA.personId, MUSA.userId, [{ fileName: 'musa-escalation-petition-2025.docx', mimeType: 'application/msword', words: 'Escalation of PET/HR/0141/2025, March 2025.' }], 'How the 2025 petition went.');
    await h.writer.rebuildTheHistory(ORG, NOW);
    const ebele = await readsTheHistory(h, EBELE);
    const musa = await readsTheHistory(h, MUSA);
    console.log(`EBELE READS\n${ebele}\n\nMUSA READS\n${musa}`);
    const counts = (md: string) => md.split('\n').filter((l) => /past petition|Nothing before/.test(l));
    /* Ebele, who runs the check-in, reads her own documents and Musa's: two petitions, counted once, and one period. */
    expect(counts(ebele)).toHaveLength(2);
    expect(ebele).toContain('- There are two past petitions, in 2024 and 2025.');
    expect(ebele).toContain('- The documents describe November 2024 to September 2025. Nothing before November 2024 is kept.');
    expect(ebele).not.toMatch(/one past petition/);
    expect(ebele.match(/## How much history there is/g)).toHaveLength(1);
    /* Musa reads only what he sent: one petition, his own period, and nothing of Ebele's. */
    expect(counts(musa)).toHaveLength(2);
    expect(musa).toContain('- There is one past petition, which is too little to call a pattern.');
    expect(musa).toContain('- The documents describe March 2025. Nothing before March 2025 is kept.');
    expect(musa).not.toMatch(/two past petitions|PET\/HR\/0088|Bonny Spirit|November 2024/);
  });

  it('nothing kept writes no history at all', () => {
    expect(buildTheHistoryFile([], 'Halden', NOW)).toBeNull();
  });
});

describe("Ask answers about last year from the history, and only to who may read it", () => {
  it('Ebele asks "Didn\'t we have this last year?" and is answered with the Bonny Spirit, its cost and the rule, and the petition is said to be too little', async () => {
    const h = halden();
    await ebeleSendsLastYear(h);
    const r = await askAs(h, EBELE, "Didn't we have this problem last year?");
    expect(r.fromMemory).toContain(`${BONNY_SPIRIT} It cost N40,000,000. This is from the note on the Bonny Spirit demurrage and the Seabridge invoice for the Bonny Spirit demurrage. (as of 2025-08-04)`);
    expect(r.fromMemory).toContain('There is one past petition, which is too little to call a pattern.');
    expect(r.fromMemory).not.toMatch(/r:desk-documents|version:/);
    expect(r.said).toBe([
      'Yes, in August 2025 the MV Bonny Spirit arrived at Apapa before its certificate was out and waited 16 days, which cost N40,000,000.',
      '',
      'After it, Ebele set the 21-day rule on 3 September 2025. This is from the note on the Bonny Spirit demurrage.',
      '',
      'There is one past petition, which is too little to call a pattern.',
    ].join('\n'));
    expect(r.said).not.toMatch(/nothing from last year/);
  });

  it('Hajiya, an admin, reads it too', async () => {
    const h = halden();
    await ebeleSendsLastYear(h);
    expect((await askAs(h, HAJIYA, 'Did a ship arrive before its certificate last year?')).fromMemory).toContain('Bonny Spirit');
  });

  it('Musa, who is on the check-in but did not send it, is given none of what Ebele kept private, until she puts it on the Desk', async () => {
    const h = halden();
    await ebeleSendsLastYear(h);
    const before = await askAs(h, MUSA, "Didn't we have this problem last year?");
    expect(before.fromMemory).toBe('');
    expect(before.said).not.toMatch(/Bonny Spirit|40,000,000|petition/);
    /* Her yes to the Desk question from her email makes those two everyone's. */
    await h.assistant.respond(ORG, EBELE.personId, 'yes');
    await h.writer.rebuildTheHistory(ORG, NOW);
    const after = await askAs(h, MUSA, "Didn't we have this problem last year?");
    expect(after.fromMemory).toContain(BONNY_SPIRIT);
    /* The petition photo's Desk question was let go when the email asked again, so it stays hers, the leads' and the admins'. */
    expect(after.fromMemory).not.toContain('PET/HR/0088/2024');
  });

  it("Zainab reads her own private notes, Ebele reads them as a lead, and Musa does not", async () => {
    const h = halden();
    await h.assistant.filesAboutThePast(ORG, ZAINAB.personId, ZAINAB.userId, [{ fileName: 'zainab-federal-notes-2025.docx', mimeType: 'application/msword', words: 'Federal replies, 2025. Bonny Spirit not mentioned.' }], 'My notes from 2025.');
    await h.writer.rebuildTheHistory(ORG, NOW);
    expect((await askAs(h, ZAINAB, 'Were any federal replies late in 2025?')).fromMemory).toContain('The reply to the Ministry of Finance in October 2025 went two days late.');
    expect((await askAs(h, EBELE, 'Were any federal replies late in 2025?')).fromMemory).toContain('went two days late');
    expect((await askAs(h, MUSA, 'Were any federal replies late in 2025?')).fromMemory).toBe('');
  });

  it('the Desk lists only what is on it for everyone, never a document kept privately as history', async () => {
    const findMany = jest.fn(async () => []);
    await readTheDesk({ knowledgeCard: { findMany: async () => [] }, deskDocument: { findMany } }, ORG);
    expect(findMany).toHaveBeenCalledWith({ where: { organizationId: ORG, forEveryone: true } });
  });
});

describe('an email that says it attaches something, with nothing attached, is answered with what is missing', () => {
  it('the one reading says what is missing only when it is told no file came', async () => {
    const extract = jest.fn(async () => ({ is: 'request', missing_file: "the Group's 2026 objectives letter" }));
    const input = { message: "Attached is Group's 2026 objectives letter for this office. Please use it when you set up the check-ins.", channel: 'email' as const, open: [] };
    const read: any = await whatTheMessageIs({ extract } as any, null, { ...input, noFileCame: true });
    expect(read.missing).toBe("the Group's 2026 objectives letter");
    expect((extract.mock.calls[0] as any)[1][0].content).toContain('No file came with this message.');
    expect(((await whatTheMessageIs({ extract } as any, null, input)) as any).missing).toBeUndefined();
  });

  it('Ebele reads that nothing came and is asked for it, and nothing about the letter is described', async () => {
    const forwards: any[] = [];
    const sent: any[] = [];
    const prisma: any = {
      organization: { findUnique: async () => ({ id: ORG, name: 'Halden', slug: 'halden' }) },
      person: { findMany: async () => [{ id: EBELE.personId, organizationId: ORG, email: 'ebele@halden.test', givenName: 'Ebele', active: true, linkedUserId: EBELE.userId }], findFirst: async () => null },
      user: { findMany: async () => [], findFirst: async ({ where }: any) => ({ id: where.id }) },
      groundParticipant: { findMany: async () => [], findFirst: async () => null },
      inboundForward: { findUnique: async () => null, findFirst: async () => null, create: async ({ data }: any) => { forwards.push(data); return data; } },
    };
    const whatsapp: any = {
      openCheckInsFor: async () => [], acceptTheInvitationsWaiting: async () => null, theirSessionsNow: async () => [], theCheckInsTheyRun: async () => [],
      whatAMessageIs: jest.fn(async () => ({ is: 'request', checkInId: null, stops: false, missing: "the Group's 2026 objectives letter" })),
    };
    const email: any = { sendTheAssistantsReply: jest.fn(async (to: string, subject: string, text: string) => { sent.push({ to, subject, text }); return 'sent'; }) };
    const service = new AForwardFromATeamMemberService(prisma, email, {} as any, {} as any, whatsapp, { attachment: async () => null, body: async () => null } as any, {} as any);
    const became = await service.handle({ type: 'email.received', data: { email_id: 'x-w01-off-05', from: 'Ebele Dagogo Tamuno <ebele@halden.test>', to: ['assistant+halden@myground.work'], subject: 'Group objectives 2026', text: "Attached is Group's 2026 objectives letter for this office. Please use it when you set up the check-ins.\n\nEbele", created_at: '2026-08-31T13:20:00Z' } });
    expect(became).toBe('a file is missing');
    expect(whatsapp.whatAMessageIs.mock.calls[0][5]).toMatchObject({ channel: 'email', noFileCame: true });
    expect(sent[0].text).toBe(whatWeSayWhenAFileIsMissing('Ebele', "the Group's 2026 objectives letter"));
    expect(sent[0].text).toBe("Hello Ebele,\n\nYour email says the Group's 2026 objectives letter is attached, but no file came with it, so I have not read anything. Please attach it to a reply to this email.");
  });

  it('her email of history files is kept and answered by the email door, and the files that are not about the past are said plainly', async () => {
    const sent: any[] = [];
    const forwards: any[] = [];
    const prisma: any = {
      organization: { findUnique: async () => ({ id: ORG, name: 'Halden', slug: 'halden' }) },
      person: { findMany: async () => [{ id: EBELE.personId, organizationId: ORG, email: 'ebele@halden.test', givenName: 'Ebele', active: true, linkedUserId: EBELE.userId }], findFirst: async () => null },
      user: { findMany: async () => [], findFirst: async ({ where }: any) => ({ id: where.id }) },
      groundParticipant: { findMany: async () => [], findFirst: async () => null },
      inboundForward: { findUnique: async () => null, findFirst: async () => null, create: async ({ data }: any) => { forwards.push(data); return data; } },
    };
    const whatsapp: any = { openCheckInsFor: async () => [], acceptTheInvitationsWaiting: async () => null, theirSessionsNow: async () => [], theCheckInsTheyRun: async () => [] };
    const email: any = { sendTheAssistantsReply: jest.fn(async (to: string, subject: string, text: string) => { sent.push({ to, subject, text }); return 'sent'; }) };
    const documents: any = { textOutOf: jest.fn(async (f: any) => f.buffer.toString('utf8')) };
    const h = halden();
    const service = new AForwardFromATeamMemberService(prisma, email, documents, {} as any, whatsapp, { attachment: async (_id: any, m: any) => (m.contentBase64 ? Buffer.from(m.contentBase64, 'base64') : null), body: async () => null } as any, {} as any, undefined, undefined, undefined, undefined, h.assistant);
    const b64 = (s: string) => Buffer.from(s).toString('base64');
    const became = await service.handle({ type: 'email.received', data: { email_id: 'h-02', from: 'Ebele Dagogo Tamuno <ebele@halden.test>', to: ['assistant+halden@myground.work'], subject: 'IDEC history', text: 'The IDEC side, from 2025.\n\nEbele', created_at: '2026-08-31T08:40:00Z', attachments: [
      { id: 'a1', filename: 'lessons-note-bonny-spirit-2025.docx', content_type: 'application/pdf', content: b64('Lessons from the Bonny Spirit demurrage, 3 September 2025.') },
      { id: 'a2', filename: 'lunch-menu.pdf', content_type: 'application/pdf', content: b64('Rice and stew on Friday.') },
    ] } });
    expect(became).toBe('kept as history');
    expect(forwards[0].status).toBe('NO_CHECK_IN');
    expect(sent[0].text).toBe([
      'Hello Ebele,',
      '',
      'I have kept the note on the Bonny Spirit demurrage with the history of Halden. It describes August and September 2025. Only you, the leads and the admins can read it, and I will use it when you ask about the past. Shall I also put it on the Desk, so everyone at Halden can read it?',
      '',
      'Lunch menu is not about the past. You are not in a check-in that is running, so I have not added it to one. I have kept it.',
    ].join('\n'));
    expect(sent[0].text).not.toMatch(/send it (to me )?again/);
  });
});

/**
 * PAST PROJECTS ARE FOUND BY THEIR DETAILS (the Busara brief, item 8): a past project report sent to Ask, and a project that closes here. Musa
 * runs the project Ebele and Zainab do not: Ebele leads another check-in, Zainab leads none, and Hajiya is an admin.
 */
describe('a past project is kept with who it was for, where, about what, and what came of it', () => {
  it('a past report sent to Ask is kept with its details, and they are said back', async () => {
    const h = halden();
    const kept = await h.assistant.filesAboutThePast(ORG, EBELE.personId, EBELE.userId, [{ fileName: 'nile-savings-final-report-2024.pdf', mimeType: 'application/pdf', words: 'Final report, 2024.' }], 'One of our past projects.');
    const said = textOf(kept!.reply);
    console.log(`WHAT EBELE READS\n${said}`);
    expect(said).toContain('I have kept the final report on the Nile savings study with the history of Halden. It describes January to June 2024. It was a project for Nile Foundation in Uganda about savings groups.');
    await h.writer.rebuildTheHistory(ORG, NOW);
    expect(await readsTheHistory(h, EBELE)).toContain('It was a project for Nile Foundation in Uganda about savings groups. Amina Diallo worked on it. The team interviewed 400 members of 32 groups. Members who were reminded saved 18% more.');
  });

  async function musasProjectCloses(more: Record<string, any> = {}) {
    const h = halden();
    const milestone = (id: string, name: string, stage: string, on: string | null) => ({ id, name, stage, dueAt: new Date('2026-06-30'), updatedAt: new Date('2026-06-30'), fields: { Client: 'Savanna Trust', _contract: { planned: '2026-06-30', country: 'Kenya' }, ...(on ? { _stages: [{ stage, on: `${on}T09:00:00.000Z`, by: 'check-in' }] } : {}) } });
    const project = {
      id: 'g-project', organizationId: ORG, label: 'Savings study', brief: 'Each week you say how the savings study is going.', kindOfWork: 'a funded project', scenario: 'WORKPLAN_BUDGET',
      initiatorId: MUSA.userId, createdByUserId: null, startsAt: new Date('2026-01-12'), createdAt: new Date('2026-01-05'), closedAt: new Date('2026-07-31T10:00:00Z'),
      participants: [{ userId: MUSA.userId, nameGiven: 'Musa Bello', user: null }, { userId: ZAINAB.userId, nameGiven: null, user: { firstName: 'Zainab', lastName: 'Yusuf' } }],
      objectives: [{ name: 'interviews', target: 400, count: 380, unit: null, ownerParticipantId: null }, { name: 'calls by Zainab', target: 90, count: 12, unit: null, ownerParticipantId: 'gp-zainab' }, { name: 'whether Zainab stays', target: 1, count: 0, unit: null, ownerParticipantId: null, isADecisionAboutAPerson: true }], report: { sharedPicture: 'Weekly groups saved more.', releasedAt: new Date('2026-07-20') }, ...more,
    };
    h.db.ground.findUnique = jest.fn(async () => project);
    h.db.groundObjective = { findMany: jest.fn(async () => project.objectives.map((o, i) => ({ id: `o-${i}`, groundId: project.id, ...o }))) };
    h.db.workItem = { findMany: jest.fn(async () => [milestone('m1', 'the inception report', 'Accepted', '2026-02-14'), milestone('m2', 'the field data', 'Delivered', '2026-05-02'), milestone('m3', 'the film', 'Planned', null)]) };
    h.db.ground.update = h.db.ground.updateMany = jest.fn(async () => ({}));
    h.db.resolution = { update: jest.fn(async () => ({})) };
    h.db.$transaction = jest.fn(async () => []);
    const none = async () => undefined;
    const resolution = new ResolutionService(h.db, { recordOutcome: none } as any, { recordOutcomeLearning: none } as any, { sendGroundClosed: none } as any, { get: () => '' } as any, undefined, undefined, { extract: h.model.extract } as any, (h.assistant as any).events);
    const closes = () => (resolution as any).finalize('g-project', 'COMPLETED');
    await closes();
    await h.writer.rebuildTheHistory(ORG, NOW);
    return { ...h, closes };
  }

  it('a project that closes writes its own history, and closing it again writes no second one', async () => {
    const h = await musasProjectCloses();
    const musa = await readsTheHistory(h, MUSA);
    console.log(`WHAT MUSA READS IN THE HISTORY\n${musa}`);
    expect(h.told).toContain('history.kept');
    expect(musa).toContain('Savings study describes January 2026 to July 2026. It was a project for Savanna Trust in Kenya about savings groups. Musa Bello and Zainab Yusuf worked on it. The inception report was done on 14 February 2026. The field data was done on 2 May 2026.');
    expect(musa).toContain('The target for interviews was 400, and it reached 380.');
    expect(musa).not.toContain('film');
    await h.closes();
    expect(h.desk).toHaveLength(1);
  });

  it('what its report taught is read by who ran it and an admin, never by the lead of another check-in or somebody who leads none, and never names a person', async () => {
    const h = await musasProjectCloses();
    const learned = 'Groups that met weekly saved more than groups that met monthly.';
    expect(await readsTheHistory(h, MUSA)).toContain(learned);
    expect(await readsTheHistory(h, HAJIYA)).toContain(learned);
    const ebele = await readsTheHistory(h, EBELE);
    expect(ebele).toContain('It was a project for Savanna Trust in Kenya');
    expect(ebele).not.toContain(learned);
    expect(ebele).not.toMatch(/interviews|380/);
    /* Nobody's own target, and no decision about a person, is kept at all. */
    expect(JSON.stringify(h.desk)).not.toMatch(/calls by|whether Zainab/);
    expect(await readsTheHistory(h, ZAINAB)).toBe('');
    expect(JSON.stringify(h.desk)).not.toContain('slow with the field data');
    /* The document's own words, which every lead may read, hold none of it either. */
    expect(`${h.desk[0].text} ${h.desk[0].summary}`).not.toMatch(/weekly saved more|interviews/);
  });

  it('its report is read as it stands now, never from the words kept when it was written', async () => {
    const h = await musasProjectCloses({ report: { sharedPicture: 'The words kept before.', sharedPictureParts: [{ text: 'Weekly groups saved the most. Every party agrees.' }], releasedAt: new Date('2026-07-20') } });
    const read = h.model.extract.mock.calls.map((c: any[]) => String(c[1][0].content)).join('\n');
    expect(read).toContain('Weekly groups saved the most.');
    expect(read).not.toContain('The words kept before.');
    /* And in the wording every other reader of a report is given. */
    expect(read).not.toMatch(/\bparty\b/i);
  });

  it('a report nobody has been shown teaches nothing, and a check-in that is no project writes no history', async () => {
    const held = await musasProjectCloses({ report: { sharedPicture: 'Weekly groups saved more.', releasedAt: null } });
    expect(held.desk[0].history.lessons).toEqual(['The target for interviews was 400, and it reached 380.']);
    expect(held.model.extract.mock.calls.map((c: any[]) => String(c[1][0].content)).join('\n')).not.toContain('Weekly groups saved more.');
    expect((await musasProjectCloses({ kindOfWork: 'sales team' })).desk).toHaveLength(0);
  });
});

/* The 27 December Busara recording: what Rafiki said was learned, on closing the Mavuno project, was in no report and so in no history. */
describe('a project that closes keeps what was learned when it was closed', () => {
  const closing = async (reason: string | null, lessons: string[]) => {
    const extract = jest.fn(async (..._a: any[]) => ({ topic: 'savings groups', lessons }));
    const upsert = jest.fn(async (_a: any) => ({}));
    const prisma = {
      ground: { findUnique: async () => ({
        id: 'g-mav', organizationId: 'org', label: 'Savings groups for coffee farmers', brief: null, kindOfWork: 'a funded project', initiatorId: 'u-rafiki', createdByUserId: 'u-jabali',
        startsAt: new Date('2027-10-19'), createdAt: new Date('2027-10-19'), closedAt: new Date('2027-12-30'), participants: [{ userId: 'u-amani', nameGiven: 'Amani Chebarus', user: null }],
        resolution: reason ? { reason } : null, report: null,
      }) },
      workItem: { findMany: async () => [] }, groundObjective: { findMany: async () => [] }, deskDocument: { upsert },
    };
    await aClosedProjectIsHistory(prisma, extract, 'g-mav');
    return { asked: extract.mock.calls[0][1][0].content as string, kept: (upsert.mock.calls[0][0] as any).create.history };
  };

  it('its reason is read for lessons with no report shared, only its leads and admins read them, and none names a person', async () => {
    const { asked, kept } = await closing('Groups save more when they choose their own goal.', ['Groups save more when they choose their own goal.', "Amani's groups were the slowest."]);
    expect(asked).toContain('Said when it was closed, for everybody in it to read: Groups save more when they choose their own goal.');
    expect(kept.lessons).toEqual(['Groups save more when they choose their own goal.']);
    expect(kept.learnedFor).toEqual(['u-rafiki', 'u-jabali']);
  });

  it('with neither a report nor a reason, no lesson is kept', async () => {
    expect((await closing(null, ['Something the model made up.'])).kept.lessons).toEqual([]);
  });
});
