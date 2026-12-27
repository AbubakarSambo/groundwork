/**
 * THE PROOF ON EACH ITEM, FROM ONE OWNER (20-day run, retest 12, D-12-R12-01). On S3-12 Mercy's stamped bank letter proved her line "the
 * committee opened its account at the Kabarnet branch", and Ask said so; the open-items board said "nothing shows it yet" and "0% of the items
 * due are done with proof", because it counted proof from a flag kept on each filed document (`item_evidence.counts_as_proof`), which the
 * filing had left false. Two owners of proof, and they disagreed.
 *
 * Proof is now read here, by every page, from the record:
 *  - a line that stands proved (confirmTheLine, the one owner of a line's proof: a document backs it, or the person who received it said so)
 *    proves the item it made, and the document behind it proves any item it is filed on;
 *  - a document filed on a deal or a bill as a payment, a signed order or a quote, or on an office's item as the step it shows, is proof by
 *    the board's fixed rules (proof-filed-on-its-item.ts; rule 4: money stays a fixed rule).
 * Nothing else is proof, and no stored flag says otherwise.
 */

/*
 * HOW A LINE STANDS PROVED (one-source audit, R2). Every reader of a line's proof asks here, never the columns: the line stands proved
 * (`standing`, written by confirmTheLine), and it was proved by the document behind it, by the person who received the work, or by the
 * record. "A document behind it" is said only where a document is.
 */
import { wasTakenBack } from '../conversation/who-may-read-a-line';
import { mayBeProof } from '../documents/what-kind-of-thing-a-document-is';
import { aFilesName } from '../documents/a-documents-name';
import { THE_STEPS_A_DOCUMENT_SHOWS } from './an-offices-steps';

export type HowALineWasProved = 'by a document' | 'by the person who received it' | 'on the record';
/** What a reader selects for this to read a line's proof. */
export const WHAT_PROOF_READS = { standing: true, anchoredDocumentId: true, anchoredOrigin: true, confirmedAt: true } as const;
/** The where-clause for the lines that stand proved, none disputed. */
export const THE_LINES_THAT_STAND_PROVED = { standing: 'proved', disputedAt: null } as const;
export type ALineToProve = { standing?: string | null; anchoredDocumentId?: string | null; anchoredOrigin?: string | null; confirmedAt?: Date | string | null };

/** How the line stands proved, or null where it does not. */
export function howTheLineWasProved(l: ALineToProve): HowALineWasProved | null {
  if (l?.standing !== 'proved') return null;
  /* Kept as proved before notes written by an AI stopped counting: such a line stands on a person's confirmation or on nothing. */
  if (l.anchoredDocumentId && !mayBeProof(l.anchoredOrigin)) return l.confirmedAt ? 'by the person who received it' : null;
  return l.anchoredDocumentId ? 'by a document' : l.confirmedAt ? 'by the person who received it' : 'on the record';
}
export const aLineIsProved = (l: ALineToProve): boolean => howTheLineWasProved(l) !== null;
/** The share of these lines that stand proved, as a whole percentage; 0 over nothing, said by the caller rather than implied here. */
export const theShareOfLinesProved = (lines: readonly ALineToProve[]): number => (lines.length ? Math.round((lines.filter(aLineIsProved).length / lines.length) * 100) : 0);
/** The document a proved line rests on, where a document proved it. */
export const theDocumentBehind = (l: ALineToProve): string | null => (howTheLineWasProved(l) === 'by a document' ? String(l.anchoredDocumentId) : null);
/** How it was proved, in words a person reads after the line ("with a document behind it"). */
export const HOW_IT_WAS_PROVED_IN_WORDS: Record<HowALineWasProved, string> = {
  'by a document': 'with a document behind it',
  'by the person who received it': 'confirmed by the person who received it',
  'on the record': 'and the record shows it',
};

