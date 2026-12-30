import { createHash } from 'crypto';
import { theDay, type AFileToWrite, type ASection, type AStatement, type ReaderKind } from './the-memory-format';

/**
 * THE ORGANISATION'S HISTORY (Halden round 3, group 9). Ebele sent the office's 2024 and 2025 reports, the 2025 tracker, the note she wrote after
 * the Bonny Spirit demurrage, Sadiq's handover note and two WhatsApp photos the day before the quarter started. With no check-in for them to
 * answer, every email was refused, both photos waited behind a yes for the Desk, `desk_documents` held nothing, and in November Ask said it had
 * "nothing from last year". The memory writer read only assessments, so nothing dated before the first check-in could be remembered.
 *
 * Now material about the office's past or background, sent with no check-in it answers, by the lead or anybody, is KEPT AT ONCE as a Desk
 * document read only by whoever sent it, the leads and the admins (`forEveryone: false`). The model reads it once, here: what to call it, the
 * period it describes, the incidents with their dates and costs, the rules agreed and the lessons. Putting it on the Desk for everyone stays a
 * say-back, and only that waits for a yes.
 *
 * ONE HISTORY (rule 3). The memory writer builds `history.md` from these rows and nothing else (`buildTheHistoryFile`), each line citing the
 * documents it was read from, so Ask (through `pullForTheAssistant`) and the risk writer read the same history. A thing told in four documents
 * is one line: the model is shown what is already kept, by id, and says when a line is one of those (`same_as`), as the board does for items.
 * How much history there is, kind by kind, is counted when the file is read, over what that reader may read (howMuchHistoryThereIs), so one
 * past petition is said to be too little to call a pattern, and nobody reads two counts.
 */

/** The key every history document is kept under. A document put on the Desk keeps its key, so it stays in the history. */
export const HISTORY_KEY_PREFIX = 'history:';

export interface AnIncident { id: string; what: string; on: string | null; cost: string | null; kind: string; kinds: string; sameAs: string | null }
export interface ARuleAgreed { id: string; rule: string; agreedOn: string | null; sameAs: string | null }
/** A past project's own details, so it is found by any of them: from a past report somebody sent, or a project that closed here (a-closed-project-is-history.ts). */
export interface AProjectInTheHistory { partner: string | null; country: string | null; topic: string | null; team: string[]; /** Each a full sentence. */ done: string[]; results: string | null }
export interface WhatTheHistoryHolds {
  incidents: AnIncident[]; rules: ARuleAgreed[]; lessons: string[];
  project?: AProjectInTheHistory | null;
  /** The lessons came from a project's own report, so only these people and an admin read them, whoever else reads the document. */
  learnedFor?: string[];
}

export interface TheHistoryRead extends WhatTheHistoryHolds {
  name: string | null;
  summary: string | null;
  period: { said: string; from: string | null; to: string | null } | null;
}

/** A history document as the memory writer reads it. */
export interface AHistoryDocument {
  id: string;
  title: string;
  summary: string | null;
  periodSaid: string | null;
  periodFrom: Date | string | null;
  periodTo: Date | string | null;
  history: WhatTheHistoryHolds | null;
  forEveryone: boolean;
  addedByUserId: string | null;
  createdAt: Date | string;
}

