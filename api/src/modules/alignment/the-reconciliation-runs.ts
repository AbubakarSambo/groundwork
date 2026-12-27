/**
 * THE RECONCILIATION RUNS WHEN A CHECK-IN HOLDS A BANK STATEMENT AND A CASH BOOK FOR OVERLAPPING PERIODS (Halden round 3, group 10).
 *
 * The reading of every document says what kind of document it is and the period it covers (what-a-document-holds.ts, `ledger`). When a
 * document read as a statement or a cash book lands, this runs over every statement and cash book the check-in holds: the model's code
 * reads and matches the lines (`workItOut`, the same path reports on request use), the arithmetic is worked out in code
 * (a-statement-and-a-cash-book-are-reconciled.ts), and the rows are written: a `ReportedFigure` for each balance a document states, and a
 * `Difference` for each difference, with the lines it came from. A difference found again on the next run is the same row (its key), so
 * it is raised once and keeps what was asked and said of it; one no longer found is "no longer there"; a timing difference that clears
 * stays explained.
 *
 * Every reader reads the rows through `theDifferencesOf`: the finance board, the check-in's question, Ask and the Excel file.
 *
 * A DOCUMENT'S OWN FIGURES GO DOWN THE SAME PATH (round 3b, Msingi S1 and S8). A document the reading calls a sheet with a total, or a
 * bill, is checked once, by the same engine and the same rows: its totals against its own lines, and a bill's lines against what the record
 * names (the check-ins its sender is in, in the lead's own words). Each stated total is a `ReportedFigure`; each thing that does not hold is
 * a `Difference`, read by the board, Ask and the reply to the person who sent it.
 */
import { Logger } from '@nestjs/common';
import { minorUnitsStored } from '../principal-work/the-money';
import {
  RECONCILE_PROMPT, reconcile, theReadingIn, theReconciliationAsked, theFilesHandedOver, stillOpen, theQuestionTheDifferencesAsk, theDifferenceSaid, THE_RECONCILIATION_STAYS_OPEN, theDifferencesInWords,
  CHECK_A_DOCUMENT_PROMPT, theCheckAsked, theCheckIn, checkADocument, RECONCILED_KINDS, CHECKED_KINDS, isADocumentsOwnCheck,
  type ALedgerDocument, type ALedgerKind, type ADifferenceKept, type ALineKept, type TheReconciliationForTheFile,
} from './a-statement-and-a-cash-book-are-reconciled';

const logger = new Logger('Reconciliation');

export interface AnEngineThatWorksThingsOut {
  workItOut(systemPrompt: string, question: string, files: { name: string; mimeType: string; text: string }[]): Promise<{ said: string; workings: string[] }>;
}

const LEDGER_KINDS: ALedgerKind[] = [...RECONCILED_KINDS, ...CHECKED_KINDS];
const A_DAY = /^\d{4}-\d{2}-\d{2}$/;
/** What a reconciliation compares: a bank statement against a cash book. */
const RECONCILED = 'the cash book and the bank statement';
const DAY = 86_400_000;
const overlap = (a: { from: string; to: string }, b: { from: string; to: string }) =>
  new Date(a.from).getTime() <= new Date(b.to).getTime() + 3 * DAY && new Date(b.from).getTime() <= new Date(a.to).getTime() + 3 * DAY;

/** A document's ledger reading: a statement or a cash book with its period, or a sheet with a total or a bill, with its period where it gives one. */
export function theLedgerOf(holds: any): { kind: ALedgerKind; from: string; to: string } | null {
  const l = holds?.ledger;
  if (!l || !LEDGER_KINDS.includes(l.kind)) return null;
  const from = String(l.from ?? ''); const to = String(l.to ?? '');
  if (RECONCILED_KINDS.includes(l.kind)) return A_DAY.test(from) && A_DAY.test(to) ? { kind: l.kind, from, to } : null;
  return { kind: l.kind, from: A_DAY.test(from) ? from : '', to: A_DAY.test(to) ? to : '' };
}

