// Judge one extracted file against a facts file. Nothing here knows which organisation it is: every figure,
// name and pattern comes from the facts file, so a second organisation only needs its own facts file.

const { numbersIn, matches, sameKind } = require('./numbers');
const { workbookHealth } = require('./formulas');
const need = require('./need');

const DEFAULT_INTERNAL = [
  { pattern: '\\bParticipant [A-Z]\\b', why: 'an anonymised placeholder instead of a person\'s name' },
  { pattern: '\\bgrounds?\\b', why: 'the product\'s internal word for a team space' },
  { pattern: '\\bsessions?\\b', why: 'the product\'s internal word for a check-in' },
  { pattern: '\\blanes?\\b', why: 'the product\'s internal word for a routing path' },
  { pattern: '\\b(?:claimId|promptVersionId|orgId|userId|msg:[\\w-]+|ref:[\\w-]+)\\b', why: 'an internal identifier' },
  { pattern: '\\bundefined\\b|\\bNaN\\b|\\[object Object\\]|\\{\\{[^}]*\\}\\}|\\bnull\\b', why: 'a placeholder or programming value leaking into the text' },
];
const MACHINE_FILE = /\b(?:image|document|audio|video|voice|sticker)-wamid[\w.=%-]*(?:\.\w{2,4})?|\bwamid\.[A-Za-z0-9=_-]{8,}|\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b|\b[\w-]*[0-9a-f]{16,}[\w-]*\.(?:jpe?g|png|pdf|ogg|opus|webp|xlsx|docx|csv)\b/gi;
const PLAIN_FILE = /\b[\w][\w() .,&'-]{0,80}?\.(?:jpe?g|png|webp|gif|pdf|xlsx|xls|docx|doc|pptx|csv|ogg|opus|mp3|m4a)\b/gi;

const rx = (s, flags = 'i') => new RegExp(s, flags);
const anyOf = (pats, text) => (pats || []).some((p) => rx(p).test(text));
const allOf = (pats, text) => (pats || []).every((p) => rx(p).test(text));
const quote = (s, n = 200) => { const t = String(s).replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n)}…` : t; };

function sentencesOf(part, format) {
  const out = [];
  let lines = String(part.text || '').split('\n');
  // A PDF breaks lines where the page ends, not where the sentence ends: join a full-width line to the next (a short line is a heading).
  if (format === 'pdf') {
    const joined = [];
    for (const l of lines) {
      const prev = joined[joined.length - 1];
      if (prev !== undefined && l.trim() && !/\s\|\s/.test(l) && !/\s\|\s/.test(prev) && prev.trim() && !/[.!?:]["”)]?$/.test(prev.trim()) && prev.trim().length > 60) joined[joined.length - 1] = `${prev.trim()} ${l.trim()}`;
      else joined.push(l);
    }
    lines = joined;
  }
  for (const line of lines) {
    const l = line.trim();
    if (!l) continue;
    // A table row stays one unit, so a row's columns are read together.
    if (/\s\|\s/.test(l)) { out.push(l); continue; }
    for (const s of l.split(/(?<=[.!?])\s+(?=[A-Z₦"“(])/)) if (s.trim()) out.push(s.trim());
  }
  return out;
}

function chooseKind(facts, fileName, ex, override) {
  const kinds = facts.document_kinds || [];
  if (override) return kinds.find((k) => k.id === override) || { id: override, label: override };
  const head = `${ex.title}\n${(ex.parts[0]?.text || '').slice(0, 800)}`;
  let best = null, bestScore = 0;
  for (const k of kinds) {
    let s = 0;
    // Once per kind, so a kind with many loose words does not outscore a specific one; ties go to the earlier kind.
    if ((k.detect || []).some((p) => rx(p).test(fileName))) s += 2;
    if ((k.detect || []).some((p) => rx(p).test(head))) s += 1;
    if (k.formats && !k.formats.includes(ex.format)) s = Math.min(s, 1);
    if (s > bestScore) { best = k; bestScore = s; }
  }
  return best || { id: 'unknown', label: 'Not recognised from its name or title' };
}

function allNumbers(ex) {
  const nums = [];
  for (const p of ex.parts) {
    if (ex.format === 'xlsx') {
      const rows = p.rawRows || [];
      const head = rows[0] || [];
      const XLSX = need('xlsx');
      rows.forEach((r, ri) => {
        const rowText = r.join(' | ');
        r.forEach((v, ci) => {
          const where = `${p.title}!${XLSX.utils.encode_cell({ r: ri, c: ci })}`;
          if (typeof v === 'number') nums.push({ unit: 'cell', value: v, raw: String(v), where, context: `${head[ci] ?? ''}: ${rowText}` });
          else if (typeof v === 'string' && v) nums.push(...numbersIn(v, where).map((n) => ({ ...n, context: `${head[ci] ?? ''}: ${rowText}` })));
        });
      });
    } else nums.push(...numbersIn(p.text || '', p.label));
    if (p.notes) nums.push(...numbersIn(p.notes, `${p.label} notes`));
  }
  return nums;
}

function judgeFigures(facts, kind, nums, sentences) {
  const required = new Set(kind.required_figures || []);
  const results = [];
  for (const f of facts.figures || []) {
    const r = { id: f.id, label: f.label, expected: f.display || String(f.value), required: required.has(f.id), status: 'absent', where: [], quote: null, wrong: [] };
    if (f.patterns) {
      const hit = sentences.find((s) => anyOf(f.patterns, s.text));
      if (hit) { r.status = 'found'; r.where.push(hit.where); r.quote = quote(hit.text); }
    } else {
      const hits = nums.filter((n) => sameKind(n, f) && matches(n, f));
      if (hits.length) { r.status = 'found'; r.where = [...new Set(hits.map((h) => h.where))].slice(0, 5); r.quote = quote(hits[0].context); }
      // A different number of the same kind beside this figure's words: probably the wrong figure.
      if (f.near) {
        for (const s of sentences) {
          if (!anyOf(f.near, s.text) || (f.unless && anyOf(f.unless, s.text))) continue;
          const here = numbersIn(s.text, s.where).filter((n) => n.unit !== 'date' && sameKind(n, f));
          if (here.length && !here.some((n) => matches(n, f))) {
            // Only the number closest to the figure's words counts, so a line listing several figures is not misread.
            const m = s.text.search(rx(f.near.join('|')));
            const closest = here.reduce((a, b) => (Math.abs(s.text.indexOf(b.raw) - m) < Math.abs(s.text.indexOf(a.raw) - m) ? b : a));
            r.wrong.push({ where: s.where, said: closest.raw, quote: quote(s.text) });
          }
        }
      }
    }
    if (r.wrong.length && r.status !== 'found') r.status = 'wrong';
    else if (r.wrong.length) r.status = 'found, and also a different figure elsewhere';
    else if (r.status === 'absent' && r.required) r.status = 'missing';
    results.push(r);
  }
  return results;
}

function judgeMentions(facts, kind, sentences) {
  const req = kind.required_mentions || [];
  return (facts.mentions || []).filter((m) => req.includes(m.id)).map((m) => {
    const hit = sentences.find((s) => anyOf(m.patterns, s.text));
    return { id: m.id, label: m.label, status: hit ? 'found' : 'missing', where: hit?.where ?? null, quote: hit ? quote(hit.text) : null };
  });
}

function judgePrivacy(facts, kind, reader, sentences) {
  const hits = [];
  for (const r of facts.restricted || []) {
    const allowed = (r.allowed_readers || []).some((a) => reader && rx(`\\b${a}\\b`).test(reader));
    for (const s of sentences) {
      if (!anyOf(r.patterns, s.text)) continue;
      let severity;
      if (!allowed) severity = 'breach';
      else if (kind.audience === 'wider') severity = `breach if shared as intended (this file is meant for ${kind.audience_label || 'a wider audience'})`;
      else severity = 'allowed for this reader';
      hits.push({ id: r.id, label: r.label, severity, where: s.where, quote: quote(s.text) });
    }
  }
  return hits;
}

function judgeRules(list, sentences, kind) {
  const out = [];
  for (const r of list || []) {
    if (r.kinds && !r.kinds.includes(kind.id)) continue;
    for (const s of sentences) {
      if (!allOf(r.all, s.text)) continue;
      if (r.flag_words && !anyOf([r.flag_words], s.text)) continue;
      if (r.unless && anyOf(r.unless, s.text)) continue;
      out.push({ id: r.id, label: r.label, why: r.why, where: s.where, quote: quote(s.text) });
    }
  }
  return out;
}

function readability(ex, facts) {
  const notes = [];
  const add = (level, where, what, q) => notes.push({ level, where, what, quote: q ? quote(q, 160) : null });
  const internal = [...DEFAULT_INTERNAL, ...(facts.internal_words || [])].filter((w) => !(facts.internal_words_off || []).includes(w.pattern));
  let emDashes = 0, files = 0;
  for (const p of ex.parts) {
    const text = `${p.title && !String(p.text).startsWith(p.title) ? p.title + '\n' : ''}${p.text || ''}${p.notes ? '\n' + p.notes : ''}`;
    const dashes = (text.match(/—/g) || []).length;
    if (dashes) { emDashes += dashes; add('warn', p.label, `${dashes} em dash${dashes > 1 ? 'es' : ''}`, text.slice(Math.max(0, text.indexOf('—') - 60), text.indexOf('—') + 60)); }
    for (const w of internal) {
      for (const m of text.matchAll(rx(w.pattern, 'gi'))) { add('warn', p.label, `internal word "${m[0]}" (${w.why})`, text.slice(Math.max(0, m.index - 70), m.index + 70)); break; }
    }
    for (const m of text.matchAll(MACHINE_FILE)) add('error', p.label, `raw machine file name "${quote(m[0], 60)}"`, text.slice(Math.max(0, m.index - 60), m.index + 80));
    const plain = [...text.matchAll(PLAIN_FILE)].filter((m) => !MACHINE_FILE.test(m[0]));
    MACHINE_FILE.lastIndex = 0;
    files += plain.length;
  }
  if (files) add('note', 'whole file', `${files} file name${files > 1 ? 's' : ''} quoted as sources (fine as a source list; poor if used as the name of a thing in the body)`);

  if (ex.format === 'pptx') {
    for (const p of ex.parts) {
      if (p.missing) { add('error', p.label, 'the slide is listed but its file is missing'); continue; }
      const body = p.text.replace(p.title, '').trim();
      if (!body) add('warn', p.label, `the slide has a title ("${quote(p.title, 60)}") and nothing under it`);
      const lines = p.text.split('\n').filter(Boolean);
      if (lines.length > 8) add('warn', p.label, `${lines.length} lines of text on one slide`);
      for (const l of lines) if (l.length > 110) { add('warn', p.label, `a ${l.length}-character line, too long to read on a slide`, l); break; }
      for (const b of p.boxes) {
        if (b.w && b.h && b.paras.length) {
          let need = 0;
          for (const para of b.paras) {
            const size = para.size || 18;
            const perLine = Math.max(1, Math.floor(b.w / (size * 12700 * 0.5)));
            need += Math.max(1, Math.ceil(para.text.length / perLine)) * size * 12700 * 1.2;
          }
          if (need > b.h * 1.05) add('error', p.label, `the text in "${b.name || 'a box'}" needs about ${Math.round((need / b.h) * 100)}% of the box's height, so it runs off the box${b.autofit ? ' (the box asks PowerPoint to shrink text, which PowerPoint only does once the slide is edited; previews, phones and Keynote show it overflowing)' : ''}`);
          if (b.x !== null && (b.x + b.w > p.slideW * 1.01 || b.y + b.h > p.slideH * 1.01)) add('error', p.label, `"${b.name || 'a box'}" sits partly off the slide`);
        }
      }
    }
  }
  if (ex.format === 'docx') {
    ex.parts.forEach((p, i) => {
      const next = ex.parts[i + 1];
      if (p.title && !p.text.trim() && !(next && next.level > p.level)) add('warn', p.label, 'the section has a heading and nothing under it');
      for (const para of p.text.split('\n')) { const w = para.split(/\s+/).length; if (w > 130) { add('note', p.label, `a ${w}-word paragraph`, para); break; } }
    });
  }
  if (ex.format === 'pdf') {
    for (const p of ex.parts) if ((p.text || '').replace(/\s/g, '').length < 20) add('warn', p.label, 'the page is blank or nearly blank');
    const piped = ex.parts.reduce((n, p) => n + (p.tables?.length || 0), 0);
    if (piped) add('warn', 'whole file', `${piped} table${piped > 1 ? 's are' : ' is'} printed as lines of text with "|" between columns, not as a real table`);
  }
  if (ex.format === 'xlsx') {
    for (const p of ex.parts) {
      const rows = (p.rawRows || []).filter((r) => r.some((v) => v !== ''));
      if (!rows.length) add('warn', p.label, 'the sheet is empty');
      else if (rows.length === 1) add('warn', p.label, 'the sheet has a header row and no data');
    }
  }
  const unverified = ex.parts.reduce((n, p) => n + ((p.text || '').match(rx(facts.unverified_marker || 'treat it as unverified|\\bunverified\\b', 'gi')) || []).length, 0);
  if (unverified) add('note', 'whole file', `${unverified} line${unverified > 1 ? 's' : ''} marked unverified`);
  return { notes, emDashes };
}