/** What shows a proved line of theirs, as their record says it ("A document you added"). */
export const WHAT_SHOWS_A_PROVED_LINE: Record<HowALineWasProved, string> = {
  'by a document': 'A document you added',
  'by the person who received it': 'A colleague confirmed it',
  'on the record': 'Another line or document on the record',
};

/** A document filed on an item, as the readers here need it. */
export interface AFiling { documentId?: string | null; countsAs?: string | null }

/** One piece of proof on an item, in the shape the boards show it. */
/** `name` is the file's one name in a sentence (aFilesName); `readAs` is only the board's label for the kind of thing it is. */
export interface AProofOnAnItem { id: string; readAs: string; name: string; shows: string | null; on: Date; addedBy: string | null; countsAs: string | null }

/* What a filing shows, by the board's fixed rules (rule 4: money stays a fixed rule). */
export const A_PAYMENT = 'A payment';
export const A_SIGNED_ORDER = 'A signed order';
/** Whether this proof on a deal or a bill is its payment record. */
export const itIsAPayment = (p: { countsAs?: string | null }): boolean => p.countsAs === A_PAYMENT;
/** Whether this proof on an item is its signed order. */
export const itIsASignedOrder = (p: { countsAs?: string | null }): boolean => p.countsAs === A_SIGNED_ORDER;
/** Whether this proof was filed as what it shows (a payment, a signed order, a quote, a step done), not only as the document behind a line. */
export const itShowsSomething = (p: { countsAs?: string | null }): boolean => p.countsAs != null;

/** A line that stands proved, as this reads it. */
export interface AProvedLine { id: string; anchoredDocumentId?: string | null; anchoredOrigin?: string | null; confirmedAt?: Date | string | null; participantId?: string | null; createdAt?: Date | string | null }

/** Whether a filing is proof: it backs a proved line, or is filed as what it shows; filed as a step of an office's item, given the item's stage, only while it stands there, whatever line rests on it (demo run F2.3; recording 10, F2.3). */
export const aFilingIsProof = (f: AFiling, provedDocuments: ReadonlySet<string>, stage?: string | null): boolean =>
  !(stage !== undefined && !!f.countsAs && f.countsAs !== stage && THE_STEPS_A_DOCUMENT_SHOWS.includes(f.countsAs)) && (!!f.countsAs || (!!f.documentId && provedDocuments.has(String(f.documentId))));

/** The lines that stand proved, for these check-ins or these people, none disputed. */
export async function theProvedLines(prisma: any, of: { groundId?: string; participantIds?: string[] }, asOf: Date | null = null): Promise<AProvedLine[]> {
  if (!of.groundId && !of.participantIds?.length) return [];
  return ((await Promise.resolve(prisma?.recordEntry?.findMany?.({
    where: {
      ...(of.groundId ? { participant: { groundId: of.groundId } } : { participantId: { in: of.participantIds } }),
      ...THE_LINES_THAT_STAND_PROVED, ...(asOf ? { createdAt: { lte: asOf } } : {}),
    },
    select: { id: true, ...WHAT_PROOF_READS, participantId: true, createdAt: true },
  })).catch(() => [])) ?? [] as any[]).filter(aLineIsProved) as AProvedLine[];
}

/** The documents proved lines rest on. */
export const theDocumentsTheyRestOn = (lines: readonly AProvedLine[]): Set<string> =>
  new Set(lines.map((l) => theDocumentBehind({ standing: 'proved', ...l })).filter((x): x is string => !!x));

/** The documents proved lines rest on, for these check-ins or these people. */
export async function theDocumentsProvedLinesRestOn(prisma: any, of: { groundId?: string; participantIds?: string[] }): Promise<Set<string>> {
  return theDocumentsTheyRestOn(await theProvedLines(prisma, of));
}

