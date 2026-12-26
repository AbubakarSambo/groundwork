/**
 * THE FINAL CHECK: NOTHING GROUNDWORK WRITES STATES WHAT THE RECORD DOES NOT HOLD (Hafsah, 12 October, after night quality runs 1 and 2).
 *
 *   "A final check compares every reply, report, board line and email against the record and removes any number, status, date, name or
 *    credit the record doesn't hold."
 *
 * NOW ONLY WHAT WORDS CAN TELL (one-source plan, step 5, 24 December 2026). The word lists that judged whether a number, a date, a status
 * or a confirmation was true were deleted: over the 20-day rebuild's 74 check-ins they cut 818 sentences, most of them true ("330 of the 400
 * maize tonnes had arrived"). Untrue lines are now stopped where they start: each writer reads one account, each sentence lists the things
 * it is about, and the reader cut works by those. A colleague's wait went the same way: a wait between two people is a fact on the record,
 * carried by the sentence's ids, not blame to rewrite here.
 *
 * What is left, run last over Groundwork's own words only:
 *
 *   1. a reminder Groundwork did not send, or an escalation nobody made (a-claim-the-record-does-not-hold): things Groundwork did.
 *   2. here, sentence by sentence: a person's name not in the check-in, credit no transcript holds, and a label on a person.
 *
 * A sentence that fails is removed. A question asserts nothing and stays. Anything in quotation marks is what somebody said and is never
 * read or changed. What is removed is logged, where it was removed.
 *
 * WHAT THE RECORD HOLDS IS PASSED IN, as everywhere in the family: a kind of evidence the caller did not give is not checked (`undefined`),
 * so a caller can never cut something it could not look up.
 */

import { setsOneStatementAgainstAnother } from '../reports/a-difference-is-within-one-week';
import { intoSentences } from './nothing-invented-reaches-them';
import { withoutAClaimTheRecordDoesNotHold, type AClaim, type WhatTheRecordHoldsForClaims } from './a-claim-the-record-does-not-hold';
import { aQuestionNotYetAsked } from './nobody-is-left-looking-at-a-paragraph';
import { WHAT_IS_ASKED_WHEN_NOTHING_IS_LEFT } from './a-record-claim-nobody-holds';
import { PLAIN_PATTERN_NAMES, NEVER_NAMED_TO_A_PERSON } from '../patterns/plain-pattern-names';
import { aFinalCheckCut } from './a-final-check-cut-is-logged';

export type WhatWasRemoved =
  | AClaim
  | 'a name not in the check-in'
  | 'credit no transcript holds'
  | 'a label on a person';

export interface WhatTheRecordHolds extends WhatTheRecordHoldsForClaims {
  /** Every text the record holds for this check-in: everybody's own words, the lead's setup, and what the code wrote. A name found in
   *  one of these stands. */
  texts?: readonly string[];
  /** Each person's own words, by the name they are served under. A credit stands only on these. */
  theirOwnWords?: readonly { name: string; text: string }[];
  /** The people of this check-in and its organisation, as they are served. */
  people?: readonly string[];
  /** Who is reading, so "you" in a credit is somebody. */
  reader?: string | null;
}

export type FinalCheck = { text: string; removed: { sentence: string; why: WhatWasRemoved }[] };

