import { pdfOf, aRegisterWorkbookOf, theRunsOf } from './one-builder-per-format';

const XLSX = require('xlsx') as typeof import('xlsx');

/**
 * THE PDF DRAWS ITS TABLES AND SETS THE NAIRA SIGN (Halden round 3, group 15; R95, R82).
 *
 * Ebele's PDF printed every table as lines of text with "|" between the cells, in Helvetica, which has no ₦: each amount lost its sign. The
 * one PDF builder now draws a table as a grid and sets the text in Literata, embedded in the file. This reads the built PDF the way a
 * reader's viewer does (pdf-parse, the files checker's own reader) and looks inside it for the embedded font and the drawn cells.
 */
/* pdf-parse loads pdf.js as a module, which jest's sandbox cannot, so it is run in a node of its own, as the files checker runs it. */
async function theTextOf(pdf: Buffer): Promise<string> {
  const { execFileSync } = require('child_process');
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gw-pdf-')), 'read.pdf');
  fs.writeFileSync(file, pdf);
  const script = `const { PDFParse } = require(${JSON.stringify(require.resolve('pdf-parse'))}); (async () => { const p = new PDFParse({ data: require('fs').readFileSync(process.argv[1]) }); const r = await p.getText(); await p.destroy(); process.stdout.write(r.text); })();`;
  return execFileSync(process.execPath, ['-e', script, file], { encoding: 'utf8' });
}

const ROWS = [
  ['IDEC-2026-029', 'Halden Fertilizer', '₦1,250,000', 'Paid on 28 November'],
  ['IDEC-2026-035', 'Halden Fertilizer', '₦600,000 a day', 'Waiting on the revalidated Form M'],
];

describe('a PDF with a table and naira amounts', () => {
  let pdf: Buffer;
  beforeAll(async () => {
    pdf = await pdfOf([
      { t: 'h1', text: 'Week 13 for Ebele' },
      { t: 'p', text: 'The cash book is higher than the bank by ₦41,265.64, and margin fell 0.8 percent.' },
      { t: 'table', text: '', columns: ['Item', 'Company', 'Amount', 'Where it stands'], rows: ROWS },
    ], 'Week 13 for Ebele');
  });

  it('reads with every ₦ in place, and no row is printed as text joined with "|"', async () => {
    const text = await theTextOf(pdf);
    expect(text).toContain('₦41,265.64');
    expect(text).toContain('₦1,250,000');
    expect(text).toContain('₦600,000 a day');
    expect(text).toMatch(/IDEC-2026-029\s+Halden Fertilizer\s+₦1,250,000\s+Paid on 28 November/);
    expect(text).not.toContain('|');
  });

  it('embeds its font, Literata, and never falls back on Helvetica', () => {
    const raw = pdf.toString('latin1');
    expect(raw).toMatch(/\/FontFile2/);
    expect(raw).toMatch(/\/BaseFont \/[A-Z]{6}\+Literata-Regular/);
    expect(raw).not.toMatch(/Helvetica/);
  });

  it('sets ₦ in the part of the font that has it', () => {
    const runs = theRunsOf('Paid ₦1,250,000.');
    expect(runs.map((r) => r.text)).toEqual(['Paid ', '₦', '1,250,000.']);
    expect(runs[1].font).toBe('bodyMore');
  });

  it('draws the table as a grid: a box for each cell, header and rows', () => {
    /* Each cell is stroked as a rectangle: "x y w h re" then "S". Four columns, a header and two rows, so at least twelve. */
    const zlib = require('zlib');
    const streams = [...pdf.toString('latin1').matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)].map((m) => {
      const bytes = Buffer.from(m[1], 'latin1');
      try { return zlib.inflateSync(bytes).toString('latin1'); } catch { return ''; }
    }).join('\n');
    const boxes = (streams.match(/re\s*\n?\s*S/g) ?? []).length;
    expect(boxes).toBeGreaterThanOrEqual(12);
  });
});

describe('the one register layout', () => {
  it('totals the amounts and counts the register by its status, each by formula with its value', () => {
    const book = XLSX.read(aRegisterWorkbookOf({
      register: {
        name: 'Register', head: ['Item', 'Status', 'Amount'], amount: 2, countBy: 1,
        rows: [['IDEC-2026-029', 'Paid', '₦1,250,000'], ['IDEC-2026-035', 'Open', '₦600,000'], ['IDEC-2026-040', 'Open', '₦75,000']],
      },
    }), { type: 'buffer', cellFormula: true });
    const reg = book.Sheets['Register'];
    expect(reg.C5.f).toBe('SUM(C2:C4)');
    expect(reg.C5.v).toBe(1925000);
    /* Changed for the report style (D-045): the counts sheet says its point in a title row, so its table starts on row 3. */
    const counts = book.Sheets['How many, by status'];
    expect(counts.A1.v).toBe('Of the three rows in the register, one is Paid, two are Open.');
    expect(counts.A4.v).toBe('Paid');
    expect(counts.B4.f).toBe(`COUNTIF('Register'!$B$2:$B$4,"Paid")`);
    expect(counts.B4.v).toBe(1);
    expect(counts.B5.v).toBe(2);
    expect(counts.B6.f).toBe('SUM(B4:B5)');
    expect(counts.B6.v).toBe(3);
  });
});