/**
 * THE DOCUMENTS WHOSE SENDER TOOK BACK WHAT THEY SAID WITH THEM (retest 21, D-12-R20-01). Mercy withdrew her two Cooperative Bank letters;
 * every line of hers that rested on them was taken back (disputed by her own correction), so no proved line rests on them and they prove
 * nothing. The risk writer still read them, as kept documents, as showing the account open. A document is taken back where lines rested
 * on it and every one of them was withdrawn by the person who said it, or replaced by a later word of theirs.
 */
export async function theDocumentsTakenBack(prisma: any, groundId: string): Promise<Set<string>> {
  const rows = ((await Promise.resolve(prisma?.recordEntry?.findMany?.({
    where: { participant: { groundId }, anchoredDocumentId: { not: null } },
    select: { anchoredDocumentId: true, disputedAt: true, replacedAt: true, aboutParticipantId: true },
  })).catch(() => [])) ?? []) as { anchoredDocumentId: string; disputedAt?: Date | null; replacedAt?: Date | null; aboutParticipantId?: string | null }[];
  const standing = new Set<string>();
  const anchored = new Set<string>();
  for (const r of rows.filter((x) => !!x.anchoredDocumentId)) {
    anchored.add(String(r.anchoredDocumentId));
    if (!wasTakenBack(r)) standing.add(String(r.anchoredDocumentId));
  }
  return new Set([...anchored].filter((d) => !standing.has(d)));
}

type AFilingRow = AFiling & { id?: string | null; workItemId?: string | null; readAs?: string | null; shows?: string | null; createdAt?: Date | string | null; participantId?: string | null; document?: { fileName?: string | null; holds?: unknown } | null };

/** The proof on each item, from the proved lines and the filings: read by the pages through `theProofOnEachItem`, and alone in specs. */
export function theProofOn(
  items: readonly { id: string; sourceEntryId?: string | null; stage?: string | null }[],
  lines: readonly AProvedLine[],
  filings: readonly AFilingRow[],
  /** The lines items were made from, proved or not: one that carries a document proved lines rest on is shown by that document (D-12-R29-06). */
  sourceLines: readonly AProvedLine[] = [],
): Map<string, AProofOnAnItem[]> {
  const docs = theDocumentsTheyRestOn(lines);
  /* A proved line, or the line an item was made from where it carries a document proved lines rest on: Peter's "here they are again, both Chemka
     1 and Chemka 3" made the two items, and the signed checklist it carries proves his lines that they passed, so it shows the two items too. */
  const byId = new Map([...sourceLines.filter((l) => docs.has(String(l.anchoredDocumentId ?? ''))), ...lines].map((l) => [String(l.id), l]));
  const asProof = (f: AFilingRow): AProofOnAnItem => ({
    id: String(f.id ?? f.documentId ?? ''), readAs: String(f.readAs ?? '').trim() || 'A document', name: aFilesName(f), shows: f.shows ?? null, on: new Date(f.createdAt ?? 0), addedBy: f.participantId ?? null, countsAs: f.countsAs ?? null,
  });
  const out = new Map<string, AProofOnAnItem[]>();
  for (const i of items) {
    const on = filings.filter((f) => String(f.workItemId ?? '') === String(i.id) && aFilingIsProof(f, docs, i.stage));
    const proof = on.map(asProof);
    const source = i.sourceEntryId ? byId.get(String(i.sourceEntryId)) : undefined;
    if (source && !(source.anchoredDocumentId && filings.some((f) => String(f.workItemId ?? '') === String(i.id) && String(f.documentId ?? '') === String(source.anchoredDocumentId)))) {
      const doc = source.anchoredDocumentId ? filings.find((f) => String(f.documentId ?? '') === String(source.anchoredDocumentId)) : undefined;
      proof.push(doc ? asProof(doc)
        : { id: String(source.id), ...((readAs) => ({ readAs, name: readAs.toLowerCase() }))(source.anchoredDocumentId ? 'A document they sent' : source.confirmedAt ? 'A colleague’s confirmation' : 'Proof on the record'), shows: null, on: new Date(source.confirmedAt ?? source.createdAt ?? 0), addedBy: source.anchoredDocumentId ? source.participantId ?? null : null, countsAs: null });
    }
    if (proof.length) out.set(String(i.id), proof);
  }
  return out;
}

