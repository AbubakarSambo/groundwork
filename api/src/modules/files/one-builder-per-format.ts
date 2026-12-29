/**
 * ONE BUILDER FOR EACH KIND OF FILE (Halden quarter test, fix-plan-round-2, change C).
 *
 * Every Word file, PDF, PowerPoint and Excel file Groundwork makes is laid out here, from what the caller already says: the year-end
 * report, a report somebody asked for, the outputs of principal work, and the suites' exports. A caller only decides what goes in;
 * nothing here adds a claim. Before this, the year-end made all four kinds and a report on request could make only Word and Excel,
 * with an Excel writer of its own that wrote plain values.
 *
 *   docxOf    the blocks as a Word file (JSZip, the zip of XML it is)
 *   pdfOf     the same blocks as a PDF (pdfkit), in an embedded font that has ₦, with each table drawn as a grid
 *   pptxOf    slides, each a title, a few lines and at most one table (JSZip)
 *   xlsxOf    sheets, where a total or a difference is a formula over the rows it comes from, with its value worked out too, so the
 *             file reads right before Excel recalculates it (the `xlsx` library)
 */
import { plain } from '../year-end/the-year-end-content';

const JSZip = require('jszip') as typeof import('jszip');
const XLSX = require('xlsx') as typeof import('xlsx');
const PDFDocument = require('pdfkit') as any;

export const DOCX_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export const PPTX_TYPE = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
export const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
export const PDF_TYPE = 'application/pdf';

/** The four kinds of file a person can ask for. */
export type AFormat = 'pdf' | 'pptx' | 'docx' | 'xlsx';
export const FORMATS: AFormat[] = ['pdf', 'pptx', 'docx', 'xlsx'];
export const TYPE_OF: Record<AFormat, string> = { pdf: PDF_TYPE, pptx: PPTX_TYPE, docx: DOCX_TYPE, xlsx: XLSX_TYPE };

/** A paragraph, a heading, a list item, a small source line, or a table. */
export type Block = { t: 'h1' | 'h2' | 'h3' | 'p' | 'li' | 'small' | 'table'; text: string; columns?: string[]; rows?: string[][] };

const esc = (s: string) => plain(String(s ?? '')).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* ------------------------------------------------------------------ Word */

