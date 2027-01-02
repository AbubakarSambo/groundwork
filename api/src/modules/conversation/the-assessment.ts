/**
 * ONE ASSESSMENT PER CONVERSATION (Hafsah's brief of 31 October 2026, layer 1; docs/fix-plan.md, "One assessment per conversation").
 *
 * WHAT IT IS. After a setup or a check-in is finished, one model call reads the whole conversation and fills every part of
 * Hafsah's list: what it was, a summary, each piece of work and how it moved, each claim and whether it is proved, each
 * promise in the person's own words, each number with its unit, the people and organisations, dates, decisions, blockers
 * and waits, corrections, documents, for setup the objective and everything around it, what the person actually did (role
 * signals), the area each item belongs to, observations (never judgements), the facts compared with that person's last
 * assessment, what is still open, and everything else. Every item carries the person's own words, the message it came from,
 * who may see it, and its history when it is corrected.
 *
 * THE COMPLETENESS CHECK. Every message the person sent is matched to items, or marked "nothing to record". Anything the
 * first read left unmatched is read again on its own (a second call only for those), and anything still unmatched is kept
 * whole, in their words, under everything else. Only then is the assessment marked ready, so nothing they said is lost.
 *
 * WHERE IT LIVES. `CheckIn.sessionReport`, the per-session Json column that setup already wrote its report into. The
 * assessment is kept there as a versioned envelope, and setup's report stays inside it whole, as `reportTheyRead`, so the
 * report a lead read at the end of setup opens exactly as before. `theReportTheyRead` is the only way the column is served
 * (a-transcript-serves-only-what-is-theirs.ts and getSessionReport), so the assessment itself reaches nobody.
 *
 * ITS DRAFT. The per-turn note (`CheckIn.whatWeHave`) and the end card's single extraction (`ConversationTurn.recordDraft`)
 * are given to the read as its draft, so no new call is added during the conversation.
 *
 * This file is pure: the shape, the envelope, the prompt, the material, the reading of the answer and the completeness
 * check. assess-the-conversation.ts loads, calls and stores.
 */
import { createHash } from 'crypto';
import { WHEN_TWO_ACCOUNTS_DISAGREE } from './plain-words';
import { READ_WHAT_THEY_PROMISED } from './what-they-said-they-would-do-next';
import { READ_WHAT_HAPPENED, theDayTheReadingGave } from './what-happened-to-what-they-said';

export const THE_ASSESSMENT_KIND = 'assessment' as const;
export const THE_ASSESSMENT_VERSION = 1 as const;
/** The PromptVersion key of the assessment's instructions. Seeded on start (prompts/the-prompts-read-through-get-active.ts, D-042), so the version that ran is recorded. */
export const ASSESSMENT_PROMPT_KEY = 'assessment';

/**
 * WHEN A WAIT BEGAN, AS THE ASSESSMENT READS IT (fix plan 17, W2; decided for the client): the day the person first asked the holder, or first
 * said they were waiting on them, never the day the problem began or something fell due. The one sentence, read by the assessment and by the
 * data step that reads the stored waits again (qa/groundwork-20day/tools/when-waits-began-read-again.ts).
 */
export const WHEN_A_WAIT_BEGAN_MEANS = '`since` is when the wait began, as they said it or as a document they sent shows it: the day they first asked the one holding it for the thing, or first said they were waiting on them ("I asked Halima on Tuesday" is that Tuesday; "I have been waiting on Harriet since 4 January" is 4 January; a ministry\'s acknowledgement of their application, dated 14 October, that they send with the wait is 14 October, never the day they sent it). It is never the day the problem itself began ("the paper ran out on Thursday") and never the day something fell due ("the service was due on Wednesday"). Where their words or the document say which year, `since` has the year too ("November last year", said in 2026, is "November 2025"); otherwise it has none. `sinceDay` is that day as a date (YYYY-MM-DD), worked out from their words, their documents and the day of the conversation; null when neither says they asked or waited from an earlier day, and then the wait began the day they said it.';

import { THE_PARTS_OF_A_JOB } from './the-parts-of-a-job';
export { THE_PARTS_OF_A_JOB };

/** How the conversation ended. */
export type HowItEnded = 'finished by the person' | 'closed by the clock' | 'declined' | 'setup saved' | 'missed' | 'still open';

/**
 * WHO MAY SEE AN ITEM, decided by the item's kind in code, never by the model (privacy is a fixed rule, CLAUDE.md).
 *   - 'the people in this check-in': what a person says in a check-in can be shown word for word to the people in it.
 *   - 'the lead only': the lead's private notes on each person, the team as the lead described it, risks the lead named,
 *     observations and role and focus reads (a participant never reads the lead's judgement).
 *   - 'the person only': something about the speaker's wellbeing rather than their work (their health, their family, grief, distress:
 *     "My mum is in hospital"). Read by the speaker alone: never a record line, a board line, a report line or Today, and never the
 *     lead's (Hafsah, batch 2: distress is never a work line).
 *   - 'the lead and whom it is about': a remark the lead makes about a named person (how they work, their effort, conduct or ability, or
 *     their figures against what is expected of them), in her own check-ins or in her update in setup. Read by the lead and that person
 *     only, never the rest of the team, in every reader (Hafsah, batch 2, item 1). A fact about the work, even on that person's work ("the
 *     thermostat was fitted"), is not a remark about them and is read by the people in the check-in (Hafsah, 22 December, D-03-R21-02):
 *     which is which is the read's (`aboutWhom`, rule 4). Whom it is about is the item's `aboutParticipantId`; when the name cannot be
 *     matched to one person, nobody but the lead.
 *   - 'the person and who hears a complaint': what a team member said against the person who runs the check-in, and everything
 *     read from the same messages (Hafsah, 3 November 2026). Never the lead; the person, and the admin or HR person who hears it
 *     (a-complaint-about-the-lead.ts).
 */
export type WhoMaySee = 'the people in this check-in' | 'the lead only' | 'the person only' | 'the person and who hears a complaint' | 'the lead and whom it is about';
/** What the lead says about a named person's work: the lead and that person only. */
export const THE_LEAD_AND_WHOM_IT_IS_ABOUT: WhoMaySee = 'the lead and whom it is about';
/** Who may see a complaint about the lead and what came with it. */
export const KEPT_FROM_THE_LEAD: WhoMaySee = 'the person and who hears a complaint';

/** One message the person sent, numbered from 1 in the order they sent it. Setup's words come first, then the check-in's. */
export interface AMessage {
  n: number;
  /** The ConversationTurn id, or null for a setup message (setup's own turns are kept in LeadSetupWords, not as turns). */
  turnId: string | null;
  where: 'setup' | 'check-in';
  at: string | null;
  /** True for a message she typed in setup that the read named as her own update: it is her first check-in (theTwoPartsOfSetup). */
  saidInSetup?: true;
}

export interface AHistoryStep {
  /** When it changed. */
  on: string;
  /** The check-in whose assessment changed it. */
  inCheckInId: string;
  /** What it said before. */
  said: string;
  /** What it says now. */
  nowSays: string;
  /** Whether the change is backed by proof or the record. */
  backed: boolean;
  /** Who asked for it, where it was not said in a check-in (a correction in Ask): their sign-in id. */
  by?: string | null;
  /** Where the correction was made: in a check-in (the default) or in Ask, on a line they were shown. */
  where?: 'check-in' | 'ask';
}

/** What every item carries. */
export interface AnItem {
  id: string;
  /** The person's own words, as they typed them. */
  words: string;
  /** The messages it came from. */
  from: number[];
  /**
   * The messages of those its own words are in, word for word (theItems). An item can come from two messages and hold the words of
   * only the later one: Lerato's "Kisumu stock count done" of 9 November was read with her plan of 4 November as one open item, and
   * dated 4 November (Msingi round 7, R7-1). When it was said is read from these (whenItWasSaid). Missing on an older assessment.
   */
  saidIn?: number[];
  whoMaySee: WhoMaySee;
  /** Its history when it was corrected, oldest first. */
  history?: AHistoryStep[];
  /**
   * Settled by the person who runs the check-in, in their own words to Groundwork ("Faith's waiver is settled, no need to keep asking"): a
   * question nobody is asked again and a claim nobody is asked to prove, read so by everything that reads the item. Who, their user, the day.
   */
  settledByTheLead?: { who: string; by: string | null; on: string };
  /** True where the words were found word for word in the messages they point at. */
  saidWordForWord: boolean;
  [field: string]: unknown;
}

export interface TheSetupPart {
  objective: AnItem[];
  success: AnItem[];
  team: AnItem[];
  timing: AnItem[];
  rules: AnItem[];
  risks: AnItem[];
  /** How the lead means to get there. */
  strategy: AnItem[];
  /** Anything else she said about the work that the team should know, something between two people included. */
  notes: AnItem[];
  privateNotes: AnItem[];
}

export interface ComparedWithLastTime {
  /** The assessment compared against, or null when this is their first. */
  previousCheckInId: string | null;
  previousOn: string | null;
  promisesDue: AnItem[];
  figuresChanged: AnItem[];
  workMoved: AnItem[];
  blockers: AnItem[];
  repeated: AnItem[];
  disagreements: AnItem[];
}

/**
 * THE DAY AN ITEM WAS SAID, the one rule every surface dates their words by (Msingi round 3, M22, U12 and U14): the earliest of the messages
 * its own words are in (saidIn), else of the messages it came from, not the day its session opened or closed. "Compressor failed overnight" came by email on 16 November into a session that
 * opened on 11 November, and the board said "On 11 November"; Tobi's first answer on Wednesday 4 November was dated by the session's close,
 * Thursday 5 November. `otherwise` (the session's day) stands only where the item points at no dated message, such as setup's words.
 */
export function whenItWasSaid(a: { messages?: AMessage[] | null } | null | undefined, item: { from?: unknown; saidIn?: unknown } | null | undefined, otherwise: string | null): string | null {
  /* The messages its own words are in, where they are known; else every message it came from. */
  const saidIn = Array.isArray(item?.saidIn) && item!.saidIn.length ? (item!.saidIn as number[]) : null;
  const from = new Set(saidIn ?? (Array.isArray(item?.from) ? (item!.from as number[]) : []));
  const at = (a?.messages ?? []).filter((m) => from.has(m.n) && m.at).map((m) => String(m.at)).sort()[0];
  return at ?? otherwise;
}

/** The sections that are lists of items, in the order of Hafsah's list. */
export const THE_ITEM_SECTIONS = [
  'workUpdates', 'claims', 'promises', 'numbers', 'people', 'dates', 'decisions', 'blockers', 'corrections', 'documents',
  'roleSignals', 'areas', 'observations', 'stillOpen', 'everythingElse', 'targets',
] as const;
export type AnItemSection = typeof THE_ITEM_SECTIONS[number];
export const THE_SETUP_SECTIONS = ['objective', 'success', 'team', 'timing', 'rules', 'risks', 'strategy', 'notes', 'privateNotes'] as const;
export const THE_COMPARED_SECTIONS = ['promisesDue', 'figuresChanged', 'workMoved', 'blockers', 'repeated', 'disagreements'] as const;

export interface TheAssessment {
  kind: typeof THE_ASSESSMENT_KIND;
  version: typeof THE_ASSESSMENT_VERSION;
  /** About it: who, which check-in, date and time, channel, how it ended. */
  about: {
    checkInId: string;
    groundId: string;
    participantId: string;
    who: string;
    isTheLead: boolean;
    checkIn: string | null;
    sessionNumber: number;
    startedAt: string | null;
    endedAt: string | null;
    channel: 'the app' | 'WhatsApp' | 'the API' | 'setup' | 'not known';
    howItEnded: HowItEnded;
  };
  /** Two or three plain sentences. */
  summary: string;
  workUpdates: AnItem[];
  claims: AnItem[];
  promises: AnItem[];
  numbers: AnItem[];
  people: AnItem[];
  dates: AnItem[];
  decisions: AnItem[];
  blockers: AnItem[];
  corrections: AnItem[];
  documents: AnItem[];
  setup: TheSetupPart | null;
  roleSignals: AnItem[];
  /** The role they are actually playing, against the role they were given, read from this conversation only. */
  roleAgainstGiven: { given: string | null; playing: string | null; fits: 'fits' | 'differs' | 'cannot tell' } | null;
  areas: AnItem[];
  observations: AnItem[];
  comparedWithLastTime: ComparedWithLastTime;
  stillOpen: AnItem[];
  everythingElse: AnItem[];
  /** What the check-in as a whole, and each person in it, is aiming at, read by the rules for aims (READ_THE_AIMS). */
  targets: AnItem[];
  /** The messages, numbered, and which were marked "nothing to record". */
  messages: AMessage[];
  nothingToRecord: number[];
  /** The completeness check, as it ran. */
  completeness: {
    messages: number;
    matchedByTheFirstRead: number;
    addedByTheSecondRead: number;
    keptWhole: number;
    ready: boolean;
  };
  /** Which instructions ran: the stored PromptVersion's id, or the file's words by their hash. */
  promptVersionId: string | null;
  promptFromFile: string | null;
  /** The cost and the time, for the with-against-without test. */
  /* `readyAt` is said once, when the assessment and what was read from it are ready (theAssessmentIsReady), never when it is built: a
     report reads an answer as new by it, and a build stamp made the hourly catch-up write the report for an answer whose own event was
     about to write it again (month run 11, 12 December 2026). */
  measure: { modelCalls: number; msFromCloseToReady: number; readyAt?: string; modelFailed: boolean };
  /** Layer 2: patterns across this person's assessments, computed when this one was written. Never decided inside one. */
  acrossTime?: unknown;
  /** Layer 3: the next step for each pattern, tracked from assessment to assessment. */
  interventions?: unknown[];
  /** The lead's marks on its layer-2 patterns, by the pattern's id (the-leads-mark-on-a-pattern.ts), carried to the next one. */
  theLeadsMarks?: unknown;
  /**
   * WHAT IS KEPT FROM THE LEAD (Hafsah, 3 November 2026): a team member's complaint about the person who runs the check-in, and every
   * item read from the same messages, taken out of every section above so no reader of them can serve it to the lead. `messages` are
   * the messages it came from. Read only by the person and whoever hears a complaint (the-facts-on-record.ts).
   */
  keptFromTheLead?: { items: AnItem[]; messages: number[] } | null;
}