export const THE_PAST_PROMPT = `Somebody sent their workplace assistant a document about their office's past or its background, such as an old report, a tracker, a note written after something went wrong, a handover note, an invoice, a letter or a photo of one. Read it for the office's history.

Say:
- name: what to call it, in a few plain words a person would use, such as "the report to the Group for July to September 2024" or "the note on the Bonny Spirit demurrage". Never a file name.
- summary: what it holds, in two or three short, plain sentences.
- period: the period it describes, in words ("July to September 2024", "2025", "November 2024"), and its first and last day as YYYY-MM-DD.
- incidents: every event in it that cost something, went wrong, was late, was settled or was escalated. For each: what happened, in one plain sentence that says when, without the cost; the day it happened as YYYY-MM-DD; what it cost, with its currency, exactly as the document says, or nothing; and what kind of thing it was, as a short noun in the singular and in the plural ("petition" and "petitions"; "late payment by Halden Fertilizer" and "late payments by Halden Fertilizer").
- rules: every rule or way of working that was agreed, in one plain sentence, with the day it was agreed.
- lessons: every lesson the document draws, each in one plain sentence.
- project: only when the document is about one project, study or piece of work done for or with somebody, such as its final report: partner (who it was for or with), country (where the work was; every country, joined with "and"), topic (what it was about, in two to five plain words, such as "savings groups"), team (the people who worked on it, by name), done (what was done, each in one plain, full sentence) and results (what it found or changed, in one or two plain sentences). Leave out what the document does not say, and never say how well a person worked.

Only what the document says. Never add a cause, a cost, a date or a lesson that it does not give. Write in plain, full sentences, with people's names as the document gives them.

What is already kept from other documents is listed with an id. When an incident or a rule here is one of those, the same event or the same rule told again, give its id as same_as. When an incident is the same kind of thing as a kind already used, use that kind's words exactly.`;

export const THE_PAST_SCHEMA = {
  name: 'the_history_in_it',
  description: "What the document holds as the office's history.",
  input_schema: {
    type: 'object',
    properties: {
      name: { type: 'string' },
      summary: { type: 'string' },
      period: { type: 'object', properties: { said: { type: 'string' }, from: { type: 'string' }, to: { type: 'string' } }, required: ['said'] },
      incidents: {
        type: 'array',
        items: { type: 'object', properties: { what: { type: 'string' }, on: { type: 'string' }, cost: { type: 'string' }, kind: { type: 'string' }, kinds: { type: 'string' }, same_as: { type: 'string' } }, required: ['what', 'kind', 'kinds'] },
      },
      rules: { type: 'array', items: { type: 'object', properties: { rule: { type: 'string' }, agreed_on: { type: 'string' }, same_as: { type: 'string' } }, required: ['rule'] } },
      lessons: { type: 'array', items: { type: 'string' } },
      project: {
        type: 'object',
        properties: { partner: { type: 'string' }, country: { type: 'string' }, topic: { type: 'string' }, team: { type: 'array', items: { type: 'string' } }, done: { type: 'array', items: { type: 'string' } }, results: { type: 'string' } },
      },
    },
    required: ['name', 'summary'],
  },
};

type Extract = (system: string, history: { role: 'user' | 'assistant'; content: string }[], tool: any, options?: any) => Promise<any>;

/** How much of a document the model is given. A quarter's report or a year's tracker fits whole. */
export const MOST_CHARS_READ_AS_HISTORY = 60_000;

const str = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');
const aDay = (v: unknown): string | null => { const s = str(v); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null; };
const sentence = (s: string) => (s && !/[.!?]$/.test(s) ? `${s}.` : s);

/** The lessons in a reading, each a full sentence. */
export const theLessonsIn = (v: unknown): string[] => (Array.isArray(v) ? v : []).map((l) => sentence(str(l))).filter(Boolean);

/** A project's details as the model read them, or null where the document is about none. */
function theProjectIn(p: any): AProjectInTheHistory | null {
  const some = (v: unknown) => (Array.isArray(v) ? v : []).map(str).filter(Boolean).slice(0, 20);
  const out: AProjectInTheHistory = { partner: str(p?.partner) || null, country: str(p?.country) || null, topic: str(p?.topic).replace(/[.]+$/, '') || null, team: some(p?.team), done: some(p?.done).map(sentence), results: sentence(str(p?.results)) || null };
  return out.partner || out.country || out.topic || out.results ? out : null;
}

/** The project a document is about, in full sentences: "It was a project for Savanna Trust in Uganda about savings groups. Amina Diallo worked on it." */
export function theProjectSaid(p: AProjectInTheHistory | null | undefined): string {
  if (!p) return '';
  const what = [p.partner ? `for ${p.partner}` : '', p.country ? `in ${p.country}` : '', p.topic ? `about ${p.topic}` : ''].filter(Boolean).join(' ');
  return [what ? `It was a project ${what}.` : '', p.team.length ? `${inAList(p.team)} worked on it.` : '', ...p.done, p.results ?? ''].filter(Boolean).join(' ');
}