/** The proof on each of these items of a check-in, as of a moment where one is given. Items with none are left out. */
export async function theProofOnEachItem(prisma: any, groundId: string, items: readonly { id: string; sourceEntryId?: string | null; stage?: string | null }[], asOf: Date | null = null): Promise<Map<string, AProofOnAnItem[]>> {
  if (!items.length) return new Map();
  const lines = await theProvedLines(prisma, { groundId }, asOf);
  const select = { id: true, workItemId: true, documentId: true, readAs: true, countsAs: true, shows: true, createdAt: true, participantId: true, document: { select: { fileName: true, holds: true } } };
  const when = asOf ? { createdAt: { lte: asOf } } : {};
  const filed = ((await Promise.resolve(prisma?.itemEvidence?.findMany?.({ where: { groundId, workItemId: { in: items.map((i) => i.id) }, ...when }, select })).catch(() => [])) ?? []) as AFilingRow[];
  /* The lines the items were made from that carry a document, none taken back; and that document, where it is filed on no item or another, for what it reads as. */
  const sources = [...new Set(items.map((i) => i.sourceEntryId).filter(Boolean).map(String))];
  const sourceLines = (sources.length ? ((await Promise.resolve(prisma?.recordEntry?.findMany?.({
    where: { id: { in: sources }, anchoredDocumentId: { not: null }, disputedAt: null, replacedAt: null, ...when }, select: { id: true, ...WHAT_PROOF_READS, participantId: true, createdAt: true },
  })).catch(() => [])) ?? []) : []) as AProvedLine[];
  const behind = [...new Set(sourceLines.map((l) => String(l.anchoredDocumentId)))].filter((d) => !filed.some((f) => String(f.documentId ?? '') === d));
  const elsewhere = behind.length
    ? (((await Promise.resolve(prisma?.itemEvidence?.findMany?.({ where: { groundId, documentId: { in: behind } }, select })).catch(() => [])) ?? []) as AFilingRow[]).map((f) => ({ ...f, workItemId: null }))
    : [];
  return theProofOn(items, lines, [...filed, ...elsewhere], sourceLines);
}

/** A document filed on an item of a check-in, with what it was filed as. */
export interface AFilingOnAnItem { evidenceId: string | null; workItemId: string; documentId: string | null; countsAs: string | null; readAs: string | null; name: string; createdAt: Date; participantId: string | null; shows: string | null }

/**
 * The documents filed on the items of a check-in, only those filed as one of `as` where it is given (a payment, a signed order, a step done),
 * for the readers that ask what a filing shows (itIsAPayment, itShowsSomething) rather than whether the item is proved.
 */
export async function theFilingsOnItems(prisma: any, groundId: string, o: { as?: readonly string[]; itemIds?: readonly string[] } = {}): Promise<AFilingOnAnItem[]> {
  if (o.itemIds && !o.itemIds.length) return [];
  const rows: any[] = (await Promise.resolve(prisma?.itemEvidence?.findMany?.({
    where: { groundId, workItemId: o.itemIds ? { in: [...o.itemIds] } : { not: null }, ...(o.as ? { countsAs: { in: [...o.as] } } : {}) },
    select: { id: true, workItemId: true, documentId: true, countsAs: true, readAs: true, createdAt: true, participantId: true, shows: true, document: { select: { fileName: true, holds: true } } },
    orderBy: { createdAt: 'desc' },
  })).catch(() => [])) ?? [];
  return rows.filter((r) => r?.workItemId).map((r) => ({ evidenceId: r.id ?? null, workItemId: String(r.workItemId), documentId: r.documentId ?? null, countsAs: r.countsAs ?? null, readAs: r.readAs ?? null, name: aFilesName(r), createdAt: new Date(r.createdAt ?? 0), participantId: r.participantId ?? null, shows: r.shows ?? null }));
}