/* ---------------------------------------------------------------------------------------------------------------------
 * THE ENVELOPE. One reader and one writer for the column, so the column has one owner.
 * ------------------------------------------------------------------------------------------------------------------- */

export interface TheStoredColumn extends TheAssessment {
  /** Setup's report, exactly as the lead read it at the end of setup, when there was one. */
  reportTheyRead?: unknown;
}

/** The assessment kept in the column, or null when the column holds none (an older setup report, or nothing). */
export function theAssessmentIn(column: unknown): TheStoredColumn | null {
  const c = column as any;
  return c && typeof c === 'object' && c.kind === THE_ASSESSMENT_KIND && typeof c.version === 'number' ? (c as TheStoredColumn) : null;
}

/**
 * THE REPORT A PERSON READ, WHICH IS ALL OF THE COLUMN ANYBODY IS EVER SERVED. An older setup report is the whole column; in
 * the envelope it is `reportTheyRead`; an assessment with no report under it serves nothing.
 */
export function theReportTheyRead(column: unknown): unknown {
  if (column == null) return null;
  const a = theAssessmentIn(column);
  if (!a) return column;
  return a.reportTheyRead ?? null;
}

/** The column to write: the assessment, with the report the person read kept inside it whole. */
export function theColumnWith(assessment: TheAssessment, columnBefore: unknown): TheStoredColumn {
  const report = theReportTheyRead(columnBefore);
  return { ...assessment, ...(report != null ? { reportTheyRead: report } : {}) };
}

/* ---------------------------------------------------------------------------------------------------------------------
 * WHO MAY SEE EACH SECTION.
 * ------------------------------------------------------------------------------------------------------------------- */

/*
 * SETUP BELONGS TO WHOEVER RUNS THE CHECK-IN (Hafsah, 4 November 2026: "setup stays private to whoever runs the check-in. Only what's
 * meant for the team (targets, rules, expectations) is shared, through the proper places"). So every part of setup is the lead's,
 * not only the team, the risks and her private notes: the targets reach the team as the check-in's targets, and the rules and what
 * success looks like as the lines of References and resources (keepWhatSetupGave), never as her words.
 */
const THE_LEADS_ONLY: ReadonlySet<string> = new Set(['observations', 'roleSignals', 'areas', 'compared.disagreements']);

/**
 * THE ONE RULE FOR WHO MAY SEE AN ITEM: by what it is and whom it is about, not only the section it sits in (Hafsah, batch 2, item 1).
 * What it is about is the read's (rule 4): `wellbeing` and `aboutWhom` on the item. Who may then read it is fixed here, because it is
 * privacy.
 */
export function whoMaySee(section: string, item?: { wellbeing?: unknown; aboutWhom?: unknown }, speakerIsTheLead = false): WhoMaySee {
  if (section === 'aboutTheLead') return KEPT_FROM_THE_LEAD;
  if (item?.wellbeing === true) return 'the person only';
  if (section.startsWith('setup.') || THE_LEADS_ONLY.has(section)) return 'the lead only';
  if (speakerIsTheLead && typeof item?.aboutWhom === 'string' && item.aboutWhom.trim()) return THE_LEAD_AND_WHOM_IT_IS_ABOUT;
  return 'the people in this check-in';
}

/**
 * AN AIM HELD BY A NAMED PERSON IS ABOUT THAT PERSON, NOT THE TEAM'S (run 9, 23 November). Lucy's setup line "Mary wants to aim higher on her own" was
 * read as an aim and kept as a team aim with nobody's name on it, so every person's read was given it as "the team's priorities" and said it back in
 * Sam's, Asha's and Amani's recap. What a lead says about a named person's aim stays between her and that person, so it is never kept as a shared
 * aim: it stays on the lead's own assessment, where its `whose` is the person and only she and that person read it. `whose` is the read's: "The team",
 * or the first name of whoever holds it. Nothing here is a word list: it asks only whether the holder is somebody other than the team or the speaker.
 */
export function anAimHeldByAnotherPerson(t: { whose?: unknown; target?: unknown }, speaker: string | null | undefined): boolean {
  const whose = String(t?.whose ?? '').trim().split(/\s+/)[0]?.toLowerCase() ?? '';
  const me = String(speaker ?? '').trim().split(/\s+/)[0]?.toLowerCase() ?? '';
  /* One with a number too (22 November): a number the lead gives a named person is that person's target, written once, with its owner, by
     the targets she sets for each person (readTheAimsAndExpectations). Kept here as well, it was a second, ownerless "Amani sells 10
     freezers a week." beside Amani's own "Sell 10 freezers a week", so the board counted the same target twice. */
  return !!whose && whose !== 'the' && whose !== me;
}

/**
 * WHOM EACH ITEM IS ABOUT, AS A PERSON ON THE CHECK-IN. The read names them as the speaker did ("remy Rep"); `match` finds the one
 * person (whoTheyMeant, which refuses a name two people share). An item the lead said about somebody gets their id; when nobody can be
 * matched it stays null, so only the lead reads it.
 */
export function withWhomEachItemIsAbout<T extends Pick<TheAssessment, AnItemSection | 'setup' | 'comparedWithLastTime'>>(parts: T, match: (name: string) => string | null): T {
  for (const i of everyItemIn(parts)) {
    if (i.whoMaySee !== THE_LEAD_AND_WHOM_IT_IS_ABOUT) continue;
    i.aboutParticipantId = match(String(i.aboutWhom ?? '')) ?? null;
  }
  return parts;
}

/*
 * THE RULES FOR WAITS AND FOR AIMS, which only the assessment reads. They lived in prompt-library.ts, and the prompt library imports, by
 * way of the first check-in's role read and the prompt seeds, modules that import this one: loaded from the library first, this file
 * built its instructions while those two were still undefined, and they went out without the rules for aims and for waits (one-source
 * audit, R3, 20 December). They live here now, where they are read.
 */
/**
 * Dependency (handoff) extraction. SHARED-mode grounds only, because handoffs
 * are a board object and a private ground has no board.
 *
 * This is the board's real differentiator: the critical path is not who is
 * behind, it is what is blocked on whom.
 *
 * Extracted from the OWN account of the person who is waiting. A dependency is
 * only recorded when the person themselves said they are waiting on something -
 * never one person asserting another's obligations without it appearing in their
 * own account of their own work.
 */
export const DEPENDENCY_EXTRACTION_PROMPT = `You are extracting HANDOFFS from ONE person's check-in transcript. A handoff is something this person says they are waiting on, or blocked by, in order to move their own work forward.

Only extract a handoff when THIS PERSON said they need something. Do not extract a handoff because they mentioned someone else owes something to a third party, and do not invent one from a general complaint. Where they say they have not asked for it yet, asking is still theirs to do and nobody is keeping them waiting, so leave it out.

For each handoff give:
- what: the thing they are waiting for, short and concrete, in their words ("the sales deck", "paying-user pricing", "staging access"). IT MUST READ AFTER THE WORD "FOR": the product writes "Ada is waiting for <what>", so it is a thing, never a clause. "Nobody has told us how this connects to anything" gives "an explanation of how this connects", not "how this connects to anything". Where they never said what they were waiting on, say that plainly ("something they have not named") and set namedTheThing to false.
- namedTheThing: true when they named the thing they are waiting on. False when they said they were waiting or stuck but never said on what. "I need the pricing from Sam" is true. "Waiting on someone else, been a few weeks" is false - it is a real handoff and they did not say what it was for.
- onName: the name of the person they are waiting on, exactly as they said it, or null if it is not a person (a process, an external party, a decision nobody owns yet).
- onLabel: when onName is null, who or what holds it, as a short description ("the client's legal team", "the importer", "the port authority"). IT MUST READ AFTER "FROM": the product writes "Ada needs <what> from <onLabel>", so it is never the thing itself again. "Waiting for the importer's IDF form" gives what "the importer's IDF form" and onLabel "the importer", never "the importer's IDF form filing".
- status: BLOCKING if they said they genuinely cannot proceed without it. WAITING if it is slowing them but other work is moving. CLEARED if they said it has since arrived or been resolved.
- then: what can go ahead once it clears, if they said, as one whole sentence with the work as its own subject, never "I" and never a piece ("then I can close the three orgs" is "The three orgs can be closed."). Null if they did not say.
- triedSaid: what they said they have already DONE about it, in their own words ("I emailed finance twice", "I called him on Tuesday", "I raised it with her manager"). This is what they DID, not what they intend to do. Null if they did not say.
- dueSaid: when they said it is due, or was promised, in their OWN words, copied exactly as they said them ("by Friday", "next week", "30 September", "before the audit"). Never reword it, shorten it or turn it into a date. Null if they gave no time.

A REQUEST IS A WAIT ON THE PERSON ASKED. Where they ask somebody to do something for them, the lead included ("Amani, could you ask the photographer to reshoot the sunset?", "Can you get the finance officer to sign the transfer form before Wednesday?", "If you see Janet, remind her my leave form is on her desk"), they are waiting on the person they asked: onName is that person (the lead by name), what is the thing they asked for, with whoever else it comes from in it ("the photographer to reshoot the sunset photos from the dhow jetty", "the finance officer's signature on the transfer form for the kiosk float"), and dueSaid is the day they asked for it by. The somebody else named in the request is never who they wait on.

A WISH IS NOT A HANDOFF. Something the person says would be useful, or wants to exist, is not something they are waiting on - nobody owes it to them and nobody can hand it over. "A shared, searchable layer like MarketView would help us" is a want, and extracting it produced a board that told a manager one of her people was waiting on a software product and advised her to go and speak to it. What they want built, what they wish existed, and what they would like to have access to one day are all left out. What somebody has promised them, or owes them, or is holding, is the whole of what belongs here.

Be conservative. If it is not clearly a handoff this person is waiting on, do not extract it. An empty list is a correct answer.`;

/**
 * HOW AN AIM IS READ: one plain sentence about whoever holds it, the number only where they said one, one aim per thing they are after.
 * One home for the rules: the conversation's assessment reads the aims by them (THE_ASSESSMENT_PROMPT's `targets`).
 */
export const READ_THE_AIMS = `   One item per aim, keeping what they said it is for.

   - aim: the aim as one plain, full sentence about whoever holds it, by name. It is read on its own beside the other aims, by the speaker and by everybody else on the check-in, so somebody who reads only this sentence should know who is aiming at what. "Bisi is aiming for 40 approved facilities this quarter", "The team is aiming for 500 trucks sold by the end of the year". Not "Sales objective", not "Sell 500 trucks" and not "approved facilities".

     Never "I", "we", "my", "the person" or "the speaker": the speaker is called by their first name, as the first line gives it. "I stop being invited to every single call" is "Nadia stops being invited to every single call". Where the aim is the whole team's, say "The team".

     Write every number the way a person reads it: "120 million naira", not "N120m" or "120000000"; "254,000", not "254k".

   - target: the NUMBER they are aiming at, where they said one. 500 for "sell 500 trucks by the end of the year". 150 for "150 each". Leave it out where no number was said: an aim without a number is a real aim and a wrong number is worse than none.

     THE NUMBER IS THE WHOLE POINT AND IT USED TO BE THROWN AWAY. A lead said "500 contracts, 150 each, and I have a target of 50", and what was stored was a name with no figure. Her board then read "No targets set yet, so there is nothing for this board to measure progress against" and "Movement: not tracked", about the numbers she had just given. There was nothing to track because nothing had been kept.

     Take the TOTAL they are aiming at, never what is done so far. "Nine of the forty are migrated" is a target of 40. "We are at 4,000 users and want 10,000" is 10000.

   - by: when they said it should be true by, in their words, where they said. "the end of the year", "March", "by Friday". Leave it out where they did not say.

   - reportsWhatIsDone: true where the number is what they say they have ALREADY DONE or got ("I sold 24 lanterns last week", "we signed 9 so far"), given as where they stand and not as something they are aiming at. A count of what is done against a total is this too: "Water point repairs, 3 of 8 done." and "Nine of the forty are migrated" say how far they have got, so reportsWhatIsDone is true, with the total as the target. That is a report against an aim, never an aim of its own, and it is not kept as one. Give it once, as this one item, and never an aim item beside it from the same line: "Kizirangfumbi sub-county has handed out 4,200 of its 6,000 nets." is one item, how far the work has got, and no aim. Leave it out where the number is only what they are aiming at.

   NEWS IS NOT AN AIM. A day that moved, a delivery that came late, or what arrived this week is how the work went, never what anybody is aiming at, and it is no target item at all. A day that moved on something they promised is what happened to that promise, and a new day they give for it is a promise.

   ONE AIM PER THING THEY ARE AFTER, NOT ONE PER SENTENCE. People circle the same objective three
   times while they work out how to say it: "selling trucks to customers", then "a contract and money
   in the bank", then "500 contracts". That is one aim getting sharper, not three aims. Read live, and
   it put all three on the board, two of them with no number, so a lead who named one objective got a
   list that looked like she had named several and could not track any of them.

   Collapse them. Keep the sharpest version - the one with the number, or failing that the one that
   says what would actually be true - and drop the rougher attempts at the same thing. Two aims that
   are genuinely different stay as two.

   Only what they actually said it is for. If they never said, return an empty list.

   A GOAL THE LEAD CHANGED IS THAT GOAL, NOT A NEW ONE. Where THE GOALS ON RECORD are listed, the lead can
   change them: "freezers are out of stock, so the goal this week is a waitlist of 50 names". When she
   changes a goal and says yes once Groundwork has said the change back (or asks for it plainly and agrees
   when it is put to her), the new aim carries:
   - replaces: the ids of every goal on record it takes the place of. Ten freezers a week for each of two
     people is two ids, both replaced by the one waitlist.
   - because: why it changed, in her words, as one plain sentence ("Freezers are out of stock until next month.").
   - onlyTheDay: true where all she changes is the day the goal is due, however she names it, with that day
     in dueOn as YYYY-MM-DD, worked out from the day of the check-in. No other goal moves unless she says so.
   - stopsTheWork: true where that reason stops the work itself (a stock-out, a closed road, a broken machine).
   Leave replaces out for an aim that sits beside the goals on record, and for a change she has not agreed to.
`;