/** What is already kept, for the model to say when a line is one of them. */
export function whatIsAlreadyKept(docs: Pick<AHistoryDocument, 'history'>[]): string {
  const incidents = docs.flatMap((d) => d.history?.incidents ?? []).filter((i) => !i.sameAs);
  const rules = docs.flatMap((d) => d.history?.rules ?? []).filter((r) => !r.sameAs);
  const kinds = [...new Set(docs.flatMap((d) => d.history?.incidents ?? []).map((i) => i.kind))];
  if (!incidents.length && !rules.length) return 'Nothing is kept yet.';
  return [
    ...(incidents.length ? ['Incidents already kept:', ...incidents.map((i) => `${i.id}: ${i.what}`)] : []),
    ...(rules.length ? ['Rules already kept:', ...rules.map((r) => `${r.id}: ${r.rule}`)] : []),
    ...(kinds.length ? [`Kinds already used: ${kinds.map((k) => `"${k}"`).join(', ')}.`] : []),
  ].join('\n');
}

/** The model's reading, as kept: ids given here, and a same_as kept only where it names something already kept. */
export function theReadingAsKept(read: any, docId: string, known: Pick<AHistoryDocument, 'history'>[]): TheHistoryRead {
  const ids = new Set(known.flatMap((d) => [...(d.history?.incidents ?? []).map((i) => i.id), ...(d.history?.rules ?? []).map((r) => r.id)]));
  const sameAs = (v: unknown) => { const s = str(v); return s && ids.has(s) ? s : null; };
  const list = (v: unknown): any[] => (Array.isArray(v) ? v : []);
  const period = read?.period && str(read.period.said) ? { said: str(read.period.said), from: aDay(read.period.from), to: aDay(read.period.to) } : null;
  return {
    name: str(read?.name) || null,
    summary: str(read?.summary) || null,
    period,
    incidents: list(read?.incidents).filter((i) => str(i?.what) && str(i?.kind)).map((i, n) => ({
      id: `${docId}#i${n + 1}`, what: sentence(str(i.what)), on: aDay(i.on), cost: str(i.cost) || null, kind: str(i.kind).toLowerCase(), kinds: (str(i.kinds) || `${str(i.kind)}s`).toLowerCase(), sameAs: sameAs(i.same_as),
    })),
    rules: list(read?.rules).filter((r) => str(r?.rule)).map((r, n) => ({ id: `${docId}#r${n + 1}`, rule: sentence(str(r.rule)), agreedOn: aDay(r.agreed_on), sameAs: sameAs(r.same_as) })),
    lessons: theLessonsIn(read?.lessons),
    ...(theProjectIn(read?.project) ? { project: theProjectIn(read.project) } : {}),
  };
}

/** The key a document is kept under: the same words sent again are the same document. */
export function aHistoryKeyFor(fileName: string, words: string): string {
  return `${HISTORY_KEY_PREFIX}${createHash('sha256').update(`${fileName}\u0000${(words ?? '').trim()}`).digest('hex').slice(0, 24)}`;
}

export interface WhatWasKept { id: string; key: string; name: string; periodSaid: string | null; project?: AProjectInTheHistory | null }

/**
 * KEEP IT, AT ONCE. One reading by the model, then one row, read by who sent it, the leads and the admins. Keeping never waits for a yes or for
 * the model: a reading that fails keeps the document with its words and no lines. The same words again update the same row, and a document
 * already on the Desk stays there.
 */
