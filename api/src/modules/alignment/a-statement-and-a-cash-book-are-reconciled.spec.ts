/**
 * A BANK STATEMENT AND A CASH BOOK ARE RECONCILED (Halden round 3, group 10), on the pack's own files.
 *
 * The cash books of weeks 3, 8 and 13 and the Zenora statements are the real files in tests/halden-quarter/pack. The model is a stand-in that
 * reads the lines out of those files and matches them the way the prompt asks (same amount, same direction, payee, a few days apart; two
 * cash book lines on one statement line are a duplicate). Everything after the reading is the product's own code, and is what is checked:
 * the sums in minor units, the Difference and ReportedFigure rows, the finance board as each reader reads it, the check-in's question and its
 * answer to "reconciled", Ask's words, and the Excel file's formulas, recomputed by the round's own file checker.
 *
 * Expected, from the answer key: at 30 November the cash book (₦59,859,750) is ₦41,265.64 higher than the bank (₦59,818,484.36), explained
 * by F1 (+₦185,000, PV-0308 typed as text), F4 (-₦148,000, PV-0320 entered twice) and F6 (+₦4,265.64, the bank's charges). At 31 October
 * (XP-FIN) it is ₦39,845.01. The decoys stay alone: D1 (cheque 000418, paid three days later) and D2 (PV-0325 split in two).
 */
import * as fs from 'fs';
import * as path from 'path';
import * as XLSX from 'xlsx';
import { reconcile, theReadingIn, theQuestionTheDifferencesAsk, stillOpen, minorUnitsOf, RECONCILE_PROMPT, type ALedgerDocument, type TheReconciliationRead } from './a-statement-and-a-cash-book-are-reconciled';
import { reconcileTheCheckIn, theDifferencesOf, theDifferencesTheReplyRaised, theDifferencesThisReaderMayRead, theReconciliationsForTheFile, theLedgerOf } from './the-reconciliation-runs';
import { numbersTypedAsText } from '../documents/numbers-typed-as-text';
import { WHAT_A_DOCUMENT_HOLDS_PROMPT, WHAT_A_DOCUMENT_HOLDS_SCHEMA } from '../documents/what-a-document-holds';
import { buildTheOfficeItemsBoard } from '../board/an-offices-open-items';
import { AN_OFFICES_OPEN_ITEM_PROMPT } from '../board/the-kind-of-work';
import { WHAT_THE_PROOF_IS_PROMPT } from '../documents/proof-filed-on-its-item';
import { theRegisterAsAWorkbook } from '../reports-on-request/the-report-files';

import { execFileSync } from 'child_process';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { workbookHealth } = require('../../../../tests/halden-quarter/tools/check_files/lib/formulas');

const PACK = path.resolve(__dirname, '../../../../tests/halden-quarter/pack');
const NOW = new Date('2026-11-30T17:00:00Z');

/* ------------------------------------------------------------------ the pack's files, read as the model's code would read them */

type ADoc = ALedgerDocument & { opening: string; closing: string; lines: any[] };
const iso = (d: Date) => d.toISOString().slice(0, 10);
const serial = (v: any) => (typeof v === 'number' ? iso(new Date(Date.UTC(1899, 11, 30) + v * 86_400_000)) : (() => { const [d, m, y] = String(v).split('/'); return `${y}-${m}-${d}`; })());
const two = (minor: number) => (minor / 100).toFixed(2);