/**
 * WHAT EACH PERSON PROVED, COUNTED BY THING (fix plan 14, T4: D-12-R14-05). On S3-12 Peter read "3 delivered with proof" on Your team and "5
 * things have proof behind them" in the weekly report, with four proved lines in the record, all resting on one checklist file he sent three
 * times; Mercy read 11, eight of them one bank letter sent again. Each page counted lines its own way.
 *
 * A thing proved is one proof, however many lines rest on it: lines that rest on the same document, or on documents filed on the same item,
 * are one thing, so one file sent again is one proof; a line proved with no document is one thing with the items made from it. Each person's
 * things, earliest first, as the line ids of each. Every page that says how much a person backed with proof counts these.
 */
export function theThingsProved(
  lines: readonly AProvedLine[],
  filed: readonly { documentId?: string | null; workItemId?: string | null }[],
  madeFrom: readonly { id: string; sourceEntryId?: string | null }[],
): Map<string, string[][]> {
  const parent = new Map<string, string>();
  const find = (k: string): string => { if (!parent.has(k)) parent.set(k, k); const p = parent.get(k)!; if (p === k) return k; const r = find(p); parent.set(k, r); return r; };
  const join = (a: string, b: string) => parent.set(find(a), find(b));
  for (const l of lines) {
    const me = `line:${l.id}`;
    const doc = l.anchoredDocumentId ? String(l.anchoredDocumentId) : null;
    const keys = doc
      ? [`doc:${doc}`, ...filed.filter((f) => String(f.documentId ?? '') === doc && f.workItemId).map((f) => `item:${f.workItemId}`)]
      : madeFrom.filter((i) => String(i.sourceEntryId ?? '') === String(l.id)).map((i) => `item:${i.id}`);
    for (const k of keys) join(me, k);
  }
  const when = (l: AProvedLine) => new Date(l.createdAt ?? 0).getTime();
  const out = new Map<string, string[][]>();
  for (const pid of new Set(lines.map((l) => l.participantId).filter((x): x is string => !!x))) {
    const groups = new Map<string, AProvedLine[]>();
    for (const l of lines.filter((x) => x.participantId === pid)) {
      const r = find(`line:${l.id}`);
      groups.set(r, [...(groups.get(r) ?? []), l]);
    }
    out.set(pid, [...groups.values()].map((g) => [...g].sort((a, b) => when(a) - when(b))).sort((a, b) => when(a[0]) - when(b[0])).map((g) => g.map((l) => String(l.id))));
  }
  return out;
}

/*
 * PROOF IS A FILE OR A PHOTO ON RECORD, NOTHING ELSE (fix round 25, cause C: D-04-R25-01, D-04-R25-02). A line is proved by the document it
 * rests on, by its own document filed on an item as what it shows (a payment, a signed order, a quote, a step done: Njeri's bank slip on
 * FN-004), or by such a filing on an item made from it. A colleague's confirmation, a reference typed in the line or another line that agrees
 * is not a file: R04 read "All 3 things people said have a photo or document behind them" where Harriet had confirmed three lines and no file
 * existed, and listed a plan as delivered with proof. Each of those is said as what it is where its line is read (howTheLineWasProved).
 */
