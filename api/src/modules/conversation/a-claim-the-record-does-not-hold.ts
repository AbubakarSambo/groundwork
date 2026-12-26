/**
 * NOTHING IS SAID THAT GROUNDWORK DID NOT DO OR THE RECORD DOES NOT HOLD (decision 138, part 1 "Truth"; decision 139, must-fix 3).
 *
 * The same idea as a-record-claim-nobody-holds ("the record shows ..." when no record was given), for two things Groundwork itself does,
 * which the final evaluation found it stating with nothing under them (docs/final-evaluation/summary.md, problems 4 and 5):
 *
 *   A REMINDER   "I have already sent reminders to Brian this week."                      (none was sent; profile 1)
 *   ESCALATION   "What happened to the four items you escalated 15 days ago?"             (nothing was escalated; profile 2)
 *
 * THE CHECK IS CODE, NOT A MODEL. A claim stands only where the record holds what it says: a reminder to check in in the record of
 * messages, or somebody's own words saying they took it higher. Otherwise the sentence is cut. Where the cut leaves nothing, a plain
 * question that asserts nothing is said instead, as next door.
 *
 * A TARGET, A PROMISE COUNTED AS DONE, AND A STATUS OR COUNT STATED AS FACT WERE CHECKED HERE TOO, FROM WORDS, AND ARE NOT ANY MORE
 * (one-source plan, step 5, 24 December 2026). Over the 20-day rebuild those lists cut mostly true lines. A target, a promise and a status
 * are things on the record, which each sentence now lists by id, and the reader cut works by those ids.
 *
 * WHAT THE RECORD HOLDS IS PASSED IN, so the same check runs on a check-in's turn, on a report before it is stored, and anywhere else a
 * sentence is served. A kind of evidence the caller did not give is not checked (`undefined`), so a caller can never cut something it
 * could not look up; `false` or an empty list means it looked and found nothing.
 *
 * IT CUTS, IT DOES NOT ASK AGAIN, for the reason a-promise-they-never-made gives: a model that has just invented something is not the thing
 * to ask for a better version of it.
 */

import { intoSentences } from './nothing-invented-reaches-them';
import { aQuestionNotYetAsked } from './nobody-is-left-looking-at-a-paragraph';
import { WHAT_IS_ASKED_WHEN_NOTHING_IS_LEFT } from './a-record-claim-nobody-holds';
import { aFinalCheckCut } from './a-final-check-cut-is-logged';

export type AClaim = 'a reminder sent' | 'an escalation';

export interface WhatTheRecordHoldsForClaims {
  /** A reminder to check in really went (the record of messages; email/a-reminder-really-sent.ts). */
  remindersSent?: boolean;
  /** Somebody's own words in this check-in say they took something above the person it was with (reports/what-they-said-they-did-about-it). */
  somebodySaidTheyTookItHigher?: boolean;
}

/* ---------- A reminder Groundwork sent ---------- */

/** Groundwork, "I" or "we" saying a reminder went: "I have already sent reminders to Brian", "Groundwork has reminded them". */
const SAYS_A_REMINDER_WENT = new RegExp(
  [
    /\b(?:i|we|groundwork)\s+(?:have\s+|has\s+|had\s+|'ve\s+)?(?:already\s+|just\s+|also\s+)?(?:sent|emailed|messaged)\s+(?:\w+\s+){0,3}reminders?\b/.source,
    /\b(?:i|we|groundwork)\s+(?:have\s+|has\s+|had\s+|'ve\s+)?(?:already\s+|just\s+|also\s+)?(?:reminded|nudged|chased)\b/.source,
    /\breminders?\s+(?:has|have|had|was|were)\s+(?:already\s+)?(?:been\s+)?sent\b/.source,
  ].join('|'),
  'i',
);

/* ---------- Somebody escalated ---------- */

/*
 * A statement, or a question that takes it as given ("the four items you escalated 15 days ago"), that somebody took something higher.
 * A plain question about it ("Have you escalated it?") asserts nothing and stays, and so does advice ("Take it above finance.").
 */
/** The word straight before the subject that turns "you escalated" into the plain question "have you escalated". */
const AN_ASKING_WORD = /\b(?:have|has|had|did|do|does|will|would|could|should|can|if|whether)\s+$/i;
const SAYS_SOMEBODY_ESCALATED = [
  /\b(?:you|they|he|she|i|we|[A-Z][a-z]+)\s+(?:have\s+|has\s+|had\s+|'ve\s+)?(?:already\s+)?escalated\b/g,
  /* "and has raised it higher", "You have already taken ... to somebody above them". An inverted question ("Have you taken it higher?") has its subject in between, so it never matches. */
  /\b(?:have|has|had)\s+(?:already\s+)?(?:raised|taken)\b[^.?!]*?\b(?:higher|above\s+(?:them|him|her|the\s+person))\b/gi,
  /\b(?:has|have|had|was|were)\s+(?:already\s+)?been\s+escalated\b/g,
  /\b(?:were|was)\s+(?:all\s+)?escalated\b/g,
  /\bescalated\s+\d+\s+days?\s+ago\b/g,
  /\b(?:were|was)\s+taken\s+above\s+the\s+person\b/g,
];

function saysSomebodyEscalated(sentence: string): boolean {
  const asks = /\?\s*$/.test(sentence);
  for (const re of SAYS_SOMEBODY_ESCALATED) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(sentence))) {
      /* "Have you escalated it?" asks; "the four items you escalated 15 days ago?" tells. Only the asking form is let through. */
      if (asks && AN_ASKING_WORD.test(sentence.slice(0, m.index))) continue;
      return true;
    }
  }
  return false;
}

