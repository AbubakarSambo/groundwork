// Formula health for a workbook read by SheetJS with cellFormula on.
// For every formula: the cell, the formula, the value Excel saved, whether each reference points at a sheet and
// cell that exist and hold something, and (for simple arithmetic and SUM-like functions) whether the saved value
// agrees with the cells it reads. Also numbers typed as text, which SUM silently leaves out.

const need = require('./need');
const XLSX = need('xlsx');

const REF_RE = /(?:(?:'((?:[^']|'')+)'|([A-Za-z_][\w.]*))!)?(\$?[A-Z]{1,3}\$?\d+)(?::(\$?[A-Z]{1,3}\$?\d+))?/g;
const clean = (a) => a.replace(/\$/g, '');

function refsOf(formula, here) {
  const refs = [];
  // Strip string literals so text inside quotes is not read as a reference.
  const f = formula.replace(/"(?:[^"]|"")*"/g, '""');
  let m;
  REF_RE.lastIndex = 0;
  while ((m = REF_RE.exec(f))) {
    const before = f[m.index - 1];
    if (before && /[A-Za-z0-9_]/.test(before)) continue; // part of a name, not a reference
    const after = f.slice(m.index + m[0].length).trimStart()[0];
    if (after === '(') continue; // a function such as LOG10(
    const sheet = m[1] ? m[1].replace(/''/g, "'") : m[2] || here;
    refs.push({ text: m[0], sheet, from: clean(m[3]), to: m[4] ? clean(m[4]) : null });
  }
  return refs;
}

function cellsOf(ref) {
  if (!ref.to) return [ref.from];
  const r = XLSX.utils.decode_range(`${ref.from}:${ref.to}`);
  const out = [];
  if ((r.e.r - r.s.r + 1) * (r.e.c - r.s.c + 1) > 20000) return null; // whole-column ranges are not walked
  for (let R = r.s.r; R <= r.e.r; R++) for (let C = r.s.c; C <= r.e.c; C++) out.push(XLSX.utils.encode_cell({ r: R, c: C }));
  return out;
}

/* A small evaluator: numbers, references, ranges, + - * / ^, brackets, and SUM AVERAGE MIN MAX COUNT ABS ROUND.
   Anything else returns undefined, and the formula is reported as "not recomputed" rather than guessed. */
