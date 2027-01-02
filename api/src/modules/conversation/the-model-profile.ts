/**
 * ONE MODEL PROFILE, KEYED BY MODEL NAME (Halden round 3 fix plan, group 2; R96).
 *
 * Every setting that depends on which model runs lives here and nowhere else: the region it answers in, how it takes a thinking
 * budget, how much room each kind of call has to answer, how long each kind of call is waited for, whether it can cache the fixed
 * instructions, and which model a person talks to. Moving to gemini-4-neon took four separate fixes (R79, 892cf92ee, 8295c8ccf,
 * 075cda726) because these lived in six places, and a live turn kept a 20-second wait that suited gemini-2.5-flash: 191 calls were
 * cut at 20 seconds in round 2, and Zainab's words were lost with one of them.
 *
 * GEMINI_MODEL names the profile. A model with no profile does not start (AnthropicService's constructor). Switching models is in
 * docs/switching-the-model.md.
 */

export type ThinkingForm = 'tokens' | 'level';

export interface TheModelProfile {
  /** The Vertex region it answers in. gemini-4-neon answers on "global" only. */
  region: string;
  /** How it takes a thinking budget: a number of tokens (the 2.x models), or a level, LOW, MEDIUM or HIGH (gemini-4-neon refuses a number). */
  thinking: ThinkingForm;
  /** The thinking budget, in tokens, for a turn a person is waiting on. */
  thinksOnATurn: number;
  /** The most thinking, in tokens, the model takes: a bigger budget is refused. */
  thinksAtMost: number;
  /** Room to answer, in tokens. Thinking is drawn from the same room. */
  room: {
    /** A conversation reply. */
    aTurn: number;
    /** A small read while a person waits (`fast`). */
    aReading: number;
    /** A report, a board, a document, a workbook worked out with code. */
    aRead: number;
    /** A whole report from a year of documents (`long`). */
    aLongRead: number;
  };
  /** How long each kind of call is waited for, in milliseconds, before it is cut off. A call cut off is not asked again (worthWaitingOut), except a live stream that has said nothing yet. */
  waits: {
    /** A conversation reply, and a reply stream opening. */
    aTurn: number;
    /** A small read while a person waits (`fast`). */
    aReading: number;
    /** Ask's answer from the record. */
    anAnswer: number;
    /** A report, a board or a document read, with nobody waiting. */
    aBackgroundRead: number;
    /** A workbook worked out with code, a year of documents, a hundred accounts read as one picture. */
    aWorkbook: number;
  };
  /** Whether it supports an explicit context cache for the fixed instructions (the-fixed-instructions-are-cached.ts). */
  caches: boolean;
  /** The model a person talks to when this one is GEMINI_MODEL. Reports, synthesis and extraction stay on this one. */
  aPersonTalksTo: string;
}

/** What gemini-2.x has run with since September 2026: measured then, and unchanged here. */
const ROOM = { aTurn: 8192, aReading: 8192, aRead: 32768, aLongRead: 65536 };
const GEMINI_2_WAITS = { aTurn: 20_000, aReading: 20_000, anAnswer: 60_000, aBackgroundRead: 180_000, aWorkbook: 480_000 };

