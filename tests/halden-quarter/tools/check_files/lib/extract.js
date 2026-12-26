// Open a file the way a reader would and lay out what is in it: parts (pages, slides, sheets, sections), their
// text, tables, and for slides the box sizes needed to guess whether text runs off the slide.

const fs = require('fs');
const path = require('path');
const need = require('./need');

const decode = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&amp;/g, '&');
const textsIn = (xml, tag) => [...xml.matchAll(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'g'))].map((m) => decode(m[1]));

async function extractPdf(buf) {
  const { PDFParse } = need('pdf-parse');
  const parser = new PDFParse({ data: buf });
  try {
    const r = await parser.getText();
    let info = {};
    try { info = (await parser.getInfo())?.info ?? {}; } catch (_) {}
    const parts = r.pages.map((p) => ({ label: `page ${p.num}`, title: firstLine(p.text), text: p.text.replace(/\n-- \d+ of \d+ --\s*$/, '').trim() }));
    // The product writes PDF tables as rows joined with "|"; read them back as tables.
    for (const p of parts) p.tables = pipeTables(p.text);
    return { format: 'pdf', title: info.Title || parts[0]?.title || '', parts };
  } finally {
    await parser.destroy();
  }
}

function pipeTables(text) {
  const tables = [];
  let cur = null;
  for (const line of text.split('\n')) {
    if (/\s\|\s/.test(line)) { (cur ??= []).push(line.split(/\s*\|\s*/).map((s) => s.trim())); }
    else if (cur) { if (cur.length > 1) tables.push(cur); cur = null; }
  }
  if (cur && cur.length > 1) tables.push(cur);
  return tables;
}

async function extractPptx(buf) {
  const JSZip = need('jszip');
  const zip = await JSZip.loadAsync(buf);
  const pres = await zip.file('ppt/presentation.xml')?.async('string');
  const rels = await zip.file('ppt/_rels/presentation.xml.rels')?.async('string');
  if (!pres || !rels) throw new Error('This is not a PowerPoint file PowerPoint could open: ppt/presentation.xml is missing.');
  const relMap = Object.fromEntries([...rels.matchAll(/<Relationship\b[^>]*?Id="([^"]+)"[^>]*?Target="([^"]+)"/g)].map((m) => [m[1], m[2]]));
  const order = [...pres.matchAll(/<p:sldId\b[^>]*r:id="([^"]+)"/g)].map((m) => relMap[m[1]]).filter(Boolean);
  const size = pres.match(/<p:sldSz[^>]*cx="(\d+)"[^>]*cy="(\d+)"/);
  const slideW = size ? +size[1] : 12192000, slideH = size ? +size[2] : 6858000;
  const parts = [];
  for (const [i, target] of order.entries()) {
    const file = path.posix.join('ppt', target.replace(/^\.\//, ''));
    const xml = await zip.file(file)?.async('string');
    if (!xml) { parts.push({ label: `slide ${i + 1}`, title: '', text: '', missing: true, boxes: [] }); continue; }
    const boxes = [...xml.matchAll(/<p:sp>([\s\S]*?)<\/p:sp>/g)].map((m) => {
      const sp = m[1];
      const name = sp.match(/<p:cNvPr[^>]*name="([^"]*)"/)?.[1] ?? '';
      const ph = sp.match(/<p:ph[^>]*type="([^"]+)"/)?.[1] ?? '';
      const off = sp.match(/<a:off x="(-?\d+)" y="(-?\d+)"/);
      const ext = sp.match(/<a:ext cx="(\d+)" cy="(\d+)"/);
      const paras = [...sp.matchAll(/<a:p>([\s\S]*?)<\/a:p>|<a:p\/>/g)].map((pm) => {
        const p = pm[1] ?? '';
        const sz = p.match(/sz="(\d+)"/);
        return { text: textsIn(p, 'a:t').join(''), size: sz ? +sz[1] / 100 : null };
      });
      return { name, ph, x: off ? +off[1] : null, y: off ? +off[2] : null, w: ext ? +ext[1] : null, h: ext ? +ext[2] : null, autofit: /normAutofit/.test(sp), paras };
    });
    const titleBox = boxes.find((b) => /title/i.test(b.ph) || /^title/i.test(b.name)) ?? boxes[0];
    const title = titleBox ? titleBox.paras.map((p) => p.text).join(' ').trim() : '';
    const notesRel = await zip.file(file.replace('slides/', 'slides/_rels/') + '.rels')?.async('string');
    const notesTarget = notesRel?.match(/Target="([^"]*notesSlide[^"]*)"/)?.[1];
    const notes = notesTarget ? textsIn((await zip.file(path.posix.join('ppt/slides', notesTarget))?.async('string')) ?? '', 'a:t').join(' ') : '';
    const text = boxes.flatMap((b) => b.paras.map((p) => p.text)).filter(Boolean).join('\n');
    parts.push({ label: `slide ${i + 1}`, title, text, boxes, notes, slideW, slideH });
  }
  const core = await zip.file('docProps/core.xml')?.async('string');
  return { format: 'pptx', title: core ? textsIn(core, 'dc:title')[0] || '' : '', parts };
}

