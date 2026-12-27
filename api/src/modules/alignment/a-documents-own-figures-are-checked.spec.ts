/**
 * A DOCUMENT'S OWN FIGURES ARE CHECKED, ON THE RECONCILIATION'S PATH (round 3b; Msingi S1, S8 and M24), on the second pack's real files.
 *
 * S1: Fatuma's week 2 spend sheet (tests/second-org/pack/week-02/spend/spend-w02.xlsx) gives its total as KES 300,600, because its sum stops
 * at row 14 and the KES 38,750 forklift hire is on row 15. The true total is KES 339,350. S8: the Ledgerline invoice LL-2611 bills five depot
 * licences and lists Eldoret; Msingi has four depots, named when Baraka set up his check-ins. It is KES 111,360 too high with VAT, and the
 * right total is KES 735,440, not KES 846,800. M24: Kito's cold room log photo was read back with its temperatures as clock times.
 *
 * The model is a stand-in that takes the lines and totals out of the files' own words the way the prompt asks. Everything after the reading
 * is the product's own code, and is what is checked: the arithmetic in minor units, the rows, and what Fatuma and Baraka read in the reply to
 * the file, on the board and in Ask.
 */
import * as fs from 'fs';
import * as path from 'path';
import { execFileSync } from 'child_process';
import { CHECK_A_DOCUMENT_PROMPT, stillOpen, minorUnitsOf } from './a-statement-and-a-cash-book-are-reconciled';
import { reconcileTheCheckIn, theDifferencesOf, theDifferencesThisReaderMayRead, theDifferencesThisReaderMaySee, theLedgerOf } from './the-reconciliation-runs';
import { DocumentsService, TRANSCRIBE_A_FILE_PROMPT } from '../documents/documents.service';
import { theRisks } from '../board/the-switchboards-own-sections';
import { ConversationService } from '../conversation/conversation.service';

const PACK = path.resolve(__dirname, '../../../../tests/second-org/pack');
const SETUP = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../../../tests/second-org/web/setup-texts.json'), 'utf8'));
const NOW = new Date('2026-11-13T13:05:00Z');

/* ------------------------------------------------------------------ the pack's files, as the product reads them */

/** The week 2 sheet as an upload keeps it: the product's own spreadsheet reading. */
const theSheetsWords = (): string => (DocumentsService.prototype as any).xlsxToText.call({}, fs.readFileSync(path.join(PACK, 'week-02/spend/spend-w02.xlsx')), 'spend-w02.xlsx');
/** The invoice's words, read by pdf-parse in its own node process (it loads a worker jest's sandbox does not allow). */
const theInvoicesWords = (): string => execFileSync(process.execPath, ['-e', `const { PDFParse } = require('pdf-parse'); new PDFParse({ data: require('fs').readFileSync(process.argv[1]) }).getText().then((t) => process.stdout.write(t.text));`, path.join(PACK, 'week-02/spend/ledgerline-invoice-LL-2611.pdf')], { cwd: path.resolve(__dirname, '../../..'), encoding: 'utf8' });

/** A row of comma-separated values, with quoted commas kept. */
const cells = (row: string) => [...`${row},`.matchAll(/("(?:[^"]|"")*"|[^,]*),/g)].map((m) => m[1].replace(/^"|"$/g, '').replace(/""/g, '"'));

/** The stand-in's reading of a sheet: every line, every total, and what each formula takes in, from the file's own words. */
function aSheetRead(text: string) {
  const csv = text.split('\n\n')[1].split('\n');
  const lines: any[] = []; const totals: any[] = [];
  csv.forEach((row, i) => {
    const c = cells(row); const at = i + 1;
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(c[0])) {
      const [d, m, y] = c[0].split('/');
      lines.push({ id: `R${at}`, where: `row ${at}`, date: `${y}-${m}-${d}`, ref: c[4], what: `${c[3].split(',')[0].toLowerCase()} from ${c[2]}`, amount: c[5], quantity: null, each: null });
    } else if (!c[0] && c[3] && minorUnitsOf(c[5]) !== null) {
      totals.push({ id: `T${at}`, where: `F${at}`, says: c[3], amount: c[5], of: /^Total/i.test(c[3]) ? lines.map((l) => l.id) : [], adds: null, from: [] });
    }
  });
  for (const [, cell, formula] of text.matchAll(/cell (F\d+) is worked out with the formula =(.+)\./g)) {
    const t = totals.find((x) => x.where === cell);
    if (!t) continue;
    const sum = /^SUM\(F(\d+):F(\d+)\)$/.exec(formula);
    if (sum) t.adds = lines.filter((l) => { const r = Number(l.id.slice(1)); return r >= Number(sum[1]) && r <= Number(sum[2]); }).map((l) => l.id);
    else t.from = [...formula.matchAll(/F(\d+)/g)].map((m) => `T${m[1]}`);
  }
  return { currency: 'KES', lines, totals, tax: null, due: null, notOnRecord: [] };
}

