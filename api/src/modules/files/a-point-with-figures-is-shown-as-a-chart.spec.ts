/**
 * A POINT WITH FIGURES IS SHOWN AS A CHART (the report style, D-045). Read from the files a person opens: the Word file, the slides and the
 * Excel file each hold a chart part with the table's own names and figures; in Excel the chart reads the sheet's cells, and the values it
 * shows are the values in those cells. A table with no figures has no chart, and a chart is never drawn from one bar.
 */
import { aChartOfATable, theChartSaysAllOf, theCountsOf, aChartOfTheCounts } from './a-chart';
import { docxOf, pptxOf, xlsxOf, pdfOf, aRegisterWorkbookOf } from './one-builder-per-format';

const JSZip = require('jszip') as typeof import('jszip');
const XLSX = require('xlsx') as typeof import('xlsx');

const COLUMNS = ['Line', 'Budget', 'Spent'];
const ROWS = [['Flights', '1,000,000', '1,170,000'], ['Hotels', '400,000', '380,000'], ['Meals', '120,000', '96,000']];
const pointsOf = (xml: string, part: 'cat' | 'val') => [...(xml.match(new RegExp(`<c:${part}>[\\s\\S]*?</c:${part}>`, 'g')) ?? [])].map((x) => [...x.matchAll(/<c:pt idx="\d+"><c:v>([^<]*)<\/c:v><\/c:pt>/g)].map((m) => m[1]));

describe('which tables a chart is drawn from', () => {
  it('a table of names and figures makes a chart of its own rows, one series for each column of figures', () => {
    const chart = aChartOfATable('', COLUMNS, ROWS)!;
    expect(chart.categories).toEqual(['Flights', 'Hotels', 'Meals']);
    expect(chart.series).toEqual([{ name: 'Budget', values: [1000000, 400000, 120000] }, { name: 'Spent', values: [1170000, 380000, 96000] }]);
    expect(theChartSaysAllOf(COLUMNS, ROWS)).toBe(true);
  });

  it('a table with a column of words beside its figures still has its chart, and the chart does not say it all', () => {
    const columns = ['Trip', 'Days booked ahead', 'Who booked it'];
    const rows = [['Kano', '3', 'Office manager'], ['Lagos', '21', 'Director']];
    expect(aChartOfATable('', columns, rows)!.series).toEqual([{ name: 'Days booked ahead', values: [3, 21] }]);
    expect(theChartSaysAllOf(columns, rows)).toBe(false);
  });

  it('no chart for a table of words, a table of one row, or figures that are all nought', () => {
    expect(aChartOfATable('', ['Decision', 'When'], [['Order it rebuilt', 'Before year end'], ['Sign the plan', 'January']])).toBeNull();
    expect(aChartOfATable('', COLUMNS, [ROWS[0]])).toBeNull();
    expect(aChartOfATable('', COLUMNS, [['A', '0', '0'], ['B', '0', '0']])).toBeNull();
  });

  it('counts say their point as the biggest group, and one value makes no chart', () => {
    const counts = theCountsOf([['Open'], ['Open'], ['Blocked'], ['Done, with proof']], 0, { one: 'matter', many: 'matters', of: 'on the register' });
    expect(counts.said).toBe('Of the four matters on the register, two are Open, one is Blocked, one is Done, with proof.');
    expect(counts.point).toBe('Two of the four matters on the register are open.');
    expect(aChartOfTheCounts(counts.point, counts.values)!.categories).toEqual(['Open', 'Blocked', 'Done, with proof']);
    expect(aChartOfTheCounts('x', [['Open', 3]])).toBeNull();
  });
});