function evaluate(formula, book, here) {
  const src = formula.replace(/^=/, '');
  const toks = [];
  const re = /\s*(?:((?:'(?:[^']|'')+'|[A-Za-z_][\w.]*)!\$?[A-Z]{1,3}\$?\d+(?::\$?[A-Z]{1,3}\$?\d+)?)|(\$?[A-Z]{1,3}\$?\d+(?::\$?[A-Z]{1,3}\$?\d+)?)|(\d+(?:\.\d+)?(?:E[+-]?\d+)?)|([A-Z][A-Z0-9.]*)\(|([-+*/^(),]))/gy;
  let m;
  let at = 0;
  while (at < src.length) {
    re.lastIndex = at;
    m = re.exec(src);
    if (!m) return undefined;
    at = re.lastIndex;
    if (m[1] || m[2]) toks.push({ t: 'ref', v: m[1] || m[2] });
    else if (m[3]) toks.push({ t: 'num', v: Number(m[3]) });
    else if (m[4]) toks.push({ t: 'fn', v: m[4].toUpperCase() });
    else toks.push({ t: 'op', v: m[5] });
    if (src.slice(at).trim() === '') break;
  }
  let i = 0;
  const peek = () => toks[i];
  const valuesOf = (refText) => {
    const [r] = refsOf(refText, here);
    if (!r) return undefined;
    const ws = book.Sheets[r.sheet];
    if (!ws) return undefined;
    const cells = cellsOf(r);
    if (!cells) return undefined;
    return cells.map((a) => ws[a]);
  };
  const FN = {
    SUM: (xs) => xs.reduce((s, x) => s + x, 0),
    AVERAGE: (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : undefined),
    MIN: (xs) => Math.min(...xs),
    MAX: (xs) => Math.max(...xs),
    COUNT: (xs) => xs.length,
  };
  function primary() {
    const t = toks[i++];
    if (!t) throw 0;
    if (t.t === 'num') return t.v;
    if (t.t === 'op' && t.v === '-') return -factor();
    if (t.t === 'op' && t.v === '+') return factor();
    if (t.t === 'op' && t.v === '(') { const v = expr(); if (toks[i++]?.v !== ')') throw 0; return v; }
    if (t.t === 'ref') {
      const cells = valuesOf(t.v);
      if (!cells || cells.length !== 1) throw 0;
      const c = cells[0];
      if (!c || c.v === undefined || c.v === '') return 0;
      if (typeof c.v !== 'number') throw 0;
      return c.v;
    }
    if (t.t === 'fn') {
      const args = [];
      if (peek()?.v !== ')') {
        for (;;) {
          const a = peek();
          if (a && a.t === 'ref' && (toks[i + 1]?.v === ',' || toks[i + 1]?.v === ')')) {
            i++;
            const cells = valuesOf(a.v);
            if (!cells) throw 0;
            for (const c of cells) if (c && typeof c.v === 'number') args.push(c.v); // text and blanks are skipped, as in Excel
          } else args.push(expr());
          if (peek()?.v === ',') { i++; continue; }
          break;
        }
      }
      if (toks[i++]?.v !== ')') throw 0;
      if (t.v === 'ABS') return Math.abs(args[0]);
      if (t.v === 'ROUND') { const p = 10 ** (args[1] || 0); return Math.round(args[0] * p) / p; }
      if (!FN[t.v]) throw 0;
      return FN[t.v](args);
    }
    throw 0;
  }
  function factor() { let v = primary(); while (peek()?.v === '^') { i++; v = v ** primary(); } return v; }
  function term() { let v = factor(); while (peek() && (peek().v === '*' || peek().v === '/')) { const op = toks[i++].v; const r = factor(); v = op === '*' ? v * r : v / r; } return v; }
  function expr() { let v = term(); while (peek() && (peek().v === '+' || peek().v === '-')) { const op = toks[i++].v; const r = term(); v = op === '+' ? v + r : v - r; } return v; }
  try {
    const v = expr();
    if (i !== toks.length || !Number.isFinite(v)) return undefined;
    return v;
  } catch (_) {
    return undefined;
  }
}

const looksNumeric = (s) => typeof s === 'string' && /^\s*[₦N]?\s*-?\d{1,3}(,\d{3})*(\.\d+)?\s*$|^\s*-?\d+(\.\d+)?\s*$/.test(s);

function workbookHealth(book) {
  const formulas = [];
  const textNumbers = [];
  for (const name of book.SheetNames) {
    const ws = book.Sheets[name];
    if (!ws['!ref']) continue;
    const range = XLSX.utils.decode_range(ws['!ref']);
    // Numbers typed as text, in a column that is otherwise numbers.
    for (let C = range.s.c; C <= range.e.c; C++) {
      let nums = 0, cells = 0;
      const texty = [];
      for (let R = range.s.r + 1; R <= range.e.r; R++) {
        const a = XLSX.utils.encode_cell({ r: R, c: C });
        const c = ws[a];
        if (!c || c.v === undefined || c.v === '') continue;
        cells++;
        if (c.t === 'n') nums++;
        else if (c.t === 's' && looksNumeric(c.v)) texty.push({ sheet: name, cell: a, text: c.v });
      }
      if (texty.length && nums >= 2 && nums >= (cells - texty.length) * 0.6) textNumbers.push(...texty);
    }
    for (const a of Object.keys(ws)) {
      if (a[0] === '!') continue;
      const c = ws[a];
      if (!c.f) continue;
      const f = { sheet: name, cell: a, formula: `=${c.f}`, cached: c.v === undefined ? null : c.v, cachedType: c.t, refs: [], issues: [] };
      if (c.t === 'e' || /^#/.test(String(c.w ?? ''))) f.issues.push(`Excel saved an error here (${c.w ?? c.v}).`);
      if (/#REF!/i.test(c.f)) f.issues.push('The formula has a broken reference (#REF!).');
      if (c.v === undefined) f.issues.push('No saved value: the figure only appears after the file is recalculated, and some viewers (phones, previews) show it blank.');
      for (const r of refsOf(c.f, name)) {
        const target = book.Sheets[r.sheet];
        const rec = { ref: r.text, sheet: r.sheet, exists: !!target, emptyCells: 0, cells: 0, outside: false };
        if (!target) { f.issues.push(`It points at a sheet called "${r.sheet}" that does not exist.`); f.refs.push(rec); continue; }
        const cells = cellsOf(r);
        if (cells) {
          const tr = target['!ref'] ? XLSX.utils.decode_range(target['!ref']) : null;
          for (const cc of cells) {
            rec.cells++;
            const d = XLSX.utils.decode_cell(cc);
            if (!tr || d.r > tr.e.r || d.c > tr.e.c) rec.outside = true;
            const v = target[cc];
            if (!v || v.v === undefined || v.v === '') rec.emptyCells++;
            else if (v.t === 's' && looksNumeric(v.v) && /SUM|AVERAGE|COUNT|MIN|MAX/i.test(c.f)) f.issues.push(`${r.sheet}!${cc} holds the number "${v.v}" as text, so ${c.f.match(/SUM|AVERAGE|COUNT|MIN|MAX/i)[0].toUpperCase()} leaves it out.`);
          }
          // A blank cell inside arithmetic counts as nought and is normal (a running balance); a blank range, or a formula that only reads blanks, is not.
          if (r.to && rec.cells && rec.emptyCells === rec.cells) f.issues.push(`${r.text} is empty, so the formula reads nothing there.`);
          else if (rec.outside && !r.to) f.issues.push(`${r.text} is outside the filled part of "${r.sheet}".`);
        }
        f.refs.push(rec);
      }
      const singles = f.refs.filter((r) => r.exists && r.cells === 1);
      if (singles.length && singles.every((r) => r.emptyCells === 1) && f.refs.every((r) => r.cells === 1)) f.issues.push(`Every cell it reads (${singles.map((r) => r.ref).join(', ')}) is empty.`);
      const again = evaluate(c.f, book, name);
      if (again === undefined) f.recomputed = null;
      else {
        f.recomputed = Math.round(again * 100) / 100;
        if (typeof c.v === 'number' && Math.abs(again - c.v) > 0.005 + Math.abs(c.v) * 1e-9) f.issues.push(`The saved value is ${fmt(c.v)}, but the cells it reads add up to ${fmt(again)}.`);
      }
      formulas.push(f);
    }
  }
  return {
    count: formulas.length,
    crossSheet: formulas.filter((f) => f.refs.some((r) => r.sheet !== f.sheet)).length,
    withIssues: formulas.filter((f) => f.issues.length).length,
    recomputed: formulas.filter((f) => f.recomputed !== null && f.recomputed !== undefined).length,
    formulas,
    textNumbers,
  };
}

const fmt = (n) => (typeof n === 'number' ? n.toLocaleString('en-GB', { maximumFractionDigits: 2 }) : String(n));

module.exports = { workbookHealth, refsOf, evaluate };