/* Each heading has room above it and stays with what follows (recording 21, F2.8A: the headings sat cramped on the lines around them). */
const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr><w:rPr><w:sz w:val="22"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="160"/></w:pPr><w:rPr><w:b/><w:sz w:val="36"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="360" w:after="120"/></w:pPr><w:rPr><w:b/><w:sz w:val="28"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="80"/></w:pPr><w:rPr><w:b/><w:sz w:val="24"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="List Paragraph"/><w:basedOn w:val="Normal"/></w:style>
</w:styles>`;

const tableXml = (columns: string[], rows: string[][]) => {
  const cell = (t: string, head: boolean) => `<w:tc><w:tcPr><w:tcW w:w="0" w:type="auto"/>${head ? '<w:shd w:val="clear" w:color="auto" w:fill="E7ECF3"/>' : ''}</w:tcPr><w:p><w:r>${head ? '<w:rPr><w:b/></w:rPr>' : ''}<w:t xml:space="preserve">${esc(t)}</w:t></w:r></w:p></w:tc>`;
  const border = '<w:top w:val="single" w:sz="4" w:color="BFC7D2"/><w:left w:val="single" w:sz="4" w:color="BFC7D2"/><w:bottom w:val="single" w:sz="4" w:color="BFC7D2"/><w:right w:val="single" w:sz="4" w:color="BFC7D2"/><w:insideH w:val="single" w:sz="4" w:color="BFC7D2"/><w:insideV w:val="single" w:sz="4" w:color="BFC7D2"/>';
  const row = (cells: string[], head: boolean) => `<w:tr>${columns.map((_, i) => cell(cells[i] ?? '', head)).join('')}</w:tr>`;
  return `<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${border}</w:tblBorders></w:tblPr>${row(columns, true)}${rows.map((r) => row(r, false)).join('')}</w:tbl><w:p/>`;
};

export async function docxOf(blocks: Block[], title: string): Promise<Buffer> {
  const para = (b: Block) => {
    if (b.t === 'table') return tableXml(b.columns ?? [], b.rows ?? []);
    if (b.t === 'small') return `<w:p><w:r><w:rPr><w:color w:val="5B6472"/><w:sz w:val="18"/></w:rPr><w:t xml:space="preserve">${esc(b.text)}</w:t></w:r></w:p>`;
    const style = b.t === 'h1' ? '<w:pPr><w:pStyle w:val="Heading1"/></w:pPr>' : b.t === 'h2' ? '<w:pPr><w:pStyle w:val="Heading2"/></w:pPr>' : b.t === 'h3' ? '<w:pPr><w:pStyle w:val="Heading3"/></w:pPr>' : b.t === 'li' ? '<w:pPr><w:pStyle w:val="ListParagraph"/><w:ind w:left="360" w:hanging="260"/></w:pPr>' : '';
    const text = b.t === 'li' ? `• ${b.text}` : b.text;
    return `<w:p>${style}<w:r><w:t xml:space="preserve">${esc(text)}</w:t></w:r></w:p>`;
  };
  const zip = new JSZip();
  zip.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>');
  zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>');
  zip.file('word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
  zip.file('word/styles.xml', STYLES);
  zip.file('docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${esc(title)}</dc:title><dc:creator>Groundwork</dc:creator></cp:coreProperties>`);
  zip.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${blocks.map(para).join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`);
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

/* ------------------------------------------------------------------ PDF */

/*
 * A FONT THAT HAS THE NAIRA SIGN, AND TABLES DRAWN AS TABLES (Halden round 3, group 15; R82, R95). The PDF was set in Helvetica, one of the
 * fonts every reader has, and Helvetica has no ₦: every amount Ebele read lost its sign. And a table was its rows as lines of text with "|"
 * between the cells. The PDF is now set in Literata, embedded in the file (SIL Open Font License; fonts/OFL.txt), and a table is a grid: each
 * cell a box, the header shaded, its rows carried over a page with the header again. Literata is kept as two files, the Latin letters and
 * the extended set that holds ₦, so each run of text is set in whichever of the two has its letters.
 */
const FONT_FILES = {
  body: 'literata-latin-400-normal.woff', bodyMore: 'literata-latin-ext-400-normal.woff',
  bold: 'literata-latin-700-normal.woff', boldMore: 'literata-latin-ext-700-normal.woff',
} as const;
const fontPath = (f: string) => require('path').join(__dirname, 'fonts', f) as string;
let theFonts: Record<keyof typeof FONT_FILES, any> | null = null;
const fontsOpened = () => {
  if (!theFonts) {
    const fontkit = require('fontkit');
    theFonts = Object.fromEntries(Object.entries(FONT_FILES).map(([k, f]) => [k, fontkit.openSync(fontPath(f))])) as any;
  }
  return theFonts!;
};

const WHICH_FILE = new Map<string, boolean>();

/** The text in runs, each set in the one of the two files that has its letters: the Latin file first, the extended one for ₦ and the like. */
export function theRunsOf(text: string, bold = false): { font: keyof typeof FONT_FILES; text: string }[] {
  const f = fontsOpened();
  const main = bold ? 'bold' : 'body';
  const more = bold ? 'boldMore' : 'bodyMore';
  const out: { font: keyof typeof FONT_FILES; text: string }[] = [];
  for (const ch of String(text ?? '')) {
    const cp = ch.codePointAt(0)!;
    /* Plain letters are always in the Latin file; only the rest are looked up, once each. */
    const key = `${main}:${cp}`;
    let inMain = cp < 0x7f ? true : WHICH_FILE.get(key);
    if (inMain === undefined) { inMain = f[main].hasGlyphForCodePoint(cp) || !f[more].hasGlyphForCodePoint(cp); WHICH_FILE.set(key, inMain as boolean); }
    const font = inMain ? main : more;
    const last = out[out.length - 1];
    if (last && last.font === font) last.text += ch;
    else out.push({ font, text: ch });
  }
  return out;
}

/** How wide a piece of text is, set run by run. */
const widthOf = (doc: any, text: string, size: number, bold: boolean) =>
  theRunsOf(text, bold).reduce((n, r) => n + doc.font(r.font).fontSize(size).widthOfString(r.text), 0);

/** The height of one line at this size. */
const lineHeightOf = (doc: any, size: number, bold: boolean) => doc.font(bold ? 'bold' : 'body').fontSize(size).currentLineHeight(true);

/**
 * THE LINES A PARAGRAPH IS SET IN, BROKEN ONLY BETWEEN WORDS. pdfkit breaks a line after a hyphen too, and "IDEC-2026-029" came apart as
 * "IDEC-2026-" and "029", and "carry-forward" as "carry-" and "forward". A word is kept whole; only a word wider than the whole line is cut.
 */
export function theLinesOf(doc: any, text: string, size: number, bold: boolean, width: number): string[] {
  const out: string[] = [];
  const space = widthOf(doc, ' ', size, bold);
  for (const para of String(text ?? '').split('\n')) {
    let line = '';
    let used = 0;
    for (let word of para.split(/ +/).filter((w) => w !== '')) {
      const w = widthOf(doc, word, size, bold);
      if (used + (line ? space : 0) + w <= width) { line = line ? `${line} ${word}` : word; used += (used ? space : 0) + w; continue; }
      if (line) out.push(line);
      /* A word wider than the line on its own is the one thing that is cut, a letter at a time. */
      while (widthOf(doc, word, size, bold) > width && word.length > 1) {
        let cut = word.length - 1;
        while (cut > 1 && widthOf(doc, word.slice(0, cut), size, bold) > width) cut -= 1;
        out.push(word.slice(0, cut));
        word = word.slice(cut);
      }
      line = word;
      used = widthOf(doc, word, size, bold);
    }
    out.push(line);
  }
  return out;
}

/**
 * One paragraph, line by line and run by run, so ₦ is set in the file that has it and a word is never broken at its hyphen. Placed where
 * `at` says (a table's cell), else where the page has got to, onto a new page when this one is full.
 */
function writeIn(doc: any, text: string, size: number, opts: { bold?: boolean; at?: { x: number; y: number }; width?: number; paragraphGap?: number } = {}) {
  const bold = !!opts.bold;
  const x0 = opts.at?.x ?? doc.page.margins.left;
  const width = opts.width ?? doc.page.width - doc.page.margins.right - x0;
  const lh = lineHeightOf(doc, size, bold);
  let y = opts.at?.y ?? doc.y;
  for (const line of theLinesOf(doc, text, size, bold, width)) {
    if (!opts.at && y + lh > doc.page.height - doc.page.margins.bottom) { doc.addPage(); y = doc.y; }
    let x = x0;
    for (const r of theRunsOf(line, bold)) {
      doc.font(r.font).fontSize(size).text(r.text, x, y, { lineBreak: false });
      x += doc.widthOfString(r.text);
    }
    y += lh;
  }
  doc.x = x0;
  doc.y = y + (opts.paragraphGap ?? 0);
}

const CELL_PAD = 4;
const TABLE_SIZE = 9;
const RULE = '#BFC7D2';
const HEAD_FILL = '#E7ECF3';

/**
 * EACH COLUMN AT LEAST AS WIDE AS ITS LONGEST WORD, AND THE REST OF THE WIDTH SHARED BY HOW MUCH IT HOLDS (recording 22, F3.7A). Shared by
 * characters alone, a column of short cells beside a long one was narrower than one of its words, so Fatima's PDF read "Busines s unit",
 * "Octobe r 2026" and "₦185 ,000, 000". Each column now gets the set width of its longest word, header in bold included, and what is left goes
 * by how much it holds, so a word is cut only where the words of every column together are wider than the page.
 */
export function columnWidths(doc: any, columns: string[], rows: string[][], width: number): number[] {
  const words = (t: string) => String(t ?? '').split(/\s+/).filter(Boolean);
  const least = columns.map((c, i) => 2 * CELL_PAD + Math.max(0,
    ...words(c).map((w) => widthOf(doc, w, TABLE_SIZE, true)),
    ...rows.flatMap((r) => words(r[i] ?? '').map((w) => widthOf(doc, w, TABLE_SIZE, false)))) + 1);
  const floor = least.reduce((a, b) => a + b, 0);
  if (floor >= width) return least.map((w) => (width * w) / floor);
  const want = columns.map((c, i) => Math.min(40, Math.max(6, String(c ?? '').length, ...rows.map((r) => String(r[i] ?? '').length))));
  const sum = want.reduce((a, b) => a + b, 0) || 1;
  return least.map((w, i) => w + ((width - floor) * want[i]) / sum);
}

/** A table as a grid: a box for every cell, the header shaded and bold, and the header again at the top of each page it runs onto. */
function aGrid(doc: any, columns: string[], rows: string[][]) {
  const left = doc.page.margins.left;
  const width = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const widths = columnWidths(doc, columns, rows, width);
  const bottom = () => doc.page.height - doc.page.margins.bottom;
  const heightOf = (cells: string[], bold: boolean) => Math.max(...columns.map((_, i) =>
    theLinesOf(doc, String(cells[i] ?? ''), TABLE_SIZE, bold, widths[i] - 2 * CELL_PAD).length * lineHeightOf(doc, TABLE_SIZE, bold))) + 2 * CELL_PAD;
  const drawRow = (cells: string[], head: boolean) => {
    const h = heightOf(cells, head);
    if (doc.y + h > bottom()) { doc.addPage(); if (!head) drawRow(columns, true); }
    const y = doc.y;
    let x = left;
    columns.forEach((_, i) => {
      if (head) doc.save().rect(x, y, widths[i], h).fill(HEAD_FILL).restore();
      doc.save().lineWidth(0.6).strokeColor(RULE).rect(x, y, widths[i], h).stroke().restore();
      writeIn(doc, String(cells[i] ?? ''), TABLE_SIZE, { bold: head, at: { x: x + CELL_PAD, y: y + CELL_PAD }, width: widths[i] - 2 * CELL_PAD });
      x += widths[i];
    });
    doc.x = left;
    doc.y = y + h;
  };
  /* A header never stands alone at the foot of a page: where it and the first row do not both fit, the table starts on the next page. */
  if (rows.length && doc.y + heightOf(columns, true) + heightOf(rows[0], false) > bottom()) doc.addPage();
  drawRow(columns, true);
  for (const r of rows) drawRow(r, false);
  doc.moveDown(0.8);
}

export function pdfOf(blocks: Block[], title: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 56, info: { Title: title, Author: 'Groundwork' } });
    for (const [name, file] of Object.entries(FONT_FILES)) doc.registerFont(name, fontPath(file));
    const chunks: Buffer[] = [];
    doc.on('data', (d: Buffer) => chunks.push(d));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    const left = () => doc.page.margins.left;
    for (const b of blocks) {
      if (b.t === 'table') { if ((b.columns ?? []).length) aGrid(doc, b.columns ?? [], b.rows ?? []); continue; }
      doc.x = left();
      if (b.t === 'small') { doc.fillColor('#5B6472'); writeIn(doc, b.text, 8.5, { paragraphGap: 6 }); doc.fillColor('black'); }
      else if (b.t === 'h1') writeIn(doc, b.text, 20, { bold: true, paragraphGap: 8 });
      else if (b.t === 'h2') { doc.moveDown(0.6); writeIn(doc, b.text, 14, { bold: true, paragraphGap: 4 }); }
      else if (b.t === 'h3') { doc.moveDown(0.3); writeIn(doc, b.text, 12, { bold: true, paragraphGap: 2 }); }
      else if (b.t === 'li') writeIn(doc, `• ${b.text}`, 10.5, { paragraphGap: 4 });
      else writeIn(doc, b.text, 10.5, { paragraphGap: 6 });
    }
    doc.end();
  });
}

/* ------------------------------------------------------------------ PowerPoint */

/** One slide: a title, a few lines, and at most one table under them. */
export interface ASlide { title: string; lines: string[]; table?: { columns: string[]; rows: string[][] } | null }

const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const WIDE = 10972800;

const textBox = (id: number, name: string, x: number, y: number, w: number, h: number, paras: { text: string; size: number; bold?: boolean }[]) =>
  `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${w}" cy="${h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr wrap="square"><a:normAutofit/></a:bodyPr><a:lstStyle/>${paras.map((p) => `<a:p><a:r><a:rPr lang="en-GB" sz="${p.size * 100}"${p.bold ? ' b="1"' : ''}/><a:t>${esc(p.text)}</a:t></a:r></a:p>`).join('')}</p:txBody></p:sp>`;

const slideTable = (id: number, y: number, t: { columns: string[]; rows: string[][] }) => {
  const n = Math.max(1, t.columns.length);
  const w = Math.floor(WIDE / n);
  const cell = (s: string, head: boolean) => `<a:tc><a:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-GB" sz="1200"${head ? ' b="1"' : ''}/><a:t>${esc(s)}</a:t></a:r></a:p></a:txBody><a:tcPr/></a:tc>`;
  const row = (cells: string[], head: boolean) => `<a:tr h="370840">${t.columns.map((_, i) => cell(cells[i] ?? '', head)).join('')}</a:tr>`;
  return `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="${id}" name="Table"/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr><p:xfrm><a:off x="609600" y="${y}"/><a:ext cx="${w * n}" cy="${370840 * (t.rows.length + 1)}"/></p:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr firstRow="1" bandRow="1"/><a:tblGrid>${t.columns.map(() => `<a:gridCol w="${w}"/>`).join('')}</a:tblGrid>${row(t.columns, true)}${t.rows.map((r) => row(r, false)).join('')}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>`;
};

export async function pptxOf(slides: ASlide[]): Promise<Buffer> {
  const zip = new JSZip();
  const n = slides.length;
  zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>${slides.map((_, i) => `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`).join('')}</Types>`);
  zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="ppt/presentation.xml"/></Relationships>`);
  zip.file('ppt/presentation.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:presentation ${NS}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${slides.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`).join('')}</p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`);
  zip.file('ppt/_rels/presentation.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/slideMaster" Target="slideMasters/slideMaster1.xml"/>${slides.map((_, i) => `<Relationship Id="rId${i + 2}" Type="${REL}/slide" Target="slides/slide${i + 1}.xml"/>`).join('')}<Relationship Id="rId${n + 2}" Type="${REL}/theme" Target="theme/theme1.xml"/></Relationships>`);
  zip.file('ppt/slideMasters/slideMaster1.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sldMaster ${NS}><p:cSld><p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>`);
  zip.file('ppt/slideMasters/_rels/slideMaster1.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/slideLayout" Target="../slideLayouts/slideLayout1.xml"/><Relationship Id="rId2" Type="${REL}/theme" Target="../theme/theme1.xml"/></Relationships>`);
  zip.file('ppt/slideLayouts/slideLayout1.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sldLayout ${NS} type="blank"><p:cSld name="Blank"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld></p:sldLayout>`);
  zip.file('ppt/slideLayouts/_rels/slideLayout1.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/slideMaster" Target="../slideMasters/slideMaster1.xml"/></Relationships>`);
  const fill = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
  zip.file('ppt/theme/theme1.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Groundwork"><a:themeElements><a:clrScheme name="Groundwork"><a:dk1><a:srgbClr val="1F1A14"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="4E4236"/></a:dk2><a:lt2><a:srgbClr val="F5EFE4"/></a:lt2><a:accent1><a:srgbClr val="2F6B4F"/></a:accent1><a:accent2><a:srgbClr val="B5651D"/></a:accent2><a:accent3><a:srgbClr val="4E4236"/></a:accent3><a:accent4><a:srgbClr val="7A6A58"/></a:accent4><a:accent5><a:srgbClr val="2B5C8A"/></a:accent5><a:accent6><a:srgbClr val="8A2B2B"/></a:accent6><a:hlink><a:srgbClr val="2B5C8A"/></a:hlink><a:folHlink><a:srgbClr val="7A6A58"/></a:folHlink></a:clrScheme><a:fontScheme name="Groundwork"><a:majorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme><a:fmtScheme name="Groundwork"><a:fillStyleLst>${fill}${fill}${fill}</a:fillStyleLst><a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="19050"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="28575"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst>${fill}${fill}${fill}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`);
  slides.forEach((s, i) => {
    const lineRoom = s.table ? Math.min(4800000, 450000 * Math.max(1, s.lines.length)) : 4800000;
    const body = s.lines.length ? textBox(3, 'Body', 609600, 1500000, WIDE, lineRoom, s.lines.map((l) => ({ text: l, size: i === 0 ? 20 : 18 }))) : '';
    const table = s.table?.columns.length ? slideTable(4, 1500000 + (s.lines.length ? lineRoom + 150000 : 0), s.table) : '';
    zip.file(`ppt/slides/slide${i + 1}.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sld ${NS}><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>${textBox(2, 'Title', 609600, 365760, WIDE, 1000000, [{ text: s.title, size: 32, bold: true }])}${body}${table}</p:spTree></p:cSld></p:sld>`);
    zip.file(`ppt/slides/_rels/slide${i + 1}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/slideLayout" Target="../slideLayouts/slideLayout1.xml"/></Relationships>`);
  });
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

/* ------------------------------------------------------------------ Excel */

/**
 * One sheet. The first row is the header unless `head` is false. `totals` are the columns whose figures add up: a Total row goes under
 * them, each a SUM over the rows above. `difference` is worked out on every row as `of` less `less`, into the column `into` or a new one
 * headed `heading`, and is totalled too. A column is only totalled when every figure in it is a number, so a total is never a guess.
 */
export interface ASheet {
  name: string;
  /** The sheet's point as one sentence, written above its table (the report style, D-045): a tab holds only a short name. */
  title?: string | null;
  rows: (string | number)[][];
  widths?: number[];
  head?: boolean;
  totals?: number[];
  /** Columns of figures that are not added up: each is a number a reader can sort and add, with no Total under it. */
  figures?: number[];
  difference?: { of: number; less: number; into?: number | null; heading?: string } | null;
  /** Cells that are formulas, by their A1 address, each with the value code worked out for it, so a phone or a preview shows it too. */
  formulas?: { at: string; formula: string; value: number }[];
}

/** A figure written as a number: 1,250,000, -40, (500), ₦3,000.50. Anything else, such as "2.4 million" or a date, is not a figure. */
export function asAFigure(x: unknown): number | null {
  if (typeof x === 'number') return Number.isFinite(x) ? x : null;
  const m = /^(\()?\s*(-)?\s*[₦$£€]?\s*(-)?\s*(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?\s*(\))?$/.exec(String(x ?? '').trim());
  if (!m || !!m[1] !== !!m[6]) return null;
  const n = Number(`${m[4].replace(/,/g, '')}${m[5] ?? ''}`);
  return m[1] || m[2] || m[3] ? -n : n;
}

const cellAt = (c: number, r: number) => XLSX.utils.encode_cell({ c, r });
const aNumberCell = (v: number, f?: string) => ({ t: 'n' as const, v, ...(f ? { f } : {}), z: Number.isInteger(v) ? '#,##0' : '#,##0.00' });

/** How many rows a sheet's title takes above its table: the title, then one empty row. */
export const ROWS_ABOVE = (s: Pick<ASheet, 'title'>) => (String(s.title ?? '').trim() ? 2 : 0);

function sheetOf(s: ASheet) {
  const top = ROWS_ABOVE(s);
  const first = top + (s.head === false ? 0 : 1);
  const rows: (string | number)[][] = [...(top ? [[String(s.title).trim()], []] : []), ...s.rows.map((r) => [...r])];
  const last = rows.length - 1;
  const d = s.difference ?? null;
  const figures = new Set([...(s.totals ?? []), ...(s.figures ?? []), ...(d ? [d.of, d.less] : [])]);
  for (let r = first; r <= last; r += 1) for (const c of figures) { const f = asAFigure(rows[r][c]); if (f !== null) rows[r][c] = f; }
  const width = Math.max(0, ...rows.map((r) => r.length));
  const into = d ? (d.into ?? width) : null;
  if (d && into !== null && s.head !== false) rows[top][into] = rows[top][into] || d.heading || 'Difference';
  const ws = XLSX.utils.aoa_to_sheet(rows);
  /* Every figure in a row reads as its total does, with commas: rows read "185000000" under a total of "1,242,500,000" (recording 22, F2.8A). */
  for (let r = first; r <= last; r += 1) for (const c of figures) { const v = rows[r][c]; if (typeof v === 'number') ws[cellAt(c, r)] = aNumberCell(v); }
  if (d && into !== null) {
    for (let r = first; r <= last; r += 1) {
      const a = rows[r][d.of]; const b = rows[r][d.less];
      if (typeof a === 'number' && typeof b === 'number') ws[cellAt(into, r)] = aNumberCell(a - b, `${cellAt(d.of, r)}-${cellAt(d.less, r)}`);
      else delete ws[cellAt(into, r)];
    }
  }
  const valueAt = (c: number, r: number): unknown => ws[cellAt(c, r)]?.v;
  const summable = (c: number) => {
    const xs = Array.from({ length: last - first + 1 }, (_, i) => valueAt(c, first + i)).filter((v) => v !== undefined && v !== '');
    return xs.length > 0 && xs.every((v) => typeof v === 'number');
  };
  const totalled = [...new Set([...(s.totals ?? []), ...(into !== null ? [into] : [])])].filter(summable).sort((a, b) => a - b);
  let height = last;
  if (totalled.length && last >= first) {
    height = last + 1;
    const label = Array.from({ length: Math.max(width, (into ?? 0) + 1) }, (_, c) => c).find((c) => !totalled.includes(c));
    if (label !== undefined) ws[cellAt(label, height)] = { t: 's', v: 'Total' };
    for (const c of totalled) {
      let sum = 0;
      for (let r = first; r <= last; r += 1) { const v = valueAt(c, r); if (typeof v === 'number') sum += v; }
      ws[cellAt(c, height)] = aNumberCell(Math.round(sum * 100) / 100, `SUM(${cellAt(c, first)}:${cellAt(c, last)})`);
    }
  }
  for (const f of s.formulas ?? []) ws[f.at] = aNumberCell(Math.round(f.value * 100) / 100, f.formula);
  const cols = Math.max(width, into !== null ? into + 1 : 0, 1);
  if (cols && height >= 0) ws['!ref'] = XLSX.utils.encode_range({ s: { c: 0, r: 0 }, e: { c: cols - 1, r: height } });
  const widths = theColumnWidths(rows.slice(top), cols, s.widths);
  (ws as any)['!cols'] = widths.map((wch) => ({ wch }));
  if (top) {
    /* The title runs across the table, on as many lines as it needs at the table's width. */
    (ws as any)['!merges'] = [...((ws as any)['!merges'] ?? []), { s: { c: 0, r: 0 }, e: { c: cols - 1, r: 0 } }];
    const across = Math.max(20, widths.reduce((a, b) => a + b, 0));
    (ws as any)['!rows'] = [{ hpt: 16 * Math.ceil(String(s.title).trim().length / across) + 4 }];
  }
  return ws;
}

/**
 * COLUMNS THAT FIT A WINDOW, WITH LONG CELLS WRAPPED (recording 22, F2.8A). Each column was as wide as its longest cell up to 60 characters,
 * so a sheet of six text columns ran past the screen and Fatima read its last column as "or letter on fil". A column is as wide as it needs
 * up to 40 characters, never narrower than 8 or than its widest word, and a sheet is kept to about 150 in all, each column giving up width by
 * its share; every cell wraps (withEveryCellWrapped), so nothing is cut, it only takes more lines. Earlier a fixed 22 cut "Export Expansion
 * Grant (Amendment) Bill 2026" to "Export Expansion Grant (Ar" (recording 21, F2.8A): that came from cutting, which wrapping now ends.
 */
const A_WINDOW = 150;
export function theColumnWidths(rows: (string | number)[][], cols: number, asked: number[] = []): number[] {
  const cells = (c: number) => rows.map((r) => String(r[c] ?? ''));
  const word = (c: number) => Math.max(0, ...cells(c).flatMap((t) => t.split(/\s+/).map((w) => w.length)));
  const least = Array.from({ length: cols }, (_, c) => Math.min(40, Math.max(8, word(c) + 2)));
  const want = Array.from({ length: cols }, (_, c) => Math.min(40, Math.max(least[c], asked[c] ?? 0, Math.max(0, ...cells(c).map((t) => t.length)) + 2)));
  const total = want.reduce((a, b) => a + b, 0);
  if (total <= A_WINDOW) return want;
  const spare = want.reduce((n, w, c) => n + (w - least[c]), 0);
  const over = total - A_WINDOW;
  return want.map((w, c) => Math.round(w - (spare ? (over * (w - least[c])) / spare : 0)));
}

/** Every cell set to wrap, top-aligned, in the file's one style list: xlsx writes no alignment of its own, so it is added to each cell style it wrote. */
function withEveryCellWrapped(file: Buffer): Buffer {
  const zip = XLSX.CFB.read(file, { type: 'buffer' });
  const at = zip.FullPaths.findIndex((p: string) => /\/xl\/styles\.xml$/.test(p));
  if (at < 0) return file;
  const entry = zip.FileIndex[at] as any;
  const styles = Buffer.from(entry.content).toString('utf8')
    .replace(/<xf ([^>]*?xfId="\d+"[^>]*?)\/>/g, '<xf $1 applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf>');
  entry.content = Buffer.from(styles, 'utf8');
  entry.size = entry.content.length;
  return Buffer.from(XLSX.CFB.write(zip, { fileType: 'zip', type: 'buffer', compression: true }) as any);
}

/**
 * A NAME CUT TO FIT, AT A WHOLE WORD AND NEVER ON A JOINING WORD: a report file's name (month run 13, R13-17) and a sheet's tab, which Excel
 * keeps to 31 characters ("Two 2026 IDEC applications wort", recording 21, F2.8A).
 */
export function cutAtAWholeWord(text: string, most: number): string {
  const words = String(text ?? '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const kept: string[] = [];
  for (const w of words) {
    if ([...kept, w].join(' ').length > most) break;
    kept.push(w);
  }
  if (!kept.length && words.length) kept.push(words[0].slice(0, most));
  while (kept.length > 1 && /^(?:and|or|of|for|to|in|on|at|by|the|a|an|with|&|-|–)$/i.test(kept[kept.length - 1])) kept.pop();
  return kept.join(' ').replace(/[\s,.;-]+$/, '');
}

/** Excel keeps a sheet's name to 31 characters, without \ / ? * [ ] or :, and each name once in a book. */
function aSheetName(name: string, taken: Set<string>): string {
  const base = cutAtAWholeWord(String(name ?? '').replace(/[\\/?*[\]:]+/g, ' '), 31) || 'Sheet';
  let out = base; let n = 2;
  while (taken.has(out.toLowerCase())) { const tail = ` (${n++})`; out = `${base.slice(0, 31 - tail.length)}${tail}`; }
  taken.add(out.toLowerCase());
  return out;
}

export function xlsxOf(sheets: ASheet[]): Buffer {
  const book = XLSX.utils.book_new();
  const taken = new Set<string>();
  /* A sheet with nothing under its header is left out (recording 21, F2.8A: sheets that were a header row alone looked empty); a book of
     nothing but those keeps its first, so the file still opens. */
  const withRows = sheets.filter((s) => s.rows.length > (s.head === false ? 0 : 1) || (s.formulas ?? []).length > 0);
  for (const s of withRows.length ? withRows : sheets.slice(0, 1)) XLSX.utils.book_append_sheet(book, sheetOf(s), aSheetName(s.name, taken));
  return withEveryCellWrapped(XLSX.write(book, { type: 'buffer', bookType: 'xlsx' }) as Buffer);
}

/**
 * A REGISTER AS A WORKBOOK, ONE LAYOUT FOR EVERY REGISTER (Halden round 3, group 15; R82). The report somebody asked for and the year-end
 * register each laid out a workbook of their own, and the year-end's had no formula in it: every count was typed. Both are laid out here:
 * the sheets that go before the register (an "about" sheet, a reconciliation, the report's tables); the register, with its amounts totalled
 * by a SUM; a sheet that counts the register's rows by one of its columns (its status, or its priority), each count a COUNTIF over the
 * register; then the sheets that go after it (the gaps, the evidence index, the documents read). Every formula carries its value too, so a
 * phone or a preview reads it before Excel works it out.
 */
export interface ARegisterBook {
  before?: ASheet[];
  register: {
    name: string;
    /** The register's point as one sentence, above it. */
    title?: string | null;
    head: string[];
    rows: (string | number)[][];
    widths?: number[];
    /** The column of amounts, totalled under the register unless `noTotal`. */
    amount?: number | null;
    noTotal?: boolean;
    /** The column the register is counted by on a sheet of its own. */
    countBy?: number | null;
  };
  after?: ASheet[];
}

const inAFormula = (s: string) => String(s).replace(/"/g, '""');

export function aRegisterWorkbookOf(b: ARegisterBook): Buffer {
  const r = b.register;
  const sheets: ASheet[] = [...(b.before ?? [])];
  const amounts = r.amount !== null && r.amount !== undefined && r.amount >= 0 ? [r.amount] : [];
  sheets.push({ name: r.name, title: r.title, rows: [r.head, ...r.rows], widths: r.widths, [r.noTotal ? 'figures' : 'totals']: amounts });
  const by = r.countBy;
  if (by !== null && by !== undefined && by >= 0 && r.rows.length) {
    const said = (x: (string | number)[]) => String(x[by] ?? '').trim();
    const values = [...new Set(r.rows.map(said).filter(Boolean))];
    const col = XLSX.utils.encode_col(by);
    const above = ROWS_ABOVE(r);
    const range = `'${r.name.replace(/'/g, "''")}'!$${col}$${above + 2}:$${col}$${above + r.rows.length + 1}`;
    const head = String(r.head[by] ?? 'Status');
    const many = (n: number) => (n >= 0 && n <= 10 ? ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] : String(n));
    const counts = { title: `Of the ${many(r.rows.length)} ${r.rows.length === 1 ? 'row' : 'rows'} in the ${r.name.toLowerCase()}, ${values.map((v) => { const k = r.rows.filter((x) => said(x) === v).length; return `${many(k)} ${k === 1 ? 'is' : 'are'} ${v}`; }).join(', ')}.` };
    const at = ROWS_ABOVE(counts) + 2;
    sheets.push({
      name: `How many, by ${head.toLowerCase()}`, ...counts,
      rows: [[head, 'How many'], ...values.map((v) => [v, 0]), ['All of them', 0]],
      widths: [40, 12],
      formulas: [
        ...values.map((v, i) => ({ at: `B${i + at}`, formula: `COUNTIF(${range},"${inAFormula(v)}")`, value: r.rows.filter((x) => said(x) === v).length })),
        { at: `B${values.length + at}`, formula: `SUM(B${at}:B${values.length + at - 1})`, value: r.rows.filter((x) => said(x)).length },
      ],
    });
  }
  sheets.push(...(b.after ?? []));
  return xlsxOf(sheets);
}