/** The lines of a check-in that a file or photo on record backs, none disputed, said in a window where one is given. */
export async function theLinesThatProveSomething(prisma: any, groundId: string, o: { since?: Date | null; until?: Date | null } = {}): Promise<AProvedLine[]> {
  const inTheWindow = (l: { createdAt?: Date | string | null }) => (!o.since || new Date(l.createdAt ?? 0) >= o.since) && (!o.until || new Date(l.createdAt ?? 0) <= o.until);
  const proved = (await theProvedLines(prisma, { groundId }, o.until ?? null)).filter((l) => !!theDocumentBehind({ standing: 'proved', ...l }) && inTheWindow(l));
  const shown: any[] = ((await Promise.resolve(prisma?.itemEvidence?.findMany?.({ where: { groundId, countsAs: { not: null } }, select: { documentId: true, workItemId: true, countsAs: true } })).catch(() => [])) ?? []).filter((f: any) => f.countsAs != null);
  const shownDocs = new Set(shown.map((f) => f.documentId).filter(Boolean).map(String));
  const shownItems = [...new Set(shown.map((f) => f.workItemId).filter(Boolean).map(String))];
  const madeThem: any[] = shownItems.length ? ((await Promise.resolve(prisma?.workItem?.findMany?.({ where: { id: { in: shownItems } }, select: { id: true, sourceEntryId: true } })).catch(() => [])) ?? []).filter((i: any) => shownItems.includes(String(i.id))) : [];
  const sources = new Set(madeThem.map((i) => i.sourceEntryId).filter(Boolean).map(String));
  if (!shownDocs.size && !sources.size) return proved;
  /* Read again here, and kept only by the same rules, so what a line is proved by never rests on how a query was answered. */
  const byTheRules = (r: any) => !r.disputedAt && ((r.anchoredDocumentId && shownDocs.has(String(r.anchoredDocumentId))) || sources.has(String(r.id)));
  const more: any[] = ((await Promise.resolve(prisma?.recordEntry?.findMany?.({
    where: { participant: { groundId }, disputedAt: null, OR: [...(shownDocs.size ? [{ anchoredDocumentId: { in: [...shownDocs] } }] : []), ...(sources.size ? [{ id: { in: [...sources] } }] : [])] },
    select: { id: true, ...WHAT_PROOF_READS, participantId: true, createdAt: true, disputedAt: true },
  })).catch(() => [])) ?? []).filter((r: any) => byTheRules(r) && inTheWindow(r));
  const seen = new Set(proved.map((l) => String(l.id)));
  const extra = more.filter((r) => !seen.has(String(r.id))).map((r) => ({ id: String(r.id), anchoredDocumentId: r.anchoredDocumentId ?? null, confirmedAt: r.confirmedAt ?? null, participantId: r.participantId ?? null, createdAt: r.createdAt ?? null }) as AProvedLine);
  return [...proved, ...extra];
}

/** How a line of one of the owner's things was proved: as it stands proved, or by the document of its own a filing shows, or on the record. */
export const howALineOfAThingWasProved = (l: ALineToProve): HowALineWasProved => howTheLineWasProved(l) ?? (l.anchoredDocumentId && mayBeProof(l.anchoredOrigin) ? 'by a document' : 'on the record');

/** What each person in a check-in proved, by thing (theThingsProved), from the lines that prove something, said in a window where one is given. */
export async function theThingsEachPersonProved(prisma: any, groundId: string, o: { since?: Date | null; until?: Date | null } = {}): Promise<Map<string, string[][]>> {
  const lines = await theLinesThatProveSomething(prisma, groundId, o);
  if (!lines.length) return new Map();
  const ids = lines.map((l) => String(l.id));
  const docs = [...new Set(lines.map((l) => l.anchoredDocumentId).filter(Boolean).map(String))];
  const filed = docs.length ? (((await Promise.resolve(prisma?.itemEvidence?.findMany?.({ where: { groundId, documentId: { in: docs } }, select: { documentId: true, workItemId: true } })).catch(() => [])) ?? []) as any[]) : [];
  const madeFrom = (((await Promise.resolve(prisma?.workItem?.findMany?.({ where: { groundId, sourceEntryId: { in: ids } }, select: { id: true, sourceEntryId: true } })).catch(() => [])) ?? []) as any[]);
  return theThingsProved(lines, filed, madeFrom);
}