export async function keepAsHistory(
  prisma: any,
  extract: Extract | undefined,
  input: { organizationId: string; userId: string | null; fileName: string; name: string; words: string; caption?: string | null },
): Promise<WhatWasKept | null> {
  const db = prisma?.deskDocument;
  if (!db?.upsert) return null;
  const words = String(input.words ?? '').trim();
  const caption = String(input.caption ?? '').trim();
  const key = aHistoryKeyFor(input.fileName, words || caption);
  const known: AHistoryDocument[] = (await Promise.resolve(db.findMany?.({ where: { organizationId: input.organizationId, key: { startsWith: HISTORY_KEY_PREFIX } }, select: { id: true, key: true, history: true, addedByUserId: true } })).catch(() => [])) ?? [];
  const before = known.find((d: any) => d.key === key) ?? null;
  const others = known.filter((d: any) => d.key !== key);
  const docId = (before as any)?.id ?? key.slice(HISTORY_KEY_PREFIX.length);
  const raw = typeof extract === 'function' && (words || caption)
    ? await extract(THE_PAST_PROMPT, [{ role: 'user', content: [
      `The document: ${input.name}, sent as the file "${input.fileName}".`,
      caption ? `What they wrote with it: "${caption.slice(0, 1_000)}"` : '',
      '', whatIsAlreadyKept(others), '',
      words ? `Its words:\n${words.slice(0, MOST_CHARS_READ_AS_HISTORY)}` : 'It has no words that can be read, so read what they wrote with it.',
    ].join('\n') }], THE_PAST_SCHEMA, { thinkingBudget: 512 }).catch(() => null)
    : null;
  const read = theReadingAsKept(raw, docId, others);
  const title = read.name ?? input.name;
  const row = {
    title, summary: read.summary, textHash: createHash('sha256').update(words || caption).digest('hex'), sourceRef: input.fileName,
    periodSaid: read.period?.said ?? null,
    periodFrom: read.period?.from ? new Date(`${read.period.from}T00:00:00Z`) : null,
    periodTo: read.period?.to ? new Date(`${read.period.to}T00:00:00Z`) : null,
    text: words || caption || null,
    history: { incidents: read.incidents, rules: read.rules, lessons: read.lessons, ...(read.project ? { project: read.project } : {}) },
  };
  const kept = await db.upsert({
    where: { organizationId_key: { organizationId: input.organizationId, key } },
    create: { organizationId: input.organizationId, key, ...row, forEveryone: false, addedByUserId: input.userId },
    /* The first sender is kept; one that was kept with nobody as sender gets the sender now. */
    update: { ...row, ...(input.userId && !(before as any)?.addedByUserId ? { addedByUserId: input.userId } : {}) },
    select: { id: true },
  });
  return { id: kept?.id ?? docId, key, name: title, periodSaid: row.periodSaid, ...(read.project ? { project: read.project } : {}) };
}

/* --------------------------------------------------------------------------------------------------------------------------------------------
 * THE FILE: history.md, built by the memory writer from the rows above and nothing else.
 * ------------------------------------------------------------------------------------------------------------------------------------------ */

/** The most lines a section holds. A history is read whole, so it is long enough for a few years of an office. */
export const MOST_HISTORY_LINES = 60;

const NUMBER_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const aNumber = (n: number) => NUMBER_WORDS[n] ?? String(n);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dayOf = (d: Date | string | null | undefined): string | null => (d ? (d instanceof Date ? theDay(d) : String(d).slice(0, 10)) : null);
const aMonth = (day: string) => `${MONTHS[Number(day.slice(5, 7)) - 1]} ${day.slice(0, 4)}`;
function inAList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}
const cite = (d: Pick<AHistoryDocument, 'id'>) => `r:desk-documents:${d.id}`;
const fromThe = (docs: AHistoryDocument[]) => `This is from ${inAList([...new Set(docs.map((d) => d.title))])}.`;

/** Who reads one group of documents: everyone once it is on the Desk, else who sent it, the leads and the admins. Ask reads the same rule
    to know what an asker may not read (assistant/a-question-is-answered-from-the-documents.ts, whatTheyMayNotRead). */
export function readersOf(d: AHistoryDocument): { group: string; readers: ReaderKind[]; sentBy?: string[] } {
  if (d.forEveryone) return { group: 'everyone', readers: ['everyone'] };
  return d.addedByUserId ? { group: `sent:${d.addedByUserId}`, readers: ['leaders', 'sent-it'], sentBy: [d.addedByUserId] } : { group: 'leaders', readers: ['leaders'] };
}

