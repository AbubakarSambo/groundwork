// Every number a reader would see: naira amounts, percentages, day counts, dates and plain figures.
// Each carries where it sits and the line it sits in, so every claim the checker makes can be quoted back.

const MONTHS = 'Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?';
const NUM = '\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?';
const SCALE = { k: 1e3, thousand: 1e3, m: 1e6, mn: 1e6, million: 1e6, bn: 1e9, b: 1e9, billion: 1e9 };

const toNumber = (s) => Number(String(s).replace(/,/g, ''));

function numbersIn(text, where) {
  const out = [];
  const taken = []; // character spans already claimed by a more specific match
  const free = (a, b) => !taken.some(([x, y]) => a < y && b > x);
  const take = (re, make) => {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(text))) {
      const a = m.index, b = m.index + m[0].length;
      if (!free(a, b)) continue;
      const n = make(m);
      if (!n) continue;
      taken.push([a, b]);
      out.push({ ...n, raw: m[0].trim(), where, context: lineAround(text, a, b) });
    }
  };

  // Dates first, so "30 Nov 2026" is not read as the number 30 and the number 2026.
  take(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTHS})\\.?(?:,?\\s+(\\d{4}))?\\b`, 'gi'), (m) => ({ unit: 'date', value: `${m[1]} ${m[2].slice(0, 3)}${m[3] ? ' ' + m[3] : ''}` }));
  take(new RegExp(`\\b(${MONTHS})\\.?\\s+(\\d{1,2})(?:,?\\s+(\\d{4}))?\\b`, 'gi'), (m) => ({ unit: 'date', value: `${m[2]} ${m[1].slice(0, 3)}${m[3] ? ' ' + m[3] : ''}` }));
  take(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (m) => ({ unit: 'date', value: m[0] }));
  take(/\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g, (m) => ({ unit: 'date', value: m[0] }));

  // Naira, with an optional sign or brackets and an optional scale (₦105m, NGN 3.75 million).
  take(new RegExp(`([+\\-−(]?)\\s?(?:₦|NGN\\s?|\\bN(?=\\d))\\s?(${NUM})(?:\\s?(k|thousand|mn|million|bn|billion|m|b)\\b)?\\)?`, 'gi'), (m) => {
    const scale = m[3] ? SCALE[m[3].toLowerCase()] : 1;
    const sign = m[1] === '-' || m[1] === '−' || m[1] === '(' ? -1 : 1;
    return { unit: 'NGN', value: sign * toNumber(m[2]) * scale, scaled: scale !== 1 };
  });
  // "105 million naira", "₦" left off.
  take(new RegExp(`\\b(${NUM})\\s?(million|billion|m|bn)\\s+naira\\b`, 'gi'), (m) => ({ unit: 'NGN', value: toNumber(m[1]) * SCALE[m[2].toLowerCase()], scaled: true }));

  take(new RegExp(`\\b(${NUM})\\s?(?:%|per\\s?cent\\b)`, 'gi'), (m) => ({ unit: 'pct', value: toNumber(m[1]) }));
  take(new RegExp(`\\b(${NUM})\\s?(?:working\\s|calendar\\s)?days?\\b`, 'gi'), (m) => ({ unit: 'days', value: toNumber(m[1]) }));
  take(/\b(\d+)\s+(?:of|out of)\s+(\d+)\b/gi, (m) => ({ unit: 'ratio', value: `${m[1]}/${m[2]}` }));
  // Plain figures with a thousands separator, signed or bracketed (a reconciliation line "+185,000").
  take(/([+\-−(]?)\b(\d{1,3}(?:,\d{3})+(?:\.\d+)?)\b\)?/g, (m) => ({ unit: 'number', value: (m[1] === '-' || m[1] === '−' || m[1] === '(' ? -1 : 1) * toNumber(m[2]) }));
  take(/(?<![\w.,/-])(\d+\.\d+)(?![\w.,/-])/g, (m) => ({ unit: 'number', value: toNumber(m[1]) }));
  return out;
}

function lineAround(text, a, b) {
  const s = text.lastIndexOf('\n', a) + 1;
  let e = text.indexOf('\n', b);
  if (e < 0) e = text.length;
  const line = text.slice(s, e).trim();
  return line.length > 240 ? `${line.slice(Math.max(0, a - s - 110), a - s + 130).trim()}…` : line;
}

/** Does a found number stand for this fact's value? Shorthand like ₦105m may round to 1%. */
function matches(n, fact) {
  if (typeof n.value !== 'number') return false;
  const want = Number(fact.value);
  const v = fact.signed ? n.value : Math.abs(n.value);
  const w = fact.signed ? want : Math.abs(want);
  const tol = fact.tolerance ?? (fact.unit === 'NGN' ? 0.005 : 0.05);
  if (Math.abs(v - w) <= tol) return true;
  if (n.scaled && w !== 0 && Math.abs(v - w) / Math.abs(w) <= 0.01) return true;
  return false;
}

/** Which found numbers can be compared with a fact of this unit. */
function sameKind(n, fact) {
  if (fact.unit === 'NGN') return n.unit === 'NGN' || (n.unit === 'number' && Math.abs(n.value) >= 100) || (n.unit === 'cell' && Math.abs(n.value) >= 100);
  if (fact.unit === 'pct') return n.unit === 'pct' || (n.unit === 'cell' && /%|percent|share|rate/i.test(n.context));
  if (fact.unit === 'days') return n.unit === 'days' || ((n.unit === 'number' || n.unit === 'cell') && /\bdays?\b/i.test(n.context));
  if (fact.unit === 'count') return n.unit === 'number' || n.unit === 'cell';
  return false;
}

module.exports = { numbersIn, matches, sameKind, toNumber };