/** The statements and cash books a check-in holds, the latest version of each, or none where no statement and cash book overlap. */
export async function theLedgersHeld(db: any, groundId: string): Promise<ALedgerDocument[]> {
  const rows: any[] = (await Promise.resolve(db?.groundDocument?.findMany?.({
    where: { groundId },
    select: { id: true, fileName: true, content: true, synthesis: true, holds: true, participantId: true, replacesId: true, createdAt: true },
    orderBy: { createdAt: 'asc' },
  })).catch(() => [])) ?? [];
  const replaced = new Set(rows.map((r) => r.replacesId).filter(Boolean));
  const named = new Map<string, number>();
  const docs: ALedgerDocument[] = [];
  for (const r of rows) {
    const ledger = theLedgerOf(r.holds);
    if (!ledger || !RECONCILED_KINDS.includes(ledger.kind) || replaced.has(r.id) || !String(r.content ?? '').trim()) continue;
    const base = String(r.fileName ?? 'document');
    const n = (named.get(base) ?? 0) + 1; named.set(base, n);
    docs.push({
      id: r.id, file: n === 1 ? base : `${base} (${n})`,
      called: String(r.holds?.called ?? '').trim() || `${ledger.kind} for ${ledger.from} to ${ledger.to}`,
      kind: ledger.kind, from: ledger.from, to: ledger.to, sentBy: r.participantId ?? null, text: String(r.content ?? ''),
    });
  }
  const statements = docs.filter((d) => d.kind === 'bank statement');
  const books = docs.filter((d) => d.kind === 'cash book');
  return statements.some((s) => books.some((b) => overlap(s, b))) ? docs : [];
}

const running = new Map<string, Promise<unknown>>();

/** Run it for a check-in, one run at a time for each check-in. Never throws. */
export function reconcileTheCheckIn(db: any, engine: AnEngineThatWorksThingsOut | null | undefined, groundId: string): Promise<{ differences: number } | null> {
  const before = running.get(groundId) ?? Promise.resolve();
  const next = before.catch(() => undefined).then(() => runIt(db, engine, groundId)).catch((err: any) => { logger.warn(`The reconciliation for ${groundId} could not run: ${err?.message}`); return null; });
  running.set(groundId, next);
  return next as Promise<{ differences: number } | null>;
}

async function runIt(db: any, engine: AnEngineThatWorksThingsOut | null | undefined, groundId: string): Promise<{ differences: number } | null> {
  if (!engine?.workItOut) return null;
  const ground: any = await Promise.resolve(db?.ground?.findUnique?.({ where: { id: groundId }, select: { organizationId: true } })).catch(() => null);
  if (!ground?.organizationId) return null;
  const checked = await checkTheDocuments(db, engine, groundId, ground.organizationId);
  const reconciled = await reconcileTheLedgers(db, engine, groundId, ground.organizationId);
  return checked === null && reconciled === null ? null : { differences: (checked ?? 0) + (reconciled ?? 0) };
}

/* ------------------------------------------------------------------ a sheet's totals and a bill's lines, each document once */

/** The sheets with a total and the bills a check-in holds that have not been checked yet: the latest version of each, with its sender. */
export async function theDocumentsToCheck(db: any, groundId: string): Promise<{ docs: ALedgerDocument[]; replaced: Set<string> }> {
  const rows: any[] = (await Promise.resolve(db?.groundDocument?.findMany?.({
    where: { groundId },
    select: { id: true, fileName: true, content: true, synthesis: true, holds: true, participantId: true, replacesId: true, createdAt: true },
    orderBy: { createdAt: 'asc' },
  })).catch(() => [])) ?? [];
  const replaced = new Set<string>(rows.map((r) => r.replacesId).filter(Boolean));
  const docs: ALedgerDocument[] = [];
  for (const r of rows) {
    const ledger = theLedgerOf(r.holds);
    if (!ledger || !CHECKED_KINDS.includes(ledger.kind) || replaced.has(r.id) || !String(r.content ?? '').trim()) continue;
    const already: any = await Promise.resolve(db?.reportedFigure?.findFirst?.({ where: { groundId, documentId: r.id } })).catch(() => null);
    if (already) continue;
    const day = new Date(r.createdAt ?? Date.now()).toISOString().slice(0, 10);
    docs.push({
      id: r.id, file: String(r.fileName ?? 'document'), called: String(r.holds?.called ?? '').trim() || String(r.fileName ?? 'document'),
      kind: ledger.kind, from: ledger.from || day, to: ledger.to || day, sentBy: r.participantId ?? null, text: String(r.content ?? ''),
    });
  }
  return { docs, replaced };
}