/* ---------- The check ---------- */

/** The claim a sentence makes that the record does not hold, or null. */
export function aClaimTheRecordDoesNotHold(sentence: string, held: WhatTheRecordHoldsForClaims): AClaim | null {
  const s = String(sentence ?? '');
  if (!s.trim()) return null;
  if (held.remindersSent !== undefined && !held.remindersSent && SAYS_A_REMINDER_WENT.test(s)) return 'a reminder sent';
  if (held.somebodySaidTheyTookItHigher !== undefined && !held.somebodySaidTheyTookItHigher && saysSomebodyEscalated(s)) return 'an escalation';
  return null;
}

/** Which kinds of claim a text makes at all, so a caller looks up only the evidence it needs. Nothing is looked up for ordinary text. */
export function theKindsOfClaimIn(text: string): Set<AClaim> {
  const out = new Set<AClaim>();
  for (const s of intoSentences(String(text ?? ''))) {
    if (SAYS_A_REMINDER_WENT.test(s)) out.add('a reminder sent');
    if (saysSomebodyEscalated(s)) out.add('an escalation');
  }
  return out;
}

/** The same, over every string in a stored value at any depth. */
export function theKindsOfClaimInAnything(value: unknown): Set<AClaim> {
  const out = new Set<AClaim>();
  const walk = (v: unknown) => {
    if (typeof v === 'string') { for (const k of theKindsOfClaimIn(v)) out.add(k); return; }
    if (Array.isArray(v)) { v.forEach(walk); return; }
    if (v && typeof v === 'object' && !(v instanceof Date)) Object.values(v as Record<string, unknown>).forEach(walk);
  };
  walk(value);
  return out;
}

export type ClaimsCut = { text: string; cut: { sentence: string; claim: AClaim }[] };

/** The text with every sentence that makes a claim the record does not hold taken out. */
export function withoutAClaimTheRecordDoesNotHold(
  text: string,
  held: WhatTheRecordHoldsForClaims,
  opts: { earlierAiTurns?: string[]; whenNothingIsLeft?: string | null; where?: string } = {},
): ClaimsCut {
  const sentences = intoSentences(String(text ?? ''));
  const out: string[] = [];
  const cut: ClaimsCut['cut'] = [];
  for (const s of sentences) {
    const claim = aClaimTheRecordDoesNotHold(s, held);
    if (!claim) { out.push(s); continue; }
    aFinalCheckCut(opts.where, claim === 'a reminder sent' ? 'SAYS_A_REMINDER_WENT' : 'SAYS_SOMEBODY_ESCALATED', s);
    cut.push({ sentence: s.trim(), claim });
  }
  if (!cut.length) return { text, cut };
  const kept = out.join('').trim();
  if (kept) return { text: kept, cut };
  /* A field on its own (a report's) may come back empty, and its caller decides what an empty field means; a turn never does. */
  if (opts.whenNothingIsLeft === null) return { text: '', cut };
  const fallback = opts.whenNothingIsLeft ?? WHAT_IS_ASKED_WHEN_NOTHING_IS_LEFT;
  return { text: aQuestionNotYetAsked(fallback, opts.earlierAiTurns ?? []) ?? fallback, cut };
}

/**
 * The same check over everything a report stores: every string in it, at any depth. A sentence cut from an item of a list that leaves the
 * item empty takes the item out of the list; a field on its own that would be left empty keeps nothing but stays a field, so nothing is
 * left blank where a sentence was and nothing false is kept. Keys that are not prose (ids, codes, dates) are left alone.
 */
const NOT_PROSE = /^(?:id|.*Id|.*Ids|code|codes|key|kind|type|status|direction|when|at|createdAt|updatedAt|session\w*|period\w*|count|n|score|level|tone|route|path|href|url)$/;
export function everyClaimTheRecordHolds<T>(value: T, held: WhatTheRecordHoldsForClaims): { value: T; cut: ClaimsCut['cut'] } {
  const cut: ClaimsCut['cut'] = [];
  const REMOVE = Symbol('remove');
  const one = (s: string): string => {
    const r = withoutAClaimTheRecordDoesNotHold(s, held, { whenNothingIsLeft: null });
    cut.push(...r.cut);
    return r.text;
  };
  const walk = (v: any, inAList: boolean): any => {
    if (typeof v === 'string') {
      const t = one(v);
      return v.trim() && !t.trim() && inAList ? REMOVE : t;
    }
    if (Array.isArray(v)) return v.map((x) => walk(x, true)).filter((y) => y !== REMOVE);
    if (v && typeof v === 'object' && !(v instanceof Date)) {
      const out: Record<string, any> = {};
      let emptied = false;
      for (const [k, val] of Object.entries(v)) {
        if (NOT_PROSE.test(k)) { out[k] = val; continue; }
        if (typeof val === 'string') {
          const t = one(val);
          if (val.trim() && !t.trim() && inAList) { emptied = true; continue; }
          out[k] = t;
          continue;
        }
        out[k] = walk(val, false);
      }
      return emptied ? REMOVE : out;
    }
    return v;
  };
  const walked = walk(value, false);
  return { value: (walked === REMOVE ? (Array.isArray(value) ? [] : value) : walked) as T, cut };
}