/** The one event a line is, across every document of the organisation: a line told again in another document is the line it repeats. */
function theOneEventOf(docs: AHistoryDocument[]): (id: string) => string {
  const byId = new Map<string, AnIncident | ARuleAgreed>();
  for (const d of docs) for (const x of [...(d.history?.incidents ?? []), ...(d.history?.rules ?? [])]) byId.set(x.id, x);
  return (id: string): string => { let at = id; for (let i = 0; i < 20; i++) { const s = byId.get(at)?.sameAs; if (!s || !byId.has(s)) return at; at = s; } return at; };
}

/** The sections one group of documents gives, each line citing the documents it was read from. */
function sectionsOf(group: string, readers: ReaderKind[], sentBy: string[] | undefined, docs: AHistoryDocument[], now: Date, rootOf: (id: string) => string): ASection[] {
  const today = theDay(now);
  const byId = new Map<string, { item: AnIncident | ARuleAgreed; doc: AHistoryDocument }>();
  for (const d of docs) for (const x of [...(d.history?.incidents ?? []), ...(d.history?.rules ?? [])]) byId.set(x.id, { item: x, doc: d });
  /* A line told again in another document of this group is one line, citing both. */
  const grouped = <T extends AnIncident | ARuleAgreed>(pick: (d: AHistoryDocument) => T[]) => {
    const out = new Map<string, { item: T; docs: AHistoryDocument[]; one: string }>();
    for (const d of docs) for (const x of pick(d)) {
      const one = rootOf(x.id);
      const g = out.get(one) ?? { item: (byId.get(one)?.item as T) ?? x, docs: [], one };
      if (!g.docs.includes(d)) g.docs.push(d);
      out.set(one, g);
    }
    return [...out.values()];
  };
  const asOf = (day: string | null, d: AHistoryDocument) => day ?? dayOf(d.periodTo) ?? dayOf(d.createdAt) ?? today;
  const incidents = grouped((d) => d.history?.incidents ?? []).sort((a, b) => String(a.item.on ?? '').localeCompare(String(b.item.on ?? '')));
  const rules = grouped((d) => d.history?.rules ?? []).sort((a, b) => String(a.item.agreedOn ?? '').localeCompare(String(b.item.agreedOn ?? '')));

  /* Each document carries the period it describes, and each incident its kind and the one event it is, for the count made at the read. */
  const documents: AStatement[] = docs.map((d) => ({
    text: [d.periodSaid ? `${d.title.charAt(0).toUpperCase()}${d.title.slice(1)} describes ${d.periodSaid}.` : `${d.title.charAt(0).toUpperCase()}${d.title.slice(1)} is kept.`, d.summary ?? '', theProjectSaid(d.history?.project) === d.summary ? '' : theProjectSaid(d.history?.project)].filter(Boolean).join(' '),
    cites: [cite(d)], asOf: asOf(null, d),
    ...(dayOf(d.periodFrom) || dayOf(d.periodTo) ? { describes: { from: dayOf(d.periodFrom), to: dayOf(d.periodTo) } } : {}),
  }));
  const happened: AStatement[] = incidents.map(({ item, docs: from, one }) => {
    const i = item as AnIncident;
    return { text: [i.what, i.cost ? `It cost ${i.cost}.` : '', fromThe(from)].filter(Boolean).join(' '), cites: from.map(cite), asOf: asOf(i.on, from[0]), counted: { kind: i.kind, kinds: i.kinds, on: i.on, one } };
  });
  const agreed: AStatement[] = rules.map(({ item, docs: from }) => {
    const r = item as ARuleAgreed;
    return { text: `${r.rule} ${fromThe(from)}`, cites: from.map(cite), asOf: asOf(r.agreedOn, from[0]) };
  });
  const lessonsOf = (from: AHistoryDocument[]): AStatement[] => from.flatMap((d) => (d.history?.lessons ?? []).map((l) => ({ text: `${l} ${fromThe([d])}`, cites: [cite(d)], asOf: asOf(null, d) })));

  const s = (key: string, title: string, statements: AStatement[]): ASection => ({ key: `${key}:${group}`, title, readers, ...(sentBy ? { sentBy } : {}), statements: statements.slice(0, MOST_HISTORY_LINES) });
  const kept = (d: AHistoryDocument) => !!d.history?.learnedFor;
  return [
    s('happened', 'What happened before', happened),
    s('rules', 'Rules agreed', agreed),
    s('lessons', 'Lessons', lessonsOf(docs.filter((d) => !kept(d)))),
    /* What a project's own report taught, only to who could read that report. */
    ...docs.filter(kept).map((d): ASection => ({ ...s(`lessons-${d.id}`, `What was learned in ${d.title}`, lessonsOf([d])), readers: ['admin', 'sent-it'], sentBy: d.history!.learnedFor })),
    s('documents', 'The documents the history was read from', documents),
  ].filter((x) => x.statements.length);
}