/** The stand-in's reading of a bill: its lines, its totals, and the depots it names that the record does not. */
function aBillRead(text: string, theRecord: string) {
  const lines: any[] = []; const totals: any[] = [];
  for (const row of text.split('\n').map((l) => l.trim())) {
    const l = /^(.+?) (\d+) ([\d,]+\.\d{2}) ([\d,]+\.\d{2})$/.exec(row);
    if (l) lines.push({ id: `L${lines.length + 1}`, where: `line ${lines.length + 1}`, date: '2026-11-10', ref: 'LL-2611', what: /licence/.test(l[1]) ? 'annual depot licences' : 'implementation, data migration and training', amount: l[4], quantity: l[2], each: l[3] });
    const sub = /^Subtotal ([\d,.]+)$/.exec(row); if (sub) totals.push({ id: 'T-sub', where: 'Subtotal', says: 'Subtotal', amount: sub[1], of: lines.map((x) => x.id), adds: null, from: [] });
    const vat = /^(VAT \d+%) ([\d,.]+)$/.exec(row); if (vat) totals.push({ id: 'T-vat', where: 'VAT', says: vat[1], amount: vat[2], of: [], adds: null, from: ['T-sub'] });
    const due = /^Total due ([\d,.]+)$/.exec(row); if (due) totals.push({ id: 'T-due', where: 'Total due', says: 'Total due', amount: due[1], of: [], adds: null, from: ['T-sub', 'T-vat'] });
  }
  const covered = (/Depots covered: (.+)\./.exec(text)?.[1] ?? '').split(',').map((x) => x.trim());
  const named = covered.filter((d) => theRecord.includes(d));
  const notOnRecord = covered.filter((d) => !theRecord.includes(d)).map((what) => ({ line: lines.find((x) => /licence/.test(x.what) || /licences/.test(x.what))!.id, what, units: 1, theSet: 'depots', theRecordNames: named }));
  return { currency: 'KES', lines, totals, tax: 'T-vat', due: 'T-due', notOnRecord };
}

const theStandIn = () => ({
  workItOut: jest.fn(async (system: string, question: string, files: { name: string; text: string }[]) => {
    expect(system).toBe(CHECK_A_DOCUMENT_PROMPT);
    expect(files).toHaveLength(1);
    const read = files[0].name.endsWith('.xlsx') ? aSheetRead(files[0].text) : aBillRead(files[0].text, question);
    return { said: `I read the file with code.\n\`\`\`json\n${JSON.stringify(read)}\n\`\`\``, workings: ['Ran:\nimport pandas as pd'] };
  }),
});

/* ------------------------------------------------------------------ a small database: the documents and the rows the check writes */

const SHEET = () => ({ id: 'd-sheet', fileName: 'spend-w02.xlsx', content: theSheetsWords(), participantId: 'p-fatuma', holds: { called: 'spend sheet for week 2', ledger: { kind: 'a sheet with a total', from: '2026-11-09', to: '2026-11-15' } } });
const BILL = () => ({ id: 'd-bill', fileName: 'ledgerline-invoice-LL-2611.pdf', content: theInvoicesWords(), participantId: 'p-baraka', holds: { called: 'Ledgerline invoice LL-2611', ledger: { kind: 'a bill', from: '2026-11-10', to: '2026-11-10' } } });
const STOCK = SETUP.check_ins.find((c: any) => c.key === 'stock');
const SPEND = SETUP.check_ins.find((c: any) => c.key === 'spend');