/** What "taken further" means, the one wording: the assessment reads it into each wait, and a live check-in reads it from what was said. */
export const TAKEN_FURTHER_MEANS = 'they say they took it above the person it was with, or round them (to that person\'s manager or someone more senior, or another way past them); asking again, chasing, or calling the same person is false.';

/* ---------------------------------------------------------------------------------------------------------------------
 * THE INSTRUCTIONS. The promise and wait rules are the ones the separate readers used, quoted whole, so the rules have one
 * home and the assessment reads promises and waits exactly as they were read before.
 * ------------------------------------------------------------------------------------------------------------------- */

/**
 * WHEN A LATER WORD OF THEIRS REPLACES AN EARLIER ONE: the assessment's own rule (prompt key "assessment"), kept here once so the data tool that
 * marks earlier figures replaced (qa/groundwork-20day/tools/later-figures-replace-earlier.ts) reads the same words (fix plan 16, V1).
 */
export const A_LATER_FIGURE_IS_A_CORRECTION = "A figure that is a later one of theirs for the same thing as a figure they gave before (the same week's total given again, a count that went up) is also a correction, below, because it is where that thing stands now, whether or not they say it was wrong. A weekly figure said again in the same calendar week, Monday to Sunday, as the week beside each earlier line shows, is that week's figure given again, so the later one replaces the earlier one, whichever day of the week each was said.";
export const ONLY_THE_SAME_THING = "Only the same thing: two different events (a genset trip and a plug that tripped), a part and a total, the figures of two different calendar weeks, or what two different sessions, visits or days of work each added (36 people came on Wednesday, 31 on Friday) are not the same thing, and neither is somebody else's line. A later step of the same work is news beside what they said before, and replaces nothing they said that it does not speak of: \"The proposal went out.\" does not replace \"Early talks about a farming study in Ghana, about 50,000 dollars.\", because the study, the country and the amount still stand.";

/**
 * THE CALENDAR WEEK A DAY FALLS IN, MONDAY TO SUNDAY, said beside each earlier line the assessment and the data tool read, so "the same week"
 * is read from the calendar, never guessed (fix plan 16, V1: Achieng's 1,080, 760, 640, 710 and 815 dollars, all said in the week of Monday
 * 11 January, stood as five current figures beside her 730). `day` is the day the line was said, as YYYY-MM-DD or a date.
 */
export function theCalendarWeekOf(day: string | Date): string | null {
  const d = new Date(typeof day === 'string' ? `${day.slice(0, 10)}T12:00:00Z` : day);
  if (Number.isNaN(d.getTime())) return null;
  const monday = new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * 86_400_000);
  return `the week of Monday ${monday.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}`;
}

/** What a remark about a person is, and what a fact about the work is: one meaning, read by the assessment (`aboutWhom`) and by the
    correction check (a remark said to Ask is never news about the work). */
export const A_REMARK_ABOUT_A_PERSON = 'how they work, their effort, their conduct or their ability, or how their figures or performance stand against what is expected of them ("Remy is behind again" and "Remy has sold only 5 of his 10 units this month" are about Remy)';
export const A_FACT_ABOUT_THE_WORK = 'what was done, fitted, sent or delivered, a figure as it stands, and where a job is ("The thermostat on the Kigulya fridge was fitted on Monday", "Ruth sent the photo of the logger")';

export const THE_ASSESSMENT_PROMPT = [
  'You are writing the assessment of ONE conversation Groundwork has just finished with one person. It is internal: nobody reads it as it is. Everything else in Groundwork reads from it, so anything you leave out is lost.',
  '',
  'You are given the person\'s messages, numbered, each after the question it answered; what Groundwork noted during the conversation (a draft, which may be wrong or incomplete); the lines its end card took out (also a draft); and, where there is one, this person\'s previous assessment.',
  '',
  'FOR EVERY ITEM:',
  '  - `words` is the person\'s own words, copied exactly from their messages, as short as still makes sense. Never your paraphrase. Keep their punctuation and quotation marks. They are only the words about the work: a heading before them ("the invoices:"), a sign-off after them, or what they tell Groundwork about where or how to keep it is never part of them.',
  '  - `from` is the number of every message the item came from.',
  '  - Write any other field in plain, short English that a colleague with basic English understands. Where their words say "it", "that", "they", "him", "her" or "their buyer", write the other fields with what it stands for, by name, from the conversation ("the buyer at Naivas Sarit", "the Kasarani Foods submissions draft"), so the item reads right on its own. Never leave a bare pronoun in a field other than `words`.',
  '  - THREE THINGS ARE SAID IN `marks`, NOT ON THE ITEM: `aboutWhom`, `wellbeing` and `cannotBeTrue`. Add one entry to `marks` for an item that needs one of them, with that item\'s `words` copied exactly and the fields that apply. Most items need no entry.',
  `  - \`aboutWhom\`: for any item, the name of the one person it is about, as they named them, when it is a remark about that person rather than a fact about the work, and that person is somebody other than the person speaking: ${A_REMARK_ABOUT_A_PERSON}. A fact about the work is not about the person, even when it names them or it is their work, so leave it out: ${A_FACT_ABOUT_THE_WORK}. Leave it out too when it is about the speaker's own work, the team as a whole, or a customer.`,
  '  - `wellbeing`: true for any item about how somebody is in themselves rather than their work: their health, their family, grief, fear, distress or safety ("My mum is in hospital", "I am not coping"). It is never a work item, a claim or a blocker, and it is never in the summary.',
  '  - `cannotBeTrue`: for any item, a short plain reason when what they say cannot be true as they said it, read from their words, what you know of their work and the day of the conversation: far more than one person could do in the time they gave ("10,000 freezers sold by one sales rep in one day"), or a promise for a day that had already passed when they said it ("deliver on 20 October", said on 4 November). Otherwise leave it out. It is not doubt: an ordinary claim with no proof yet is "said", not this.',
  '',
  'EVERY MESSAGE IS ACCOUNTED FOR. Each message number must appear in the `from` of at least one item, or in `nothingToRecord` when it holds nothing to record (a greeting, "ok", a remark about Groundwork itself, what they tell Groundwork about where or how to keep what they said, such as which check-in it goes in or whose name it goes under ("Please put this in the Kampala clinic stock check-in, not the borehole one.", "Please put that down as from me."), a yes to something Groundwork offered to do for them, such as passing a request on, where the request is read from the words they made it in, or a polite answer to a polite question). Read each message together with the question it answered. An answer that nothing is in the way or stuck, or that they need nothing from the lead ("Nothing is stuck and I need nothing from you this week", or "No, nothing is in the way" after "Is anything in the way?"), is a real answer about the work: record it in their words under everythingElse, so the record shows they said it. It is about their work as a whole, never a claim about a topic it does not name (it is not "nothing is wrong with sales progress"). Where somebody says plainly that a named thing is fine or on track, that is a claim. A polite answer to a polite question ("No" after "Anything else?") is nothing to record. So are the words that only say goodbye, that they are done, that a summary read back to them is right ("No, nothing is wrong" after "Is anything wrong?" about it), or that there is nothing to add ("That is all from my side for now", "No, that\'s it from me this week.", "That\'s right, finish", "No, that is right", "Nothing else", "Done." after "Anything else?"), however they are worded, and wherever in a message they come. A short word that answers a question about a piece of work is never one of these: it is the answer, read with its question, and it goes on the record as such ("Done." or "Yes" after "Has the supplier sent the signed invoice?" says the signed invoice has come, in their word). A goodbye that signs off or says when they will next be in touch is a goodbye too ("Regards, Mercy", "I will speak to you when I am back on Tuesday morning", "Talk Tuesday"): it is how they end, not something they will do for the work. So is a reply that adds nothing a reader could use on its own: a heading with nothing after it ("Update from Masindi:"), or a bare answer such as "None yet." or "our target is 15." that only makes sense beside the question. Where such an answer, read with its question, does say something about the work, the item says what it means as a full sentence ("No customer has paid the deposit yet."), and the bare reply is never the line on its own. They are never progress, never a claim, never a promise, nothing to record, and they never go under everythingElse or stillOpen, even where they end the conversation with a question still open (the words of that question are the words of theirs it is about, never their goodbye). Where a message holds something about the work and you cannot tell which part it belongs to, record it under everythingElse rather than leave it out.',
  '',
  'THE SECTIONS:',
  '  - summary: two or three plain sentences on what this conversation established. Leave out anything they say against the person who leads this check-in.',
  '  - workUpdates: each piece of work mentioned, with its stage, its due day as YYYY-MM-DD, its details, and who will do it, as far as they said.',
  '  - claims: each thing they say is true or done, one claim to an item. Who does what, as they see it, is a claim: what they keep, what they hand over, and what they expect somebody else to take on, even where it is also about their job and in roleSignals. A reading or a fact and what they make of it are two claims, each with its own `proof` and only its own words: in "Sales were 40, 42 and 45 units. That\'s good for the season", with the till report, "Sales were 40, 42 and 45 units" is proved and "That\'s good for the season" is their judgement, said, unless something shows it too. `proof` is "proved" only when a file or a link of theirs that shows that claim itself is on record with the message it came in (shown under that message); a message that says a file is attached, with nothing on record under it, is their word; another person\'s word is never proof; otherwise "said". `proofIs` says what the proof is, or what they said it is where they say it is attached or sent with this message. `whatItIs` is "their own work done" when the claim is that a piece of their own work is done (moved, sent, counted, fixed, signed, paid, delivered); "something else proof could show" for anything else done or true that a document, a photo or another person could show, such as a reading or a fact about how things are, however near a file it was said (in "Sales were 40, 42 and 45 units. That\'s good for the season" with the till report, the sales are this and the season is not); "a term they set out" for an offer, a price, a condition or a term they set out as theirs to give or to ask, such as a quote, how and when they are paid, a start date, a notice period or a fee they propose; and "nothing proof could show" for something not done or still waited for ("I am still waiting for the file"), a plan, a feeling, a judgement or "on track". `proofAsked` is true when Groundwork asked them to show it, or they said they would send the proof. `theRecord` weighs the claim against WHAT OTHER PEOPLE IN THIS CHECK-IN HAVE SAID AND SENT, both ways round: "agrees" when somebody else\'s line or document bears it out, in whatever words, such as a recount that gives the same figure, a report or certificate that shows it happened, or a job card for the work, "says otherwise" when the two go against each other (one says a thing is done and the other, said on or after that day, says it has not happened, or that they are still waiting on that person for it or for what it should have given them, such as the signed delivery note for a delivery said to be made), and left out when nobody else has said anything about it. So where this person says they are still waiting on somebody for something that somebody\'s line says is done, that is a claim of theirs too, weighed against that line. Somebody else saying nothing is never "says otherwise", and neither mark says who is right. `otherLine` is the id of that line, such as "o3". Where it is the same claim as one in their previous assessment, `previousItem` is that item\'s id.',
  '  - promises: each thing somebody said they would do. `byThePerson` is true only for this person\'s own promises. For this person\'s own, the rules below apply. `whatTheWordsAre` says what the words are, read by their meaning: "promise" when they say they will do something (and by when, where they said); "status" when they say where the work stands now ("I am working on the count"), which is never a promise and belongs in workUpdates; "delivery" when they deliver or send something they promised ("all 120 invoices checked, list attached"), which is never a new promise, and is what happened to that promise in promisesDue. Only a "promise" is kept as something they will do.',
  `  - numbers: each figure as it stands at the end of this conversation, what it measures, its unit, and where it came from. Where they gave a figure and then another in its place ("We packed 40 crates", then "I checked, it is 38"), the one they now say is here and the earlier one is not. ${A_LATER_FIGURE_IS_A_CORRECTION}`,
  '  - people: each person and organisation mentioned, with their role, and how the speaker spoke of them (praise, criticism or neutral), only from their words. For a person on the check-in, `theirWork` says how the speaker spoke of that person\'s work: "credited" when the speaker says they did or moved something, or unblocked the speaker; "covered for" when the speaker did or picked up work that belongs to them; otherwise "none". A mention with no work attached ("I spoke to Dana") is "none". Who a message is addressed to or signed by is not a mention: a greeting, a sign-off or saying who is writing ("Hello Amara.", "Hi Amara, it is Chidi.", "Thanks, Joy") says nothing about the work, so it is no item in any section; only the rest of that message is read for items, and a message that is only that goes in nothingToRecord. A thank-you or another courtesy is the same even where it names a person or an organisation ("Thank you for thinking of Kilele Movers.", "Thanks for choosing us."): it is how they are polite, not a mention, and no item in any section.',
  '  - dates: each date or deadline, as they said it.',
  '  - decisions: each decision made or waiting, and who decides. `state` is "told of" for somebody else\'s decision they only tell of, such as what a committee, a client or a meeting agreed ("the minutes name the three people who will sign"); "made" or "waiting" is for their own or their team\'s.',
  '  - blockers: each thing this person is waiting on or blocked by. The rules below apply. What they ask Groundwork itself to do, such as to go through, read or sum up a file they send ("please go through it" with a contract), is never a wait on anybody, the lead included: Groundwork does it, and it is nothing to record. ' + WHEN_A_WAIT_BEGAN_MEANS + ' Where it is the same wait as one in their previous assessment, `previousItem` is that item\'s id. Where it is the very same thing as a wait on record (THE WAITS ON RECORD, given after the conversation: their own said before in other words, or somebody else\'s for the same thing), `sameAs` is that wait\'s id, read from what the words mean, never by matching them. `takenFurther` is true only when ' + TAKEN_FURTHER_MEANS,
  '  - corrections: anything they said the record, the board or Groundwork has wrong, and anything they now say in place of what they themselves said before about the same thing, whether they got it wrong (a day, a figure) or it has moved on since (a count that went up). It is written here as well as in the section the new words belong to, every time: "I mixed up the days, the choir sings on the 8th and not the 6th" is a date and a correction. It holds what it said, what it should say, and whether they backed it. Where it replaces their own words earlier in this conversation, go back to them first: `correctsMessage` is the number of the message where they first said it, and `correctsWords` is the whole sentence of that message, copied exactly from there, whether or not you kept an item for it. They often name the old day or figure more loosely the second time, so never take it from the message that corrects it. Then `shouldSay` is that sentence put right: the whole of what they said before as it stands now, in one plain sentence, keeping every part of it that still holds ("the 730 dollars of timesheets went to finance on Thursday 14 January", where only the day was wrong). Where it replaces lines they said in earlier check-ins, `replacesLines` holds the ids of those lines, such as e4. ' + ONLY_THE_SAME_THING,
  '  - documents: each file or link of theirs on record (shown under the message it came with): what it says, what it proves, and where it belongs. Where it proves a claim in their previous assessment, `provesItem` is that claim\'s id.',
  '  - targets: what the check-in as a whole is aiming at, and each number somebody is aiming at, by the rules for aims below. In every conversation, setup or check-in.',
  '  - herUpdate (only when setup material is given): the number of each of the lead\'s setup messages that gives her own update on the work, that is where things stand today and what is open, as far as she knows it. Read those messages into the sections above as you would any check-in: they are her first check-in. A message that only sets the check-in up (what it is for, who is in it, the targets, the rules, how often, her notes on people, what she wants to find out) is not in it, and is read only into setup.',
  '  - setup (only when setup material is given): the objective (the result the work is for, never an instruction about how the check-in should run, who should answer or what they should say, which is a rule), what success looks like, the team and their roles, working days and timing, rules and definitions, risks, the strategy (how the lead means to get there), notes (anything else about the work the team should know, something between two people included), and the lead\'s private notes on each person. Where a rule or a note says again a key fact she gave beside the conversation, `keyFacts` holds that key fact\'s id. Anything still to decide about the work goes under decisions, as waiting. Who runs this check-in, who set it up, who is in it and when it asks are how the check-in is set up, which the check-in itself holds and changes when they are settled, so none of them is ever a decision, a note or a rule here, even when the lead says it is still to be chosen. For each person on the team and each private note, `spokenOf` says how the lead spoke of that person (praise, criticism or neutral), only from her words.',
  '  - roleSignals: what the person actually did or talked about doing: tasks, decisions, who they dealt with, what they owned. Also each thing they said about their own job, with its `part`: "the name of their job" (a few words such as "sales representative", only if they said it), "what they are responsible for" (in their job, over this one piece of work), "what doing well looks like" (in their job), "who they depend on" (and who depends on them), or "what gets in their way". Anything else they did is "something they did". `words` are copied from ONE of their answers, exactly, never joined from two. A worry about a customer or a deal is not part of their job.',
  '  - roleAgainstGiven: from this conversation only, the role they are actually playing, and whether it fits the role they were given ("cannot tell" when the conversation does not show it).',
  '  - areas: each item tagged with the area of work it belongs to (a client, a product, a project, admin and so on), and whether it fits one of the team\'s priorities, where they are given. Dealing with something that went wrong in their own part of the work (a breakdown, stock at risk, an inspection, a loss) fits: it keeps what the priorities rest on, as any manager would see it. "no" is only for work that serves none of the priorities and protects nothing the team holds.',
  '  - observations: what you noticed, as facts and never as judgements: a vague answer, a question they avoided, signs of overload. Quote their words. At most one "a moment to coach": where this check-in shows one clear moment a good manager would coach on now, without waiting for it to happen again, such as somebody treating a warning sign in their own work as normal ("the machine stopped twice this week, but that is just how it is"). Raising a problem is them doing their job, however small it is ("small issue, the till is slow at lunchtime"): that is never a moment to coach, and nor is anything said in an earlier check-in. Then `what` is the one small thing for them to try before their next check-in, said to them as "you", in plain words, as something to do and never as what kind of person they are ("Write down each time the machine stops, and tell the person who fixes it the same day."). Leave it out where there is no such moment. Where THE ONE STEP THEY WERE GIVEN TO TRY is given and they say what became of it, one observation says so, read from what they mean however they put it: "their step was done" when they did it, "their step did not work" when they tried it and it did not help, "their step no longer applies" when things changed so it is not needed; `words` are their own words about it. Leave it out where they did not say.',
  '  - comparedWithLastTime (only when a previous assessment or open promises are given; facts only): promisesDue has one item for EACH open promise on the record, with its id in `previousItem`, saying what happened to it (kept; not kept, only when their own words say it was not done, which includes a promise whose day has passed that they now promise again for later; not mentioned, which includes "I have nothing more on that" and anything that does not say what happened; or still open, in progress or given a new date before its day passed) and `happened` by the rules below; `dayPassed` is true when the day they gave for it is before the day of this conversation; figures that changed with both values and the date of the earlier one, work that moved or did not, blockers new, still there or cleared, anything repeated and how many times, and where what they said disagrees with the record or with someone else. Use the previous item\'s id in `previousItem` where there is one.',
  '  - stillOpen: what is still open, to ask next time.',
  '  - saidBack: one entry for each item of this person\'s own about their work (work, claims, promises, numbers, dates, decisions, blockers, targets), as it will be read back to them at the end so they can check it. `words` is the item\'s words, copied exactly from the item. `says` is one whole, plain sentence to them, using "you", that says what was recorded: who, what, the number with what it counts, and the day, by name, as far as they said it, and true to how sure it is ("one verbal agreement", never "signed" for that). Never quote a fragment of their words, never join pieces with commas, and never write "which I recorded as".',
  '  - everythingElse: everything else they said, so nothing falls through.',
  '',
  'RULES FOR THIS PERSON\'S OWN PROMISES (the same rules Groundwork has always read promises by):',
  READ_WHAT_THEY_PROMISED,
  'In a promise item, `action` follows these rules, `clear`, `outcome` and `when` too, and `whatItMeans` is what "it" or "that" means where they were asked.',
  '',
  'RULES FOR WHAT HAPPENED TO EACH OPEN PROMISE (`happened` in promisesDue; the same rules Groundwork has always read them by; `words` are the words that say what happened):',
  READ_WHAT_HAPPENED,
  '',
  'RULES FOR AIMS (`targets`; the same rules Groundwork has always read aims by; `words` are the words that hold the aim and its number):',
  READ_THE_AIMS,
  'In a target item, `target` is the number only, `unit` what it counts, `by` when, in their words, and `whose` the first name of whoever holds it, or "The team".',
  '',
  'RULES FOR BLOCKERS AND WAITS (the same rules Groundwork has always read waits by):',
  DEPENDENCY_EXTRACTION_PROMPT,
].join('\n');