/** history.md: the organisation's history, from its history documents and nothing else. Null when nothing has been kept. */
export function buildTheHistoryFile(docs: AHistoryDocument[], organisationName: string, now: Date): AFileToWrite | null {
  if (!docs.length) return null;
  const groups = new Map<string, { readers: ReaderKind[]; sentBy?: string[]; docs: AHistoryDocument[] }>();
  const ordered = [...docs].sort((a, b) => String(dayOf(a.periodFrom) ?? dayOf(a.createdAt)).localeCompare(String(dayOf(b.periodFrom) ?? dayOf(b.createdAt))) || a.id.localeCompare(b.id));
  for (const d of ordered) {
    const r = readersOf(d);
    const g = groups.get(r.group) ?? { readers: r.readers, sentBy: r.sentBy, docs: [] };
    g.docs.push(d);
    groups.set(r.group, g);
  }
  const rootOf = theOneEventOf(ordered);
  return {
    path: 'history.md',
    kind: 'history',
    header: { subject: { kind: 'history', id: null, label: `the history of ${organisationName}` }, scope: {}, writer: 'the memory writer', builtFrom: ordered.map(cite) },
    sections: [...groups.entries()].flatMap(([group, g]) => sectionsOf(group, g.readers, g.sentBy, g.docs, now, rootOf)),
  };
}

/**
 * HOW MUCH HISTORY THERE IS, COUNTED ONCE, AT THE READ, OVER WHAT THIS READER MAY READ (Halden round 3, group 9 review).
 *
 * The count was written into the file once for each group of readers, so Ebele, who reads her own documents and Musa's, read "There is one
 * past petition, which is too little to call a pattern." and "There are two past petitions" in the same history, and two different "Nothing
 * before ... is kept." lines. Now the file keeps no count. Whoever reads it gets one section, made here from the sections they may read
 * (who-reads-memory.ts, theSectionsFor), and an event told in several documents is counted once. Musa, who sent one document, reads the count
 * of what he may read, and nothing of what he may not.
 */