/** What the record names that a bill is checked against: every check-in the person who sent it is in, in the lead's own words. */
export async function theRecordABillIsCheckedAgainst(db: any, groundId: string, organizationId: string, sentBy: string | null): Promise<string> {
  const sender: any = sentBy ? await Promise.resolve(db?.groundParticipant?.findUnique?.({ where: { id: sentBy }, select: { userId: true } })).catch(() => null) : null;
  const theirs: any[] = (sender?.userId
    ? await Promise.resolve(db?.ground?.findMany?.({
      where: { organizationId, OR: [{ initiatorId: sender.userId }, { participants: { some: { userId: sender.userId, leftAt: null } } }] },
      select: { id: true, label: true, brief: true },
    })).catch(() => null)
    : null) ?? [];
  const here = theirs.length ? theirs : ((await Promise.resolve(db?.ground?.findMany?.({ where: { id: groundId }, select: { id: true, label: true, brief: true } })).catch(() => [])) ?? []);
  return here.map((g: any) => [String(g.label ?? '').trim(), String(g.brief ?? '').replace(/\s+/g, ' ').trim()].filter(Boolean).join('. ')).filter(Boolean).join('\n');
}

async function checkTheDocuments(db: any, engine: AnEngineThatWorksThingsOut, groundId: string, organizationId: string): Promise<number | null> {
  const { docs, replaced } = await theDocumentsToCheck(db, groundId);
  /* A sheet or a bill sent again as a newer version: what its older one raised is no longer there (the reconciliation's rule, rule 3). */
  const had: any[] = (await Promise.resolve(db.difference.findMany({ where: { groundId, key: { not: null } } })).catch(() => [])) ?? [];
  for (const d of had.filter((x) => isADocumentsOwnCheck(x) && x.state !== 'no longer there')) {
    const of = (Array.isArray(d.lines) ? d.lines : [])[0]?.documentId;
    if (of && replaced.has(of)) await db.difference.update({ where: { id: d.id }, data: { state: 'no longer there' } });
  }
  if (!docs.length) return null;
  let n = 0;
  for (const doc of docs) {
    const theRecord = doc.kind === 'a bill' ? await theRecordABillIsCheckedAgainst(db, groundId, organizationId, doc.sentBy) : '';
    const ask = () => engine.workItOut(CHECK_A_DOCUMENT_PROMPT, theCheckAsked(doc, theRecord), theFilesHandedOver([doc])).catch((err: any) => { logger.warn(`The model could not check ${doc.file}: ${err?.message}`); return null; });
    let out = await ask();
    /* Figures the model only read are a guess: when no code ran, or no reading came back, it is asked once more. */
    if (!out?.workings?.length || !theCheckIn(out.said)) out = (await ask()) ?? out;
    const read = out ? theCheckIn(out.said) : null;
    if (!read) { logger.warn(`The check of ${doc.file} came back with no lines.`); continue; }
    const done = checkADocument(doc, theRecord, read);
    const on = new Date(`${doc.to}T00:00:00Z`);
    /* A ReportedFigure for each total it states, stated by the document: what it says, never what it should say. */
    let stated = '';
    for (const f of done.figures) {
      const row: any = await db.reportedFigure.create({ data: {
        organizationId, groundId, says: f.says, minorUnits: f.minorUnits, currency: done.currency, periodFrom: new Date(`${doc.from}T00:00:00Z`), periodTo: on,
        source: 'a document somebody uploaded', statedBy: doc.called, from: doc.called, documentId: doc.id,
      } });
      stated ||= row.id;
    }
    for (const f of done.found) {
      const lines = f.lines.map((l) => ({ ...l, sentBy: doc.sentBy }));
      const existing: any = await Promise.resolve(db.difference.findFirst?.({ where: { groundId, key: f.key } })).catch(() => null);
      const data = { between: `the figures in the ${doc.called}`, minorUnits: f.minorUnits, currency: done.currency, periodFrom: new Date(`${doc.from}T00:00:00Z`), periodTo: on, cause: f.cause, key: f.key, lines: lines as any, statedFigureId: stated, countedFigureIds: [] as string[] };
      if (existing) await db.difference.update({ where: { id: existing.id }, data });
      else await db.difference.create({ data: { organizationId, groundId, ruledOut: [], state: 'not explained yet', ...data } });
      n++;
    }
    logger.log(`Checked ${doc.file} for ${groundId}: ${done.figures.length} totals, ${done.found.length} that do not hold.`);
  }
  return n;
}

