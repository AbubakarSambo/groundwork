/**
 * THE ROWS IN A REPORT, KEPT AND ON THE RECORD (change 2). Two weeks of a made-up liaison report, each a real Word file built here with a
 * correspondence table, and a tracker sheet with coloured rows. What is checked is what the record must hold: each row kept with where it is,
 * the same item followed across weeks with its first day, a row's "done" kept as a claim, and nothing raised that was only ever finished.
 */
import { readTheCells } from '../documents/a-file-as-cells';
import { keepTheRows, readTheRows, theStateOf, itemsFromRows } from './the-rows-in-a-report';
import { buildTheRegister } from '../outstanding/the-outstanding-register';
import { anOrganisationForAnExecutive, aTable, ORG } from '../outstanding/an-organisation-for-an-executive';
const JSZip = require('jszip') as typeof import('jszip');

const cell = (t: string, fill?: string) => `<w:tc><w:tcPr>${fill ? `<w:shd w:val="clear" w:fill="${fill}"/>` : ''}</w:tcPr><w:p><w:r><w:t>${t}</w:t></w:r></w:p></w:tc>`;
async function aWeek(rows: string[][]): Promise<Buffer> {
  const zip = new JSZip();
  const tr = (cs: string[]) => `<w:tr>${cs.map((c) => cell(c)).join('')}</w:tr>`;
  zip.file('word/document.xml', `<w:document xmlns:w="w"><w:body><w:p><w:r><w:t>Weekly liaison report</w:t></w:r></w:p>
    <w:tbl>${tr(['S/N', 'Item', 'Agency', 'Status', 'Remarks'])}${rows.map(tr).join('')}</w:tbl></w:body></w:document>`);
  return zip.generateAsync({ type: 'nodebuffer' });
}
async function aTracker(): Promise<Buffer> {
  const zip = new JSZip();
  zip.file('xl/workbook.xml', '<workbook xmlns:r="r"><sheets><sheet name="2026" sheetId="1" r:id="rId1"/></sheets></workbook>');
  zip.file('xl/_rels/workbook.xml.rels', '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>');
  zip.file('xl/styles.xml', '<styleSheet><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFFF00"/></patternFill></fill></fills><cellXfs count="2"><xf fillId="0"/><xf fillId="2"/></cellXfs></styleSheet>');
  const s = (ref: string, v: string, st = 0) => `<c r="${ref}" s="${st}" t="inlineStr"><is><t>${v}</t></is></c>`;
  zip.file('xl/worksheets/sheet1.xml', `<worksheet><sheetData>
    <row r="2">${s('A2', 'Ref No')}${s('B2', 'Description')}${s('C2', 'Status')}${s('D2', 'Officer')}</row>
    <row r="3">${s('A3', 'APP-014', 1)}${s('B3', 'Refund application, quarter 2', 1)}${s('C3', 'Approved, awaiting payment', 1)}${s('D3', 'Bola Ade', 1)}</row>
    <row r="4">${s('A4', 'APP-015')}${s('B4', 'Refund application, quarter 3')}${s('C4', 'Paid')}${s('D4', 'Bola Ade')}</row>
  </sheetData></worksheet>`);
  return zip.generateAsync({ type: 'nodebuffer' });
}

const WEEK_1 = [['1', 'Waiver request on import duty', 'Ministry of Trade', 'Awaiting approval', 'Letter sent 3 November'], ['2', 'Meeting with the permits office', 'Permits office', 'Done', 'Held 4 November']];
const WEEK_2 = [['1', 'Waiver request on import duty', 'Ministry of Trade', 'Awaiting approval', 'Reminder sent 12 November'], ['2', 'Site visit report', 'State office', 'Ongoing', '']];

