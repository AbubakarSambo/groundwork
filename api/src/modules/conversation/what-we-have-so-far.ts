/**
 * WHAT WE HAVE SO FAR.
 *
 * The conversation had a brief, a checklist of the brief's items, and a nineteen-thousand-word
 * prompt. What it did not have was any model of what it had established. Every turn was: reflect
 * the answer back, ask the next unasked item. Measured across a hundred real conversations - 626
 * questions - the distribution followed the brief's own wording rather than anything anybody said:
 * 91 questions about expansion plans, 62 about volumes, and 15 about how people vet each other, on
 * a check-in whose strongest finding turned out to be that nineteen organisations cannot vet
 * anybody. Hafsah: "it is a generic conversation not by an expert."
 *
 * This is the missing piece. After each answer the check-in holds a small typed record of what has
 * actually been established, and from it a DETERMINISTIC list of what is missing - ranked.
 *
 * WHY IT MATTERS THAT THE GAPS ARE DETERMINISTIC. The expertise this feeds (see X1/X2, the
 * challenge and the decompose) must never invent a requirement. So the requirements live here, in
 * code, as properties of a claim's TYPE: a target needs a measure, a measure needs a way to verify
 * it, a number needs a baseline to be a change, a plan needs an owner and a date. None of that is
 * a fact about anybody's business - it is what the claim itself needs in order to be checkable -
 * so it can be asserted without knowing anything about Nigeria, horticulture or aggregators.
 *
 * WHAT IS NOT HERE. No judgement, no scoring, no verdict on whether somebody is doing well. The
 * state records what was said and what is missing from it, and that is all. The reading of it is
 * the conversation's job and the report's job.
 */
import { ENOUGH_TIMES_TO_ASK, timesAsked } from './the-field-this-answer-is-missing';
import type { AnItem, AQuestionPut } from './one-call-hears-the-check-in';

/** What kind of thing somebody said. The type decides what the claim needs to be checkable. */
export type ClaimKind = 'FACT' | 'TARGET' | 'PLAN' | 'OPINION';

export interface Claim {
  /** Stable within a check-in, so a later turn can fill a field in rather than add a second claim. */
  id: string;
  kind: ClaimKind;
  /** Their words, trimmed. Never ours: everything downstream quotes this. */
  said: string;
  /** What is being counted, where they named one: "income", "signed sales", "meetings". */
  measure?: string | null;
  /** The figure, as they gave it: "30%", "30,000", "4,000MT". */
  number?: string | null;
  /** Where it starts from, which is what makes a number a change rather than a level. */
  baseline?: string | null;
  /** How they would know: "sales records", "a survey", "the weighbridge". */
  verification?: string | null;
  /** Who does it. A name, a role, or an organisation. */
  owner?: string | null;
  /** By when. */
  date?: string | null;
  /** Where: a state, a market, a corridor. */
  place?: string | null;
  /** The thing on the list it is about (AnItem.id), where one call keeps the list (one-call-hears-the-check-in.ts). */
  item?: string;
  session: number;
}

export interface Contradiction {
  /** The two claim ids that cannot both hold. */
  between: [string, string];
  /** Why, in one plain clause. */
  why: string;
}

export interface WhatWeHave {
  /*
   * WHAT THEY ASKED US TO COVER, in their own words and in the order they asked.
   *
   * The brief for the update scenario tells the person answering that they may direct the
   * conversation. A steer is theirs, not the check-in's, so it lives here beside their claims
   * rather than on the ground beside the brief's subjects - see they-can-tell-us-what-to-ask.
   */
  asked?: string[];
  /* The challenge keys already put this session, so the same one is never put twice. */
  challenged?: string[];
  /*
   * Subject ids of the brief this conversation has covered: the ones an answer said something
   * about, read by the model, plus the ones it put to them and got an answer to. Kept because
   * matching the brief's words against their answers is not enough - an answer names the place
   * rather than the category. See whatIsStillUncovered.
   */
  covered?: string[];
  /*
   * Field ids of the frame this person has given a real value for, and the ones they have said they
   * cannot answer. The second list is why the conversation stops asking: asked twice for something
   * somebody has already ruled out, an interview becomes an interrogation. See
   * the-field-this-answer-is-missing.
   */
  filled?: string[];
  cannotSay?: string[];
  /*
   * One entry per time a thing was put to them: a field's id, or a hole's key (Gap.key). Keyed on
   * the thing, never on the words, and read across their sessions, so the same thing is never asked
   * three times however it is worded and whichever session it comes up in. See timesAsked.
   */
  askedFields?: string[];
  claims: Claim[];
  /* Where one call hears the check-in (one-call-hears-the-check-in.ts): each thing they are handling, and every question that was put to them. */
  items?: AnItem[];
  put?: AQuestionPut[];
  /* What they could not say on an earlier day and have answered in this one, in the words of whatTheyCouldNotSayBefore. */
  nowKnown?: string[];
  contradictions: Contradiction[];
  /** How many turns were about the product rather than the work. Counted, never stored as content. */
  remarks: number;
  /** How many answers about the work there have been. */
  answers: number;
  /** Who we are talking to, where they have said. */
  who?: { name?: string | null; role?: string | null; organisation?: string | null };
}