export const THE_MODEL_PROFILES: Readonly<Record<string, TheModelProfile>> = {
  'gemini-2.5-pro': { region: 'us-central1', thinking: 'tokens', thinksOnATurn: 256, thinksAtMost: 32768, room: ROOM, waits: GEMINI_2_WAITS, caches: true, aPersonTalksTo: 'gemini-2.5-flash' },
  /* Flash answers fastest with no thinking at all: 0.65s to the first word against 2.3s with a 256 budget (10 September 2026). */
  'gemini-2.5-flash': { region: 'us-central1', thinking: 'tokens', thinksOnATurn: 0, thinksAtMost: 24576, room: ROOM, waits: GEMINI_2_WAITS, caches: true, aPersonTalksTo: 'gemini-2.5-flash' },
  'gemini-2.0-flash': { region: 'us-central1', thinking: 'tokens', thinksOnATurn: 0, thinksAtMost: 0, room: ROOM, waits: GEMINI_2_WAITS, caches: true, aPersonTalksTo: 'gemini-2.0-flash' },
  /*
   * gemini-4-neon (27 November 2026). It answers on the "global" endpoint only, takes a thinking level, and has no explicit context
   * cache ("does not support explicit context caching", 76 times in round 2's log, R77). It thinks and writes more slowly than 2.5:
   * 42 to 62 seconds on a report a quarter the size of a real one, and in round 2 a live reply was cut at 20 seconds 84 times and a
   * small read 107 times, and a background read at 180 seconds 227 times. Nobody waits on a background read, so its ceiling is
   * generous; a live turn is waited for long enough to land, and a stream that has not opened is still asked again.
   */
  /*
   * Its thinking is a level, not a budget, so extract() cannot cap it (theThinkingThatLeavesRoom only reaches a budget). At HIGH it thought
   * all 32,768 tokens of a read's room twice on a check-in of 31 items and wrote nothing (the 20-day rebuild-39, 24 December 2026). Its
   * reads have the long room, and the background wait the long room needs, so the answer always has room after the thinking. A small read
   * has a read's room for the same reason: Ask's answer to Fatima's "Give me a snapshot of where things stand right now" thought all 8,192
   * tokens six times in a row and wrote nothing, so it came only after the report she had asked for before it (recording 14, F2.8).
   */
  'gemini-4-neon': {
    region: 'global',
    thinking: 'level',
    thinksOnATurn: 256,
    thinksAtMost: 32768,
    room: { ...ROOM, aReading: ROOM.aRead, aRead: ROOM.aLongRead },
    waits: { aTurn: 45_000, aReading: 45_000, anAnswer: 90_000, aBackgroundRead: 600_000, aWorkbook: 600_000 },
    caches: false,
    aPersonTalksTo: 'gemini-4-neon',
  },
  /*
   * gemini-3.8-flash (1 January 2027). From Google's pages: it answers on global, us and eu, and not on
   * us-central1; it takes a level, LOW, MEDIUM or HIGH, and refuses MINIMAL; it writes at most 65,536 tokens; and it can cache explicitly.
   * On "us" what people write is processed in the United States, as on us-central1; "global" promises no place at all (Google's pages on
   * locations and data residency, read 2 January 2027).
   * Its thinking cannot be capped either, so it has neon's room. ITS WAITS ARE NOT MEASURED: they are
   * neon's, long enough that a slow answer shows in the log as slow, and is not cut. Measure them on real use, and put its own here.
   */
  'gemini-3.8-flash': {
    region: 'us',
    thinking: 'level',
    thinksOnATurn: 256,
    thinksAtMost: 32768,
    room: { ...ROOM, aReading: ROOM.aRead, aRead: ROOM.aLongRead },
    waits: { aTurn: 45_000, aReading: 45_000, anAnswer: 90_000, aBackgroundRead: 600_000, aWorkbook: 600_000 },
    caches: true,
    aPersonTalksTo: 'gemini-3.8-flash',
  },
};

/**
 * THE MODEL THE NEW CONVERSATION SPEAKS WITH, its opening, its replies and its closing words, whatever GEMINI_MODEL names (2 January 2027). It was built and measured on it, and the reports, the
 * patterns, the board and Ask were better on gemini-2.5-pro: on the 24 scenarios the patterns found fell from 55 to 4 on this one. Named here and nowhere
 * else; its region, waits and room are its profile's, as for any model. Only for whom NEW_CONVERSATION_FOR names.
 */
export const THE_ONE_CALL_RUNS_ON = 'gemini-3.8-flash';

/** The profile for this model, or a refusal that says what to do. */
export function theModelProfile(model: string): TheModelProfile {
  const named = String(model ?? '').trim();
  const profile = THE_MODEL_PROFILES[named];
  if (!profile) {
    throw new Error(`"${named}" has no model profile in the-model-profile.ts, so nothing knows its region, thinking form, room or waits. Add one first (docs/switching-the-model.md).`);
  }
  return profile;
}