/* ------------------------------------------------------------------ a bank statement against a cash book */

async function reconcileTheLedgers(db: any, engine: AnEngineThatWorksThingsOut, groundId: string, organizationId: string): Promise<number | null> {
  const docs = await theLedgersHeld(db, groundId);
  if (!docs.length) return null;
  const ground = { organizationId };
  const files = theFilesHandedOver(docs);
  const ask = () => engine.workItOut(RECONCILE_PROMPT, theReconciliationAsked(docs), files).catch((err: any) => { logger.warn(`The model could not reconcile: ${err?.message}`); return null; });
  let out = await ask();
  /* Lines the model only read are a guess: when no code ran, or no reading came back, it is asked once more. */
  if (!out?.workings?.length || !theReadingIn(out.said)) out = (await ask()) ?? out;
  const read = out ? theReadingIn(out.said) : null;
  if (!read) { logger.warn(`The reconciliation for ${groundId} came back with no lines.`); return null; }
  const done = reconcile(docs, read);
  if (!done) { logger.log(`The reconciliation for ${groundId} found no day a cash book and a statement both cover.`); return null; }
  const sentBy = new Map(docs.map((d) => [d.id, d.sentBy]));
  const withSender = (l: ALineKept) => ({ ...l, sentBy: sentBy.get(l.documentId) ?? null });

  /* A ReportedFigure for each balance a document states, stated by the document. A reading by the model's code, unconfirmed. */
  const figureIds = new Map<string, string>();
  for (const b of done.balances) {
    const had: any = await Promise.resolve(db.reportedFigure.findFirst({ where: { groundId, documentId: b.documentId, says: b.says } })).catch(() => null);
    const row: any = had
      ? await db.reportedFigure.update({ where: { id: had.id }, data: { minorUnits: b.minorUnits, periodFrom: new Date(`${b.on}T00:00:00Z`), periodTo: new Date(`${b.on}T00:00:00Z`) } })
      : await db.reportedFigure.create({ data: {
        organizationId: ground.organizationId, groundId, says: b.says, minorUnits: b.minorUnits, currency: 'NGN',
        periodFrom: new Date(`${b.on}T00:00:00Z`), periodTo: new Date(`${b.on}T00:00:00Z`),
        source: 'a document somebody uploaded', statedBy: b.document, from: b.document, documentId: b.documentId,
      } });
    figureIds.set(`${b.documentId}|${b.says}`, row.id);
  }
  const stated = figureIds.get(`${done.cashBook.documentId}|${done.cashBook.says}`) ?? '';
  const counted = figureIds.get(`${done.bank.documentId}|${done.bank.says}`) ?? '';

  /* A Difference for each difference, with the lines it came from. */
  const existing: any[] = (await Promise.resolve(db.difference.findMany({ where: { groundId, key: { not: null }, between: RECONCILED } })).catch(() => [])) ?? [];
  const asAt = new Date(`${done.asAt}T00:00:00Z`);
  const seen = new Set<string>();
  const keyOf = (k: string) => k.replace(/^(?:timing|not on the bank statement):/, 'cash book only:');
  for (const f of done.found) {
    const key = keyOf(f.key);
    seen.add(key);
    const lines = f.cause === 'the closing balances'
      ? [
        { side: 'cash book', documentId: done.cashBook.documentId, document: done.cashBook.document, where: 'balance carried forward', date: done.asAt, ref: '', what: done.cashBook.says, minorUnits: done.cashBook.minorUnits, sentBy: sentBy.get(done.cashBook.documentId) ?? null },
        { side: 'bank', documentId: done.bank.documentId, document: done.bank.document, where: done.bank.workedOut ? 'worked out from its lines' : 'closing balance', date: done.asAt, ref: '', what: done.bank.says, minorUnits: done.bank.minorUnits, sentBy: sentBy.get(done.bank.documentId) ?? null },
      ]
      : f.lines.map(withSender);
    const had = existing.find((e) => e.key === key);
    const state = f.explained
      ? (had && had.state !== 'explained' && had.state !== 'no longer there' ? had.state : 'explained')
      : !had ? 'not explained yet'
        : had.state === 'no longer there' ? 'not explained yet'
          : had.state === 'explained' && had.cause === 'timing' ? 'explained before, not now'
            : had.state;
    const data = {
      between: RECONCILED, minorUnits: f.minorUnits, currency: 'NGN', periodFrom: asAt, periodTo: asAt,
      cause: f.cause, key, lines: lines as any, state, statedFigureId: stated, countedFigureIds: f.cause === 'the closing balances' && counted ? [counted] : [],
      ...(f.explained && state === 'explained' && !had?.accountedForBy ? { accountedForBy: f.explained, accountedAt: new Date() } : {}),
    };
    if (had) await db.difference.update({ where: { id: had.id }, data });
    else await db.difference.create({ data: { organizationId: ground.organizationId, groundId, ruledOut: [], ...data } });
  }
  /* What is no longer found is no longer there; a timing difference that cleared stays explained. */
  for (const e of existing.filter((x) => !seen.has(x.key) && x.state !== 'no longer there')) {
    if (e.cause === 'timing' && e.state === 'explained') continue;
    await db.difference.update({ where: { id: e.id }, data: { state: 'no longer there' } });
  }
  logger.log(`Reconciled ${docs.length} documents for ${groundId} on ${done.asAt}: ${done.found.length} differences, ${done.left === 0 ? 'all explained' : 'some not explained'}.`);
  return done.found.length;
}