describe('the rows in a report are read from its tables', () => {
  it('keeps each row of a Word table with its row, item, status and remarks, and leaves the heading row out', async () => {
    const rows = readTheRows(await readTheCells(await aWeek(WEEK_1), 'liaison-week-1.docx'));
    expect(rows.map((r) => [r.tableName, r.row, r.item, r.status, r.note])).toEqual([
      ['Table 1', 2, 'Waiver request on import duty', 'Awaiting approval', 'Letter sent 3 November'],
      ['Table 1', 3, 'Meeting with the permits office', 'Done', 'Held 4 November'],
    ]);
    /* A serial number is not a reference: it changes week to week, so the item is known by its words. */
    expect(rows[0].rowKey).toBe('item:waiver request on import duty');
    expect(rows[0].fields).toMatchObject({ Agency: 'Ministry of Trade' });
  });

  it('reads a tracker sheet under a title row, keyed by its reference, with each row\'s colour kept', async () => {
    const rows = readTheRows(await readTheCells(await aTracker(), 'refunds.xlsx'));
    expect(rows.map((r) => [r.tableName, r.row, r.rowKey, r.owner, r.fill])).toEqual([
      ['sheet 2026', 3, 'ref:app-014', 'Bola Ade', 'yellow'],
      ['sheet 2026', 4, 'ref:app-015', 'Bola Ade', null],
    ]);
  });

  it('reads nothing from a table with no item and no status, or a file that is not an Office file', async () => {
    const zip = new JSZip();
    zip.file('word/document.xml', `<w:document xmlns:w="w"><w:body><w:tbl><w:tr>${cell('Name')}${cell('Phone')}</w:tr><w:tr>${cell('Bola')}${cell('0803')}</w:tr></w:tbl></w:body></w:document>`);
    expect(readTheRows(await readTheCells(await zip.generateAsync({ type: 'nodebuffer' }), 'contacts.docx'))).toEqual([]);
    expect(readTheRows(null)).toEqual([]);
  });

  it('reads where a row says it stands only as far as the record needs it, and "approved" is not "paid"', () => {
    expect(['Done', 'Completed', 'Paid', 'Signed', 'Closed'].map((s) => theStateOf(s))).toEqual(['done', 'done', 'done', 'done', 'done']);
    expect(['Awaiting approval', 'Approved, awaiting payment', 'Pending', 'No response yet'].map((s) => theStateOf(s))).toEqual(['waiting', 'waiting', 'waiting', 'waiting']);
    expect(['Not yet paid', 'Outstanding'].map((s) => theStateOf(s))).toEqual(['open', 'open']);
    expect(['Queried', 'On hold', 'Withdrawn', 'Ongoing', 'Approved', ''].map((s) => theStateOf(s))).toEqual(['blocked', 'blocked', 'cancelled', 'moving', 'open', 'open']);
    expect(theStateOf('', 'Awaiting the permits office')).toBe('waiting');
  });
});

describe('the rows are on the record, one item across the weeks', () => {
  const kept: any[] = [];
  const reportRow = {
    ...aTable(kept, 'rr'),
    createMany: async ({ data, skipDuplicates }: any) => {
      let count = 0;
      for (const d of data) {
        if (skipDuplicates && kept.some((k) => k.materialId === d.materialId && k.tableName === d.tableName && k.row === d.row)) continue;
        kept.push({ id: `rr-${kept.length + 1}`, ...d }); count++;
      }
      return { count };
    },
  };
  const NOW = new Date('2026-11-14T09:00:00Z');
  const o = anOrganisationForAnExecutive(NOW);
  (o.prisma as any).reportRow = reportRow;
  const keep = async (materialId: string, fileName: string, at: string, file: Buffer) =>
    keepTheRows(o.prisma, { organizationId: ORG, principalUserId: 'u-ebele', materialId, fileName, receivedAt: new Date(at), cells: await readTheCells(file, fileName) });

  it('keeps each version once, however often the same file is read', async () => {
    expect(await keep('m-1', 'Liaison week 45.docx', '2026-11-06T10:00:00Z', await aWeek(WEEK_1))).toBe(2);
    expect(await keep('m-1', 'Liaison week 45.docx', '2026-11-06T10:00:00Z', await aWeek(WEEK_1))).toBe(0);
    expect(await keep('m-2', 'Liaison week 46.docx', '2026-11-13T10:00:00Z', await aWeek(WEEK_2))).toBe(2);
    expect(itemsFromRows(kept).map((i) => [i.rowKey, i.states])).toEqual([
      ['item:waiver request on import duty', ['waiting', 'waiting']],
      ['item:meeting with the permits office', ['done']],
      ['item:site visit report', ['moving']],
    ]);
  });

  it('puts an open row on her register from the day it was first seen, said with where its latest version is, and a row only ever done is not raised', async () => {
    const reg = await buildTheRegister(o.prisma, { organizationId: ORG, principalUserId: 'u-ebele', now: NOW, forADelegate: false });
    const fromRows = reg.rows.filter((r) => r.sources.some((s) => s.kind === 'row'));
    expect(fromRows.map((r) => [r.item, r.status])).toEqual(expect.arrayContaining([
      ['Waiver request on import duty', 'awaiting external party'],
      ['Site visit report', 'in progress'],
    ]));
    expect(fromRows.some((r) => /permits office/.test(r.item))).toBe(false);
    const waiver = fromRows.find((r) => /Waiver/.test(r.item))!;
    const src = waiver.sources.find((s) => s.kind === 'row')!;
    expect(src.at.toISOString()).toBe('2026-11-06T10:00:00.000Z');
    expect(src.from).toBe('Liaison week 46.docx, Table 1, row 2');
    expect(waiver.dependency).toBeNull();
  });

  it('shows a row that was open and is now said to be done as said, not shown', async () => {
    await keep('m-3', 'Liaison week 47.docx', '2026-11-20T10:00:00Z', await aWeek([['1', 'Waiver request on import duty', 'Ministry of Trade', 'Done', 'Approval letter received']]));
    const reg = await buildTheRegister(o.prisma, { organizationId: ORG, principalUserId: 'u-ebele', now: new Date('2026-11-21T09:00:00Z'), forADelegate: false });
    expect(reg.rows.find((r) => /Waiver/.test(r.item))?.status).toBe('unverified');
  });
});