/** The instructions' own fingerprint, recorded on every assessment written from the file's words. */
export function theFilesPromptVersion(content: string = THE_ASSESSMENT_PROMPT): string {
  return `file:${ASSESSMENT_PROMPT_KEY}@${createHash('sha256').update(content).digest('hex').slice(0, 12)}`;
}

/* ---------------------------------------------------------------------------------------------------------------------
 * THE SCHEMA.
 * ------------------------------------------------------------------------------------------------------------------- */

const S = (description: string) => ({ type: ['string', 'null'], description });
/** One clear moment in a check-in to coach on now: its `what` is the one step for the person (theMomentToCoach). */
export const A_MOMENT_TO_COACH = 'a moment to coach';
/** What became of THE ONE STEP THEY WERE GIVEN TO TRY, from their own words: each finishes the step (whatTheySaidOfTheirStep). */
export const WHAT_BECAME_OF_THEIR_STEP = ['their step was done', 'their step did not work', 'their step no longer applies'] as const;
/** What a claim is, asked once: read back by whatAClaimIsReadBack. */
/* "a term they set out" (D-307A): an offer, price, condition or term they set out as theirs to give or ask. Their word on their own terms,
   not something that happened, so it is kept as a term, never as progress or from memory (the-record-from-the-assessment.ts). */
export const WHAT_A_CLAIM_IS = ['their own work done', 'something else proof could show', 'nothing proof could show', 'a term they set out'] as const;

const anItem = (props: Record<string, any>, writtenInThisOrder = false) => ({
  type: 'array',
  items: {
    type: 'object',
    ...(writtenInThisOrder ? { propertyOrdering: ['words', 'from', ...Object.keys(props)] } : {}),
    properties: {
      words: { type: 'string', description: 'Their own words, copied exactly.' },
      from: { type: 'array', items: { type: 'integer' }, description: 'The message numbers it came from.' },
      ...props,
    },
    required: ['words', 'from'],
  },
});

/** What a claim's `theRecord` mark means: the one rule a claim is weighed against another person's line by, when it is read and when it is read again. */
export const THE_RECORD_MARK = `What another person in this check-in has said about the same thing, either way round. "says otherwise" only where they disagree. ${WHEN_TWO_ACCOUNTS_DISAGREE} Left out when nobody else has said anything about the same thing.`;