/* ------------------------------------------------------------------ the reply waits a short while for the check of its own file */

const beingChecked = new Map<string, Promise<unknown>>();

/**
 * The reading and the check of a document just kept, so the reply to the person who sent it can say what the check found (round 3b). Whether
 * a check-in still has documents being read is the one pending state's (the-read-is-owed.ts), which the upload marks for the whole read.
 */
export function whileItIsChecked<T>(docId: string, reading: Promise<T>): Promise<T> {
  beingChecked.set(docId, reading);
  return reading.finally(() => { if (beingChecked.get(docId) === reading) beingChecked.delete(docId); });
}

/** Waits for the check of this document when one is under way, for at most `waitMs`. Never throws. */
export async function theCheckIfItLandsSoon(docId: string, waitMs: number): Promise<void> {
  const reading = beingChecked.get(docId);
  if (!reading) return;
  let timer: NodeJS.Timeout | undefined;
  await Promise.race([reading.catch(() => undefined), new Promise((resolve) => { timer = setTimeout(resolve, waitMs); })]).finally(() => clearTimeout(timer));
}

/** Which of these documents are still being read and checked. */
export const theOnesStillBeingChecked = (documentIds: string[]): string[] => documentIds.filter((id) => beingChecked.has(id));

/**
 * WHAT THE CHECKS FOUND ONCE THEY HAVE ALL LANDED, HOWEVER LONG THEY TAKE (Msingi round 9, R9-9). A reply waits 90 seconds for a check and is
 * then sent without it; this is what it did not say: still open, and put to nobody yet. Each model call has its own limit, so it ends.
 */