/* ---------- Reading a sentence ---------- */

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
/** What somebody said is theirs: blanked before reading, so it is never read and never changed. */
const withoutTheirWords = (s: string) => s.replace(/[“"][^”"]*(?:[”"]|$)/g, (m) => ' '.repeat(m.length));
const asks = (s: string) => /\?\s*$/.test(s.trim());

/* ---------- A name ---------- */

/** Words English capitalises that are not people. */
const NOT_A_NAME = new Set([
  'the', 'you', 'your', 'this', 'that', 'these', 'those', 'it', 'its', 'he', 'she', 'they', 'we', 'i', 'a', 'an', 'and', 'but', 'so', 'if',
  'what', 'when', 'where', 'who', 'why', 'how', 'which', 'there', 'here', 'then', 'also', 'nobody', 'somebody', 'someone', 'everyone',
  'everybody', 'groundwork', 'today', 'tomorrow', 'yesterday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
  ...MONTHS, 'one', 'each', 'every', 'all', 'both', 'last', 'next', 'some', 'no', 'not', 'please', 'thanks', 'thank', 'good', 'great',
]);
/** A word in a person's place: before what people do ("Peter said"), or after "with", "to", "from", "by", "thanks to". */
const A_PERSON_BEFORE = /\b([A-Z][a-z]{2,})(?:\s+[A-Z][a-z]{2,})?\s+(?:said|says|told|tells|helped|agreed|promised|asked|confirmed|wrote|called|will|has\s+(?:said|agreed|promised|sent|helped|confirmed))\b/g;
const A_PERSON_AFTER = /\b(?:with|to|from|by|thanks\s+to|asked|told|helped)\s+([A-Z][a-z]{2,})\b/g;

function theNamesStated(sentence: string): string[] {
  const s = withoutTheirWords(sentence);
  const out: string[] = [];
  for (const re of [A_PERSON_BEFORE, A_PERSON_AFTER]) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(s))) if (!NOT_A_NAME.has(m[1].toLowerCase())) out.push(m[1]);
  }
  return out;
}
function theRecordHoldsTheName(name: string, held: WhatTheRecordHolds): boolean {
  const n = name.toLowerCase();
  const inside = (t: string) => new RegExp(`\\b${n}\\b`, 'i').test(t);
  return [...(held.people ?? []), held.reader ?? '', ...(held.texts ?? [])].some((t) => !!t && inside(String(t)));
}
const namesAreChecked = (held: WhatTheRecordHolds) => held.people !== undefined || held.texts !== undefined;

/* ---------- Credit ---------- */

const HELP = '(?:helped|supported|covered\\s+for|stepped\\s+in\\s+for|backed)';
/** "colleagues said you helped them", "A colleague said Hassan Mwenda helped them", "Amina helped Hassan", "thanks to Amina". */
const GIVES_CREDIT = new RegExp(`\\b(you|[A-Z][a-z]+(?:\\s+[A-Z][a-z]+)?)\\s+${HELP}\\s+(?:them|him|her|me|us|you|[A-Z][a-z]+)\\b|\\bthanks\\s+to\\s+(you|[A-Z][a-z]+)\\b`);
const A_HELP_WORD = /\b(?:help|helped|helping|thanks|thank|supported|support|covered|showed|stepped\s+in|sorted|backed)\b/i;

/** Credit stands only where somebody other than the helper said, in their own words, that the helper helped. */
function theTranscriptHoldsTheCredit(helper: string, held: WhatTheRecordHolds): boolean {
  const who = /^you$/i.test(helper) ? (held.reader ?? '') : helper;
  const first = who.trim().split(/\s+/)[0] ?? '';
  if (!first) return false;
  const sameOne = (a: string) => a.trim().split(/\s+/)[0]?.toLowerCase() === first.toLowerCase();
  return (held.theirOwnWords ?? []).some((t) => !sameOne(t.name) && new RegExp(`\\b${first}\\b`, 'i').test(t.text) && A_HELP_WORD.test(t.text));
}

/* ---------- A label on a person ---------- */

/*
 * NO LABELS ON PEOPLE (Hafsah, 12 October, after night quality runs 1 and 2: "Patterns describe what happened, not who someone is").
 * "Stuck and not chasing" stood beside Collins and Amina, and "Presents well, delivers late, more than once" over Collins's name. A
 * sentence of Groundwork's that puts a pattern's name, or a label, on a named person (or on "you") is removed: what happened is said
 * instead, by whoever wrote it. The pattern itself, and its detection, are untouched.
 */
const A_PATTERN_TITLE = [...Object.values(PLAIN_PATTERN_NAMES).map((n) => n.name), ...Object.values(NEVER_NAMED_TO_A_PERSON)]
  .map((t) => t.toLowerCase().replace(/[.!?]+$/, ''));
