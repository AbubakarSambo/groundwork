/**
 * THE PARTS EVERY EMAIL IS BUILT FROM (Hafsah's email design, 30 December 2026).
 *
 * The look of an email is decided here and nowhere else: the headline, the pictures, the pale block, the lists, the rows, the button, and
 * the page they sit on. A sender writes its words into these parts and holds no sizes or colours of its own; the top (whose email it is) and
 * the foot (who sent it, and the way to stop it) are put on once, at the door (`thePage`, from deliverNow).
 *
 * The sizes, colours, spacing and font list are the design's own. Mail programs strip style sheets, so everything is inline and laid out in
 * tables. A picture is table cells with background colours, never an image, so it shows where images are blocked; what a picture shows is also
 * said in words beside it, and the cells that only draw (a tick, somebody's initials) are hidden from a screen reader and from the text part.
 * A picture is only ever drawn from numbers the record holds: each part that draws one gives nothing when it has none.
 *
 * Each part takes plain words and escapes them. Where a phrase is in bold, the sender passes `rich` text made with `b` and `t`.
 */
export const MAIL_FONT = "'DM Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

const INK = '#1A1916';
const TEXT = '#4E4236';
const SOFT = '#6B5A48';
const SMALL = '#7D6A55';
const NAVY = '#0C447C';
const RULE = '#EDE5D6';

const T = 'cellpadding="0" cellspacing="0" border="0" role="presentation"';
const GAP = (px: number) => `<div style="height:${px}px;font-size:0;line-height:0">&nbsp;</div>`;

/** Words already escaped, with bold in them. Made only by `t` and `b`, so a sender cannot pass raw words by mistake. */
export interface Rich { html: string }
type Words = string | Rich;
/** An email as its writer hands it over: its subject, and its body made of the parts below. */
export interface AWrittenEmail { subject: string; html: string }