export async function whatTheChecksFoundInTheEnd(db: any, groundId: string, underWay: string[]): Promise<ADifferenceRow[]> {
  await Promise.all(underWay.map((id) => beingChecked.get(id)?.catch(() => undefined)));
  return whatTheChecksOfTheseFound(db, groundId, underWay, 0);
}

/* ------------------------------------------------------------------ the one read every reader uses */

export interface ADifferenceRow extends ADifferenceKept {
  id: string;
  key: string | null;
  lastAsked: string | null;
  lastAskedAt: Date | null;
  /** Who keeps the cash book it is about: the participant who sent it. */
  ownerParticipantId: string | null;
}

/** The reconciliation's differences on a check-in, every state, oldest first. Read only by readers who already may read the check-in. */
export async function theDifferencesOf(db: any, groundId: string): Promise<ADifferenceRow[]> {
  const rows: any[] = (await Promise.resolve(db?.difference?.findMany?.({ where: { groundId, key: { not: null } }, orderBy: { firstSeenAt: 'asc' } })).catch(() => [])) ?? [];
  return rows.map((r) => {
    const lines = (Array.isArray(r.lines) ? r.lines : []) as (ALineKept & { sentBy?: string | null })[];
    return {
      id: r.id, key: r.key ?? null, cause: r.cause ?? null, minorUnits: minorUnitsStored(r.minorUnits), currency: r.currency ?? 'NGN', periodTo: r.periodTo, lines, state: r.state,
      accountedForBy: r.accountedForBy ?? null, saidSettled: (r.saidSettled ?? null) as any, lastAsked: r.lastAsked ?? null, lastAskedAt: r.lastAskedAt ?? null,
      ownerParticipantId: (lines.find((l) => l.side === 'cash book')?.sentBy ?? lines[0]?.sentBy) ?? null,
    };
  });
}

/** The reconciliation of each check-in given, for the Excel file: its two balances and its differences. Only check-ins the reader may read are passed in. */
export async function theReconciliationsForTheFile(db: any, checkIns: { id: string; name: string }[]): Promise<TheReconciliationForTheFile[]> {
  const out: TheReconciliationForTheFile[] = [];
  for (const g of checkIns) {
    const rows = await theDifferencesOf(db, g.id);
    const closing = rows.find((d) => d.cause === 'the closing balances' && d.state !== 'no longer there');
    if (!closing) continue;
    const cb = (closing.lines ?? []).find((l) => l.side === 'cash book');
    const bk = (closing.lines ?? []).find((l) => l.side === 'bank');
    if (!cb || !bk) continue;
    out.push({
      check: g.name, asAt: new Date(closing.periodTo).toISOString().slice(0, 10),
      cashBook: { says: `${cb.what}.`, minorUnits: cb.minorUnits, document: cb.document },
      bank: { says: `${bk.what}.`, minorUnits: bk.minorUnits, document: bk.document },
      differences: rows.filter((d) => d.state !== 'no longer there'),
    });
  }
  return out;
}

/**
 * THE OPEN DIFFERENCES PUT TO ONE PERSON IN THEIR CHECK-IN: the reconciliation's, to whoever keeps the cash book, and a document's own check,
 * to whoever sent that document, and to nobody else.
 */
export function theDifferencesPutTo<T extends { cause?: string | null; ownerParticipantId: string | null }>(open: T[], participantId: string): T[] {
  const reconciled = open.filter((d) => !isADocumentsOwnCheck(d));
  const checked = open.filter((d) => isADocumentsOwnCheck(d) && d.ownerParticipantId === participantId);
  return [...(reconciled.some((d) => d.ownerParticipantId === participantId) ? reconciled : []), ...checked];
}