/* The names Hafsah approved (decision 52), which may head their own pattern. */
const AN_APPROVED_NAME = new Set(Object.values(PLAIN_PATTERN_NAMES).map((n) => n.name.toLowerCase().replace(/[’']/g, "'").replace(/[.!?]+$/, '')));
const A_LABEL = ['stuck and not chasing', 'blame shifter', 'blame-shifter', 'underperformer', 'under-performer', 'low performer', 'poor performer', 'exit candidate', 'on a pip', 'flight risk', 'a slacker'];
const A_LABEL_AFTER_IS = /\b(?:is|are|was|were|seems|looks|has\s+become)\s+(?:now\s+|really\s+|clearly\s+)?(?:a|an|the)?\s*(?:blame[-\s]shifter|underperformer|low[-\s]performer|poor[-\s]performer|on\s+a\s+pip|exit\s+candidate)\b/i;

function namesAPerson(sentence: string, held: WhatTheRecordHolds): boolean {
  if (/\byou(?:r|rs)?\b/i.test(sentence)) return true;
  const people = [...(held.people ?? []), ...(held.theirOwnWords ?? []).map((t) => t.name), held.reader ?? '']
    .flatMap((n) => { const full = String(n ?? '').trim(); return full ? [full, full.split(/\s+/)[0]] : []; })
    .filter((n) => n.length > 2);
  return people.some((n) => new RegExp(`\\b${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(sentence));
}

/** Whether a sentence of Groundwork's own puts a pattern's name or a label on a named person. Their own words are never read. */
export function putsALabelOnAPerson(sentence: string, held: WhatTheRecordHolds = {}, theTextNamesAPerson = false): boolean {
  const s = withoutTheirWords(sentence);
  const lower = s.toLowerCase().replace(/[’']/g, "'");
  const titled = A_PATTERN_TITLE.some((t) => lower.includes(t.replace(/[’']/g, "'"))) || A_LABEL.some((l) => lower.includes(l));
  /* A title on a line of its own, over a sentence that names the person, is the same label: the board's heading over Collins.
     EXCEPT an approved pattern name heading its own pattern (Hafsah, 12 October): "Approved pattern names may head a pattern, shown
     with what happened; never as a tag beside a person's name". A line that is only the approved name, naming nobody, is kept; the
     same name in a sentence with the person's name, and every word on the label list, are still removed. */
  const anApprovedHeading = AN_APPROVED_NAME.has(lower.trim().replace(/[.!?:]+$/, '')) && !namesAPerson(s, held);
  if (titled && !anApprovedHeading && (theTextNamesAPerson || namesAPerson(s, held))) return true;
  return A_LABEL_AFTER_IS.test(s) && namesAPerson(s, held);
}

/* ---------- The check ---------- */

/** One sentence of Groundwork's: kept, or removed (why). `list` names what cut it, for the log only (aFinalCheckCut). */
function readOne(sentence: string, held: WhatTheRecordHolds, theTextNamesAPerson = false): { keep: true } | { keep: false; why: WhatWasRemoved; list: string } {
  const s = withoutTheirWords(sentence);
  if (!s.trim() || asks(s)) return { keep: true };
  if (namesAreChecked(held)) {
    if (theNamesStated(sentence).some((n) => !theRecordHoldsTheName(n, held))) return { keep: false, why: 'a name not in the check-in', list: 'theNamesStated' };
  }
  if (putsALabelOnAPerson(sentence, held, theTextNamesAPerson)) return { keep: false, why: 'a label on a person', list: 'putsALabelOnAPerson' };
  if (held.theirOwnWords !== undefined) {
    const credit = s.match(GIVES_CREDIT);
    if (credit && !theTranscriptHoldsTheCredit(credit[1] ?? credit[2], held)) return { keep: false, why: 'credit no transcript holds', list: 'GIVES_CREDIT' };
  }
  return { keep: true };
}

/**
 * THE ONE ENTRY POINT. The text with every sentence of Groundwork's own that says what Groundwork did not do, names somebody not in the
 * check-in, gives credit nobody gave or puts a label on a person removed. `where` names the place in the log.
 * `whenNothingIsLeft`: null leaves a field empty (a report's, a board line's caller decides); a turn gets a plain question instead.
 */
export function theFinalCheck(
  text: string,
  held: WhatTheRecordHolds,
  opts: { where?: string; log?: { warn: (m: string) => void }; earlierAiTurns?: string[]; whenNothingIsLeft?: string | null } = {},
): FinalCheck {
  const src = String(text ?? '');
  if (!src.trim()) return { text, removed: [] };
  const removed: FinalCheck['removed'] = [];
  let out = src;

  /* 1. A reminder or an escalation Groundwork did not do. */
  const claims = withoutAClaimTheRecordDoesNotHold(out, held, { earlierAiTurns: opts.earlierAiTurns, whenNothingIsLeft: null, where: opts.where });
  for (const c of claims.cut) removed.push({ sentence: c.sentence, why: c.claim });
  out = claims.cut.length ? claims.text : out;

  /* 2. A name, credit, a label. */
  const kept: string[] = [];
  let changed = false;
  const theTextNamesAPerson = namesAPerson(withoutTheirWords(out), held);
  for (const sentence of intoSentences(out)) {
    const r = readOne(sentence, held, theTextNamesAPerson);
    if (r.keep) kept.push(sentence);
    else {
      aFinalCheckCut(opts.where, r.list, sentence);
      removed.push({ sentence: sentence.trim(), why: r.why });
      changed = true;
    }
  }
  if (changed) out = kept.join('').trim();

  if (!removed.length) return { text: out === src ? text : out, removed };
  for (const r of removed) {
    (opts.log ?? console).warn(`The final check removed a sentence${opts.where ? ` (${opts.where})` : ''}: ${r.why}.`);
  }
  if (!out.trim() && src.trim() && opts.whenNothingIsLeft !== null) {
    const fallback = opts.whenNothingIsLeft ?? WHAT_IS_ASKED_WHEN_NOTHING_IS_LEFT;
    return { text: aQuestionNotYetAsked(fallback, opts.earlierAiTurns ?? []) ?? fallback, removed };
  }
  return { text: out, removed };
}

/** Whether a reworded line holds nothing its engine line did not: the guard for a line the model only rewords. */
export function theRewordingHoldsNothingNew(engineLine: string, reworded: string, alsoHeld: readonly string[] = []): boolean {
  /*
   * AND NO DIFFERENCE THE ENGINE'S LINE DOES NOT DRAW, AND EVERY WEEK IT NAMES (Hafsah, 12 October: a difference is only within one
   * week, naming the week). A rewording may not set one statement against another where the engine's line does not ("first reported
   * nine or ten, but later said four or five"), and may not drop a week the engine's line names. The engine's line ships instead.
   */
  if (setsOneStatementAgainstAnother(reworded) && !setsOneStatementAgainstAnother(engineLine)) return false;
  const weeks = engineLine.match(/\bweek of \d{1,2} [A-Z][a-z]+/g) ?? [];
  if (weeks.some((w) => !reworded.includes(w))) return false;
  const held: WhatTheRecordHolds = { texts: [engineLine, ...alsoHeld], theirOwnWords: [{ name: '', text: engineLine }] };
  return theFinalCheck(reworded, held, { whenNothingIsLeft: null, log: { warn: () => undefined } }).removed.length === 0;
}

/** The same over every string in a stored or served value. A list item left empty goes; a field on its own stays, empty. */
const NOT_PROSE = /^(?:id|.*Id|.*Ids|code|codes|key|kind|type|status|direction|when|at|createdAt|updatedAt|session\w*|period\w*|count|n|score|level|tone|route|path|href|url|label|participantLabel|who|on|from|fieldId|band|quote|quotes|theirWords|saidWordForWord|verbatim)$/;
export function everyLineTheFinalCheckPasses<T>(value: T, held: WhatTheRecordHolds, opts: { where?: string; log?: { warn: (m: string) => void } } = {}): { value: T; removed: FinalCheck['removed'] } {
  const removed: FinalCheck['removed'] = [];
  const REMOVE = Symbol('remove');
  const walk = (v: any, inAList: boolean): any => {
    if (typeof v === 'string') {
      const r = theFinalCheck(v, held, { ...opts, whenNothingIsLeft: null });
      removed.push(...r.removed);
      return v.trim() && !String(r.text).trim() && inAList ? REMOVE : r.text;
    }
    if (Array.isArray(v)) return v.map((x) => walk(x, true)).filter((y) => y !== REMOVE);
    if (v && typeof v === 'object' && !(v instanceof Date)) {
      const out: Record<string, any> = {};
      for (const [k, val] of Object.entries(v)) {
        if (NOT_PROSE.test(k)) { out[k] = val; continue; }
        const w = walk(val, false);
        out[k] = w === REMOVE ? '' : w;
      }
      return out;
    }
    return v;
  };
  const walked = walk(value, false);
  return { value: (walked === REMOVE ? value : walked) as T, removed };
}