describe('the chart in each file', () => {
  const chart = aChartOfATable('', COLUMNS, ROWS)!;

  it('the Word file holds the chart part, linked from the page, with the names and figures of the table', async () => {
    const zip = await JSZip.loadAsync(await docxOf([{ t: 'h3', text: 'Flights ran over' }, { t: 'chart', text: '', chart }, { t: 'table', text: '', columns: COLUMNS, rows: ROWS }], 'x'));
    const part = await zip.file('word/charts/chart1.xml')!.async('string');
    expect(pointsOf(part, 'cat')[0]).toEqual(['Flights', 'Hotels', 'Meals']);
    expect(pointsOf(part, 'val')).toEqual([['1000000', '400000', '120000'], ['1170000', '380000', '96000']]);
    expect(await zip.file('word/_rels/document.xml.rels')!.async('string')).toContain('Target="charts/chart1.xml"');
    expect(await zip.file('[Content_Types].xml')!.async('string')).toContain('PartName="/word/charts/chart1.xml"');
    expect(await zip.file('word/document.xml')!.async('string')).toContain('<c:chart r:id="rIdChart1"/>');
  });

  it('a slide with a chart holds the chart, and no table', async () => {
    const zip = await JSZip.loadAsync(await pptxOf([{ title: 'Flights ran over', lines: ['From one source.'], chart }]));
    const slide = await zip.file('ppt/slides/slide1.xml')!.async('string');
    expect(slide).toContain('r:id="rIdChart"');
    expect(slide).not.toContain('<a:tbl>');
    expect(pointsOf(await zip.file('ppt/charts/chart1.xml')!.async('string'), 'cat')[0]).toEqual(['Flights', 'Hotels', 'Meals']);
  });

  it('in Excel the chart reads the sheet\'s own cells, under the sheet\'s title, and keeps the values those cells hold', async () => {
    const file = xlsxOf([{ name: 'Spending', title: 'Flights ran over', rows: [COLUMNS, ...ROWS], chart: { label: 0, values: [1, 2], rows: ROWS.length } }]);
    const zip = await JSZip.loadAsync(file);
    const part = await zip.file('xl/charts/chart1.xml')!.async('string');
    expect([...part.matchAll(/<c:f>([^<]*)<\/c:f>/g)].map((m) => m[1].replace(/&apos;|'/g, "'"))).toEqual(["'Spending'!$B$3", "'Spending'!$A$4:$A$6", "'Spending'!$B$4:$B$6", "'Spending'!$C$3", "'Spending'!$A$4:$A$6", "'Spending'!$C$4:$C$6"]);
    const sheet = XLSX.read(file, { type: 'buffer' }).Sheets.Spending;
    expect(pointsOf(part, 'val')).toEqual([['B4', 'B5', 'B6'].map((a) => String(sheet[a].v)), ['C4', 'C5', 'C6'].map((a) => String(sheet[a].v))]);
    expect(await zip.file('xl/worksheets/sheet1.xml')!.async('string')).toMatch(/<drawing r:id="rIdDrawing1"\/><\/worksheet>$/);
    expect(await zip.file('[Content_Types].xml')!.async('string')).toContain('PartName="/xl/charts/chart1.xml"');
  });

  it('a register\'s counts sheet charts its COUNTIF cells, with the counts they work out to', async () => {
    const file = aRegisterWorkbookOf({ register: { name: 'Register', head: ['Item', 'Status'], rows: [['A', 'Open'], ['B', 'Open'], ['C', 'Paid']], countBy: 1 } });
    const part = await (await JSZip.loadAsync(file)).file('xl/charts/chart1.xml')!.async('string');
    expect(part).toContain("'How many, by status'!$B$4:$B$5");
    expect(pointsOf(part, 'cat')[0]).toEqual(['Open', 'Paid']);
    expect(pointsOf(part, 'val')[0]).toEqual(['2', '1']);
  });

  it('the PDF draws it, and a workbook with no chart has no chart part', async () => {
    expect((await pdfOf([{ t: 'chart', text: '', chart: { ...chart, title: 'Flights ran over' } }], 'x')).length).toBeGreaterThan(1000);
    expect(Object.keys((await JSZip.loadAsync(xlsxOf([{ name: 'Words', rows: [['A'], ['b'], ['c']] }]))).files).some((n) => n.includes('chart'))).toBe(false);
  });
});