export const THE_ASSESSMENT_SCHEMA = {
  name: 'emit_the_assessment',
  description: 'The full assessment of one conversation: every part, every item with their own words and the messages it came from.',
  input_schema: {
    type: 'object',
    properties: {
      summary: { type: 'string', description: 'Two or three plain sentences.' },
      /*
       * THE THREE FIELDS NO ITEM NEEDS BY DEFAULT ARE SAID ONCE, HERE, AND NOT ON EVERY ITEM OF EVERY SECTION (fix plan 16 November, group 1).
       * On 4 and 7 November `aboutWhom`, `wellbeing` and `cannotBeTrue` were added to the shape every one of the 33 sections shares, which
       * put 99 more fields into one request of 306 and 36,000 characters. From then on every read of every conversation in the
       * 15 November end-to-end run was refused by the model as "Request contains an invalid argument" (400 INVALID_ARGUMENT) and no
       * conversation was read at all. Said here, the request is 99 fields smaller and the model says them only for the items that
       * need them. `withTheMarksOnTheItems` puts each back on its item before anything reads it, so whoMaySee, whom an item is about
       * and what cannot be true as said are read exactly as before.
       */
      marks: {
        type: 'array',
        description: 'One entry for each item that is about somebody else, about how somebody is, or cannot be true as said. Most items need none.',
        items: {
          type: 'object',
          properties: {
            words: { type: 'string', description: 'The words of the item, copied exactly from the item.' },
            aboutWhom: S('The name of the one person it is about, when it is a remark about somebody other than the speaker (how they work, their effort, conduct or ability, or their figures against what is expected of them), never a fact about the work.'),
            wellbeing: { type: 'boolean', description: 'True when it is about how somebody is in themselves (health, family, grief, distress), not their work.' },
            cannotBeTrue: S('Only when it cannot be true as said: far more than one person could do in the time given, or a promise for a day already past when it was said. The plain reason.'),
          },
          required: ['words'],
        },
      },
      saidBack: {
        type: 'array',
        description: 'Each of this person\'s own items about their work, said back to them as one whole plain sentence, for them to check at the end.',
        items: {
          type: 'object',
          properties: {
            words: { type: 'string', description: 'The words of the item, copied exactly from the item.' },
            says: { type: 'string', description: 'One whole plain sentence to them, using "you", saying what was recorded.' },
          },
          required: ['words', 'says'],
        },
      },
      workUpdates: anItem({
        work: S('The piece of work, named word for word as said.'), stage: S('Its stage.'), due: S('Its due day, YYYY-MM-DD.'),
        details: { type: 'array', items: { type: 'object', properties: { label: { type: 'string' }, value: { type: 'string' } } } },
        owner: S('Who will do it, by name as the people in this check-in are given, only when that is not the speaker.'),
      }),
      claims: anItem({ claim: S('What they say is true or done.'), proof: { type: 'string', enum: ['proved', 'said'] }, proofIs: S('What the proof is, or what they said it is.'), whatItIs: { type: 'string', enum: [...WHAT_A_CLAIM_IS] }, proofAsked: { type: 'boolean', description: 'True when Groundwork asked for proof of it, or they said they would send it.' }, theRecord: { type: 'string', enum: ['agrees', 'says otherwise'], description: THE_RECORD_MARK }, otherLine: S('The id of the other person\'s line that agrees or says otherwise, such as o3.'), otherLineSays: S('Where theRecord is given: what that other line says, written by you as the end of a sentence that begins "<their name> said otherwise, that", with no I, me, my, he, she, him, her or his, such as "the signed order has not come back from the supplier yet".'), previousItem: S('The id of the same claim in their previous assessment.') }),
      promises: anItem({
        byThePerson: { type: 'boolean', description: 'True when this person promised it themselves, including a result in their own part of the work that they gave a day for.' },
        /* Named in words: called `is`, gemini-2.5-pro left every promise out of its answer (0 of 8 reads kept one, 8 of 8 with this name; 25 December 2026). */
        whatTheWordsAre: { type: 'string', enum: ['promise', 'status', 'delivery'], description: 'promise: something they will do, or a result in their own work they say will be true by a day. status: where the work stands now, with no day it will be finished, never a promise. delivery: something they promised, delivered or sent now.' },
        who: S('Who promised it.'), action: S('The action, their words.'), clear: S('The same promise as one clear action.'),
        outcome: S('What it is for, only if they said.'), when: S('The timing, their words.'), whatItMeans: S('What "it" means, where they were asked.'), sameAs: S('Where this is one of THEIR PROMISES STILL OPEN ON THE RECORD said again, the very same thing to be done, in the same or other words, with a new day, or carried on to its next step with the same things for the same place or person ("I will hand them to the caretaker on Friday" after "I will pick up the new seals for the clinic on Thursday" is that one promise, the seals reaching the clinic): its id, such as c:abc. A new thing they will do alongside one on the record, or when they do it ("I will take the spare tap when I drop the ladder"), is a promise of its own: an empty string. An empty string otherwise.'),
      }),
      numbers: anItem({ figure: S('The figure.'), measures: S('What it measures.'), unit: S('Its unit.'), source: S('Where it came from.') }),
      people: anItem({ name: S('The name.'), kind: { type: 'string', enum: ['person', 'organisation'] }, role: S('Their role.'), organisation: S('Their organisation.'), spokenOf: { type: 'string', enum: ['praise', 'criticism', 'neutral'] }, theirWork: { type: 'string', enum: ['credited', 'covered for', 'none'] } }),
      dates: anItem({ when: S('The date, as said.'), what: S('What it is for.') }),
      decisions: anItem({ decision: S('The decision only, such as "Whether to sign with the cleaning company.", never what it waits for or when it will be made ("once Grace answers", "by Friday"): that ends when it happens, and the decision is kept after it.'), state: { type: 'string', enum: ['made', 'waiting', 'told of'] }, whoDecides: S('Who decides.') }),
      blockers: anItem({
        what: S('What they wait for, reading after the word "for", without who they wait on (that is onName or onLabel): "the delivery schedule for Kilimani Fresh", never "an answer from Amara about the delivery schedule".'), namedTheThing: { type: 'boolean' }, onName: S('The person waited on.'),
        onLabel: S('What is waited on when not a person.'), status: { type: 'string', enum: ['BLOCKING', 'WAITING', 'CLEARED'] },
        then: S('What can go ahead once it clears, one whole sentence with the work as its subject, never "I".'), previousItem: S('The id of the same wait in their previous assessment.'), sameAs: S('The id of the wait on record that is the very same thing.'), triedSaid: S('What they said they already did, their words.'), takenFurther: { type: 'boolean', description: 'True only when they say they took it above the person it was with, or round them. Asking again or chasing is false.' }, dueSaid: S('When it is due, their words.'), since: S('Since when they first asked the one holding it, or first said they were waiting on them, as said.'), sinceDay: S('The day they first asked the one holding it, or first said they were waiting, as they said it or a document they sent shows it, YYYY-MM-DD; never the day the problem began or something fell due.'),
      }),
      /* The old words are found before the new sentence is written, so that it keeps what still holds of them. */
      corrections: anItem({ correctsMessage: { type: ['integer', 'null'], description: 'Where it replaces their own words earlier in this conversation: the number of the message where they first said it, never the message that corrects it.' }, correctsWords: S('The whole sentence of that message which is wrong now, copied exactly from there.'), shouldSay: S('The whole of what they said before as it stands now, in one plain sentence, keeping every part that still holds.'), backed: { type: 'boolean' }, replacesLines: { type: 'array', items: { type: 'string' }, description: 'Where it replaces lines they said in earlier check-ins: the ids of those lines, such as e4. Only the same thing.' } }, true),
      documents: anItem({ name: S('The document or photo.'), says: S('What it says.'), proves: S('What it proves.'), filedOn: S('Where it belongs.'), provesItem: S('The id of the claim in their previous assessment it proves.') }),
      setup: {
        type: 'object',
        properties: {
          objective: anItem({ objective: S('The objective.') }),
          success: anItem({ success: S('What success looks like.') }),
          team: anItem({ name: S('The person.'), role: S('Their role.'), spokenOf: { type: 'string', enum: ['praise', 'criticism', 'neutral'] } }),
          timing: anItem({ timing: S('Working days, times and how often.') }),
          rules: anItem({ rule: S('A rule or definition, as one whole plain sentence, said once. Name the lead by her name and never as the one doing the verb ("Overtime at Kitengela is signed off by Achieng Oduya."), so the page can put "you" in place of her name when she reads it. Never a fragment such as "Week when ... last week." Never the questions the check-in asks people: they are kept as its questions, which the lead can change or take out, and a rule repeating them would keep asking a question she took out.'), keyFacts: { type: 'array', items: { type: 'string' }, description: 'The ids of the key facts it says again.' } }),
          risks: anItem({ risk: S('A risk.') }),
          strategy: anItem({ strategy: S('How the lead means to get there, as one whole plain sentence written to the lead as "you", because only she reads it. Never something already given as a rule.') }),
          notes: anItem({ note: S('Anything else about the work the team should know, as one whole plain sentence written to the lead as "you", because only she reads it. Never something already given as a rule or as the strategy.'), keyFacts: { type: 'array', items: { type: 'string' }, description: 'The ids of the key facts it says again.' } }),
          privateNotes: anItem({ about: S('Who the note is about.'), note: S('The lead\'s note.'), spokenOf: { type: 'string', enum: ['praise', 'criticism', 'neutral'] } }),
        },
      },
      roleSignals: anItem({ did: S('What they did or owned.'), part: { type: 'string', enum: [...THE_PARTS_OF_A_JOB, 'something they did'] } }),
      roleAgainstGiven: { type: 'object', properties: { playing: S('The role they are actually playing.'), fits: { type: 'string', enum: ['fits', 'differs', 'cannot tell'] } } },
      areas: anItem({ item: S('The item, as one whole plain sentence in your own words that names who and says what, such as "Musa booked six containers through Kilindini this week." or "Halima quoted KES 12,000 a month, paid on the 5th." It is read on its own by people who may not read their words, so never a fragment, never their words.'), area: S('Its area.'), fitsAPriority: { type: 'string', enum: ['yes', 'no', 'unclear'] } }),
      observations: anItem({ observed: { type: 'string', enum: ['vague answer', 'avoided question', 'overload', A_MOMENT_TO_COACH, ...WHAT_BECAME_OF_THEIR_STEP, 'other'] }, what: S('What was noticed, as a fact; for a moment to coach, the one small thing for them to try.') }),
      comparedWithLastTime: {
        type: 'object',
        properties: {
          promisesDue: anItem({ promise: S('The promise.'), previousItem: S('Its id, as given.'), outcome: { type: 'string', enum: ['kept', 'not kept', 'not mentioned', 'still open'] }, happened: { type: 'string', enum: ['DONE', 'NOT_DONE', 'OPEN'], description: 'NOT_DONE only once its day has passed with it undone. Before its day, a promise they forgot or are late on and will still do is OPEN.' }, on: S('For DONE and NOT_DONE, the day it was done or was due and did not happen, as YYYY-MM-DD; empty where nothing says which day.'), dayPassed: { type: 'boolean', description: 'True when the day given for it is before the day of this conversation.' } }),
          figuresChanged: anItem({ what: S('What it measures.'), before: S('The earlier value.'), beforeOn: S('The date of the earlier value.'), now: S('The value now.'), previousItem: S('Its id.') }),
          workMoved: anItem({ work: S('The work.'), moved: { type: 'boolean' }, how: S('How it moved.'), previousItem: S('Its id.') }),
          blockers: anItem({ what: S('The blocker.'), state: { type: 'string', enum: ['new', 'still there', 'cleared'] }, previousItem: S('Its id.') }),
          repeated: anItem({ what: S('What was said again.'), times: { type: 'integer' } }),
          disagreements: anItem({ what: S('What they said.'), otherSays: S('What the record or someone else says.') }),
        },
      },
      targets: anItem({ aim: S('The aim as one plain, full sentence about whoever holds it, by first name, or "The team".'), target: { type: ['number', 'null'], description: 'The number aimed at, only where they said one.' }, unit: S('What it counts.'), by: S('By when, in their words.'), whose: S('Whose aim: a first name, or "The team".'), reportsWhatIsDone: { type: 'boolean', description: 'True when the number is what they say they have already done or got ("I sold 24 last week"), or a count of what is done against a total ("3 of 8 done"), reported against an aim, and not a number they are aiming at.' }, replaces: { type: 'array', items: { type: 'string' }, description: 'Only where the lead changed goals listed under THE GOALS ON RECORD and said yes to the change: the ids of the goals this aim takes the place of.' }, because: S('Why the goal changed, in their words, where it replaces goals on record.'), onlyTheDay: { type: 'boolean', description: 'True where all the lead changed is the day the goal is due.' }, dueOn: S('Where the lead moved the day a goal is due: the new day, as YYYY-MM-DD.'), stopsTheWork: { type: 'boolean', description: 'True where the reason for the change stops the work itself (a stock-out, a closed road).' } }),
      stillOpen: anItem({ question: S('What to ask next time.') }),
      everythingElse: anItem({ what: S('What it is about.') }),
          nothingToRecord: { type: 'array', items: { type: 'integer' }, description: 'Message numbers with nothing to record.' },
      herUpdate: { type: 'array', items: { type: 'integer' }, description: 'Only in setup: the numbers of the lead\'s messages that give her own update on where things stand today.' },
    },
    required: ['summary', 'nothingToRecord'],
  },
} as const;

/**
 * THE SCHEMA FOR THIS CONVERSATION: ONLY THE SECTIONS THAT CAN APPLY TO IT (fix plan 17 November, group A).
 *
 * THE CAUSE OF THE 400 INVALID_ARGUMENT ON THE READ, FOUND ON THE REAL MODEL. The refusal is the model's own, not the request's size: the
 * same full schema (19,284 characters) was accepted 20 of 20 times with one short message and refused in 7 of 20 with a conversation of
 * sixteen messages and a previous assessment, on the same instructions and the same material each time. It is the length of what the model
 * writes under a schema this large, so it is not a fixed fraction of requests and not a function of the request's length. The same
 * conversation with the sections that cannot apply left out of the schema (setup's nine, the lead's complaint, the lead's own update)
 * was refused 0 of 13 times. Earlier, taking 99 fields out of every item (306 to 215 fields) moved 100 percent to about a third; this is the
 * same cause, so the answer is the same: ask for what applies and no more.
 *
 * What applies is what `thePartsFrom` already reads: setup's sections and the lead's own update only in setup; the comparison only where
 * there is an earlier assessment or an open promise to compare against; what is said against the lead only by somebody who is not the lead.
 * A section left out is a section nothing reads for that conversation, so nothing downstream changes.
 */
export function theAssessmentSchemaFor(o: { hasSetup: boolean; compares: boolean; isTheLead: boolean }): typeof THE_ASSESSMENT_SCHEMA {
  const props: Record<string, unknown> = { ...THE_ASSESSMENT_SCHEMA.input_schema.properties };
  if (!o.hasSetup) { delete props.setup; delete props.herUpdate; }
  if (!o.compares) delete props.comparedWithLastTime;
  return { ...THE_ASSESSMENT_SCHEMA, input_schema: { ...THE_ASSESSMENT_SCHEMA.input_schema, properties: props as any } } as any;
}

/* ---------------------------------------------------------------------------------------------------------------------
 * THE MATERIAL GIVEN TO THE READ.
 * ------------------------------------------------------------------------------------------------------------------- */