function judge(facts, fileName, ex, opts = {}) {
  const kind = chooseKind(facts, fileName, ex, opts.kind);
  const reader = opts.reader || facts.reader_default || '';
  const sentences = ex.parts.flatMap((p) => [...sentencesOf(p, ex.format), ...(p.notes ? sentencesOf({ text: p.notes }) : [])].map((text) => ({ text, where: p.label })));
  if (ex.format === 'pptx' || ex.format === 'docx') for (const p of ex.parts) if (p.title && !String(p.text).includes(p.title)) sentences.push({ text: p.title, where: p.label });
  const nums = allNumbers(ex);
  const out = {
    kind: { id: kind.id, label: kind.label, audience: kind.audience || 'lead' },
    reader,
    parts: ex.parts.map((p) => ({ label: p.label, title: p.title || '', chars: (p.text || '').length, tables: (p.tables || []).filter((t) => t && t.length).length })),
    numbers: nums.map((n) => ({ unit: n.unit, value: n.value, raw: n.raw, where: n.where })),
    figures: judgeFigures(facts, kind, nums, sentences),
    mentions: judgeMentions(facts, kind, sentences),
    privacy: judgePrivacy(facts, kind, reader, sentences),
    superseded: judgeRules(facts.superseded, sentences, kind),
    decoys: judgeRules(facts.not_exceptions, sentences, kind),
    suspect: judgeRules(facts.suspect_lines, sentences, kind),
    readability: readability(ex, facts),
  };
  if (ex.format === 'xlsx') {
    out.formulas = workbookHealth(ex.book);
    if (!out.formulas.count) out.readability.notes.push({ level: kind.needs_formulas ? 'error' : 'note', where: 'whole file', what: 'the workbook has no formulas: every figure is typed in, so nothing traces back to its source lines' });
    for (const t of out.formulas.textNumbers) out.readability.notes.push({ level: 'warn', where: `${t.sheet}!${t.cell}`, what: `the number "${t.text}" is stored as text in a column of numbers, so sums leave it out` });
  }
  if (ex.format === 'pptx') out.slides = ex.parts.map((p) => p.title);
  return out;
}

module.exports = { judge };