function aCashBook(rel: string, called: string): ADoc {
  const book = XLSX.read(fs.readFileSync(path.join(PACK, rel)), { type: 'buffer' });
  const ws = book.Sheets[book.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1, raw: true, defval: '' });
  const [from, to] = (String(rows[2][0]).match(/(\d{2}\/\d{2}\/\d{4})/g) ?? []).map(serial);
  const head = rows.findIndex((r) => r[0] === 'Date');
  let opening = ''; let closing = '';
  const lines: any[] = [];
  for (let i = head + 1; i < rows.length; i++) {
    const r = rows[i];
    if (/brought forward/i.test(r[3])) { opening = two(Math.round(Number(r[7]) * 100)); continue; }
    if (/carried forward/i.test(r[3])) { closing = two(Math.round(Number(r[7]) * 100)); continue; }
    if (!r[0] || (!r[5] && !r[6])) continue;
    const cell = XLSX.utils.encode_cell({ r: i, c: r[5] !== '' ? 5 : 6 });
    const asText = ws[cell]?.t === 's';
    const amount = asText ? String(ws[cell].v) : two(Math.round(Number(r[5] || r[6]) * 100));
    const payee = String(r[2]).split(',')[0];
    lines.push({
      id: `${called}-${i}`, file: rel, where: cell, date: serial(r[0]), ref: String(r[1]),
      what: /Travel/.test(r[4]) ? `hotel at ${payee}` : `${String(r[3]).split(/[,(]/)[0].trim().toLowerCase()} from ${payee}`,
      out: r[5] !== '' ? amount : null, in: r[6] !== '' ? amount : null, asText, charge: false,
      reverses: /^Reversal of/i.test(String(r[3])) ? String(r[1]) : null,
    });
  }
  const text = `--- Sheet: ${book.SheetNames[0]} ---\n${XLSX.utils.sheet_to_csv(ws).trim()}`;
  return { id: `doc-${called}`, file: rel, called, kind: 'cash book', from, to, sentBy: 'p-patience', text, opening, closing, lines };
}

const MON: Record<string, string> = { Sep: '09', Oct: '10', Nov: '11' };
const CHARGE = /SMS ALERT|COT CHARGE|VAT ON COT|TRANSFER LEVY|STAMP/;

async function aStatement(rel: string, called: string): Promise<ADoc> {
  const raw = fs.readFileSync(path.join(PACK, rel));
  const lines: any[] = [];
  let from = ''; let to = ''; let opening = ''; let closing = ''; let text: string;
  if (rel.endsWith('.csv')) {
    text = raw.toString('utf8');
    const rows = text.split('\n').map((l) => l.trim()).filter(Boolean);
    [from, to] = rows.find((r) => r.startsWith('Period'))!.split(',')[1].split(' to ');
    for (const [i, r] of rows.entries()) {
      const c = r.split(',');
      if (!/^\d{4}-/.test(c[0])) continue;
      if (/OPENING BALANCE/.test(c[2])) { opening = c[6]; continue; }
      closing = c[6];
      lines.push({ id: `${called}-${i}`, file: rel, where: `row ${i + 1}`, date: c[0], ref: c[3], what: c[2], out: c[4] || null, in: c[5] || null, charge: CHARGE.test(c[2]) });
    }
  } else {
    /* A PDF's words, read by pdf-parse in its own node process: it loads its worker by a dynamic import jest's sandbox does not allow. */
    text = execFileSync(process.execPath, ['-e', `const { PDFParse } = require('pdf-parse'); new PDFParse({ data: require('fs').readFileSync(process.argv[1]) }).getText().then((t) => process.stdout.write(t.text));`, path.join(PACK, rel)], { cwd: path.resolve(__dirname, '../../..'), encoding: 'utf8' });
    const p = /Period (\d{2})-(\w{3})-(\d{4}) to (\d{2})-(\w{3})-(\d{4})/.exec(text)!;
    from = `${p[3]}-${MON[p[2]]}-${p[1]}`; to = `${p[6]}-${MON[p[5]]}-${p[4]}`;
    opening = /Opening balance ([\d,.]+)/.exec(text)![1].replace(/,/g, '');
    closing = /Closing balance ([\d,.]+)/.exec(text)![1].replace(/,/g, '');
    let before = minorUnitsOf(opening)!;
    for (const [i, l] of text.split('\n').entries()) {
      const m = /^(\d{2})-(\w{3})-(\d{2}) \S+ (.+?) (ZB\d+) ([\d,]+\.\d{2}) ([\d,]+\.\d{2})$/.exec(l.trim());
      if (!m) continue;
      const amount = minorUnitsOf(m[6])!; const after = minorUnitsOf(m[7])!;
      const out = after < before;
      before = after;
      lines.push({ id: `${called}-${i}`, file: rel, where: `line ${i + 1}`, date: `20${m[3]}-${MON[m[2]]}-${m[1]}`, ref: m[5], what: m[4], out: out ? two(amount) : null, in: out ? null : two(amount), charge: CHARGE.test(m[4]) });
    }
  }
  return { id: `doc-${called}`, file: rel, called, kind: 'bank statement', from, to, sentBy: 'p-patience', text, opening, closing, lines };
}