export function howMuchHistoryThereIs(readable: ASection[], asOf: string): ASection | null {
  const statements = readable.flatMap((s) => s.statements);
  const events = new Map<string, { kind: string; kinds: string; on: string | null; cites: string[] }>();
  for (const st of statements) {
    if (!st.counted) continue;
    const e = events.get(st.counted.one) ?? { kind: st.counted.kind, kinds: st.counted.kinds, on: st.counted.on, cites: [] };
    e.on = e.on ?? st.counted.on;
    for (const c of st.cites) if (!e.cites.includes(c)) e.cites.push(c);
    events.set(st.counted.one, e);
  }
  const kinds = new Map<string, { kind: string; kinds: string; n: number; years: Set<string>; cites: Set<string> }>();
  for (const e of events.values()) {
    const k = kinds.get(e.kind) ?? { kind: e.kind, kinds: e.kinds, n: 0, years: new Set<string>(), cites: new Set<string>() };
    k.n += 1;
    if (e.on) k.years.add(e.on.slice(0, 4));
    for (const c of e.cites) k.cites.add(c);
    kinds.set(e.kind, k);
  }
  const out: AStatement[] = [...kinds.values()].map((k) => {
    const years = [...k.years].sort();
    return {
      text: k.n === 1 ? `There is one past ${k.kind}, which is too little to call a pattern.` : `There are ${aNumber(k.n)} past ${k.kinds}${years.length ? `, in ${inAList(years)}` : ''}.`,
      cites: [...k.cites], asOf,
    };
  });
  const periods = statements.filter((st) => st.describes);
  const firsts = periods.map((st) => st.describes!.from).filter((x): x is string => !!x).sort();
  const lasts = periods.map((st) => st.describes!.to).filter((x): x is string => !!x).sort();
  if (firsts.length && lasts.length) {
    const from = aMonth(firsts[0]);
    const to = aMonth(lasts[lasts.length - 1]);
    out.unshift({ text: `${from === to ? `The documents describe ${from}.` : `The documents describe ${from} to ${to}.`} Nothing before ${from} is kept.`, cites: [...new Set(periods.flatMap((st) => st.cites))], asOf });
  }
  if (!out.length) return null;
  /* Read by whoever may read what it counts: it is made for this reader, from their sections, and never stored. */
  const sentBy = [...new Set(readable.flatMap((s) => s.sentBy ?? []))];
  return { key: 'how-much', title: 'How much history there is', readers: [...new Set(readable.flatMap((s) => s.readers))], ...(sentBy.length ? { sentBy } : {}), statements: out };
}

/* --------------------------------------------------------------------------------------------------------------------------------------------
 * WHAT A PERSON READS.
 * ------------------------------------------------------------------------------------------------------------------------------------------ */

const cap = (s: string) => (s ? `${s.charAt(0).toUpperCase()}${s.slice(1)}` : s);

/** One kept document, as a sentence: "The note on the Bonny Spirit demurrage describes August and September 2025." */
const itDescribes = (k: Pick<WhatWasKept, 'name' | 'periodSaid' | 'project'>) => [k.periodSaid ? `${cap(k.name)} describes ${k.periodSaid}.` : '', itsProjectSaid(k)].filter(Boolean).join(' ');
/** The details it is found by, said back so they can be corrected: who it was for, where and about what. */
const itsProjectSaid = (k: Pick<WhatWasKept, 'project'>) => (k.project ? theProjectSaid({ ...k.project, team: [], done: [], results: null }) : '');

/**
 * What the sender reads when what they sent is kept as history. Kept at once; the Desk is offered only to somebody who may add to it, and only
 * that waits for their yes.
 */
export function KEPT_AS_HISTORY(kept: Pick<WhatWasKept, 'name' | 'periodSaid' | 'project'>[], organisation: string, offerTheDesk: boolean): string {
  const one = kept.length === 1;
  const lines = [
    one
      ? [`I have kept ${kept[0].name} with the history of ${organisation}.`, kept[0].periodSaid ? `It describes ${kept[0].periodSaid}.` : '', itsProjectSaid(kept[0])].filter(Boolean).join(' ')
      : [`I have kept the ${aNumber(kept.length)} documents you sent with the history of ${organisation}.`, ...kept.map(itDescribes)].filter(Boolean).join(' '),
    `Only you, the leads and the admins can read ${one ? 'it' : 'them'}, and I will use ${one ? 'it' : 'them'} when you ask about the past.`,
  ];
  if (offerTheDesk) lines.push(`Shall I also put ${one ? 'it' : 'them'} on the Desk, so everyone at ${organisation} can read ${one ? 'it' : 'them'}?`);
  return lines.join(' ');
}

/** Their no to the Desk: nothing is lost, because it was kept already. */
export const KEPT_OFF_THE_DESK = (n: number) => `All right. ${n === 1 ? 'It stays' : 'They stay'} with the history, and only you, the leads and the admins can read ${n === 1 ? 'it' : 'them'}.`;

/** Their yes: on the Desk, for everyone. */
export const PUT_ON_THE_DESK = (names: string[], organisation: string) =>
  `I have put ${inAList(names)} on the Desk, where everyone at ${organisation} can read ${names.length === 1 ? 'it' : 'them'}.`;
