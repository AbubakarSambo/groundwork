/**
 * A DOCUMENT IS READ WHOLE, AND EVERY LINE KEEPS ITS SOURCE (the documents test of 24 November 2026).
 *
 * Made-up material only, in the shapes that broke: a workbook whose summary misses a row because an amount was typed as text and whose
 * total is a formula, long source ids the model did not copy back, and a report whose gaps become the check-ins that ask for them.
 */
import { theWorkbookAsFiles, theSizeSaid, aReadingMadeSafe, aReadingForTheModel } from './reading-a-document';
import { shortIdsFor, theSourcesNamed, anOutlineMadeSafe, theOutlineAsked, type ASource } from './the-report-on-request';
import { aWrittenReportFromTheReadings } from './writing-the-report';
import { theReportAsBlocks, theReportAsSlides, theRegisterAsAWorkbook, beforeTheFinal } from './the-report-files';

const XLSX = require('xlsx') as typeof import('xlsx');

function aWorkbook(): Buffer {
  const book = XLSX.utils.book_new();
  const may = XLSX.utils.aoa_to_sheet([['Item', 'Amount'], ['Flights', 1170000], ['Hotel', '630,000'], ['Fuel', 5000000]]);
  XLSX.utils.book_append_sheet(book, may, 'May');
  const summary = XLSX.utils.aoa_to_sheet([['Line', 'Spent']]);
  summary.A2 = { t: 's', v: 'May total' };
  summary.B2 = { t: 'n', v: 6170000, f: 'SUM(May!B2:B4)' };
  summary['!ref'] = 'A1:B2';
  XLSX.utils.book_append_sheet(book, summary, 'Summary');
  return XLSX.write(book, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
}

const doc = (n: number): ASource => ({ id: `material:0f3c${n}a9e-6fa0-4750-a905-c80c3bc7bedd`, kind: 'material', label: `the document Report ${n}.docx you uploaded`, name: `Report ${n}.docx`, text: `Week ${n}.` });
const checkIn: ASource = { id: 'checkin:g-dispatch', kind: 'check_in', label: 'the check-in "Dispatch weekly"', name: '"Dispatch weekly"', text: 'The van is late.' };

describe('a workbook goes to the model as data its code can check', () => {
  it('every sheet as a CSV with its row numbers, and every formula and every number stored as text by sheet and cell', async () => {
    const { files, sheets } = await theWorkbookAsFiles(aWorkbook());
    expect(sheets).toEqual([{ name: 'May', rows: 4 }, { name: 'Summary', rows: 2 }]);
    expect(files.map((f) => f.name)).toEqual(['sheet 1 May.csv', 'sheet 2 Summary.csv', 'formulas, numbers stored as text and coloured cells.csv']);
    expect(files[0].text.split('\n')[0]).toBe('row,A,B');
    expect(files[0].text).toContain('4,Fuel,5000000');
    const cells = files[2].text;
    expect(cells).toContain('May,B3,number stored as text,,"630,000"');
    expect(cells).toContain('Summary,B2,formula,=SUM(May!B2:B4),6170000');
    expect(theSizeSaid({ sheets })).toBe('2 sheets and 6 rows');
    expect(theSizeSaid({ words: 'one two three' })).toBe('3 words');
  });

  it('a reading keeps every figure with where it sits, and lays out for the next step under its short id', () => {
    const r = aReadingMadeSafe({
      whatItIs: 'An account workbook', period: 'May 2026', summary: 'May spending.', facts: [{ text: 'Flights were booked.', where: 'May row 2' }],
      figures: [{ what: 'May total', value: '6,170,000', where: 'Summary B2', working: 'SUM of May B2 to B4, which leaves out the hotel typed as text' }],
      openMatters: [], notes: [{ text: 'Did this reach HQ?', by: 'the reviewer', where: 'page 1' }], problems: [{ text: 'The hotel amount is text, so the total leaves it out.', where: 'May B3' }],
    }, '2 sheets and 6 rows', ['Ran:\nsum(...)', 'Got:\n6170000']);
    expect(r!.workings).toHaveLength(2);
    const laid = aReadingForTheModel('D3', 'Accounts.xlsx', r!);
    expect(laid).toContain('DOCUMENT D3: Accounts.xlsx');
    expect(laid).toContain('- May total: 6,170,000 [Summary B2] (worked out: SUM of May B2 to B4, which leaves out the hotel typed as text)');
    expect(laid).toContain('- the reviewer: Did this reach HQ? [page 1]');
    expect(aReadingMadeSafe({ whatItIs: 'x' }, '1 word')).toBeNull();
  });
});

describe('sources are named to the model by short ids, and mapped back by code', () => {
  it('D for documents, C for check-ins; a short id, a full id, or "D2, D3" in one string all count, and nothing else does', () => {
    const index = shortIdsFor([doc(1), checkIn, doc(2), doc(3)]);
    expect(index.map((x) => x.short)).toEqual(['D1', 'C1', 'D2', 'D3']);
    expect(theSourcesNamed(['D2, D3', 'c1', 'material:0f3c1a9e-6fa0-4750-a905-c80c3bc7bedd', 'D9', 'material:0f3c1a9e'], index).map((s) => s.name)).toEqual(['Report 2.docx', 'Report 3.docx', '"Dispatch weekly"', 'Report 1.docx']);
  });

  it('the outline lists short ids, so the sections keep their documents (every section of the first run used none)', () => {
    const sources = [doc(1), doc(2)];
    const asked = theOutlineAsked({ asked: 'a report on the year', said: [], outline: null, sources });
    expect(asked).toContain('- D1: the document Report 1.docx you uploaded. Week 1.');
    expect(asked).not.toContain('material:');
    expect(anOutlineMadeSafe({ sections: [{ heading: 'The year', sourceIds: ['D1', 'D2'] }] }, sources)).toEqual([{ heading: 'The year', sourceIds: [sources[0].id, sources[1].id] }]);
  });
});

describe('the report, laid out from one record', () => {
  const index = shortIdsFor([doc(1), doc(2)]);
  const written = aWrittenReportFromTheReadings({
    title: 'The office in 2026',
    summary: [{ text: 'Approvals moved fast and the records are weak', sourceIds: ['D1'] }],
    knowFirst: [{ text: 'The summary leaves out the hotel', sourceIds: ['D2'] }],
    sections: [{ heading: 'What it cost', blocks: [
      { kind: 'table', title: 'Spending against budget', columns: ['Line', 'Budget', 'Spent'], rows: [{ cells: ['Flights', '1,000,000', '1,170,000'] }], sourceIds: ['D2'] },
      { kind: 'line', text: 'Nobody checked the summary against the ledger', sourceIds: [] },
    ] }],
    decisions: [{ text: 'Order the summary rebuilt', when: 'before year end', sourceIds: ['D2'] }],
    register: [{ id: 'A1', action: 'Rebuild the summary sheet', owner: 'Admin and Finance', due: '15 December', priority: 'High', amount: '630,000', evidence: 'May B3', sourceIds: ['D2'] }],
    gaps: [
      { gap: 'No bank statements', limits: 'No bank reconciliation', recordsNeeded: 'Bank statements for January to October', who: 'Admin and Finance', beforeFinal: true, sourceIds: [] },
      { gap: 'No 2027 plan', limits: 'Nothing for next year', recordsNeeded: 'The 2027 plan', who: 'The director', beforeFinal: false, sourceIds: [] },
    ],
  }, index, [{ figure: 'May total', value: '6,170,000', where: 'Summary B2', working: 'SUM of May B2 to B4', source: 'Report 2.docx' }])!;

  it('every part names its documents in the Word file, a line nothing backs is said to be unverified, and tables stay tables', () => {
    const blocks = theReportAsBlocks(written, new Date('2026-11-24T09:00:00Z'));
    expect(blocks.find((b) => b.t === 'table' && b.columns?.[0] === 'Line')!.rows).toEqual([['Flights', '1,000,000', '1,170,000']]);
    expect(blocks.map((b) => b.text)).toContain('From Report 2.docx.');
    expect(blocks.map((b) => b.text)).toContain('Nobody checked the summary against the ledger. I could not find this in any of the documents, so treat it as unverified.');
    expect(written.sources.map((s) => s.name)).toEqual(['Report 1.docx', 'Report 2.docx']);
  });

  /* The 21 December demo run, F5.E7: the Word file's first line read "Written by Groundwork". The assistant is Ask and the organisation's
     name, never Groundwork, so every file says when it was written and from what, and by nobody. */
  it('no file of the report says it was written by Groundwork', () => {
    const on = new Date('2027-01-11T09:00:00Z');
    const said = [...theReportAsBlocks(written, on).map((b) => b.text), ...theReportAsSlides(written, on).flatMap((x) => x.lines)];
    expect(said.join(' ')).not.toMatch(/Groundwork/);
    expect(theReportAsBlocks(written, on)[1].text).toMatch(/^Written on 11 January 2027 from /);
  });

  /* Changed 30 November 2026 (Halden round 2, change C): every table of the report is its own sheet first, so an Excel file asked for on its own carries the report's figures. */
  it('the Excel file holds every table of the report, the register, the gaps, the evidence and the documents read', () => {
    const book = XLSX.read(theRegisterAsAWorkbook(written), { type: 'buffer' });
    /* Group 15: the register is counted by priority on a sheet of its own, by formula (the one register layout, R82). */
    expect(book.SheetNames).toEqual(['Spending against budget', 'Actions register', 'How many, by priority', 'Gaps', 'Evidence index', 'Documents read']);
    /* Changed for the report style (D-045): every sheet opens with its point in a title row and an empty row, so its table is read from row 3. */
    expect(XLSX.utils.sheet_to_json<any>(book.Sheets['Spending against budget'], { header: 1 })[0]).toEqual(['Spending against budget']);
    expect(XLSX.utils.sheet_to_json<any>(book.Sheets['Spending against budget'], { range: 2 })[0]).toMatchObject({ Line: 'Flights', Budget: '1,000,000', Spent: '1,170,000' });
    const register = XLSX.utils.sheet_to_json<any>(book.Sheets['Actions register'], { range: 2 });
    expect(register[0]).toMatchObject({ ID: 'A1', Action: 'Rebuild the summary sheet', Owner: 'Admin and Finance', Documents: 'Report 2.docx' });
    /* Recording 22, F2.8A: the register's Amount total added the same amounts at stake once per action. It has no total now. */
    expect(register).toHaveLength(1);
    expect(XLSX.utils.sheet_to_json<any>(book.Sheets['Actions register'], { header: 1, range: 2 })).toHaveLength(2);
    expect(XLSX.utils.sheet_to_json<any>(book.Sheets['Evidence index'], { range: 2 })[0]).toMatchObject({ Figure: 'May total', 'How it was worked out': 'SUM of May B2 to B4' });
  });

  it('only the gaps to close before the final report become what the check-ins ask for', () => {
    expect(beforeTheFinal(written).map((g) => g.gap)).toEqual(['No bank statements']);
  });
});