export interface TheMaterial {
  who: string;
  isTheLead: boolean;
  /** The person who leads this check-in, by name, so a complaint about them can be read (only for somebody who is not the lead). */
  theLead?: string | null;
  /** THE PERSON SPEAKING, by first name (the-person-speaking.ts), so an aim is a sentence about them by name. */
  speaking?: string;
  checkIn: string | null;
  /** The day of the conversation, YYYY-MM-DD, so "since last Thursday" can be read as a day. */
  on?: string | null;
  givenRole: string | null;
  priorities: string[];
  /** For the lead only: every goal on record with its id, so a goal she changes is named by its id (a-goal-changed-by-its-lead). */
  goalsOnRecord?: { id: string; name: string; target: number | null; dueOn?: Date | null }[];
  /** Every turn in order; person turns carry their number, and what the record holds with them: the files they sent and the links they gave. */
  turns: { role: 'person' | 'groundwork'; content: string; n?: number; onRecord?: string[] }[];
  /** The files they sent in this conversation with no message, on record for the conversation as a whole. */
  sentOnTheirOwn?: string[];
  /** Setup's words, numbered first, and what setup was given beside them (the lead's notes on each person, the timing). */
  setup: { words: { n: number; content: string; asked?: string | null }[]; given: string[] } | null;
  /** The lead's documents that everybody on the check-in may open, read with her words (never a private one). */
  documents?: { name: string; content: string }[];
  /** The per-turn note's claims and the end card's lines, as a draft. */
  draft: { claims: string[]; lines: string[] };
  /** The previous assessment's items, with their ids, to compare against. */
  previous: { checkInId: string; on: string | null; items: { id: string; text: string }[] } | null;
  /**
   * THEIR OWN EARLIER LINES THAT STAND NOW, in every earlier check-in of theirs in this one, with ids e1, e2 and so on (fix plan 14, T5), so the
   * read says which of them a later word of theirs corrects or brings up to date (`replacesLines`). Never an item of this conversation.
   */
  theirEarlierLines?: { id: string; on: string | null; words: string }[];
  /** The promises still open on the record (GroundCommitment, the owner of a promise's state), with their ids: from before this check-in, or written from its earlier words. */
  /**
   * `action` is the promise as a clear action, with "her" and "that" said as the names and things they meant (GroundCommitment.action). Their
   * words alone ("I'll tell her myself.") cannot be read against what they say in another check-in (retest 19, D-02-R14-07), so the read is
   * given both.
   */
  openPromises: { id: string; text: string; action?: string | null; whenSaid: string | null; saidOn?: string | null; alsoSaidAs?: string[]; settled?: 'kept' | 'not kept' }[];
  /**
   * WHAT THE OTHER PEOPLE IN THIS CHECK-IN HAVE SAID, as everybody in it may read it, so each claim of this person is weighed against the
   * record and not against their own words alone (Msingi rounds 5 to 7, R5-13). Only to judge `theRecord` on a claim: never an item of theirs.
   */
  othersOnTheRecord?: AnotherPersonsLine[];
  /** The one coaching step they were given to try and have not yet said what became of (coaching_states), so their words about it are read. */
  theirStep?: string | null;
  /**
   * THE WAITS ON RECORD, AS THIS PERSON MAY READ THEM (one-source plan, steps 2 and 3): the people in the check-in and the waits on record, from
   * the account cut for them (theAccountForThisReader), so a wait names the one it is. The items are read once, by the board's own read.
   */
  board?: { people: string[]; waits: string[] } | null;
}

/** Another person's line on the record, as everybody in the check-in may read it. Quoted only when it is their words as typed. */
export interface AnotherPersonsLine { id: string; who: string; on: string | null; words: string; saidWordForWord: boolean; participantId?: string; checkInId?: string | null; lineId?: string }

/**
 * THE OTHER PERSON'S LINE IS PUT ON THE CLAIM FROM THE RECORD, NEVER FROM THE READ (Hafsah, 6 December 2026, group H). The read names the
 * line by its id; the line itself, its person, day and words, is the record's, so both lines can be quoted side by side. A mark that names
 * no line on the record is not kept: nobody is said to disagree without the line that says so.
 */
export function withTheOtherLineOnEachClaim<T extends { claims?: AnItem[] }>(parts: T, others: AnotherPersonsLine[]): T {
  const byId = new Map(others.map((o) => [o.id, o]));
  const claims = (parts.claims ?? []).map((c) => {
    const { otherLine, otherLineSays, theRecord, ...rest } = c as AnItem & { otherLine?: unknown; otherLineSays?: unknown; theRecord?: unknown };
    const says = typeof otherLineSays === 'string' && otherLineSays.trim() ? otherLineSays.trim() : null;
    const line = byId.get(String(otherLine ?? '').replace(/^\[|\]$/g, '').trim());
    return line && (theRecord === 'agrees' || theRecord === 'says otherwise')
      /* The writer's sentence about the line is kept only where the line's own words cannot be said as theirs. */
      ? { ...rest, theRecord, otherLine: { who: line.who, on: line.on, words: line.words, saidWordForWord: line.saidWordForWord, ...(line.lineId ? { lineId: line.lineId } : {}), ...(says && !line.saidWordForWord ? { says } : {}) } } as AnItem
      : rest as AnItem;
  });
  return { ...parts, claims };
}

/**
 * PROOF IS WHAT THE RECORD HOLDS (decided for the client, 15 December 2026: Groundwork trusts evidence, never typed words about evidence).
 * Wairimu typed "notice attached" three times and Thabo "copies attached", nothing was uploaded, and every board, report and pattern read
 * those claims as proved, because "proved" was the read's judgement of whether they pointed to a document. A claim stands proved only where
 * a message it came from holds something on record (a file they sent, a link they gave, or for the lead a document she gave), and a file
 * read from a message with nothing on record is not a file. Every reader takes the standing from the claim (theStandingOf), so this is the
 * one place it is decided.
 */
export function withProofOnlyWhereTheRecordHoldsIt<T extends { claims?: AnItem[]; documents?: AnItem[] }>(parts: T, holds: (n: number) => boolean, holdsAnAisNotes: (n: number) => boolean = () => false): T {
  const from = (i: AnItem, has: (n: number) => boolean) => ((i.from ?? []) as unknown[]).map(Number).some((n) => Number.isFinite(n) && has(n));
  const held = (i: AnItem) => from(i, holds);
  const claims = (parts.claims ?? []).map((c) => {
    if (held(c) || (c.proof !== 'proved' && !String(c.proofIs ?? '').trim())) return c;
    /* Notes written by an AI are on record and prove nothing (mayBeProof), so the claim is their word, with no proof named. */
    if (from(c, holdsAnAisNotes)) return { ...c, proof: 'said', proofIs: undefined } as AnItem;
    /* What they said the proof was is kept, marked as not on record, so every line written from it says so (release review), whether the
       read took their word for it or not ("notice attached" typed with nothing sent, 20-day run round 4). */
    return { ...c, proof: 'said', proofNotOnRecord: true } as AnItem;
  });
  /* A document read with no message of its own is kept: it is the file itself, not words about one. */
  return { ...parts, ...(parts.claims ? { claims } : {}), ...(parts.documents ? { documents: parts.documents.filter((d) => !(d.from ?? []).length || held(d)) } : {}) };
}

/** How an open promise on the record is named to the read, and read back. */
export const aPromisesId = (commitmentId: string) => `c:${commitmentId}`;

export function theMaterialAsText(m: TheMaterial): string {
  const out: string[] = [];
  if (m.speaking) out.push(m.speaking);
  out.push(`The person: ${m.who}${m.isTheLead ? ', who leads this check-in' : ''}.`);
  if (!m.isTheLead && m.theLead) out.push(`The person who leads this check-in: ${m.theLead}.`);
  if (m.checkIn) out.push(`The check-in: ${m.checkIn}.`);
  if (m.on) out.push(`The day of the conversation: ${m.on}.`);
  out.push(`The role they were given: ${m.givenRole ?? 'not known'}.`);
  if (m.priorities.length) out.push('', 'THE TEAM\'S PRIORITIES:', ...m.priorities.map((p) => `  - ${p}`));
  if (m.goalsOnRecord?.length) out.push('', 'THE GOALS ON RECORD (only the lead can change these):', ...m.goalsOnRecord.map((g) => `  [${g.id}] ${g.name}${typeof g.target === 'number' ? `, ${g.target}` : ''}${g.dueOn ? `, due ${new Date(g.dueOn).toISOString().slice(0, 10)}` : ''}`));
  if (m.setup) {
    out.push('', 'SETUP MATERIAL (the lead setting this check-in up):');
    for (const w of m.setup.words) out.push(...(w.asked ? [`(Groundwork had asked: ${w.asked.slice(-300)})`] : []), `[${w.n}] THE LEAD, IN SETUP: ${w.content}`);
    if (m.setup.given.length) out.push('What the lead gave in setup beside the conversation:', ...m.setup.given.map((g) => `  - ${g}`));
  }
  if (m.documents?.length) {
    out.push('', 'WHAT THE LEAD ATTACHED, WHICH EVERYBODY ON THE CHECK-IN MAY OPEN (hers as surely as her words; read it for the targets and the setup, citing no message):');
    for (const d of m.documents) out.push(`[Document: "${d.name}"]`, d.content);
  }
  out.push('', 'THE CONVERSATION:');
  for (const t of m.turns) {
    out.push(t.role === 'person' ? `[${t.n}] THE PERSON: ${t.content}` : `GROUNDWORK: ${t.content}`);
    for (const r of t.onRecord ?? []) out.push(`    on record with [${t.n}]: ${r}`);
  }
  if (m.sentOnTheirOwn?.length) out.push('', 'ON RECORD FROM THIS CONVERSATION, SENT WITH NO MESSAGE:', ...m.sentOnTheirOwn.map((f) => `  - ${f}`));
  if (m.board?.people.length) out.push('', `People in this check-in: ${m.board.people.join(', ')}.`);
  if (m.board?.waits.length) out.push('', 'THE WAITS ON RECORD (for `sameAs` on blockers):', ...m.board.waits.map((w) => `  ${w}`));
  if (m.draft.claims.length || m.draft.lines.length) {
    out.push('', 'THE DRAFT (noted during the conversation and on the end card; check it against their words):');
    for (const c of m.draft.claims) out.push(`  - ${c}`);
    for (const l of m.draft.lines) out.push(`  - ${l}`);
  }
  out.push(...theOpenPromisesAsText(m));
  if (m.previous) {
    out.push('', `THIS PERSON'S PREVIOUS ASSESSMENT${m.previous.on ? `, ${m.previous.on.slice(0, 10)}` : ''}:`);
    for (const i of m.previous.items) out.push(`  [${i.id}] ${i.text}`);
  }
  if (m.theirEarlierLines?.length) {
    out.push('', 'WHAT THIS PERSON SAID IN THEIR EARLIER CHECK-INS, AS IT STANDS NOW (only to say in corrections, by `replacesLines`, which of these lines something they say now corrects or brings up to date; never an item of this conversation):');
    for (const l of m.theirEarlierLines) out.push(`  [${l.id}]${l.on ? ` ${l.on} (${theCalendarWeekOf(l.on)})` : ''} ${l.words}`);
  }
  if (m.theirStep) out.push('', `THE ONE STEP THEY WERE GIVEN TO TRY (say in observations what became of it, where they said): ${m.theirStep}`);
  if (m.othersOnTheRecord?.length) {
    out.push('', 'WHAT OTHER PEOPLE IN THIS CHECK-IN HAVE SAID AND SENT (only to weigh this person\'s claims against, in `theRecord` and `otherLine`; never an item of this person\'s, and never cited as a message):');
    for (const o of m.othersOnTheRecord) out.push(`  [${o.id}] ${o.who}${o.on ? `, ${o.on}` : ''}: ${o.words}`);
  }
  return out.join('\n');
}

/**
 * The material for the second read: only what the first left unmatched, with the question each answered. Where part of a message was read,
 * the part left is given, with the whole message beside it, so it is read for what it means there (theUnmatched).
 */
/** Their open promises on record, with the ids a promise found in the conversation names in sameAs: one list, given to both reads. */
function theOpenPromisesAsText(m: TheMaterial): string[] {
  if (!m.openPromises.length) return [];
  return ['', 'THEIR PROMISES STILL OPEN ON THE RECORD, made before this conversation or earlier in it (say in comparedWithLastTime.promisesDue what happened to each; a promise to send something, such as a file, a timesheet or a document, is kept when that thing comes; a figure said in the conversation keeps a promise to give that figure; in `words`, copy the words that settled it):',
    ...m.openPromises.map((c) => `  [${aPromisesId(c.id)}] ${c.text}${c.action && c.action !== c.text ? ` (meaning: ${c.action})` : ''}${c.saidOn || c.whenSaid ? ` (${[c.saidOn && `said on ${c.saidOn}`, c.whenSaid].filter(Boolean).join(', ')})` : ''}${c.alsoSaidAs?.length ? ` (they said this is the same promise as: ${c.alsoSaidAs.map((w) => `"${w}"`).join('; ')})` : ''}${c.settled ? ` (already marked ${c.settled} in this conversation)` : ''}`)];
}

/**
 * THE SECOND READ IS SHOWN WHAT IS ALREADY KEPT (retest 49, D-03-R49-01). It was given only the words the first read left, so an old
 * promise said again there could not be named as the promise on record, and came back as a new one: five copies over three reads, two of
 * them copies Moses had taken off in Chat. It is given the same promises on record as the first read, and the promises the first read
 * already took from this conversation, so it names the one it means or leaves it out.
 */
export function theUnmatchedAsText(m: TheMaterial, unmatched: Map<number, string>, alreadyRead: string[] = []): string {
  const out: string[] = [`The person: ${m.who}.`, '', 'THESE WORDS WERE NOT YET RECORDED. Record what is about the work in each, an answer that nothing is stuck or nothing is needed included, and mark a message whose words left only answer a polite question, say goodbye or say they are done as nothing to record:'];
  const theWords = (n: number, whole: string) => {
    const left = unmatched.get(n) ?? '';
    return left.trim() === whole.trim() ? whole : `${left} (the rest of this message is already recorded; the whole message was: ${whole})`;
  };
  let asked = '';
  for (const t of m.turns) {
    if (t.role === 'groundwork') { asked = t.content; continue; }
    if (t.n && unmatched.has(t.n)) out.push(asked ? `(Groundwork had asked: ${asked.slice(-300)})` : '', `[${t.n}] THE PERSON: ${theWords(t.n, t.content)}`);
  }
  for (const w of m.setup?.words ?? []) if (unmatched.has(w.n)) out.push(`[${w.n}] THE LEAD, IN SETUP: ${theWords(w.n, w.content)}`);
  out.push(...theOpenPromisesAsText(m));
  if (alreadyRead.length) out.push('', 'PROMISES ALREADY READ FROM THIS CONVERSATION (never list one of these again):', ...alreadyRead.map((p) => `  - ${p}`));
  return out.filter((l, i) => l || i < 3).join('\n');
}