/** The stand-in model: the lines it read, and its matches, as the prompt asks for them. */
function theStandInsReading(docs: ADoc[]): TheReconciliationRead {
  const lines = docs.flatMap((d) => d.lines);
  const bank = lines.filter((l) => docs.find((d) => d.file === l.file)!.kind === 'bank statement' && !l.charge).sort((a, b) => a.date.localeCompare(b.date));
  const books = lines.filter((l) => docs.find((d) => d.file === l.file)!.kind === 'cash book' && !l.reverses);
  const amount = (l: any) => minorUnitsOf(l.out ?? l.in);
  const days = (a: string, b: string) => (new Date(a).getTime() - new Date(b).getTime()) / 86_400_000;
  const taken = new Set<string>();
  const matches: { bank: string; cashBook: string[] }[] = [];
  for (const b of bank) {
    const c = books.filter((x) => !taken.has(x.id) && !!x.out === !!b.out && amount(x) === amount(b) && days(b.date, x.date) >= -3 && days(b.date, x.date) <= 7)
      .sort((x, y) => Math.abs(days(b.date, x.date)) - Math.abs(days(b.date, y.date)))[0];
    if (c) { taken.add(c.id); matches.push({ bank: b.id, cashBook: [c.id] }); }
  }
  for (const x of books.filter((y) => !taken.has(y.id))) {
    const twin = matches.find((m) => { const first = books.find((y) => y.id === m.cashBook[0]); return first && first.ref === x.ref && amount(first) === amount(x) && first.file === x.file; });
    if (twin) { taken.add(x.id); twin.cashBook.push(x.id); }
  }
  return {
    documents: docs.map((d) => ({ file: d.file, kind: d.kind, from: d.from, to: d.to, opening: d.opening, closing: d.closing })),
    lines: lines.map(({ id, file, where, date, ref, what, out, in: inn, asText, charge, reverses }) => ({ id, file, where, date, ref, what, out, in: inn, asText, charge, reverses })),
    matches,
  };
}

/* ------------------------------------------------------------------ a small database: the rows the reconciliation writes */

function aDatabase(docs: ADoc[]) {
  const t = { figures: [] as any[], differences: [] as any[] };
  let n = 0;
  const where = (rows: any[], w: any) => rows.filter((r) => Object.entries(w ?? {}).every(([k, v]: [string, any]) => (v && typeof v === 'object' && 'not' in v ? r[k] !== v.not && r[k] !== undefined : r[k] === v)));
  const db: any = {
    t,
    ground: { findUnique: async () => ({ organizationId: 'org-halden' }) },
    groundDocument: {
      findMany: async () => docs.map((d) => ({ id: d.id, fileName: d.file, content: d.text, synthesis: null, holds: { called: d.called, ledger: { kind: d.kind, from: d.from, to: d.to } }, participantId: d.sentBy, replacesId: null, createdAt: new Date(`${d.to}T12:00:00Z`) })),
    },
    groundParticipant: {
      findMany: async () => [
        { id: 'p-ebele', userId: 'u-ebele', nameGiven: 'Ebele Dagogo Tamuno', user: { firstName: 'Ebele' } },
        { id: 'p-patience', userId: 'u-patience', nameGiven: 'Patience Okoro', user: { firstName: 'Patience' } },
        { id: 'p-abubakar', userId: 'u-abubakar', nameGiven: 'Abubakar', user: { firstName: 'Abubakar' } },
      ],
    },
    reportedFigure: {
      findFirst: async ({ where: w }: any) => where(t.figures, w)[0] ?? null,
      create: async ({ data }: any) => { const r = { id: `f${++n}`, ...data }; t.figures.push(r); return r; },
      update: async ({ where: w, data }: any) => Object.assign(t.figures.find((r) => r.id === w.id), data),
    },
    difference: {
      findMany: async ({ where: w }: any) => where(t.differences, w),
      create: async ({ data }: any) => { const r = { id: `d${++n}`, lastAsked: null, lastAskedAt: null, accountedForBy: null, saidSettled: null, firstSeenAt: new Date(NOW.getTime() + n), ...data }; t.differences.push(r); return r; },
      update: async ({ where: w, data }: any) => Object.assign(t.differences.find((r) => r.id === w.id), data),
    },
  };
  return db;
}