export const nothingYet = (): WhatWeHave => ({ claims: [], contradictions: [], remarks: 0, answers: 0 });

/* ------------------------------------------------------------------------------------------------
 * WHAT IS MISSING, AND WHY IT IS MISSING
 * ---------------------------------------------------------------------------------------------- */

/** The kinds of hole a claim can have. Each one is a property of the claim's type, not an opinion. */
export type GapKind =
  | 'target-has-no-measure'
  | 'measure-cannot-be-verified'
  | 'number-has-no-baseline'
  | 'plan-has-no-owner'
  | 'plan-has-no-date'
  | 'nobody-said-who-they-are';

export interface Gap {
  kind: GapKind;
  /**
   * The thing this hole is about, kept across sessions: the kind, and the claim with the session it
   * was said in (claim ids are only stable within a session). What `askedFields` counts.
   */
  key: string;
  /** The claim it is about, or null where it is about the conversation as a whole. */
  claimId: string | null;
  /** Their own words, so whatever asks about it can quote them rather than paraphrase. */
  about: string;
  /** Why this hole matters, in one clause, for the turn that raises it. */
  because: string;
}

/**
 * HOW THEY RANK, AND IT IS NOT BY HOW EASY THEY ARE TO ASK ABOUT.
 *
 * A target nobody can verify is the hole that makes every other answer unusable, so it goes first.
 * Not knowing who you are talking to comes next, because it is cheap and it was the first thing
 * Hafsah noticed was missing ("you didnt even ask me what i do"). Dates come last: a plan with an
 * owner and no date is still a plan, and a plan with a date and no owner is a wish.
 */
const WORST_FIRST: GapKind[] = [
  'measure-cannot-be-verified',
  'target-has-no-measure',
  'number-has-no-baseline',
  'nobody-said-who-they-are',
  'plan-has-no-owner',
  'plan-has-no-date',
];

const shorten = (t: string, n = 80) => (t.length <= n ? t : `${t.slice(0, n - 1).trimEnd()}…`);

/**
 * The holes in what we have, worst first.
 *
 * Pure. No model, no prompt, no network. Everything that challenges somebody reads from this, so
 * this is the only place a requirement is ever decided.
 */
export function whatIsMissing(state: WhatWeHave): Gap[] {
  const out: Omit<Gap, 'key'>[] = [];

  for (const c of state.claims) {
    if (c.kind === 'TARGET') {
      if (!c.measure) {
        out.push({
          kind: 'target-has-no-measure', claimId: c.id, about: shorten(c.said),
          because: 'nothing in it goes up or down. Nobody can tell whether it happened',
        });
      } else if (!c.verification) {
        out.push({
          kind: 'measure-cannot-be-verified', claimId: c.id, about: shorten(c.said),
          because: `nothing says where the ${c.measure} figure would come from`,
        });
      }
      /* A number is a change only against a starting point. "Up 30%" with no before is a wish. */
      if (c.number && !c.baseline) {
        out.push({
          kind: 'number-has-no-baseline', claimId: c.id, about: shorten(c.said),
          because: `${c.number} is a change, and nothing says what it is a change from`,
        });
      }
    }
    if (c.kind === 'PLAN') {
      if (!c.owner) {
        out.push({
          kind: 'plan-has-no-owner', claimId: c.id, about: shorten(c.said),
          because: 'nobody is named as doing it',
        });
      }
      if (!c.date) {
        out.push({
          kind: 'plan-has-no-date', claimId: c.id, about: shorten(c.said),
          because: 'there is no date on it',
        });
      }
    }
  }

  /*
   * AND WHO WE ARE TALKING TO, WHICH THE PRODUCT NEVER ASKED.
   *
   * Not raised on the very first turn - somebody who has said one thing has not withheld anything
   * yet - and never once somebody has said what they do.
   */
  const nameless = !state.who?.role && !state.who?.organisation;
  if (nameless && state.answers >= 2) {
    out.push({
      kind: 'nobody-said-who-they-are', claimId: null, about: '',
      because: 'nobody has said what this person does, or who they do it for',
    });
  }

  /*
   * AND NOTHING IS ASKED A THIRD TIME. Msingi Foods, round 2 (M16): Lerato was asked which depots she
   * covers three times, because the hole "nobody has said what this person does" had no count and
   * came back every turn the read had not filled it in. A hole put to them twice is let go, like a
   * field: the honest reading is that they are not going to answer it.
   */
  const sessionOf = (claimId: string | null) => state.claims.find((c) => c.id === claimId)?.session ?? '';
  return out
    .map((g) => ({ ...g, key: g.claimId ? `hole:${g.kind}:${sessionOf(g.claimId)}:${g.claimId}` : `hole:${g.kind}` }))
    .filter((g) => timesAsked(state.askedFields, g.key) < ENOUGH_TIMES_TO_ASK)
    .sort((a, b) => WORST_FIRST.indexOf(a.kind) - WORST_FIRST.indexOf(b.kind));
}