/** The open differences a board serves to this reader: whoever runs the check-in reads them all, a person only those about what they sent. */
export async function theDifferencesThisReaderMaySee(db: any, groundId: string, reader: { runsIt: boolean; participantId: string | null }): Promise<ADifferenceRow[]> {
  return (await theDifferencesOf(db, groundId)).filter(stillOpen).filter((d) => reader.runsIt || (!!reader.participantId && d.ownerParticipantId === reader.participantId));
}

/** Files the same person sent within this long of each other came together, in one email or one message. */
const SENT_TOGETHER_MS = 3 * 60_000;
/** The longest the reply waits for the checks of the files that came with it, as long as it waits for a file to be read whole. */
const WAIT_FOR_THE_CHECKS_MS = 90_000;

/**
 * WHAT THE CHECKS OF THESE DOCUMENTS FOUND, STILL OPEN, AND NOT PUT TO ANYBODY YET (Msingi round 5, R5-6 and r5-g1). Each document's check
 * under way is waited for, together, for at most `waitMs`; what lands later is put to the person in their check-in instead.
 */
export async function whatTheChecksOfTheseFound(db: any, groundId: string, documentIds: string[], waitMs: number = WAIT_FOR_THE_CHECKS_MS): Promise<ADifferenceRow[]> {
  const ids = new Set(documentIds.filter(Boolean));
  if (!ids.size) return [];
  await Promise.all([...ids].map((id) => theCheckIfItLandsSoon(id, waitMs)));
  return (await theDifferencesOf(db, groundId)).filter(stillOpen).filter((d) => isADocumentsOwnCheck(d) && !d.lastAsked && (d.lines ?? []).some((l) => !!l.documentId && ids.has(l.documentId)));
}

/**
 * THE OPEN DIFFERENCES FOUND IN ONE DOCUMENT AND THE FILES THAT CAME WITH IT, for the reply to the person who sent them (Msingi round 5,
 * r5-g1). Fatuma's week 2 email carried her sheet and a photo of two delivery notes; the reply was written for the photo, the last file,
 * and the check of the sheet, the KES 38,750 forklift line left out of its total, was never said to her. The reply now reads the checks of
 * every file she sent with it, waits for each, and leaves out what an earlier reply already put to her, so it is said once.
 */
export async function theDifferencesInADocument(db: any, groundId: string, documentId: string, waitMs: number = WAIT_FOR_THE_CHECKS_MS): Promise<ADifferenceRow[]> {
  const doc: any = await Promise.resolve(db?.groundDocument?.findFirst?.({ where: { id: documentId }, select: { id: true, participantId: true, createdAt: true } })).catch(() => null);
  const at = doc?.createdAt ? new Date(doc.createdAt).getTime() : NaN;
  const withIt: any[] = doc && Number.isFinite(at)
    ? ((await Promise.resolve(db?.groundDocument?.findMany?.({
      where: { groundId, participantId: doc.participantId ?? null, id: { not: documentId }, createdAt: { gte: new Date(at - SENT_TOGETHER_MS), lte: new Date(at + SENT_TOGETHER_MS) } },
      select: { id: true },
    })).catch(() => [])) ?? [])
    : [];
  return whatTheChecksOfTheseFound(db, groundId, [documentId, ...withIt.map((d) => String(d.id))], waitMs);
}

/** Each of these differences was put to the person, in these words, on this day: it is asked once, and the check-in knows it was. */
export async function theyWereAsked(db: any, differences: { id: string }[], inTheseWords: string, on: Date): Promise<void> {
  for (const d of differences) await db.difference.update({ where: { id: d.id }, data: { lastAsked: inTheseWords, lastAskedAt: on } });
}

/** The model, asked whether a reply raised each difference (rule 4: it reads what the reply means, never whether it holds a figure as typed). */
export interface AReaderOfTheReply {
  extract<T>(system: string, messages: { role: 'user' | 'assistant'; content: string }[], tool: any, opts?: { fast?: boolean }): Promise<T>;
}