/* ---------------------------------------------------------------------------------------------------------------------
 * READING THE ANSWER.
 * ------------------------------------------------------------------------------------------------------------------- */

const squash = (s: string) => s.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();

/** The items of one section of the model's answer, each with an id, its numbers checked and who may see it. */
export function theItems(raw: unknown, section: string, idPrefix: string, said: Map<number, string>, speakerIsTheLead = false): AnItem[] {
  if (!Array.isArray(raw)) return [];
  const out: AnItem[] = [];
  raw.forEach((r: any, i: number) => {
    if (!r || typeof r !== 'object') return;
    const words = typeof r.words === 'string' ? r.words.trim() : '';
    const from = Array.isArray(r.from) ? [...new Set(r.from.map((x: any) => Number(x)).filter((x: number) => said.has(x)))] as number[] : [];
    const rest: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(r)) {
      if (k === 'words' || k === 'from' || k === 'saidIn') continue;
      if (v === null || v === undefined || (typeof v === 'string' && !v.trim())) continue;
      rest[k] = typeof v === 'string' ? v.trim() : v;
    }
    if (!words && !Object.keys(rest).length) return;
    const saidIn = words ? from.filter((n) => squash(said.get(n) ?? '').includes(squash(words))) : [];
    out.push({ ...rest, id: `${idPrefix}.${i}`, words, from, ...(saidIn.length ? { saidIn } : {}), whoMaySee: whoMaySee(section, rest, speakerIsTheLead), saidWordForWord: saidIn.length > 0 });
  });
  return out;
}

/** Every item in the assessment, flattened, for the completeness check and for the readers. */
export function everyItemIn(a: Pick<TheAssessment, AnItemSection | 'setup' | 'comparedWithLastTime'>): AnItem[] {
  return [
    ...THE_ITEM_SECTIONS.flatMap((s) => (a as any)[s] ?? []),
    ...(a.setup ? THE_SETUP_SECTIONS.flatMap((s) => (a.setup as any)[s] ?? []) : []),
    ...THE_COMPARED_SECTIONS.flatMap((s) => (a.comparedWithLastTime as any)?.[s] ?? []),
  ] as AnItem[];
}

/** The parts of the assessment the model fills, read from one answer. */
export type TheReadParts = Pick<TheAssessment, AnItemSection | 'setup' | 'comparedWithLastTime' | 'summary' | 'roleAgainstGiven' | 'nothingToRecord'> & {
  /** What they said against the lead, as read by their own question (what-they-say-against-the-lead.ts); set aside by withWhatIsAboutTheLeadSetAside before anything is stored. */
  aboutTheLead?: AnItem[];
  /** In setup, the messages that are the lead's own update on where things stand: her first check-in (theTwoPartsOfSetup). */
  herUpdate?: number[];
};

/**
 * EACH MARK BACK ON ITS ITEM. The read says `aboutWhom`, `wellbeing` and `cannotBeTrue` once, in `marks`, by the item's own words; here they
 * are put on every item (in any section) whose words are those, so nothing downstream knows they were said apart.
 */
export function withTheMarksOnTheItems(answer: any): any {
  const listed = (k: string) => (Array.isArray(answer?.[k]) ? (answer[k] as any[]).filter((m) => m && typeof m.words === 'string' && m.words.trim()) : []);
  /* The sentence each item is read back in (the-read-back.ts) is put on its item the same way, as `saidBack`. */
  const marks = [...listed('marks'), ...listed('saidBack').filter((m) => typeof m.says === 'string' && m.says.trim()).map((m) => ({ words: m.words, saidBack: m.says.trim() }))];
  if (!marks.length) return answer;
  const byWords = new Map<string, any>();
  for (const m of marks) byWords.set(squash(m.words), { ...byWords.get(squash(m.words)), ...m });
  const mark = (items: any): any => (Array.isArray(items)
    ? items.map((it) => {
      const m = it && typeof it.words === 'string' ? byWords.get(squash(it.words)) : null;
      if (!m) return it;
      const { words: _w, ...fields } = m;
      return { ...fields, ...it };
    })
    : items);
  const out: any = { ...answer };
  for (const k of Object.keys(out)) {
    if (k === 'marks' || k === 'saidBack') continue;
    if (Array.isArray(out[k])) out[k] = mark(out[k]);
    else if (out[k] && typeof out[k] === 'object') out[k] = Object.fromEntries(Object.entries(out[k]).map(([kk, v]) => [kk, mark(v)]));
  }
  return out;
}

/**
 * WHAT A CLAIM IS, ASKED ONCE (group H, 6 December 2026). Whether a claim needs proof and whether it is their own work done were two
 * questions; they are one, with three answers, and each is read back into the two marks every reader already reads (`needsProof`, `isWork`).
 */
export function whatAClaimIsReadBack(c: AnItem): AnItem {
  const { whatItIs, ...rest } = c as AnItem & { whatItIs?: unknown };
  if (!(WHAT_A_CLAIM_IS as readonly unknown[]).includes(whatItIs)) return rest as AnItem;
  return { ...rest, needsProof: whatItIs !== 'nothing proof could show' && whatItIs !== 'a term they set out', isWork: whatItIs === 'their own work done', ...(whatItIs === 'a term they set out' ? { isATerm: true } : {}) } as AnItem;
}

export function thePartsFrom(answer: any, said: Map<number, string>, opts: { hasSetup: boolean; previous: { checkInId: string; on: string | null } | null; givenRole: string | null; read: number; compares?: boolean; isTheLead?: boolean }): TheReadParts {
  const a = answer && typeof answer === 'object' ? withTheMarksOnTheItems(answer) : {};
  const p = (s: string) => `r${opts.read}.${s}`;
  const parts: any = {
    summary: typeof a.summary === 'string' ? a.summary.trim() : '',
    nothingToRecord: Array.isArray(a.nothingToRecord) ? [...new Set(a.nothingToRecord.map(Number).filter((n: number) => said.has(n)))] : [],
    herUpdate: opts.hasSetup && Array.isArray(a.herUpdate) ? [...new Set(a.herUpdate.map(Number).filter((n: number) => said.has(n)))] : [],
  };
  const lead = opts.isTheLead === true;
  for (const s of THE_ITEM_SECTIONS) parts[s] = theItems(a[s], s, p(s), said, lead);
  parts.claims = (parts.claims ?? []).map(whatAClaimIsReadBack);
  parts.setup = opts.hasSetup
    ? Object.fromEntries(THE_SETUP_SECTIONS.map((s) => [s, theItems(a.setup?.[s], `setup.${s}`, p(`setup.${s}`), said, lead)]))
    : null;
  parts.comparedWithLastTime = {
    previousCheckInId: opts.previous?.checkInId ?? null,
    previousOn: opts.previous?.on ?? null,
    ...Object.fromEntries(THE_COMPARED_SECTIONS.map((s) => [s, opts.previous || opts.compares ? theItems(a.comparedWithLastTime?.[s], `compared.${s}`, p(`compared.${s}`), said, lead) : []])),
  };
  const r = a.roleAgainstGiven;
  parts.roleAgainstGiven = r && typeof r === 'object' && (r.playing || r.fits)
    ? { given: opts.givenRole, playing: typeof r.playing === 'string' && r.playing.trim() ? r.playing.trim() : null, fits: ['fits', 'differs', 'cannot tell'].includes(r.fits) ? r.fits : 'cannot tell' }
    : null;
  return parts as TheReadParts;
}

/* ---------------------------------------------------------------------------------------------------------------------
 * THE COMPLETENESS CHECK.
 * ------------------------------------------------------------------------------------------------------------------- */

/**
 * WHAT NO ITEM HOLDS YET, SENTENCE BY SENTENCE (20-day run, retest 9, D-03-R9-01). A message counted as read once any item came from it, so
 * Moses's "Yes, the in-charge at each of the six signed the job card ... Nothing stuck so far and I don't need anything from you this week.
 * Done." was matched by its first sentence and the rest was never read: the report said he had not reported whether anything was stuck. The
 * unit is now each sentence of a message: one that no item read from that message holds, in their words, is left, unless the read marked
 * the whole message as nothing to record. What is left of each message, in their words, by its number.
 *
 * WORDS HELD ONLY IN A LIST THE RECORD NEVER READS ARE NOT HELD (28 December 2026). Ada said "The most important area I'm keeping is product
 * direction." The read put it in roleSignals, which is the lead's alone and never a line of the record, and this counted it as read. So her
 * record lost the one thing the check-in was about, and the report said both founders agreed Tunde ran the product. Such words go to the second
 * read like any others left out. A remark about a named person, or about somebody's wellbeing, stays where the first read put it: that is privacy.
 */
export function theUnmatched(parts: TheReadParts, messages: AMessage[], said: Map<number, string>): Map<number, string> {
  const nothing = new Set<number>(parts.nothingToRecord ?? []);
  const neverALine = new Set([...parts.roleSignals, ...parts.areas, ...parts.observations].filter((i) => i.whoMaySee === 'the lead only' && !i.aboutWhom));
  const items = [...everyItemIn(parts), ...(parts.aboutTheLead ?? [])].filter((i) => !neverALine.has(i));
  const plain = (t: string) => squash(t).replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const left = new Map<number, string>();
  for (const { n } of messages) {
    if (nothing.has(n)) continue;
    const theirs = items.filter((i) => i.from.includes(n)).map((i) => plain(i.words ?? '')).filter(Boolean);
    const sentences = String(said.get(n) ?? '').split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter((x) => plain(x));
    const notHeld = sentences.filter((x) => !theirs.some((w) => w.includes(plain(x)) || plain(x).includes(w)));
    if (notHeld.length) left.set(n, notHeld.join(' '));
  }
  return left;
}

/** The second read's items added to the first's, under their own ids. */
export function withTheSecondRead(first: TheReadParts, second: TheReadParts): TheReadParts {
  const out: any = {
    ...first,
    nothingToRecord: [...new Set([...(first.nothingToRecord ?? []), ...(second.nothingToRecord ?? [])])],
    herUpdate: [...new Set([...(first.herUpdate ?? []), ...(second.herUpdate ?? [])])],
  };
  for (const s of THE_ITEM_SECTIONS) out[s] = [...((first as any)[s] ?? []), ...((second as any)[s] ?? [])];
  if (first.setup || second.setup) {
    out.setup = Object.fromEntries(THE_SETUP_SECTIONS.map((s) => [s, [...((first.setup as any)?.[s] ?? []), ...((second.setup as any)?.[s] ?? [])]]));
  }
  out.comparedWithLastTime = { ...first.comparedWithLastTime };
  for (const s of THE_COMPARED_SECTIONS) (out.comparedWithLastTime as any)[s] = [...((first.comparedWithLastTime as any)?.[s] ?? []), ...((second.comparedWithLastTime as any)?.[s] ?? [])];
  return out as TheReadParts;
}

/**
 * A message no read took anything from is kept whole, in their words, under everything else: nothing falls through.
 *
 * WHAT IS LEFT OF A MESSAGE THE READS DID READ IS THEIR READING OF IT (N2: D-12-R11-02). The sentences no item holds are given to the
 * second read; what it leaves of a message it read is what it read as nothing to record. Mercy's emails ended "Regards, Mercy", the model
 * left her sign-off out as the instructions say, and this put it back as a line of her record: the board read "Mercy Jeptoo said,
 * "Regards, Mercy." This is progress Mercy Jeptoo reported." Only a message nothing was read from is kept whole now.
 */
export function withWhatIsLeftKeptWhole(parts: TheReadParts, left: Map<number, string>): TheReadParts {
  const read = new Set([...everyItemIn(parts), ...(parts.aboutTheLead ?? [])].flatMap((i) => i.from ?? []));
  const unread = [...left].filter(([n]) => !read.has(n));
  if (!unread.length) return parts;
  const kept: AnItem[] = unread.map(([n, words]) => ({
    id: `kept.${n}`, words: words.trim(), from: [n], whoMaySee: whoMaySee('everythingElse'), saidWordForWord: true,
    what: 'Said, and not yet read into any other part.',
  }));
  return { ...parts, everythingElse: [...(parts.everythingElse ?? []), ...kept] };
}

/**
 * SETUP, STORED IN TWO PARTS (Hafsah, 4 November 2026: "Keep one conversation for the lead (setup and her first check-in together), but
 * store it in two parts: setup facts stay private to whoever runs the check-in; her 'where things stand today' is saved as her first
 * check-in under the normal rules"). Every setup message is setup's until the read says it is her own update on the work; those are
 * her first check-in, so what she says in them is her record and is read like anybody's check-in. Which is which is understood by
 * the read, never matched; what each part may be read by is fixed in code (whoMaySee, and mayRead in the-facts-on-record.ts).
 */
export function theTwoPartsOfSetup(messages: AMessage[], herUpdate: number[] | undefined): AMessage[] {
  const hers = new Set(herUpdate ?? []);
  return messages.map((m) => (m.where === 'setup' && hers.has(m.n) ? { ...m, where: 'check-in' as const, saidInSetup: true as const } : m));
}