/**
 * WHAT THE RECORD HOLDS FOR THIS PERSON IN THIS CHECK-IN, ACROSS EVERY SESSION.
 *
 * Msingi Foods, round 2 (M16, and M23 in round 3): Lerato said in her first session that she covers
 * Kisumu and Nakuru, and was asked which depots she covers again in the next sessions, and never for
 * the count sheet. The notes are kept on each session's row, and every session started from nothing:
 * who she is, the fields she had given, the subjects she had covered and the count of what had been
 * asked were all forgotten the day a new session opened. So the turn plan asked again for what the
 * record already held, and the count of asks started again at nought.
 *
 * This is the one view the turn plan decides from. Each session's row still holds only what was
 * established in that session; this puts the earlier ones under it:
 *   - who they are, from any session, or from what they said about themselves on their own row;
 *   - every field given, and every field they said they cannot give (a value given later wins);
 *   - every subject covered, every challenge put, every steer they gave;
 *   - every ask, so the limit of two holds across sessions.
 * The claims and their holes stay this session's: a claim is pushed in the conversation it was made
 * in, and a hole is keyed with its session so two sessions' claims never share a count.
 *
 * Nothing here is matched by words. What they gave was read by the model when they said it (the
 * fills, the covered subjects, who they are); this only remembers it.
 */
export function acrossTheirSessions(
  earlier: (WhatWeHave | null | undefined)[],
  now: WhatWeHave | null | undefined,
  inTheirOwnWords?: { role?: string | null; organisation?: string | null } | null,
): WhatWeHave {
  const here = now ?? nothingYet();
  const all = [...earlier.filter((x): x is WhatWeHave => !!x), here];
  const union = (pick: (n: WhatWeHave) => string[] | undefined) => {
    const out = Array.from(new Set(all.flatMap((n) => pick(n) ?? [])));
    return out.length ? out : undefined;
  };
  const filled = union((n) => n.filled);
  const given = new Set(filled ?? []);
  const cannotSay = union((n) => n.cannotSay)?.filter((id) => !given.has(id));
  const askedFields = all.flatMap((n) => n.askedFields ?? []);
  let who: WhatWeHave['who'] = undefined;
  const fromTheirRow = { role: inTheirOwnWords?.role?.trim() || null, organisation: inTheirOwnWords?.organisation?.trim() || null };
  for (const w of [fromTheirRow, ...all.map((n) => n.who)]) {
    if (!w) continue;
    const kept = Object.fromEntries(Object.entries(w).filter(([, v]) => typeof v === 'string' && v.trim()));
    if (Object.keys(kept).length) who = { ...(who ?? {}), ...kept };
  }
  return {
    ...here,
    asked: union((n) => n.asked),
    challenged: union((n) => n.challenged),
    covered: union((n) => n.covered),
    filled,
    cannotSay: cannotSay?.length ? cannotSay : undefined,
    askedFields: askedFields.length ? askedFields : undefined,
    answers: all.reduce((sum, n) => sum + (n.answers ?? 0), 0),
    ...(who ? { who } : {}),
  };
}

/** The one worth raising next, or null where there is nothing missing that matters. */
export function theGapWorthRaising(state: WhatWeHave): Gap | null {
  return whatIsMissing(state)[0] ?? null;
}

/**
 * MERGING A TURN INTO WHAT WE ALREADY HAVE.
 *
 * A later answer usually FILLS a field rather than making a new claim: "increase their incomes by
 * 30%" then "sales records" is one target with a verification, not two claims. Matched on id where
 * the extractor gives one it has seen, and otherwise appended.
 *
 * Fields are only ever filled in, never overwritten with nothing - a turn that does not mention the
 * date must not erase the date.
 */