export const DID_THE_REPLY_RAISE_IT_PROMPT = 'You are given a reply Groundwork wrote to a person, and numbered things that do not hold in documents they sent or in the accounts they keep. For each number, say whether the reply puts that thing to them: names it, or asks them about it or to correct it, in any words. A reply that only mentions the document, or talks about something else, does not raise it.';
const DID_THE_REPLY_RAISE_IT_TOOL = {
  name: 'what_the_reply_raised',
  description: 'The numbers of the things the reply puts to the person.',
  input_schema: { type: 'object', properties: { raised: { type: 'array', items: { type: 'integer' } } }, required: ['raised'] },
};

/**
 * WHAT A CHECK-IN'S REPLY RAISED, READ FROM THE REPLY (rule 3). Each open difference the reply put to the person is stamped `lastAsked`, so
 * it is asked once and the check-in knows it was. Whether the reply raised it is the model's reading of the reply (the final review, item 4):
 * it was a match on the product's own amount string, so a reply that asked in its own words left it "not asked", and it could be asked
 * twice. A reply that answered "reconciled" with the product's own sentence keeps their words on the closing difference as said, never as
 * done: the differences stay open.
 */
export async function theDifferencesTheReplyRaised(db: any, a: { groundId: string; participantId: string; reply: string; theirWords: string; on: Date }, reader?: AReaderOfTheReply): Promise<void> {
  const open = theDifferencesPutTo((await theDifferencesOf(db, a.groundId)).filter(stillOpen), a.participantId);
  if (!open.length || !reader || !String(a.reply ?? '').trim()) return;
  const things = open.map((d, i) => { const s = theDifferenceSaid(d); return `${i + 1}. ${s.title} ${s.says}`.trim(); });
  const read = await reader.extract<{ raised?: number[] }>(DID_THE_REPLY_RAISE_IT_PROMPT, [{ role: 'user', content: `The reply:\n${a.reply}\n\nThe things:\n${things.join('\n')}` }], DID_THE_REPLY_RAISE_IT_TOOL, { fast: true }).catch(() => null);
  const raised = open.filter((_, i) => (read?.raised ?? []).includes(i + 1));
  if (!raised.length) return;
  await theyWereAsked(db, raised, a.reply, a.on);
  if (String(a.reply).includes(THE_RECONCILIATION_STAYS_OPEN)) {
    const closing = open.find((d) => d.cause === 'the closing balances');
    if (closing) await db.difference.update({ where: { id: closing.id }, data: { saidSettled: { participantId: a.participantId, words: String(a.theirWords ?? '').trim().slice(0, 500), on: a.on.toISOString() } } });
  }
}

/**
 * THE DIFFERENCES AS A READER MAY READ THEM, IN WORDS, for Ask and for a report (rule 3). Whoever runs the check-in reads them all; a person
 * in it reads only the differences about the cash book they keep or a document they sent, as the boards serve them; anybody else, nothing. Names: the lead
 * reads the person's first name, the person reads "you".
 */
export async function theDifferencesThisReaderMayRead(db: any, groundId: string, reader: { userId: string; level: 'lead' | 'own' | 'shared' | string | null }): Promise<string> {
  if (reader.level !== 'lead' && reader.level !== 'own') return '';
  const rows = await theDifferencesOf(db, groundId);
  if (!rows.length) return '';
  const people: any[] = (await Promise.resolve(db?.groundParticipant?.findMany?.({ where: { groundId }, select: { id: true, userId: true, nameGiven: true, user: { select: { firstName: true } } } })).catch(() => [])) ?? [];
  const me = people.find((p) => p.userId === reader.userId) ?? null;
  const mine = reader.level === 'lead' ? rows : rows.filter((d) => !!me && d.ownerParticipantId === me.id);
  if (!mine.length) return '';
  const closing = mine.find((d) => d.cause === 'the closing balances');
  const who = closing?.saidSettled?.participantId
    ? (closing.saidSettled.participantId === me?.id ? 'You' : String(people.find((p) => p.id === closing.saidSettled!.participantId)?.user?.firstName ?? people.find((p) => p.id === closing.saidSettled!.participantId)?.nameGiven ?? 'Somebody').split(/\s+/)[0])
    : 'Somebody';
  return theDifferencesInWords(mine, who);
}