/**
 * A COMPLAINT ABOUT THE LEAD IS KEPT FROM THE LEAD (Hafsah, 3 November 2026: "A team member's complaint about their lead is never shown
 * to that lead anywhere they read"). The read finds it by meaning, by a question of its own (what-they-say-against-the-lead.ts). Here it is taken out of the assessment's sections,
 * with every other item read from the same messages, so the record, the waits, the promises, the board, the reports, Ask and layer 2,
 * which all read the sections, never hold it. What is set aside is kept whole for the person and whoever hears it.
 */
export function withWhatIsAboutTheLeadSetAside(parts: TheReadParts): { parts: TheReadParts; keptFromTheLead: TheAssessment['keptFromTheLead'] } {
  const { aboutTheLead = [], ...rest } = parts;
  if (!aboutTheLead.length) return { parts: rest as TheReadParts, keptFromTheLead: null };
  const messages = new Set(aboutTheLead.flatMap((i) => i.from));
  const kept: AnItem[] = aboutTheLead.map((i) => ({ ...i, readAs: 'aboutTheLead', whoMaySee: KEPT_FROM_THE_LEAD }));
  const keep = (items: AnItem[] | undefined, section: string): AnItem[] => (items ?? []).filter((i) => {
    if (!i.from.some((n) => messages.has(n))) return true;
    kept.push({ ...i, readAs: section, whoMaySee: KEPT_FROM_THE_LEAD });
    return false;
  });
  const out: any = { ...rest };
  for (const s of THE_ITEM_SECTIONS) out[s] = keep((rest as any)[s], s);
  if (rest.setup) out.setup = Object.fromEntries(THE_SETUP_SECTIONS.map((s) => [s, keep((rest.setup as any)[s], `setup.${s}`)]));
  out.comparedWithLastTime = { ...rest.comparedWithLastTime };
  for (const s of THE_COMPARED_SECTIONS) out.comparedWithLastTime[s] = keep((rest.comparedWithLastTime as any)?.[s], `compared.${s}`);
  return { parts: out as TheReadParts, keptFromTheLead: { items: kept, messages: [...messages].sort((a, b) => a - b) } };
}

/* ---------------------------------------------------------------------------------------------------------------------
 * THE PREVIOUS ASSESSMENT, AS THE NEXT READ IS GIVEN IT, AND ITS HISTORY WHEN A LATER ONE CORRECTS IT.
 * ------------------------------------------------------------------------------------------------------------------- */

/* Their own promises are not here: the record (GroundCommitment) owns a promise's state, and the read is given the open ones from it. */
const COMPARABLE: { section: string; text: (i: AnItem) => string }[] = [
  { section: 'numbers', text: (i) => `Figure: ${i.figure ?? i.words}${i.measures ? ` (${i.measures})` : ''}` },
  { section: 'workUpdates', text: (i) => `Work: ${i.work ?? i.words}${i.stage ? `, at ${i.stage}` : ''}` },
  { section: 'blockers', text: (i) => `Waiting for ${i.what ?? i.words}${i.status ? ` (${String(i.status).toLowerCase()})` : ''}` },
  { section: 'claims', text: (i) => `Claim (${i.proof ?? 'said'}): ${i.claim ?? i.words}` },
];

export function theItemsToCompareAgainst(previous: TheAssessment | null): { id: string; text: string }[] {
  if (!previous) return [];
  return COMPARABLE.flatMap(({ section, text }) => ((previous as any)[section] ?? []).map((i: AnItem) => ({ id: i.id, text: text(i) })));
}

/* ---------------------------------------------------------------------------------------------------------------------
 * THE READERS' VIEWS. Each reader that moved onto the assessment takes its part through one of these, and nowhere else.
 * ------------------------------------------------------------------------------------------------------------------- */

const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

/** The waits, in the shape the waits writer (extractDependencies) always took. */
export function whatTheyAreWaitingOn(a: TheAssessment | null): { what: string; onName: string | null; onLabel: string | null; status: string; then: string | null; triedSaid: string | null; takenFurther: boolean | null; dueSaid: string | null; since: string | null; sinceDay: string | null; namedTheThing?: boolean; id?: string | null; previousItem?: string | null; sameAs: string | null; saidAt: string | null; raisedAt: string | null }[] {
  return (a?.blockers ?? []).map((b) => ({
    what: text(b.what) ?? text(b.words) ?? '',
    /* The moment of the message it came from (whenItWasSaid): the wait's row is dated by it, never by the day the row was written. */
    saidAt: whenItWasSaid(a, b, null),
    /* WHEN IT WAS FIRST RAISED: the earliest message the read names for the wait (Halden quarter, R7-15). Mercy wrote "Joseph hasn't
       sent the samples yet" on 4 November, and "Still waiting on Joseph for the samples" on 9 November in the same check-in, opened
       again. The read names both messages for the one wait; its words are only in the second, so saidAt is 9 November, which is when
       those words were said, but the wait was raised on 4 November. Read from the message numbers alone, never from the words. */
    raisedAt: whenItWasSaid(a, { from: b.from }, null),
    /* The model's own reading that this is the same wait as one last time, so the writer carries that wait on instead of starting another. */
    ...(text((b as any).id) ? { id: text((b as any).id) } : {}),
    ...(text((b as any).previousItem) ? { previousItem: text((b as any).previousItem) } : {}),
    /* The wait on record it is, as the same read said (made the row's id when the read is kept): there is no read of its own. */
    sameAs: text((b as any).sameAs),
    onName: text(b.onName), onLabel: text(b.onLabel),
    status: text(b.status) ?? 'WAITING',
    then: text(b.then), triedSaid: text(b.triedSaid), takenFurther: typeof b.takenFurther === 'boolean' ? b.takenFurther : null, dueSaid: text(b.dueSaid),
    /* The day it started, from their own "since": a wait is dated from it, not from the session it was said in. */
    since: text(b.since),
    sinceDay: /^\d{4}-\d{2}-\d{2}$/.test(text(b.sinceDay) ?? '') ? text(b.sinceDay) : null,
    ...(typeof b.namedTheThing === 'boolean' ? { namedTheThing: b.namedTheThing } : {}),
  })).filter((d) => d.what);
}

/**
 * WHAT THE SPEAKER SAID ABOUT ANOTHER PERSON'S WORK, as work mentions: somebody they credited, somebody whose work they covered,
 * and somebody they are waiting on. Read from the people and the blockers, so there is no separate read of the transcript.
 */
export function theWorkTheyMentioned(a: TheAssessment | null): { personName: string; kind: 'CREDIT' | 'COVERAGE' | 'BLOCKED_BY'; text: string }[] {
  const out: { personName: string; kind: 'CREDIT' | 'COVERAGE' | 'BLOCKED_BY'; text: string }[] = [];
  for (const p of a?.people ?? []) {
    const kind = p.theirWork === 'credited' ? 'CREDIT' : p.theirWork === 'covered for' ? 'COVERAGE' : null;
    const name = text(p.name);
    const words = text(p.words);
    if (kind && name && words && p.kind !== 'organisation') out.push({ personName: name, kind, text: words });
  }
  for (const b of a?.blockers ?? []) {
    const name = text(b.onName);
    const words = text(b.words) ?? text(b.what);
    if (name && words && text(b.status) !== 'CLEARED') out.push({ personName: name, kind: 'BLOCKED_BY', text: words });
  }
  return out;
}

/** This person's own promises, in the shape the promises writer (writeWhatTheyPromised) always took. */
/*
 * HOW WHAT THEY SAID STANDS, THE ONE PLACE IT IS DECIDED (Hafsah, 4 November 2026: "In the one source, an unproven claim is always worded
 * as said ('Brian said he sold…'), and an impossible claim or a date already past is left out of the opener, My work and anything else that
 * reads it."). The assessment's own reading says it: "proved" where they showed it, "cannot be true" where the read gave a reason it
 * cannot be true as said (`cannotBeTrue`), otherwise "said". The same words read into two sections are one thing said, so they stand
 * together. Every reader takes the standing from here; the words stay in the assessment, and the lead reads them as what was said.
 */
export type TheStanding = 'proved' | 'said' | 'cannot be true';

const theWordsOf = (i: AnItem) => squash(String(i.words ?? ''));

/** The words in this assessment that the read says cannot be true as said. */
export function theWordsThatCannotBeTrue(a: Pick<TheAssessment, AnItemSection | 'setup' | 'comparedWithLastTime'> | null): Set<string> {
  return new Set((a ? everyItemIn(a) : []).filter((i) => text(i.cannotBeTrue)).map(theWordsOf).filter(Boolean));
}

/**
 * How one item of this assessment stands. An item of `documents` is the file or link itself, and the assessment keeps one only where the
 * record holds it (withProofOnlyWhereTheRecordHoldsIt), so it stands proved: Wairimu's "the shipping line's notice is attached." was read
 * as her word beside the proved claim it came with, and a report said the notice was not provided (20-day run, D-128).
 */
export function theStandingOf(item: AnItem, cannotBeTrue: Set<string>, section?: string): TheStanding {
  if (text(item.cannotBeTrue) || (theWordsOf(item) && cannotBeTrue.has(theWordsOf(item)))) return 'cannot be true';
  return item.proof === 'proved' || section === 'documents' ? 'proved' : 'said';
}

/**
 * WHAT AN ITEM READ AS A PROMISE IS, THE ONE PLACE IT IS DECIDED (Msingi round 2, M18). Imani's "I am working on the count" was kept as a
 * promise of hers, and her "486 of 486, file attached" closed nothing. The one reading says, by meaning, whether the words are a promise
 * (something they will do), a status (where the work stands now) or a delivery (something promised, done or sent now). Only a promise of
 * their own is a promise: every writer and reader of their promises asks here. An item read before the reading said so is a promise, as it
 * always was.
 */
export type WhatAPromiseItemIs = 'promise' | 'status' | 'delivery';
export function whatAPromiseItemIs(p: AnItem): WhatAPromiseItemIs {
  const is = String((p as any)?.whatTheWordsAre ?? '').trim().toLowerCase();
  return is === 'status' || is === 'delivery' ? is : 'promise';
}
export function aPromiseOfTheirOwn(p: AnItem): boolean {
  return p?.byThePerson === true && whatAPromiseItemIs(p) === 'promise';
}

export function whatTheyPromisedThemselves(a: TheAssessment | null): { action: string; words?: string | null; clear?: string | null; outcome?: string | null; when?: string | null; saidAt: string | null; sameAs: string | null }[] {
  /* A promise that cannot be true as said (a day already past when it was said) is not kept as a promise: it stays what they said. */
  const cannot = theWordsThatCannotBeTrue(a);
  return (a?.promises ?? [])
    .filter((p) => aPromiseOfTheirOwn(p) && theStandingOf(p, cannot) !== 'cannot be true')
    .map((p) => ({ action: text(p.action) ?? text(p.words) ?? '', words: text(p.words), clear: text(p.clear), outcome: text(p.outcome), when: text(p.when), saidAt: whenItWasSaid(a, p, null),
      sameAs: String((p as any).sameAs ?? '').startsWith('c:') ? String((p as any).sameAs).slice(2) : null }))
    .filter((p) => p.action);
}

/*
 * What happened to each open promise on the record, as the settling of promises takes it: the record's id, and their words.
 *
 * AS THE ONE READING HOLDS IT (fix round 29, CA: D-17-R29-02). George said in his check-in, "they paid the supplier yesterday. So you can put
 * the payment down as done." The same reading held "they paid the supplier yesterday" as a claim Collins's line says otherwise about, and
 * the check-in told George it stays unconfirmed on Wairimu's word alone; yet its list of open promises read the same words as DONE, and the
 * promise was written done. A promise is done on the words that say so only where the same reading lets those words stand: where they are
 * a claim it holds the record says otherwise about, the promise stays open, as the check-in told them.
 */
const theSameWords = (t: unknown) => String(t ?? '').toLowerCase().replace(/\s+/g, ' ').replace(/[.,;:!?\s]+$/, '').trim();
/** Whether words that settle a promise stand in this reading: never where they hold a claim it reads the record as saying otherwise about. */
export function theWordsStandIn(a: TheAssessment | null, words: unknown): boolean {
  const disputed = (a?.claims ?? []).filter((c: any) => c.theRecord === 'says otherwise').map((c) => theSameWords(c.words)).filter(Boolean);
  return !disputed.some((w) => theSameWords(words).includes(w));
}
export function whatHappenedToTheirOpenPromises(a: TheAssessment | null, now: Date = new Date()): { commitmentId: string; happened: 'DONE' | 'NOT_DONE' | 'OPEN'; words: string; on?: Date }[] {
  const standsInThisReading = (words: unknown) => theWordsStandIn(a, words);
  return (a?.comparedWithLastTime?.promisesDue ?? [])
    .filter((p) => typeof p.previousItem === 'string' && p.previousItem.startsWith('c:'))
    .map((p) => ({
      commitmentId: String(p.previousItem).slice(2),
      /* Never not done before its day, by the reading's own dayPassed (retest 53, D-03-R53-01: "Birembo photo I forgot yesterday, I send it
         today" ended the photo a day before it was due, and the next read kept it again as new). */
      happened: (['DONE', 'NOT_DONE', 'OPEN'].includes(String(p.happened)) && !(p.happened === 'DONE' && !standsInThisReading(p.words)) && !(p.happened === 'NOT_DONE' && (p as any).dayPassed === false) ? p.happened : 'OPEN') as 'DONE' | 'NOT_DONE' | 'OPEN',
      words: String(p.words ?? ''),
      /* The day the words say it happened, from the same reading (fix round 28, BA); none, and the time it was heard is kept. */
      ...((on) => (on ? { on } : {}))(theDayTheReadingGave((p as any).on, now)),
    }));
}