export function withThisTurn(state: WhatWeHave, said: Claim[], wasARemark: boolean): WhatWeHave {
  const claims = state.claims.map((c) => ({ ...c }));
  for (const incoming of said) {
    const at = claims.findIndex((c) => c.id === incoming.id);
    if (at === -1) {
      claims.push({ ...incoming });
      continue;
    }
    const before = claims[at];
    /* A sharpen carries no words and no kind - see the two arrays in noteWhatTheySaid - so those
       fall through to what is already held rather than blanking it. */
    claims[at] = {
      ...before,
      /*
       * THE FIRST WORDS THEY USED FOR IT ARE THE CLAIM, AND THEY ARE NOT OVERWRITTEN.
       *
       * My first version let the newest words win, on the theory that a restated claim is a
       * sharpened one. Proven wrong on a live replay of her own five answers: the extractor kept
       * reusing one id, so the claim's words walked from "run interventions to impact 30k women
       * farmers" to "getting data from the women before and after the intervention" while the
       * measure and number from the earlier turns stayed attached. One claim, three subjects, and
       * the 30% target gone.
       *
       * A later turn adds FIELDS. It never renames the thing. If they are talking about something
       * else, that is a different claim and it needs a different id - which the extractor is now
       * told explicitly.
       */
      kind: incoming.kind ?? before.kind,
      measure: incoming.measure ?? before.measure ?? null,
      number: incoming.number ?? before.number ?? null,
      baseline: incoming.baseline ?? before.baseline ?? null,
      verification: incoming.verification ?? before.verification ?? null,
      owner: incoming.owner ?? before.owner ?? null,
      date: incoming.date ?? before.date ?? null,
      place: incoming.place ?? before.place ?? null,
    };
  }
  return {
    ...state,
    claims,
    remarks: state.remarks + (wasARemark ? 1 : 0),
    answers: state.answers + (wasARemark ? 0 : 1),
  };
}

/* ------------------------------------------------------------------------------------------------
 * WHAT THE CONVERSATION IS TOLD ABOUT IT
 * ---------------------------------------------------------------------------------------------- */

/** How each hole is put to somebody, in the words the turn should use. */
const HOW_TO_RAISE: Record<GapKind, (g: Gap) => string> = {
  'measure-cannot-be-verified': (g) =>
    `They have named something to hit but nothing that would show it: ${g.because}. Ask where that figure would come from - whose records, which system, who reads it - and if the honest answer is that nobody collects it, say so plainly rather than moving on.`,
  'target-has-no-measure': (g) =>
    `They have named a goal with nothing in it that goes up or down: ${g.because}. Ask what they would look at to know it had happened.`,
  'number-has-no-baseline': (g) =>
    `They have given a change with no starting point: ${g.because}. Ask what it is now. A change nobody can measure from is not a target, and at the end of this it will not be claimable.`,
  'nobody-said-who-they-are': () =>
    /* Not "before anything else": that put this hole ahead of the claim in front of the turn, and Lerato was asked which depots she covers when the count sheet was the thing to ask for (M16). */
    'Nobody has said what this person does. Everything else they tell you has to be read against it, so ask in one short question, once you have asked about what they just told you.',
  'plan-has-no-owner': (g) =>
    `They have described something being done with nobody named as doing it: ${g.because}. Ask who.`,
  'plan-has-no-date': (g) =>
    `They have described something being done with no date on it: ${g.because}. Ask by when.`,
};

/**
 * THE ONE THING WORTH ASKING ABOUT NEXT, AND WHY.
 *
 * This is what replaces "ask the next item on the brief". The brief is still the floor - where
 * nothing is missing from what they have said, the conversation goes back to it - but where
 * something IS missing, the hole is more useful than the next unasked heading. Measured on a
 * hundred real conversations, the old arrangement asked about volumes 62 times and about how people
 * vet each other 15 times, on a check-in whose strongest finding was that nobody can vet anybody.
 *
 * It never overrides what somebody just said: the rule below says answer them first. It decides
 * what to ASK, not what to ignore.
 */
/** The words for the turn, and the hole they put to them so the note can count the ask. */
export function theHoleToAskAbout(state: WhatWeHave | null | undefined): { text: string; gap: Gap } | null {
  if (!state) return null;
  const gap = theGapWorthRaising(state);
  if (!gap) return null;
  const quoted = gap.about ? ` Their words for it: "${gap.about}".` : '';
  const text = [
    'THE MOST USEFUL THING MISSING FROM WHAT THEY HAVE SAID:',
    `${HOW_TO_RAISE[gap.kind](gap)}${quoted}`,
    '',
    'Answer whatever they just said first. Then this, unless they have raised something that matters more - in which case follow that and this will still be here next turn.',
    'Ask it as one question. Do not stack it with anything else.',
  ].join('\n');
  return { text, gap };
}