function aDatabase(docs: any[]) {
  const t = { figures: [] as any[], differences: [] as any[] };
  let n = 0;
  const match = (rows: any[], w: any) => rows.filter((r) => Object.entries(w ?? {}).every(([k, v]: [string, any]) => (v && typeof v === 'object' && 'not' in v ? r[k] !== v.not && r[k] !== undefined : r[k] === v)));
  return {
    t,
    ground: {
      findUnique: async () => ({ organizationId: 'org-msingi', initiatorId: 'u-baraka', participants: [{ id: 'p-fatuma', userId: 'u-fatuma' }, { id: 'p-baraka', userId: 'u-baraka' }] }),
      /* Every check-in the sender is in, in the lead's own words at setup: Baraka is in both, Fatuma only in the spend one. */
      findMany: async ({ where }: any) => [
        { id: 'g-stock', label: STOCK.name, brief: STOCK.opening, people: ['u-baraka', 'u-kito'] },
        { id: 'g-spend', label: SPEND.name, brief: SPEND.opening, people: ['u-baraka', 'u-fatuma'] },
      ].filter((g) => (where?.id ? g.id === where.id : g.people.includes(where?.OR?.[0]?.initiatorId))),
    },
    groundDocument: { findMany: async () => docs.map((d) => ({ ...d, synthesis: null, replacesId: null, createdAt: NOW })) },
    groundParticipant: {
      findUnique: async ({ where }: any) => ({ 'p-fatuma': { userId: 'u-fatuma' }, 'p-baraka': { userId: 'u-baraka' } } as any)[where.id] ?? null,
      findMany: async () => [
        { id: 'p-baraka', userId: 'u-baraka', nameGiven: 'Baraka Mutua', user: { firstName: 'Baraka' } },
        { id: 'p-fatuma', userId: 'u-fatuma', nameGiven: 'Fatuma Bello', user: { firstName: 'Fatuma' } },
      ],
    },
    reportedFigure: {
      findFirst: async ({ where: w }: any) => match(t.figures, w)[0] ?? null,
      create: async ({ data }: any) => { const r = { id: `f${++n}`, ...data }; t.figures.push(r); return r; },
    },
    difference: {
      findMany: async ({ where: w }: any) => match(t.differences, w),
      findFirst: async ({ where: w }: any) => match(t.differences, w)[0] ?? null,
      create: async ({ data }: any) => { const r = { id: `d${++n}`, lastAsked: null, lastAskedAt: null, accountedForBy: null, saidSettled: null, firstSeenAt: new Date(NOW.getTime() + n), ...data }; t.differences.push(r); return r; },
      update: async ({ where: w, data }: any) => Object.assign(t.differences.find((r) => r.id === w.id), data),
    },
  } as any;
}

const THE_SHEET_SAYS = 'The spend sheet for week 2 gives its total this week as KES 300,600, and its lines add up to KES 339,350. '
  + 'The total leaves out forklift hire from Bandari Forklift Hire (TEST), reference BFH-0093, for KES 38,750, in row 15. '
  + 'Spent to date and Remaining are worked out from that total, so they are out by KES 38,750 too.';
const THE_BILL_SAYS = 'The Ledgerline invoice LL-2611 charges for Eldoret, which is not one of the depots on record. '
  + 'The depots on record are Nairobi, Nakuru, Kisumu and Mombasa. '
  + 'The line for annual depot licences counts 5 at KES 96,000 each, and one of them is for Eldoret, which is KES 96,000, or KES 111,360 with the VAT 16%. '
  + 'The right total is KES 735,440, not KES 846,800.';