async function extractDocx(buf) {
  const JSZip = need('jszip');
  const zip = await JSZip.loadAsync(buf);
  const doc = await zip.file('word/document.xml')?.async('string');
  if (!doc) throw new Error('This is not a Word file Word could open: word/document.xml is missing.');
  const body = doc.replace(/^[\s\S]*?<w:body>/, '').replace(/<w:sectPr[\s\S]*$/, '');
  const blocks = [];
  // Top-level paragraphs and tables in order.
  const re = /<w:tbl>([\s\S]*?)<\/w:tbl>|<w:p\b[^>]*?(?:\/>|>([\s\S]*?)<\/w:p>)/g;
  let m;
  while ((m = re.exec(body))) {
    if (m[1] !== undefined) {
      const rows = [...m[1].matchAll(/<w:tr\b[^>]*>([\s\S]*?)<\/w:tr>/g)].map((r) => [...r[1].matchAll(/<w:tc\b[^>]*>([\s\S]*?)<\/w:tc>/g)].map((c) => textsIn(c[1], 'w:t').join('').trim()));
      blocks.push({ kind: 'table', rows });
    } else {
      const p = m[2] ?? '';
      const style = p.match(/<w:pStyle w:val="([^"]+)"/)?.[1] ?? '';
      const text = textsIn(p, 'w:t').join('').trim();
      const level = /^(Heading|heading)\s?(\d)$/.test(style) ? +style.slice(-1) : /^Title$/i.test(style) ? 0 : null;
      blocks.push({ kind: level !== null ? 'heading' : 'p', level, style, text });
    }
  }
  // Sections run from one heading to the next.
  const parts = [];
  let cur = { label: 'opening', title: '', level: -1, lines: [], tables: [] };
  for (const b of blocks) {
    if (b.kind === 'heading') {
      parts.push(cur);
      cur = { label: `section "${b.text.slice(0, 60)}"`, title: b.text, level: b.level, lines: [], tables: [] };
    } else if (b.kind === 'table') { cur.tables.push(b.rows); cur.lines.push(...b.rows.map((r) => r.join(' | '))); }
    else if (b.text) cur.lines.push(b.text);
  }
  parts.push(cur);
  const out = parts.filter((p, i) => i > 0 || p.lines.length).map((p) => ({ label: p.label, title: p.title, level: p.level, text: p.lines.join('\n'), tables: p.tables }));
  const core = await zip.file('docProps/core.xml')?.async('string');
  return { format: 'docx', title: (core && textsIn(core, 'dc:title')[0]) || out.find((p) => p.title)?.title || '', parts: out };
}

function extractXlsx(buf) {
  const XLSX = need('xlsx');
  const book = XLSX.read(buf, { type: 'buffer', cellFormula: true, cellNF: true, cellText: true });
  const parts = book.SheetNames.map((name) => {
    const ws = book.Sheets[name];
    const rows = ws['!ref'] ? XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '', blankrows: false }) : [];
    const rawRows = ws['!ref'] ? XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '', blankrows: true }) : []; // blank rows kept so cell addresses stay true
    return { label: `sheet "${name}"`, title: name, text: rows.map((r) => r.join(' | ')).join('\n'), tables: [rows], rawRows, ref: ws['!ref'] || null };
  });
  return { format: 'xlsx', title: book.Props?.Title || '', parts, book };
}

function firstLine(t) { return (String(t).split('\n').find((l) => l.trim()) || '').trim().slice(0, 120); }

async function extract(file) {
  const buf = fs.readFileSync(file);
  const ext = path.extname(file).toLowerCase().slice(1);
  const magic = buf.slice(0, 4).toString('latin1');
  if (ext === 'pdf') { if (!magic.startsWith('%PDF')) throw new Error('The file is called .pdf but is not a PDF.'); return extractPdf(buf); }
  if (['pptx', 'docx', 'xlsx'].includes(ext) && magic !== 'PK\u0003\u0004') throw new Error(`The file is called .${ext} but is not an Office file (it is not a zip).`);
  if (ext === 'pptx') return extractPptx(buf);
  if (ext === 'docx') return extractDocx(buf);
  if (ext === 'xlsx') return extractXlsx(buf);
  if (ext === 'csv' || ext === 'txt') { const t = buf.toString('utf8'); return { format: ext, title: firstLine(t), parts: [{ label: 'text', title: '', text: t }] }; }
  return null;
}

module.exports = { extract };
