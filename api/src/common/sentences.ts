/**
 * ONE SENTENCE SPLITTER (Halden round 3, group 5; "HB." and R73. Group 15; M19, "0. 8 percent").
 *
 * Ask split "The Senate passed HB. 1423 on Tuesday." into two sentences, and the answer that reached Ebele ended at "HB.". Each place that
 * kept an answer to a number of sentences had its own split. Then Msingi's shared picture read "0. 8 percent": a report splitter matched
 * `[^.!?]+[.!?]+`, which cuts "0.8" at its point, and joined the pieces with a space. About thirty report splitters each had a rule of
 * their own. This is the one, and every splitter in the reports reads it.
 *
 * A sentence ends at ".", "!" or "?" (with a closing quotation mark or bracket after it, if there is one) followed by a space and a
 * capital, a quotation mark, a bracket, a digit or a money sign, except after a short abbreviation, read by its shape, never from a list
 * of words:
 *   - a word of at most three letters followed by a number ("HB. 1423", "No. 4", "Vol. 2");
 *   - a word of one or two letters that starts with a capital ("Mr. Bello", "Dr. Ade", "HB. Ndukwe").
 * A number's own point ("0.8", "1.5", "₦41,265.64", "v2.3.1") has no space after it, so it is never a break.
 *
 * A stop inside a quotation that closes later never ends a sentence: "He wrote "All good. Fine." on Monday." is one.
 *
 * Where a text keeps its lines (`theSentenceSpansOf`, `theSentencesAndTheSpacesOf`), a line break ends a sentence too. `theSentencesOf`
 * reads the text as one line, as it always has.
 *
 * `anyStart`: for a reader that looks for a sentence that starts wrong ("... 25 applications. the officers' own numbers ..."), the next
 * sentence may start with anything, a small letter included. A number's point and a short abbreviation before a number still never end one.
 */
export interface HowToSplit { anyStart?: boolean }

const AFTER_THE_STOP = /[.!?]["'”’)\]]?$/;
const A_SENTENCE_STARTS = /^[A-Z“"‘(0-9₦$£€]/;

/*
 * NEVER INSIDE A QUOTATION (channels month, run 14, R14-9). Amani read 'Joseph first wrote "All good on our side. Progress is fine.' with
 * no closing mark: the quotation was split at its own full stop, and the answer kept two of its "sentences". A stop inside somebody's
 * quoted words does not end the sentence around them, as long as the quotation closes later; a stray mark that never closes is ignored.
 */
const DOUBLE_QUOTES = /["“”]/g;
export function insideAQuotation(before: string, after: string): boolean {
  return (before.match(DOUBLE_QUOTES)?.length ?? 0) % 2 === 1 && /["”]/.test(after);
}

function anAbbreviationEndsHere(before: string, after: string): boolean {
  const word = /([A-Za-z]+)\.$/.exec(before)?.[1];
  if (!word) return false;
  if (word.length <= 3 && /^\d/.test(after)) return true;
  return word.length <= 2 && /^[A-Z]/.test(word);
}

/** One sentence and where it sits in the text it came from: `text` is `whole.slice(start, end)`, with no space at either end. */
export interface ASentenceSpan { start: number; end: number; text: string }

/** Every sentence of a text, where each sits in it. The one rule above; a line break ends a sentence. */
export function theSentenceSpansOf(text: string, how: HowToSplit = {}): ASentenceSpan[] {
  const t = String(text ?? '');
  const out: ASentenceSpan[] = [];
  let start = 0;
  const push = (end: number) => {
    const raw = t.slice(start, end);
    const lead = raw.length - raw.trimStart().length;
    const body = raw.trim();
    if (body) out.push({ start: start + lead, end: start + lead + body.length, text: body });
  };
  for (const m of t.matchAll(/\s+/g)) {
    const at = m.index ?? 0;
    const after = t.slice(at + m[0].length);
    const before = t.slice(start, at);
    const aLineEnds = m[0].includes('\n');
    const aSentenceEnds = AFTER_THE_STOP.test(before) && (how.anyStart ? after.length > 0 : A_SENTENCE_STARTS.test(after)) && !anAbbreviationEndsHere(before, after) && !insideAQuotation(before, after);
    if (!aLineEnds && !aSentenceEnds) continue;
    push(at);
    start = at + m[0].length;
  }
  push(t.length);
  return out;
}

/** Every sentence of a text read as one line: its spaces and line breaks become single spaces first. */
export function theSentencesOf(text: string, how: HowToSplit = {}): string[] {
  return theSentenceSpansOf(String(text ?? '').replace(/\s+/g, ' ').trim(), how).map((s) => s.text);
}

/**
 * The text in pieces, a sentence and then the space after it, in turn, so that joined again they are the text exactly as it was: for a
 * reader that changes one sentence at a time and keeps everything between them. Every even piece is a sentence (the first keeps any space
 * the text opens with, and the last any it ends with), and every odd piece is the space between two sentences.
 */
export function theSentencesAndTheSpacesOf(text: string, how: HowToSplit = {}): string[] {
  const t = String(text ?? '');
  const spans = theSentenceSpansOf(t, how);
  if (!spans.length) return [t];
  const out: string[] = [];
  let at = 0;
  spans.forEach((s, i) => {
    if (i === 0) out.push(t.slice(0, s.end));
    else out.push(t.slice(at, s.start), s.text);
    at = s.end;
  });
  if (at < t.length) out[out.length - 1] += t.slice(at);
  return out;
}

/**
 * Each sentence with the space after it, so that joined again they are the text exactly as it was. With `linesOnTheirOwn`, the line breaks
 * after a sentence are a piece of their own (with any space after them), for a reader that keeps paragraphs as it drops sentences.
 */
export function theSentencesWithTheSpaceAfter(text: string, opts: { linesOnTheirOwn?: boolean } & HowToSplit = {}): string[] {
  const p = theSentencesAndTheSpacesOf(text, opts);
  const out: string[] = [];
  for (let i = 0; i < p.length; i += 2) {
    const s = p[i];
    const space = p[i + 1] ?? '';
    const line = opts.linesOnTheirOwn ? space.indexOf('\n') : -1;
    if (line < 0) out.push(s + space);
    else out.push(s + space.slice(0, line), space.slice(line));
  }
  return out.filter((x) => x !== '');
}

/**
 * As many whole sentences as fit, at most `most` of them and never more than `room` characters. A sentence that does not fit is left out
 * whole, never cut: nobody reads an answer that stops mid-sentence (R73). Empty when not even the first fits.
 */
export function wholeSentences(text: string, most: number, room: number): string {
  const out: string[] = [];
  for (const s of theSentencesOf(text).slice(0, most)) {
    if ([...out, s].join(' ').length > room) break;
    out.push(s);
  }
  return out.join(' ');
}

/** About three lines on the web and on a phone: longer than this, one paragraph reads as too much at once. */
const A_SHORT_PARAGRAPH = 260;
/**
 * A LONG PASSAGE IN SHORT PARAGRAPHS (Hafsah, 31 December 2026: on the web an answer "looks like a lot at once"). Broken only where a sentence
 * ends, by the one splitter above, so nothing is cut and no word changes. A passage that is short already is given back as it is.
 */
export function inShortParagraphs(text: string): string {
  const out: string[] = [];
  for (const s of theSentencesOf(text)) {
    const last = out[out.length - 1];
    if (last && last.length + 1 + s.length <= A_SHORT_PARAGRAPH) out[out.length - 1] = `${last} ${s}`;
    else out.push(s);
  }
  return out.join('\n\n');
}