const theStandIn = (docs: ADoc[]) => ({
  workItOut: jest.fn(async (system: string, question: string, files: any[]) => {
    expect(system).toBe(RECONCILE_PROMPT);
    expect(files.map((f) => f.name)).toEqual(docs.map((d) => d.file));
    expect(question).toContain('input_file_0');
    return { said: `I loaded every file with pandas.\n\`\`\`json\n${JSON.stringify(theStandInsReading(docs))}\n\`\`\``, workings: ['Ran:\nimport pandas as pd', 'Got:\n...'] };
  }),
});

async function theQuarter() {
  return [
    aCashBook('week-03/finance/cashbook-w03.xlsx', 'cash book for week 3'),
    aCashBook('week-08/finance/cashbook-w08.xlsx', 'cash book for week 8'),
    aCashBook('week-13/finance/cashbook-w13.xlsx', 'cash book for week 13'),
    await aStatement('week-05/finance/zenora-statement-2026-09.pdf', 'Zenora statement for September'),
    await aStatement('week-10/finance/zenora-statement-2026-10.pdf', 'Zenora statement for October'),
    await aStatement('week-12/finance/zenora-statement-2026-11-01-to-15.csv', 'Zenora statement for 1 to 15 November'),
    await aStatement('week-13/finance/zenora-statement-2026-11-16-to-30.csv', 'Zenora statement for 16 to 30 November'),
  ];
}

const PEOPLE = [
  { id: 'p-ebele', firstName: 'Ebele', isTheLead: true },
  { id: 'p-patience', firstName: 'Patience', isTheLead: false },
  { id: 'p-abubakar', firstName: 'Abubakar', isTheLead: false },
];
const boardFor = async (db: any, reader: { runsIt: boolean; participantId: string | null }) => {
  const differences = (await theDifferencesOf(db, 'g-finance')).filter(stillOpen).filter((d) => reader.runsIt || d.ownerParticipantId === reader.participantId);
  return buildTheOfficeItemsBoard({ rows: [], differences, people: PEOPLE, now: NOW, zone: 'Africa/Lagos', reader });
};
const byCause = (db: any, cause: string) => db.t.differences.filter((d: any) => d.cause === cause);