export function esc(s: string): string {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
const html = (w: Words): string => (typeof w === 'string' ? esc(w) : w.html).replace(/\r?\n/g, '<br>');

/** A phrase in bold: t`Your ${b('Team')} plan has ended.` */
export const b = (s: string, colour?: string): Rich => ({ html: `<b${colour ? ` style="color:${colour}"` : ''}>${esc(s)}</b>` });
/** A link in the middle of a sentence. */
export const A_NEW_LINE: Rich = { html: '<br>' };
export const linked = (url: string, words: string): Rich => ({ html: `<a href="${esc(url)}" style="color:${NAVY}">${esc(words)}</a>` });
/** Words with bold phrases in them. Everything else put into it is escaped. */
export function t(strings: TemplateStringsArray, ...values: (Words | number)[]): Rich {
  return { html: strings.reduce((out, s, i) => out + esc(s) + (i < values.length ? (typeof values[i] === 'object' ? (values[i] as Rich).html : esc(String(values[i]))) : ''), '') };
}

/* ---------------------------------------------------------------- words */

/** The one line at the top. `tight` where a pale block follows it with no gap, as in the morning. */
export function headline(words: Words, tight = false): string {
  return `<p style="font-size:20px;line-height:27px;letter-spacing:-0.3px;font-weight:600;color:${INK};margin:0">${html(words)}</p>${tight ? '' : GAP(8)}`;
}
export function say(words: Words, above = 0): string {
  return `<p style="font-size:15px;line-height:23px;color:${TEXT};margin:${above}px 0 14px">${html(words)}</p>`;
}
/** A few plain paragraphs, the empty ones left out. */
export const sayAll = (...lines: (Words | null | undefined | false)[]): string => lines.filter((l): l is Words => !!l && (typeof l !== 'string' || !!l.trim())).map((l) => say(l)).join('');
export function small(words: Words): string {
  return `<p style="font-size:13px;line-height:20px;color:${SMALL};margin:16px 0 0">${html(words)}</p>`;
}
export function section(words: string): string {
  return `<p style="font-size:13px;line-height:18px;font-weight:600;color:${SMALL};margin:26px 0 2px">${esc(words)}</p>`;
}

/** "Or just reply to this email", and the way to answer on WhatsApp where there is one. */
export function orReply(whatsApp?: { number: string; link: string } | null, first = 'Or just reply to this email.'): string {
  const on = whatsApp ? `<br>On WhatsApp? Send <b>Hi</b> to ${esc(whatsApp.number)}. <a href="${esc(whatsApp.link)}" style="color:#085041;font-weight:600">Connect WhatsApp</a>` : '';
  return `<p style="font-size:14px;line-height:21px;color:${TEXT};margin:16px 0 0">${esc(first)} Photos and documents are fine.${on}</p>`;
}

/* ---------------------------------------------------------------- the button */

export function button(url: string, words: string): string {
  return `<table ${T} style="margin:20px 0 0"><tr><td style="background:${NAVY};border-radius:8px"><a href="${esc(url)}" style="display:inline-block;padding:8px 15px;font-size:14px;line-height:20px;font-weight:500;color:#ffffff;text-decoration:none">${esc(words)}</a></td></tr></table>`;
}

/* ---------------------------------------------------------------- the pale block and what goes in it */

export type Pale = 'blue' | 'green' | 'amber' | 'red';
const PALE: Record<Pale, { back: string; number: string }> = {
  blue: { back: '#EFF4F9', number: NAVY },
  green: { back: '#EEF7F2', number: '#085041' },
  amber: { back: '#FDF5E6', number: '#8A5205' },
  red: { back: '#FBF0EE', number: '#A2321F' },
};

export function block(colour: Pale, inside: string, thenAGap = true): string {
  return `<table ${T} width="100%" style="margin:12px 0 4px"><tr><td style="background:${PALE[colour].back};border-radius:12px;padding:15px 18px 15px">${inside}</td></tr></table>${thenAGap ? GAP(10) : ''}`;
}
const under = (words: Words) => `<span style="display:block;font-size:14px;line-height:21px;color:${SOFT}">${html(words)}</span>`;

/** Somebody's own words, or the one thing that matters, with whose it is underneath. */
export function quoted(words: Words, whose?: Words | null): string {
  return block('blue', `<span style="display:block;font-size:17px;line-height:25px;font-weight:500;color:${INK}">${html(words)}</span>${whose ? under(whose) : ''}`);
}
/** One thing that cannot wait: what it is about, what will happen, and what has happened to it so far. */
export function theOneThing(a: { about: string; says: Words; picture?: string }): string {
  return block('amber', `${under(a.about)}<span style="display:block;font-size:17px;line-height:25px;font-weight:600;color:${INK};margin-top:4px">${html(a.says)}</span>${a.picture ?? ''}`);
}
/** A code to type. */
export function aCode(code: string, words: string): string {
  return block('blue', `<span style="display:block;font-size:28px;line-height:36px;font-weight:600;letter-spacing:4px;color:${NAVY}">${esc(code)}</span>${under(words)}`);
}

/** The big number and what it counts, for the inside of a block. */
function theNumber(colour: Pale, n: string | number, after: string): string {
  return `<span style="font-size:32px;line-height:36px;font-weight:600;letter-spacing:-1px;color:${PALE[colour].number}">${esc(String(n))}</span>`
    + `<span style="font-size:16px;line-height:22px;font-weight:500;color:${TEXT}">&nbsp; ${esc(after)}</span>`;
}

export interface ANumber {
  colour: Pale;
  n: string | number;
  after: string;
  /** A line over the number: what it is about. */
  about?: string | null;
  /** A line under it. */
  below?: Words | null;
  /** The picture under the number: circles, squares, or the three steps. */
  picture?: string;
}
export function aNumber(a: ANumber, thenAGap = true): string {
  return block(a.colour, `${a.about ? `${under(a.about)}${GAP(4)}` : ''}${theNumber(a.colour, a.n, a.after)}${a.picture ?? ''}${a.below ? under(a.below) : ''}`, thenAGap);
}

/* ---------------------------------------------------------------- the pictures */

const aCircle = (done: boolean, big = false) => {
  const [size, open, tick] = big ? [32, 30, 12] : [26, 24, 9];
  return done
    ? `<table ${T}><tr><td aria-hidden="true" width="${size}" height="${size}" align="center" valign="middle" style="width:${size}px;height:${size}px;border-radius:${size / 2}px;background:#D6EEE1;font-size:${tick}px;line-height:${size}px;font-weight:600;color:#085041">&#10003;</td></tr></table>`
    : `<table ${T}><tr><td aria-hidden="true" width="${open}" height="${open}" style="width:${open}px;height:${open}px;border:1px dashed #6FA891;border-radius:${size / 2}px;font-size:0">&nbsp;</td></tr></table>`;
};

/** Over this many people, the number is said without the circles. */
export const MOST_CIRCLES = 8;

/** One circle a person or a thing, a tick in each that is done. Nothing past eight, and nothing where there is no count. */
export function circles(done: number, of: number): string {
  if (!Number.isInteger(done) || !Number.isInteger(of) || of < 1 || of > MOST_CIRCLES || done < 0 || done > of) return '';
  return `<table ${T} style="margin:10px 0 0"><tr>${Array.from({ length: of }, (_, i) => `<td style="padding-right:6px">${aCircle(i < done)}</td>`).join('')}</tr></table>`;
}

/** One who answered and one who has not, each said beside its circle: the picture for exactly two people. */
export function answeredAndNotYet(): string {
  const said = (words: string, colour: string) => `<td style="font-size:14px;color:${colour}">${esc(words)}</td>`;
  return `<table ${T} style="margin:10px 0 0"><tr><td>${aCircle(true, true)}</td><td width="10"></td>${said('Answered', INK)}<td width="26"></td><td>${aCircle(false, true)}</td><td width="10"></td>${said('Not yet', SOFT)}</tr></table>`;
}

/** Past this many, a target is one bar instead of a square for each. */
export const MOST_SQUARES = 100;
const A_ROW = 20;
const GREEN = '#2F9E66';
const AMBER = '#E5A22F';
const EMPTY = '#D2DFEC';

/**
 * How far along something counted is: a square for each, or one bar past a hundred. `could` is what may still come in. Said underneath in the
 * same words the legend uses. Nothing is drawn for a target that is not a whole number above none.
 */
export function squares(a: { done: number; could?: number; of: number; doneSaid: string; couldSaid?: string | null; restSaid?: string | null }): string {
  const { of } = a;
  if (!Number.isFinite(of) || of <= 0 || !Number.isFinite(a.done) || a.done < 0) return '';
  const done = Math.min(a.done, of);
  const could = Math.max(0, Math.min(a.could ?? 0, of - done));
  const cell = (colour: string, width?: number) => `<td aria-hidden="true"${width === undefined ? '' : ` width="${width}%"`} height="9" style="height:9px;border-radius:3px;background:${colour};font-size:0;line-height:0">&nbsp;</td>`;
  let drawn: string;
  if (of > MOST_SQUARES || !Number.isInteger(of) || !Number.isInteger(done) || !Number.isInteger(could)) {
    const share = (n: number) => Math.round((n / of) * 100);
    const parts: [string, number][] = [[GREEN, share(done)], [AMBER, share(could)]];
    parts.push([EMPTY, 100 - parts[0][1] - parts[1][1]]);
    drawn = `<table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="margin:11px 0 9px;table-layout:fixed"><tr>${parts.filter(([, w]) => w > 0).map(([c, w]) => cell(c, w)).join('')}</tr></table>`;
  } else {
    const each = Array.from({ length: of }, (_, i) => (i < done ? GREEN : i < done + could ? AMBER : EMPTY));
    const across = Math.min(A_ROW, of);
    const rows: string[] = [];
    for (let i = 0; i < of; i += across) {
      const row = each.slice(i, i + across);
      /* A short last row keeps its squares the size of the rest. */
      rows.push(`<tr>${row.map((c) => cell(c)).join('')}${row.length < across ? `<td colspan="${across - row.length}" style="font-size:0;line-height:0">&nbsp;</td>` : ''}</tr>`);
    }
    drawn = `<table role="presentation" border="0" cellpadding="0" cellspacing="3" width="100%" style="margin:8px -3px 6px;table-layout:fixed">${rows.join('')}</table>`;
  }
  const said = (colour: string, words: string) => `<span style="font-size:13px;line-height:20px;color:${SOFT};white-space:nowrap"><span aria-hidden="true" style="display:inline-block;width:9px;height:9px;border-radius:3px;background:${colour}">&nbsp;</span>&nbsp; ${esc(words)}</span>&nbsp;&nbsp;&nbsp; `;
  return drawn + said(GREEN, a.doneSaid) + (could > 0 && a.couldSaid ? said(AMBER, a.couldSaid) : '') + (a.restSaid ? said(EMPTY, a.restSaid) : '');
}

/** What has happened to one thing, up to three steps, each with its day. */
export function theSteps(steps: { what: string; when: string }[]): string {
  if (steps.length < 2 || steps.length > 3) return '';
  const dots = steps.length === 3 ? [GREEN, AMBER, '#C8432E'] : [GREEN, '#C8432E'];
  const width = Math.floor(100 / steps.length);
  return `<table ${T} width="100%" style="margin:10px 0 0"><tr>${steps.map((s, i) => `<td width="${width}%" valign="top"><table ${T} width="100%"><tr>`
    + `<td aria-hidden="true" width="12" height="12" style="width:12px;height:12px;border-radius:8px;background:${dots[i]};font-size:0">&nbsp;</td>`
    + `<td style="font-size:0">${i < steps.length - 1 ? '<div style="height:2px;background:#E6D3AE;font-size:0">&nbsp;</div>' : ''}</td></tr></table>`
    + `<span style="display:block;font-size:14px;line-height:19px;font-weight:600;color:${INK};padding:7px 8px 0 0">${esc(s.what)}</span>`
    + `<span style="display:block;font-size:13px;line-height:18px;color:${SOFT};padding-right:8px">${esc(s.when)}</span></td>`).join('')}</tr></table>`;
}

/** Up to three bars, the longest first, with its number beside each. The first is the most there is; the rest are drawn against it. */
export function bars(rows: { n: number; what: string }[]): string {
  const most = Math.max(0, ...rows.map((r) => r.n));
  if (!most) return '';
  const colours = [NAVY, '#5E8DBB', AMBER];
  return block('blue', `<table ${T} width="100%">${rows.map((r, i) => {
    const wide = r.n > 0 ? Math.max(4, Math.round((r.n / most) * 56)) : 0;
    return `<tr><td style="padding:3px 0"><table ${T} width="100%"><tr>${wide ? `<td aria-hidden="true" width="${wide}%" height="16" style="height:16px;background:${colours[i % 3]};border-radius:5px;font-size:0">&nbsp;</td>` : ''}`
      + `<td style="font-size:14px;line-height:18px;color:${SOFT};padding-left:${wide ? 12 : 0}px"><b style="font-size:17px;color:${INK}">${r.n}</b>&nbsp; ${esc(r.what)}</td></tr></table></td></tr>`;
  }).join('')}</table>`, false);
}

/* ---------------------------------------------------------------- lists and rows */

export function list(items: Words[]): string {
  if (!items.length) return '';
  return `<table ${T} width="100%" style="margin:0 0 12px">${items.map((i) => `<tr><td style="font-size:15px;line-height:22px;color:${TEXT};padding:9px 0;border-bottom:1px solid ${RULE}">${html(i)}</td></tr>`).join('')}</table>`;
}
export const numbered = (items: string[]): string => list(items.map((i, n) => `${n + 1}. ${i}`));

/** What and how much, one line each. */
export function facts(rows: (readonly [string, string] | null | false)[]): string {
  const kept = rows.filter((r): r is readonly [string, string] => !!r && !!r[1]);
  if (!kept.length) return '';
  const cell = `padding:9px 0;border-bottom:1px solid ${RULE}`;
  return `<table ${T} width="100%" style="margin:6px 0 14px">${kept.map(([k, v]) => `<tr><td style="font-size:14px;line-height:20px;color:${TEXT};${cell}">${esc(k)}</td><td align="right" style="font-size:14px;line-height:20px;font-weight:600;color:${INK};${cell}">${esc(v)}</td></tr>`).join('')}</table>`;
}

const ICONS = {
  amber: ['#FBE7C3', '#7A4A05'], blue: ['#DCE8F4', NAVY], red: ['#FADCD8', '#8A2B1F'], green: ['#D6EEE1', '#085041'], grey: ['#ECE6DA', SMALL],
} as const;
export type AnIcon = keyof typeof ICONS;

/** One or two letters for the circle beside a row: "Naivas Sarit" is NS, "Rita" is R. */
export function lettersOf(name: string): string {
  const words = String(name ?? '').replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().split(/\s+/).filter(Boolean);
  return words.slice(0, 2).map((w) => Array.from(w)[0].toUpperCase()).join('') || '!';
}

/** The circle of a thing to do: who or what it is about, never the verb it starts with. "Call Naivas Sarit" is NS. */
const theCircleOf = (title: string): string => {
  const names = title.replace(/^(?:Call|Ask|Answer|Let|File|Decide|Read|Send|Confirm|Invite|Agree|Talk to|Say who gives)\s+/, '').match(/\p{Lu}[\p{L}\p{N}’'-]*/gu);
  return names?.length ? names.slice(0, 2).map((w) => Array.from(w)[0]).join('') : '!';
};

export interface ARow { icon?: string; colour?: AnIcon; title: string; line?: string | null }
/** People or things, each with a circle, a title and one line. */
export function rows(all: ARow[]): string {
  if (!all.length) return '';
  const turn: AnIcon[] = ['amber', 'blue', 'red'];
  return `<table ${T} width="100%" style="margin:0 0 8px">${all.map((r, i) => {
    const [back, ink] = ICONS[r.colour ?? turn[i % 3]];
    return `<tr><td width="56" valign="top" style="padding:13px 0;border-bottom:1px solid ${RULE}"><table ${T}><tr><td aria-hidden="true" width="42" height="42" align="center" valign="middle" style="width:42px;height:42px;border-radius:21px;background:${back};font-size:15px;line-height:42px;font-weight:600;color:${ink}">${esc(!r.icon ? theCircleOf(r.title) : Array.from(r.icon).length <= 2 ? r.icon : lettersOf(r.icon))}</td></tr></table></td>`
      + `<td valign="middle" style="padding:13px 0;border-bottom:1px solid ${RULE}"><span style="display:block;font-size:16px;line-height:22px;font-weight:600;color:${INK}">${esc(r.title)}</span>${r.line ? `<span style="display:block;font-size:14px;line-height:20px;color:${SOFT}">${esc(r.line)}</span>` : ''}</td></tr>`;
  }).join('')}</table>`;
}

/* ---------------------------------------------------------------- two emails with a shape of their own */

/** One quiet person: the question in the middle, a dot for each check-in since their last, and the two answers. */
export function stillOnYourTeam(a: { name: string; question: string; line: string; missedSince: number; yes: { url: string; words: string }; no: { url: string; words: string } }): string {
  const open = '<td width="6"></td><td aria-hidden="true" width="10" height="10" style="width:10px;height:10px;border-radius:7px;border:2px solid #CDBFA9;font-size:0">&nbsp;</td>';
  const dots = a.missedSince > 0
    ? `<table ${T} align="center" style="margin:12px auto 0"><tr><td aria-hidden="true" width="14" height="14" style="width:14px;height:14px;border-radius:7px;background:${GREEN};font-size:0">&nbsp;</td>${open.repeat(Math.min(9, a.missedSince))}</tr></table>` : '';
  const link = (url: string, words: string, padding: string, colour: string) => `<a href="${esc(url)}" style="display:inline-block;padding:${padding};font-size:14px;line-height:20px;font-weight:500;color:${colour};text-decoration:none">${esc(words)}</a>`;
  return `<table ${T} width="100%"><tr><td align="center" style="background:#F7F1E5;border-radius:12px;padding:20px 18px 20px">`
    + `<table ${T} align="center" style="margin:0 auto 14px"><tr><td aria-hidden="true" width="56" height="56" align="center" valign="middle" style="width:56px;height:56px;border-radius:28px;background:#FBE7C3;font-size:20px;line-height:56px;font-weight:600;color:#7A4A05">${esc(lettersOf(a.name).slice(0, 1))}</td></tr></table>`
    + headline(a.question, true)
    + `<p style="font-size:15px;line-height:23px;color:${TEXT};margin:6px 0 0">${esc(a.line)}</p>${dots}`
    + `<table ${T} align="center" style="margin:18px auto 0"><tr><td style="background:${NAVY};border-radius:8px">${link(a.yes.url, a.yes.words, '9px 16px', '#ffffff')}</td><td width="10"></td><td style="border:1px solid #C9BFAE;border-radius:8px">${link(a.no.url, a.no.words, '8px 15px', INK)}</td></tr></table>`
    + '</td></tr></table>';
}

/** The year, and the three kinds of file it can be sent as. */
export function theYearsReport(a: { year: string; title: string; line: string; choices: { url: string; words: string }[] }): string {
  return block('blue', `<span style="font-size:32px;line-height:36px;font-weight:600;letter-spacing:-1px;color:${NAVY}">${esc(a.year)}</span>`
    + `<span style="display:block;font-size:16px;line-height:23px;font-weight:600;color:${INK};margin:2px 0 2px">${esc(a.title)}</span>${under(a.line)}`
    + `<table ${T} style="margin:16px 0 0"><tr>${a.choices.map((c, i) => `${i ? '<td width="8"></td>' : ''}<td style="background:#ffffff;border:1px solid #C5D5E5;border-radius:8px"><a href="${esc(c.url)}" style="display:inline-block;padding:7px 13px;font-size:14px;line-height:20px;font-weight:500;color:${NAVY};text-decoration:none">${esc(c.words)}</a></td>`).join('')}</tr></table>`, false);
}

/* ---------------------------------------------------------------- words written as text */

const A_LIST_LINE = /^(?:[-•]|\d+[.)])\s+\S/;
/**
 * WORDS AS AN EMAIL'S PARAGRAPHS, for an email the assistant writes as text: a blank line starts a paragraph, a line break stays one, lines
 * that start with "- " or a number are a list, and a paragraph whose every line is a row between bars ("| Item | How many |",
 * a-reply-reads-as-a-text-message.ts aTableAsLines) is drawn as a table, its first row the headings.
 */
export function inParagraphs(text: string): string {
  return String(text ?? '').split(/\r?\n\s*\r?\n/).map((p) => p.trim()).filter(Boolean).map((p) => {
    const lines = p.split(/\r?\n/).map((l) => l.trim());
    if (lines.every((l) => l.length > 1 && l.startsWith('|') && l.endsWith('|'))) {
      const [heads, ...body] = lines.map((l) => l.slice(1, -1).split('|').map((c) => c.trim()));
      const cell = `text-align:left;padding:9px 12px 9px 0;border-bottom:1px solid ${RULE};font-size:14px;line-height:20px`;
      return `<table border="0" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 14px"><thead><tr>${heads.map((h) => `<th style="${cell};font-weight:600;color:${INK}">${esc(h)}</th>`).join('')}</tr></thead>`
        + `<tbody>${body.map((r) => `<tr>${r.map((c) => `<td style="${cell};color:${TEXT}">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    }
    /* A list, with the sentence that leads into it where there is one. */
    const from = lines.findIndex((l) => A_LIST_LINE.test(l));
    if (from >= 0 && from <= 1 && lines.slice(from).every((l) => A_LIST_LINE.test(l)) && lines.length - from > 1) {
      return (from ? (/[.,:;!?]$/.test(lines[0]) ? say(lines[0]) : section(lines[0])) : '') + list(lines.slice(from).map((l) => l.replace(/^[-•]\s+/, '')));
    }
    return say(p);
  }).join('');
}

/**
 * The same, for an email whose first line is its headline: one short line with no full stop or comma after it. Somebody's own words on a line
 * with their name under them ("“This will save you chasing.”" and "Grace") are shown as theirs.
 */
export function withAHeadline(text: string): string {
  const parts = String(text ?? '').split(/\r?\n\s*\r?\n/).map((p) => p.trim()).filter(Boolean);
  const first = parts[0] ?? '';
  const top = parts.length > 1 && first.length <= 80 && !first.includes('\n') && !/[.,:;!]$/.test(first) ? headline(first) : '';
  return top + (top ? parts.slice(1) : parts).map((p) => {
    const theirs = /^“([\s\S]+)”\n([^\n]{1,60})$/.exec(p);
    return theirs ? quoted(theirs[1], theirs[2]) : inParagraphs(p);
  }).join('');
}

/* ---------------------------------------------------------------- the page */

/** Whose email it is: the organisation's assistant, with its logo where it has saved one, or Groundwork. */
export type WhoseEmail = { from: 'groundwork'; markUrl: string } | { from: 'organisation'; name: string; logoUrl?: string | null };

function theTop(whose: WhoseEmail): string {
  if (whose.from === 'groundwork') return `<img src="${esc(whose.markUrl)}" width="130" height="22" alt="Groundwork" style="display:block;border:0;margin:0 0 26px;font-size:16px;line-height:22px;font-weight:600;color:${NAVY}">`;
  /* No logo saved: the name alone, never Groundwork's mark in its place. */
  const logo = whose.logoUrl ? `<td style="padding:0 9px 0 0"><img src="${esc(whose.logoUrl)}" height="22" alt="" style="display:block;border:0;height:22px;width:auto"></td>` : '';
  return `<table ${T} style="margin:0 0 26px"><tr>${logo}<td style="font-size:16px;line-height:22px;font-weight:600;letter-spacing:-0.2px;color:${NAVY}">${esc(whose.name)}</td></tr></table>`;
}

/** Who sent it, and the way to stop it where there is one. Also what the text part ends with. */
export function theFoot(stops: { url: string; words: string }[]): string {
  return `<p style="font-size:12px;line-height:18px;color:${SMALL};margin:34px 0 0">Sent by Groundwork.${stops.map((s) => ` <a href="${esc(s.url)}" style="color:${SMALL}">${esc(s.words)}</a>`).join('')}</p>`;
}

/* ---------------------------------------------------------------- what a sender leaves for the door */

/**
 * The way to stop these messages, where a sender has one of its own, and the line a phone shows under the subject. They are left in the body so
 * they are kept with an email that is held, and two emails that go as one still have one foot. The door takes them out (`whatWasLeft`) and puts
 * them where they belong.
 */
export const stopLink = (url: string | null | undefined, words = 'Stop the reminders'): string => (url ? `<p data-gw-stop><a href="${esc(url)}">${esc(words)}</a></p>` : '');
export const previewLine = (words: string): string => `<div data-gw-preview>${esc(words)}</div>`;

export function whatWasLeft(html: string): { body: string; stops: { url: string; words: string }[]; preview: string | null } {
  const stops: { url: string; words: string }[] = [];
  const plain = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  let preview: string | null = null;
  const body = html
    .replace(/<p data-gw-stop><a href="([^"]*)">([\s\S]*?)<\/a><\/p>/g, (_m, url: string, words: string) => {
      if (!stops.some((s) => s.url === plain(url))) stops.push({ url: plain(url), words: plain(words) });
      return '';
    })
    .replace(/<div data-gw-preview>([\s\S]*?)<\/div>/g, (_m, words: string) => { preview = preview ?? plain(words); return ''; });
  return { body, stops, preview };
}

const THE_PAGE = 'data-gw-mail="page"';
export const isAWholePage = (body: string): boolean => body.includes(THE_PAGE);

/** The email as a whole document: a white page with no box around the message. Called once, at the door, on what a sender wrote and its foot. */
export function thePage(body: string, whose: WhoseEmail, preview?: string | null): string {
  if (isAWholePage(body)) return body;
  /* What a phone shows under the subject. The spaces after it keep the first words of the email out of that line. */
  const shown = preview ? `<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${esc(preview)}${'&#847;&zwnj;&nbsp;'.repeat(60)}</div>` : '';
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">'
    /* Outlook on Windows reads none of the font list and falls to Times: it is given a clean one of its own. */
    + '<!--[if mso]><style>table,td,p,a,span,div{font-family:"Segoe UI",sans-serif !important;}</style><![endif]--></head>'
    + `<body ${THE_PAGE} style="margin:0;padding:0;background:#ffffff">${shown}`
    + `<table ${T} width="100%" bgcolor="#ffffff" style="background:#ffffff"><tr><td align="center" style="padding:0 20px">`
    + `<table ${T} width="100%" style="max-width:520px;font-family:${MAIL_FONT}"><tr><td align="left" style="padding:28px 0 32px;font-family:${MAIL_FONT};font-size:15px;line-height:23px;color:${TEXT}">`
    + theTop(whose) + body
    + '</td></tr></table></td></tr></table></body></html>';
}