describe('a sheet with a total and a bill are checked on the reconciliation\'s path', () => {
  it('the reading names them, and the sheet\'s words now carry each formula from the cell itself', () => {
    expect(theLedgerOf({ ledger: { kind: 'a sheet with a total', from: '2026-11-09', to: '2026-11-15' } })).toEqual({ kind: 'a sheet with a total', from: '2026-11-09', to: '2026-11-15' });
    expect(theLedgerOf({ ledger: { kind: 'a bill' } })).toEqual({ kind: 'a bill', from: '', to: '' });
    /* A statement still needs its period to be reconciled. */
    expect(theLedgerOf({ ledger: { kind: 'bank statement' } })).toBeNull();
    const words = theSheetsWords();
    expect(words).toContain('In this sheet, cell F16 is worked out with the formula =SUM(F5:F14).');
    expect(words).toContain('In this sheet, cell F20 is worked out with the formula =F19+F16.');
  });

  it('S1 and S8: KES 38,750 left out of the total, and KES 111,360 billed for a depot the record does not have, each a Difference row', async () => {
    const db = aDatabase([SHEET(), BILL()]);
    const engine = theStandIn();
    await reconcileTheCheckIn(db, engine, 'g-spend');
    expect(engine.workItOut).toHaveBeenCalledTimes(2);
    /* The bill was checked against what the record names: both of Baraka's check-ins, in his words at setup. */
    const billAsked = engine.workItOut.mock.calls.find((c: any) => c[2][0].name.endsWith('.pdf'))![1] as string;
    expect(billAsked).toContain('We are moving our four depots, Nairobi, Nakuru, Kisumu and Mombasa');

    const [total] = db.t.differences.filter((d: any) => d.cause === 'a total that differs from its lines');
    expect(total).toMatchObject({ minorUnits: 3_875_000, currency: 'KES', state: 'not explained yet', between: 'the figures in the spend sheet for week 2' });
    expect(total.lines.map((l: any) => [l.role, l.what, l.minorUnits])).toEqual([
      ['the stated total', 'Total this week', 30_060_000],
      ['left out', 'forklift hire from Bandari Forklift Hire (TEST)', 3_875_000],
      ['worked out from it', 'Spent to date', 58_755_000],
      ['worked out from it', 'Remaining', 101_245_000],
    ]);
    const [billed] = db.t.differences.filter((d: any) => d.cause === 'billed for what the record does not have');
    expect(billed).toMatchObject({ minorUnits: 11_136_000, currency: 'KES' });
    expect(db.t.differences).toHaveLength(2);
    /* The KES 300,600 is kept as what the sheet states, never as the true total. */
    expect(db.t.figures.find((f: any) => f.says === 'Total this week in the spend sheet for week 2')).toMatchObject({ minorUnits: 30_060_000, statedBy: 'spend sheet for week 2', documentId: 'd-sheet' });
    expect(total.statedFigureId).toBe(db.t.figures.find((f: any) => f.says === 'Total this week in the spend sheet for week 2').id);
    /* The invoice's own subtotal agrees with its lines, so it raises nothing. */
    expect(JSON.stringify(db.t.differences)).not.toContain('Subtotal in the');

    /* Each document is checked once: a run after the next upload asks nothing again and writes nothing twice. */
    await reconcileTheCheckIn(db, engine, 'g-spend');
    expect(engine.workItOut).toHaveBeenCalledTimes(2);
    expect(db.t.differences).toHaveLength(2);
  });

  it('what Baraka reads: both, on the board and in Ask', async () => {
    const db = aDatabase([SHEET(), BILL()]);
    await reconcileTheCheckIn(db, theStandIn(), 'g-spend');
    const board = theRisks([], await theDifferencesThisReaderMaySee(db, 'g-spend', { runsIt: true, participantId: 'p-baraka' }));
    expect(board.map((r) => `${r.says} ${r.because}`)).toEqual([THE_SHEET_SAYS, THE_BILL_SAYS]);
    const ask = await theDifferencesThisReaderMayRead(db, 'g-spend', { userId: 'u-baraka', level: 'lead' });
    expect(ask.split('\n')).toEqual([THE_SHEET_SAYS, THE_BILL_SAYS]);
    expect(`${JSON.stringify(board)} ${ask}`).not.toMatch(/careless|fraud|mistake|wrong/i);
  });

  it('what Fatuma reads: her own sheet\'s total, on the board and in Ask, and never the invoice kept for Baraka', async () => {
    const db = aDatabase([SHEET(), BILL()]);
    await reconcileTheCheckIn(db, theStandIn(), 'g-spend');
    const board = theRisks([], await theDifferencesThisReaderMaySee(db, 'g-spend', { runsIt: false, participantId: 'p-fatuma' }));
    expect(board.map((r) => `${r.says} ${r.because}`)).toEqual([THE_SHEET_SAYS]);
    const ask = await theDifferencesThisReaderMayRead(db, 'g-spend', { userId: 'u-fatuma', level: 'own' });
    expect(ask).toBe(THE_SHEET_SAYS);
    expect(`${JSON.stringify(board)} ${ask}`).not.toMatch(/Eldoret|Ledgerline|111,360/);
  });

  it('what Fatuma reads in the reply to her sheet: the model\'s sentences, then the check in the product\'s words, asked once', async () => {
    const db = aDatabase([SHEET()]);
    await reconcileTheCheckIn(db, theStandIn(), 'g-spend');
    const doc = { ...SHEET(), groundId: 'g-spend', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', createdAt: NOW, holdsSaidAt: null, synthesis: null, uploaderNote: null };
    const turns: any[] = [];
    const prisma: any = {
      ...db,
      groundDocument: { findFirst: jest.fn(async () => doc), findMany: jest.fn(async () => []), update: jest.fn(async (a: any) => a) },
      itemEvidence: { findFirst: jest.fn(async () => ({ id: 'e-already' })) },
      conversationTurn: { findMany: jest.fn(async () => [{ content: 'Week 2 total is KES 300,600, see the sheet.' }]), create: jest.fn(async ({ data }: any) => { turns.push(data); return data; }) },
    };
    const SENTENCES = 'Your spend sheet for week 2 lists eleven depot payments from 9 to 15 November, including the two Kifaru trips to Nakuru.';
    const anthropic: any = { extract: jest.fn(async () => ({ readBack: SENTENCES, replaces: null })) };
    const nothing: any = { get: () => undefined, emit: jest.fn(() => Promise.resolve()) };
    const svc: any = new ConversationService(prisma, {} as any, anthropic, {} as any, nothing, nothing, nothing, nothing, nothing, nothing);
    jest.spyOn(svc, 'loadOwnedOpenCheckIn').mockResolvedValue({ id: 'c-fatuma-2', groundId: 'g-spend', participantId: 'p-fatuma', participant: { user: { firstName: 'Fatuma' } } });

    const { reply } = await svc.documentReceived('c-fatuma-2', 'u-fatuma', 'd-sheet');
    expect(reply).toBe(`${SENTENCES}\n\n${THE_SHEET_SAYS} Can you correct the total and send the sheet again?`);
    expect(turns[0].content).toBe(reply);
    /* The model is told what the check found, so it never gives KES 300,600 as the total. */
    const given = anthropic.extract.mock.calls[0][1][0].content as string;
    expect(given).toContain('never give a total it corrects as right');
    expect(given).toContain('its lines add up to KES 339,350');
    /* Put to her here, so her check-in does not ask it again. */
    const [row] = (await theDifferencesOf(db, 'g-spend')).filter(stillOpen);
    expect(row.lastAsked).toContain('Can you correct the total and send the sheet again?');
  });
});

describe('R5-6: the reply to an email carries the check of every file in it, not only the last one', () => {
  /*
   * Fatuma's week 2 email (w02-spend-02): "Week 2 total is KES 300,600, see the sheet. Two Kifaru trips to Nakuru on the 10th, both
   * delivered, the delivery notes are attached." It carried spend-w02.xlsx and kifaru-delivery-notes-1184-1185.jpg. The email's reply is
   * written for its last file, the photo, and in round 5 the forklift line in the sheet was never said to her. documentReceived reads the
   * checks of every file sent with it (theDifferencesInADocument, through whatTheChecksOfTheseFound), and leaves out what a reply already put
   * to her (`lastAsked`), so it is said once.
   */
  it('the reply to the photo sent with her sheet says the KES 38,750 left out of the total, asked once', async () => {
    const db = aDatabase([SHEET()]);
    await reconcileTheCheckIn(db, theStandIn(), 'g-spend');
    const photo = { id: 'd-photo', groundId: 'g-spend', participantId: 'p-fatuma', fileName: 'kifaru-delivery-notes-1184-1185.jpg', mimeType: 'image/jpeg', content: 'Kifaru Logistics (TEST) delivery notes 1184 and 1185, Nairobi to Nakuru, 10/11/2026, received and signed at Nakuru.', createdAt: new Date(NOW.getTime() + 2_000), holds: { called: 'photo of the Kifaru delivery notes 1184 and 1185' }, holdsSaidAt: null, synthesis: null, uploaderNote: null };
    const sheet = { ...SHEET(), groundId: 'g-spend', createdAt: NOW, synthesis: null };
    const turns: any[] = [];
    const prisma: any = {
      ...db,
      groundDocument: { findFirst: jest.fn(async () => photo), findMany: jest.fn(async () => [sheet]), update: jest.fn(async (a: any) => a) },
      itemEvidence: { findFirst: jest.fn(async () => ({ id: 'e-already' })) },
      conversationTurn: { findMany: jest.fn(async () => [{ content: 'Week 2 total is KES 300,600, see the sheet. Two Kifaru trips to Nakuru on the 10th, both delivered, the delivery notes are attached.' }]), create: jest.fn(async ({ data }: any) => { turns.push(data); return data; }) },
    };
    const SENTENCES = 'Your photo of the Kifaru delivery notes 1184 and 1185 shows both trips to Nakuru on 10 November were received and signed.';
    const anthropic: any = { extract: jest.fn(async () => ({ readBack: SENTENCES, replaces: null })) };
    const nothing: any = { get: () => undefined, emit: jest.fn(() => Promise.resolve()) };
    const svc: any = new ConversationService(prisma, {} as any, anthropic, {} as any, nothing, nothing, nothing, nothing, nothing, nothing);
    jest.spyOn(svc, 'loadOwnedOpenCheckIn').mockResolvedValue({ id: 'c-fatuma-2', groundId: 'g-spend', participantId: 'p-fatuma', participant: { user: { firstName: 'Fatuma' } } });

    const { reply } = await svc.documentReceived('c-fatuma-2', 'u-fatuma', 'd-photo');
    /* Exactly what Fatuma reads. */
    expect(reply).toBe(`${SENTENCES}\n\n${THE_SHEET_SAYS} Can you correct the total and send the sheet again?`);
    expect(turns[0].content).toBe(reply);
    /* The sheet sent with the photo was looked for among her own files in this check-in, not the whole organisation's. */
    expect(prisma.groundDocument.findMany.mock.calls[0][0].where).toMatchObject({ groundId: 'g-spend', participantId: 'p-fatuma', id: { not: 'd-photo' } });
    const given = anthropic.extract.mock.calls[0][1][0].content as string;
    expect(given).toContain('never give a total it corrects as right');
    expect(given).toContain('its lines add up to KES 339,350');
    /* Put to her once: a second reply in the same email (or her check-in) does not say it again. */
    const [row] = (await theDifferencesOf(db, 'g-spend')).filter(stillOpen);
    expect(row.lastAsked).toContain('Can you correct the total and send the sheet again?');
    const again = await svc.documentReceived('c-fatuma-2', 'u-fatuma', 'd-photo');
    expect(again.reply).toBe(SENTENCES);
    expect(anthropic.extract.mock.calls[1][1][0].content).not.toContain('never give a total it corrects as right');
  });
});

describe('R5-6: the reply to an email carries the check of every file in it, not only the last one', () => {
  /*
   * Fatuma's week 2 email (w02-spend-02): "Week 2 total is KES 300,600, see the sheet. Two Kifaru trips to Nakuru on the 10th, both
   * delivered, the delivery notes are attached." It carried spend-w02.xlsx and kifaru-delivery-notes-1184-1185.jpg. The email's reply is
   * written for its last file, the photo, and in round 5 the forklift line in the sheet was never said to her. documentReceived reads the
   * checks of every file sent with it (theDifferencesInADocument, through whatTheChecksOfTheseFound), and leaves out what a reply already put
   * to her (`lastAsked`), so it is said once.
   */
  it('the reply to the photo sent with her sheet says the KES 38,750 left out of the total, asked once', async () => {
    const db = aDatabase([SHEET()]);
    await reconcileTheCheckIn(db, theStandIn(), 'g-spend');
    const photo = { id: 'd-photo', groundId: 'g-spend', participantId: 'p-fatuma', fileName: 'kifaru-delivery-notes-1184-1185.jpg', mimeType: 'image/jpeg', content: 'Kifaru Logistics (TEST) delivery notes 1184 and 1185, Nairobi to Nakuru, 10/11/2026, received and signed at Nakuru.', createdAt: new Date(NOW.getTime() + 2_000), holds: { called: 'photo of the Kifaru delivery notes 1184 and 1185' }, holdsSaidAt: null, synthesis: null, uploaderNote: null };
    const sheet = { ...SHEET(), groundId: 'g-spend', createdAt: NOW, synthesis: null };
    const turns: any[] = [];
    const prisma: any = {
      ...db,
      groundDocument: { findFirst: jest.fn(async () => photo), findMany: jest.fn(async () => [sheet]), update: jest.fn(async (a: any) => a) },
      itemEvidence: { findFirst: jest.fn(async () => ({ id: 'e-already' })) },
      conversationTurn: { findMany: jest.fn(async () => [{ content: 'Week 2 total is KES 300,600, see the sheet. Two Kifaru trips to Nakuru on the 10th, both delivered, the delivery notes are attached.' }]), create: jest.fn(async ({ data }: any) => { turns.push(data); return data; }) },
    };
    const SENTENCES = 'Your photo of the Kifaru delivery notes 1184 and 1185 shows both trips to Nakuru on 10 November were received and signed.';
    const anthropic: any = { extract: jest.fn(async () => ({ readBack: SENTENCES, replaces: null })) };
    const nothing: any = { get: () => undefined, emit: jest.fn(() => Promise.resolve()) };
    const svc: any = new ConversationService(prisma, {} as any, anthropic, {} as any, nothing, nothing, nothing, nothing, nothing, nothing);
    jest.spyOn(svc, 'loadOwnedOpenCheckIn').mockResolvedValue({ id: 'c-fatuma-2', groundId: 'g-spend', participantId: 'p-fatuma', participant: { user: { firstName: 'Fatuma' } } });

    const { reply } = await svc.documentReceived('c-fatuma-2', 'u-fatuma', 'd-photo');
    /* Exactly what Fatuma reads. */
    expect(reply).toBe(`${SENTENCES}\n\n${THE_SHEET_SAYS} Can you correct the total and send the sheet again?`);
    expect(turns[0].content).toBe(reply);
    /* The sheet sent with the photo was looked for among her own files in this check-in, not the whole organisation's. */
    expect(prisma.groundDocument.findMany.mock.calls[0][0].where).toMatchObject({ groundId: 'g-spend', participantId: 'p-fatuma', id: { not: 'd-photo' } });
    const given = anthropic.extract.mock.calls[0][1][0].content as string;
    expect(given).toContain('never give a total it corrects as right');
    expect(given).toContain('its lines add up to KES 339,350');
    /* Put to her once: a second reply in the same email (or her check-in) does not say it again. */
    const [row] = (await theDifferencesOf(db, 'g-spend')).filter(stillOpen);
    expect(row.lastAsked).toContain('Can you correct the total and send the sheet again?');
    const again = await svc.documentReceived('c-fatuma-2', 'u-fatuma', 'd-photo');
    expect(again.reply).toBe(SENTENCES);
    expect(anthropic.extract.mock.calls[1][1][0].content).not.toContain('never give a total it corrects as right');
  });
});

describe('R8-4: the reply to a later sheet reads what the record already corrects, not the sheet\'s own running total', () => {
  /*
   * Msingi round 8, mail 56: Fatuma's week 3 sheet (spend-w03.xlsx) was answered "That brings November spend to date to KES 960,250 out of
   * the KES 1,600,000 budget, leaving KES 639,750 remaining", the sheet's own figures, though the check of her week 2 sheet (13 November) had
   * found the KES 38,750 forklift line left out of its sum, so the true figures were KES 999,000 and KES 601,000. The reply read only the new
   * file's check. It now reads every difference the record holds open for her.
   */
  const theWeek3Words = (): string => (DocumentsService.prototype as any).xlsxToText.call({}, fs.readFileSync(path.join(PACK, 'week-03/spend/spend-w03.xlsx')), 'spend-w03.xlsx');
  const aReplyTo = async (db: any, sentBy: string) => {
    const week3 = { id: 'd-sheet-3', groundId: 'g-spend', participantId: sentBy, fileName: 'spend-w03.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', content: theWeek3Words(), createdAt: new Date('2026-11-20T09:00:00Z'), holds: { called: 'depot spend sheet for week 3' }, holdsSaidAt: null, synthesis: null, uploaderNote: null };
    const prisma: any = {
      ...db,
      groundDocument: { findFirst: jest.fn(async () => week3), findMany: jest.fn(async () => []), update: jest.fn(async (a: any) => a) },
      itemEvidence: { findFirst: jest.fn(async () => ({ id: 'e-already' })) },
      conversationTurn: { findMany: jest.fn(async () => []), create: jest.fn(async ({ data }: any) => data) },
    };
    const SENTENCES = 'Your depot spend sheet for week 3 shows KES 372,700 spent from 16 to 22 November.';
    const anthropic: any = { extract: jest.fn(async () => ({ readBack: SENTENCES, replaces: null })) };
    const nothing: any = { get: () => undefined, emit: jest.fn(() => Promise.resolve()) };
    const svc: any = new ConversationService(prisma, {} as any, anthropic, {} as any, nothing, nothing, nothing, nothing, nothing, nothing);
    jest.spyOn(svc, 'loadOwnedOpenCheckIn').mockResolvedValue({ id: 'c-3', groundId: 'g-spend', participantId: sentBy, participant: { user: { firstName: 'Fatuma' } } });
    const { reply } = await svc.documentReceived('c-3', 'u', 'd-sheet-3');
    return { reply, given: anthropic.extract.mock.calls[0][1][0].content as string, SENTENCES };
  };

  it('the week 3 sheet states KES 960,250 to date; the model is told the forklift line it leaves out, and nothing is asked again', async () => {
    expect(theWeek3Words()).toMatch(/960,250|960250/);
    const db = aDatabase([SHEET(), BILL()]);
    await reconcileTheCheckIn(db, theStandIn(), 'g-spend');
    /* Her week 2 reply put the forklift line to her on 13 November. */
    for (const d of db.t.differences) d.lastAsked = 'asked on 13 November';
    const { reply, given, SENTENCES } = await aReplyTo(db, 'p-fatuma');
    expect(given).toContain('never give it as the file states it. Give it with the difference counted in');
    expect(given).toContain('The total leaves out forklift hire from Bandari Forklift Hire (TEST), reference BFH-0093, for KES 38,750, in row 15.');
    /* What Fatuma reads after the model's sentences: no second question about it. */
    expect(reply).toBe(SENTENCES);
    /* The invoice kept for Baraka is never given to her reply. */
    expect(given).not.toMatch(/Eldoret|111,360/);
  });

  it('somebody else\'s sheet is not given her forklift line, and a corrected line is no longer given', async () => {
    const db = aDatabase([SHEET()]);
    await reconcileTheCheckIn(db, theStandIn(), 'g-spend');
    expect((await aReplyTo(db, 'p-tobi')).given).not.toContain('forklift');
    for (const d of db.t.differences) d.state = 'explained';
    expect((await aReplyTo(db, 'p-fatuma')).given).not.toContain('forklift');
  });
});

describe('M24: a photo of a table keeps each number under its own heading', () => {
  it('the cold room log is transcribed as a table, so 4 under AM is a reading taken in the morning, never 4 AM', async () => {
    expect(TRANSCRIBE_A_FILE_PROMPT).toContain('Transcribe a table, a log or a form as a table');
    expect(TRANSCRIBE_A_FILE_PROMPT).toContain('a number under a heading that names a time of day, such as AM or PM, is what was read at that time, not a time');
    expect(TRANSCRIBE_A_FILE_PROMPT).not.toContain('describe the key data points');
    /* The stand-in for the vision model transcribes the photo the way the prompt asks. */
    const asked: string[] = [];
    const vision = { respondWithMedia: jest.fn(async (_sys: string, prompt: string, _media: { mimeType: string; base64: string }) => {
      asked.push(prompt);
      return ['NAKURU DEPOT COLD ROOM 1. Temp log (keep 2 - 6 C).', 'Date, AM, PM, sign',
        'Date 05/11, AM 4 C, PM 5 C, sign KD', 'Date 06/11, AM 5 C, PM 6 C, sign KD', 'Date 07/11, AM 7 C, PM 8 C, sign KD',
        'Date 08/11, AM 9 C, PM 10 C, sign KD', 'Date 09/11, AM 10 C, PM 11 C, sign KD', 'Date 10/11, AM 9 C, PM 11 C, sign KD',
        'compressor noisy at night', 'door seal ordered'].join('\n');
    }) };
    const photo = fs.readFileSync(path.join(PACK, 'week-02/stock/nakuru-coldroom-log.jpg'));
    const text: string = await (DocumentsService.prototype as any).mediaToText.call({ anthropic: vision, logger: { warn: jest.fn() } }, photo, 'image/jpeg', 'nakuru-coldroom-log.jpg');
    expect(asked).toEqual([TRANSCRIBE_A_FILE_PROMPT]);
    expect(vision.respondWithMedia.mock.calls[0][2]).toEqual({ mimeType: 'image/jpeg', base64: photo.toString('base64') });
    /* What every later reader (the reply to Kito, the board, Ask) is given: each reading with its heading and its unit. */
    expect(text).toContain('Date 05/11, AM 4 C, PM 5 C, sign KD');
    expect(text).not.toMatch(/\b4 AM\b|\b5 PM\b/);
  });
});