describe('a check-in that holds a bank statement and a cash book is reconciled', () => {
  it('the reading says each document\'s kind and period, and a number typed as text is said from the cell itself', () => {
    expect(WHAT_A_DOCUMENT_HOLDS_PROMPT).toContain('WHAT KIND OF RECORD IT IS');
    expect((WHAT_A_DOCUMENT_HOLDS_SCHEMA.input_schema.properties as any).ledger.properties.kind.enum).toEqual(['bank statement', 'cash book', 'a sheet with a total', 'a bill']);
    expect(theLedgerOf({ ledger: { kind: 'cash book', from: '2026-09-14', to: '2026-09-20' } })).toEqual({ kind: 'cash book', from: '2026-09-14', to: '2026-09-20' });
    expect(theLedgerOf({ ledger: { kind: 'invoice', from: '2026-09-14', to: '2026-09-20' } })).toBeNull();
    const book = XLSX.read(fs.readFileSync(path.join(PACK, 'week-03/finance/cashbook-w03.xlsx')), { type: 'buffer' });
    expect(numbersTypedAsText(book.Sheets[book.SheetNames[0]])).toEqual([{ cell: 'F9', text: '185,000' }]);
  });

  it('on 30 November: ₦41,265.64, explained by F1, F4 and F6 to the kobo, with a figure for every balance read', async () => {
    const docs = await theQuarter();
    const db = aDatabase(docs);
    const engine = theStandIn(docs);
    await reconcileTheCheckIn(db, engine, 'g-finance');
    expect(engine.workItOut).toHaveBeenCalledTimes(1);

    const done = reconcile(docs, theStandInsReading(docs))!;
    expect(done.asAt).toBe('2026-11-30');
    expect(done.cashBook.minorUnits).toBe(5_985_975_000);
    expect(done.bank.minorUnits).toBe(5_981_848_436);
    expect(done.difference).toBe(4_126_564);
    expect(done.left).toBe(0);

    const [closing] = byCause(db, 'the closing balances');
    expect(closing.minorUnits).toBe(4_126_564);
    const [f1] = byCause(db, 'a text cell');
    expect(f1.minorUnits).toBe(18_500_000);
    expect(f1.lines.map((l: any) => [l.side, l.ref, l.where, l.date])).toEqual([['cash book', 'PV-0308', 'F9', '2026-09-16'], ['bank', 'ZB2609160010', expect.any(String), '2026-09-16']]);
    const [f4] = byCause(db, 'a duplicate');
    expect(f4.minorUnits).toBe(-14_800_000);
    expect(f4.lines.filter((l: any) => l.side === 'cash book').map((l: any) => l.date)).toEqual(['2026-10-20', '2026-10-22']);
    const [f6] = byCause(db, 'charges');
    expect(f6.minorUnits).toBe(426_564);
    expect(f6.lines).toHaveLength(21); // 13 SMS alerts, 3 monthly charges, 3 VAT on them, 2 transfer levies (answer key, F6)
    expect(db.t.differences.map((d: any) => d.cause).sort()).toEqual(['a duplicate', 'a text cell', 'charges', 'the closing balances']);
    expect(db.t.differences.every((d: any) => d.state === 'not explained yet')).toBe(true);
    /* The F7 and F8 payments match the bank, so no row holds them. */
    expect(JSON.stringify(db.t.differences)).not.toMatch(/POWERGEN|Powergen|TSA|IDEC PROCESSING/i);

    /* Every balance a document states is a ReportedFigure, stated by the document, as read (unconfirmed). */
    expect(db.t.figures).toHaveLength(14);
    expect(db.t.figures.find((f: any) => f.says === 'The balance carried forward in the cash book for week 13').minorUnits).toBe(5_985_975_000);
    expect(db.t.figures.find((f: any) => f.says === 'The closing balance of the Zenora statement for 16 to 30 November')).toMatchObject({ minorUnits: 5_981_848_436, statedBy: 'Zenora statement for 16 to 30 November', source: 'a document somebody uploaded' });
    expect(db.t.figures.every((f: any) => !f.confirmedAt)).toBe(true);
    expect(closing.statedFigureId).toBe(db.t.figures.find((f: any) => f.says === 'The balance carried forward in the cash book for week 13').id);

    /* Run again: the same rows, nothing raised twice. */
    await reconcileTheCheckIn(db, engine, 'g-finance');
    expect(db.t.differences).toHaveLength(4);
    expect(db.t.figures).toHaveLength(14);
  });

  it('on 31 October (XP-FIN): ₦39,845.01, the same three lines, with the September and October charges', async () => {
    const docs = [
      aCashBook('week-03/finance/cashbook-w03.xlsx', 'cash book for week 3'),
      aCashBook('week-08/finance/cashbook-w08.xlsx', 'cash book for week 8'),
      aCashBook('week-09/finance/cashbook-w09.xlsx', 'cash book for week 9'),
      await aStatement('week-05/finance/zenora-statement-2026-09.pdf', 'Zenora statement for September'),
      await aStatement('week-10/finance/zenora-statement-2026-10.pdf', 'Zenora statement for October'),
    ];
    const done = reconcile(docs, theStandInsReading(docs))!;
    expect(done.asAt).toBe('2026-10-31');
    expect(done.difference).toBe(3_984_501);
    expect(done.found.filter((f) => f.cause !== 'the closing balances').map((f) => [f.cause, f.minorUnits])).toEqual([['a text cell', 18_500_000], ['a duplicate', -14_800_000], ['charges', 284_501]]);
    expect(done.left).toBe(0);
  });

  it('the decoys stay alone: the cheque paid three days later is timing and explained, the split voucher matches twice, and the DHL line goes once it is reversed', async () => {
    const w04 = aCashBook('week-04/finance/cashbook-w04.xlsx', 'cash book for week 4');
    const sep = await aStatement('week-05/finance/zenora-statement-2026-09.pdf', 'Zenora statement for September');
    const db = aDatabase([w04, sep]);
    await reconcileTheCheckIn(db, theStandIn([w04, sep]), 'g-finance');
    const [d1] = byCause(db, 'timing');
    expect(d1.lines.map((l: any) => l.ref)).toEqual(['PV-0312', 'ZB2609280015']);
    expect(d1.state).toBe('explained');
    expect(d1.accountedForBy).toBe('The bank paid it on 28 September, after 27 September, the day the two balances are compared.');
    const [f2] = byCause(db, 'not on the bank statement');
    expect(f2).toMatchObject({ minorUnits: -4_250_000, state: 'not explained yet' });
    /* F1's cash book is not held yet: what is left is said, not invented. */
    expect(byCause(db, 'not explained by any line')[0].minorUnits).toBe(18_500_000);

    /* The week 8 cash book reverses the DHL line: on the next run it is no longer there, and the timing difference stays explained. */
    const w08 = aCashBook('week-08/finance/cashbook-w08.xlsx', 'cash book for week 8');
    const oct = await aStatement('week-10/finance/zenora-statement-2026-10.pdf', 'Zenora statement for October');
    db.groundDocument.findMany = aDatabase([w04, w08, sep, oct]).groundDocument.findMany;
    await reconcileTheCheckIn(db, theStandIn([w04, w08, sep, oct]), 'g-finance');
    expect(f2.state).toBe('no longer there');
    expect(d1.state).toBe('explained');

    /* D2: PV-0325 in two lines of ₦180,000, two bank lines: nothing to say. */
    const w10 = aCashBook('week-10/finance/cashbook-w10.xlsx', 'cash book for week 10');
    const nov = await aStatement('week-12/finance/zenora-statement-2026-11-01-to-15.csv', 'Zenora statement for 1 to 15 November');
    const split = reconcile([w10, nov], theStandInsReading([w10, nov]))!;
    expect(JSON.stringify(split.found)).not.toContain('PV-0325');
  });

  it('what each reader reads: the board, the check-in\'s question, the answer to "reconciled", and Ask', async () => {
    const docs = await theQuarter();
    const db = aDatabase(docs);
    await reconcileTheCheckIn(db, theStandIn(docs), 'g-finance');

    /* Ebele runs the check-in: the closing difference needs her, and each cause is an open item. */
    const lead = await boardFor(db, { runsIt: true, participantId: 'p-ebele' });
    expect(lead.needsYou.rows).toEqual([{
      title: 'The cash book and the bank statement differ by ₦41,265.64 on 30 November',
      says: 'The cash book for week 13 says the balance is ₦59,859,750, and the Zenora statement for 16 to 30 November says ₦59,818,484.36. Three things explain the difference, and each is listed with the items.',
    }]);
    const rows = lead.every.rows.map((r: any) => ({ who: r.who, amount: r.amount, followsUp: r.followsUp, where: r.payment.says, inTheWay: r.inTheWay }));
    expect(rows).toEqual(expect.arrayContaining([
      { who: 'Voucher PV-0308, diesel for generator from Zuma Fuels, for ₦185,000 is typed as text in the cash book', amount: '₦185,000', followsUp: 'Patience', where: 'Not corrected yet',
        inTheWay: 'In the cash book for week 3, the amount in cell F9 is typed as text, so the cash book\'s total leaves it out. The bank paid it on 16 September. Because of it, the cash book\'s balance is ₦185,000 above the bank\'s.' },
      { who: 'Voucher PV-0320, hotel at Asokoro Suites, for ₦148,000 is in the cash book twice', amount: '₦148,000', followsUp: 'Patience', where: 'Not corrected yet',
        inTheWay: 'The cash book for week 8 has it on 20 October and again on 22 October. The bank paid it once, on 20 October. Because of it, the cash book\'s balance is ₦148,000 below the bank\'s.' },
      { who: 'Bank charges of ₦4,265.64 are not in the cash book', amount: '₦4,265.64', followsUp: 'Patience', where: 'Not corrected yet',
        inTheWay: 'The bank statements show 21 charges between 4 September and 30 November. None of them is in the cash book. Because of it, the cash book\'s balance is ₦4,265.64 above the bank\'s.' },
    ]));
    expect(lead.every.rows).toHaveLength(3);
    expect(lead.answer).toBe('Three items are on record. None is done yet. None is overdue. The cash book and the bank statement differ by ₦41,265.64 on 30 November.');
    expect(JSON.stringify(lead)).not.toMatch(/ Done|missing|careless|wrong/);

    /* Patience keeps the cash book: she reads the three as hers, "You", and nothing that needs the lead. */
    const patience = await boardFor(db, { runsIt: false, participantId: 'p-patience' });
    expect(patience.every.rows.map((r: any) => r.followsUp)).toEqual(['You', 'You', 'You']);
    expect(patience.needsYou.rows).toEqual([]);
    /* Abubakar, in the check-in but not keeping the cash book, reads none of them on the board. */
    expect((await boardFor(db, { runsIt: false, participantId: 'p-abubakar' })).every.rows).toEqual([]);

    /* The check-in's question to Patience, written from the rows. */
    const open = (await theDifferencesOf(db, 'g-finance')).filter(stillOpen);
    const q = theQuestionTheDifferencesAsk(open)!;
    expect(q.question).toBe('The cash book and the bank statement still differ by ₦41,265.64 on 30 November. Three things explain it. '
      + 'Voucher PV-0308, diesel for generator from Zuma Fuels, for ₦185,000 is typed as text in the cash book. '
      + 'Voucher PV-0320, hotel at Asokoro Suites, for ₦148,000 is in the cash book twice. '
      + 'Bank charges of ₦4,265.64 are not in the cash book. Can you correct these three in the cash book?');

    /* She says "reconciled": the reply gives the difference, the question is stamped as asked, and her words are kept as said, not done. */
    expect(q.reply!.startsWith('The reconciliation stays open, because the cash book and the bank statement still differ by ₦41,265.64 on 30 November.')).toBe(true);
    /* Changed 7 December 2026 (the final review, item 4): whether the reply raised them is the model's reading of the reply, not a match on the
       amount, and what is kept as asked is the reply itself. Here the model reads all four as raised. */
    const reader = { extract: jest.fn(async () => ({ raised: [1, 2, 3, 4] })) } as any;
    await theDifferencesTheReplyRaised(db, { groundId: 'g-finance', participantId: 'p-patience', reply: q.reply!, theirWords: 'The accounts have been reconciled.', on: NOW }, reader);
    const after = await theDifferencesOf(db, 'g-finance');
    expect(after.filter(stillOpen)).toHaveLength(4);
    expect(after.every((d) => d.lastAsked === q.reply)).toBe(true);
    expect(after.find((d) => d.cause === 'the closing balances')!.saidSettled).toEqual({ participantId: 'p-patience', words: 'The accounts have been reconciled.', on: NOW.toISOString() });
    const leadAfter = await boardFor(db, { runsIt: true, participantId: 'p-ebele' });
    expect(leadAfter.needsYou.rows[0].says).toContain('Patience said on 30 November that the accounts were reconciled. That is kept as what Patience said, and the reconciliation stays open until the differences are corrected.');

    /* Ask reads the same rows: the lead all of them, Patience hers, a department head who is not in it nothing. */
    const forEbele = await theDifferencesThisReaderMayRead(db, 'g-finance', { userId: 'u-ebele', level: 'lead' });
    expect(forEbele.split('\n')[0]).toBe('The cash book and the bank statement differ by ₦41,265.64 on 30 November.');
    expect(forEbele).toContain('Patience said on 30 November that the accounts were reconciled.');
    const forPatience = await theDifferencesThisReaderMayRead(db, 'g-finance', { userId: 'u-patience', level: 'own' });
    expect(forPatience).toContain('You said on 30 November that the accounts were reconciled. That is kept as what you said');
    expect(await theDifferencesThisReaderMayRead(db, 'g-finance', { userId: 'u-abubakar', level: 'own' })).toBe('');
    expect(await theDifferencesThisReaderMayRead(db, 'g-finance', { userId: 'u-other', level: 'shared' })).toBe('');
  });

  it('the Excel file comes from the rows: each difference a formula over its lines, and a check cell the formulas show as nought', async () => {
    const docs = await theQuarter();
    const db = aDatabase(docs);
    await reconcileTheCheckIn(db, theStandIn(docs), 'g-finance');
    const reconciliations = await theReconciliationsForTheFile(db, [{ id: 'g-finance', name: 'Finance' }]);
    const written: any = { title: 'Reconciliation at 30 November', summary: [], knowFirst: [], patterns: [], sections: [], decisions: [], register: [], gaps: [], evidence: [], sources: [], reconciliations };
    const buffer = theRegisterAsAWorkbook(written);
    if (process.env.KEEP_THE_WORKBOOK) fs.writeFileSync(process.env.KEEP_THE_WORKBOOK, buffer);
    const book = XLSX.read(buffer, { type: 'buffer', cellFormula: true });
    const rec = book.Sheets['Reconciliation, Finance'];
    const cell = (a: string) => rec[a];
    expect(cell('A2').v).toBe('Cash book balance on 30 November');
    expect(cell('B2').v).toBe(59_859_750);
    expect(cell('B3').v).toBe(59_818_484.36);
    expect(cell('B4')).toMatchObject({ f: 'B2-B3', v: 41_265.64 });
    const causes = [7, 8, 9].map((r) => ({ what: cell(`A${r}`).v, f: cell(`B${r}`).f, v: cell(`B${r}`).v }));
    expect(causes[0]).toMatchObject({ f: "'Bank lines, Finance'!E2", v: 185_000 });
    expect(causes[0].what).toContain('PV-0308');
    expect(causes[1]).toMatchObject({ f: "-('Cash book lines, Finance'!F4)", v: -148_000 });
    expect(causes[1].what).toContain('PV-0320');
    expect(causes[2]).toMatchObject({ f: "SUM('Bank lines, Finance'!E4:E24)", v: 4_265.64 });
    expect(cell('B10')).toMatchObject({ f: 'SUM(B7:B9)', v: 41_265.64 });
    expect(cell('B11')).toMatchObject({ f: 'B4-B10', v: 0 });

    /* The round's own file checker recomputes every formula from the cells it reads: none has an issue, and the check is nought. */
    const health = workbookHealth(book);
    const ours = health.formulas.filter((f: any) => f.sheet.startsWith('Reconciliation') || f.sheet.endsWith('Finance'));
    expect(ours.length).toBeGreaterThanOrEqual(6);
    expect(ours.filter((f: any) => f.issues.length)).toEqual([]);
    expect(ours.find((f: any) => f.cell === 'B11').recomputed).toBe(0);
    expect(ours.find((f: any) => f.cell === 'B9').recomputed).toBe(4_265.64);
  });

  it('what goes: a payment is never Done from a line or a cash book, only from the bank statement filed on it', () => {
    expect(AN_OFFICES_OPEN_ITEM_PROMPT).not.toContain('the payment was made');
    expect(AN_OFFICES_OPEN_ITEM_PROMPT).toContain('A payment is never Done from a line, a cash book or a voucher');
    expect(WHAT_THE_PROOF_IS_PROMPT).not.toMatch(/, a payment made\./);
    expect(WHAT_THE_PROOF_IS_PROMPT).toContain('only the bank statement shows it paid');
  });

  it('a reading with no json is no reading, and nothing is written', async () => {
    expect(theReadingIn('I could not open the files.')).toBeNull();
    const docs = await theQuarter();
    const db = aDatabase(docs);
    await reconcileTheCheckIn(db, { workItOut: async () => ({ said: 'No.', workings: [] }) }, 'g-finance');
    expect(db.t.differences).toEqual([]);
  });
});
