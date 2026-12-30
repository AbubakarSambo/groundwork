import { GroundScenario } from '@prisma/client';
import { THE_SCENARIO_TABLE } from '../conversation/the-scenario-table';
import { THE_KINDS_IN_WORDS_PROMPT, KINDS_OF_WORK, RECORDS_FOR_EACH_KIND, oneOfTheKinds, itemKindsFor, type KindOfWork } from '../board/the-kind-of-work';
import { THE_BOARD_THAT_LISTS_ANYTHING } from '../board/what-each-item-is';
import { theScenarioAKindImplies, theScenarioTakes, theTypeOfAKind, TYPES_A_SCENARIO_OFFERS } from '../board/the-switchboard';
import { BoardFamily, familyFor, SCENARIO_FAMILY } from '../board/board-families';
import { WHAT_A_SHAPED_BOARD_SHOWS } from '../board/each-kind-gets-its-own-board';

/**
 * WHICH SITUATION THIS IS, WITH A RULE FOR THE OVERLAP AND A WAY TO SAY "NOT SURE".
 *
 * The classifier was a single prompt listing sixteen scenario keys one line each, with no tie-break
 * and no confidence. "PIP - performance improvement, formal feedback, or capability concern" and
 * "NEW_HIRE - onboarding a new hire or someone joining a team" both match "a new hire six weeks in
 * who is not settling, inside a six-month probation", and the browser pass got PIP. The scenario key
 * reaches the copy and the invitation, so the wrong key put the words of a performance process
 * around somebody's onboarding (BR-001). It also sent the homepage's own probation example to the
 * one board family that deliberately has no at-a-glance strip - board-families.ts records why
 * EVALUATION does not get one, and that decision stands; classified correctly the example is
 * NEW_HIRE -> ONBOARDING, which renders it. Fix the classifier and nothing else moves.
 *
 * Two things, stated as rules and not hints: a precedence rule for the overlap, and a confidence
 * field. Below the bar the answer is null and the flow keeps what the person chose from the
 * catalogue rather than overriding it with a guess.
 */

export const PRECEDENCE_RULE =
  'RULE, not a hint: a situation that names a new hire, a joiner, a person joining, a first ninety days or a probation is NEW_HIRE, even when it also describes a performance concern. PIP is for somebody established in the role. A new hire\'s check-in is about that person, so it has no kind of work, whatever work they will do and wherever they will do it.\n' +
  /* D-312A: "an offer ... so I can say yes or no" was read as a new project, from the kind of work the offer was for. */
  'RULE, not a hint: an offer, a quote, a proposal or terms from somebody that the lead has to say yes or no to, or sign, is CONTRACT_REVIEW, whatever the work offered is (a deep clean, a hosting plan, a supply). Its check-in is about the agreement, so it has no kind of work.\n' +
  'RULE, not a hint: asking people to send their reports, updates or documents, once for a past period or every week from now, is TEAM_UPDATES, whatever the reports are about (bills, hearings, costs, production, reconciliations). COLLECTIONS is only money that people owe the organisation.';

/**
 * EVERY SCENARIO THE PRODUCT HAS, BY ITS OWN KEY, IN THE WORDS ITS CARD SAYS (release test, 21 November 2026, bug 3). This list had its
 * own description of each situation beside the scenario table's, and the two disagreed: the table calls CRISIS_ALIGNMENT "Work through
 * a big decision", and this list called it a crisis or an outage, so "we have to pick a new supplier by end of month" could never be read
 * as the decision it is and became a new project. Each situation is now said once, by the scenario table, and read here: the name and
 * the line the person reads on its card. Built from the enum, so a scenario cannot exist without being nameable here.
 */
export const THE_SCENARIOS_IN_WORDS: Record<GroundScenario, string> = Object.fromEntries(
  (Object.values(GroundScenario) as GroundScenario[]).map((k) => [k, `${THE_SCENARIO_TABLE[k]?.name ?? k}. ${THE_SCENARIO_TABLE[k]?.description ?? ''}`.trim()]),
) as Record<GroundScenario, string>;

export const SCENARIO_KEYS = (Object.keys(THE_SCENARIOS_IN_WORDS) as GroundScenario[]).map((k) => `${k} - ${THE_SCENARIOS_IN_WORDS[k]}`).join('\n');

/**
 * ONE READING SETS THE SITUATION AND THE KIND OF WORK (release test, 21 November 2026, bugs 3 and 107 to 110). The situation and the kind
 * were two model calls on the same words, each with its own lists, and the kind overrode the situation: "choosing between 3 packaging
 * vendors" was read as a where-next workshop and became "Work out where to focus". One call now reads both from the same words, with the
 * situations as their cards say them and the kinds as the kind's own read says them (board/the-kind-of-work.ts), so the two come from one
 * understanding. The kind's situation is still the switchboard's (entry.service classifyIntent).
 */
export function theClassifierPrompt(description: string, mode?: string): string {
  const modeHint = mode ? `\nBroad category selected by the user: "${mode}"` : '';
  return `You are reading how somebody described a workplace situation they want a check-in for. From the same words, say which situation it is, how sure you are, and which board shows its work best.

The situations:
${SCENARIO_KEYS}

${PRECEDENCE_RULE}

The kinds of work, each with a board of its own:
${THE_KINDS_IN_WORDS_PROMPT}

${HOW_THE_BOARD_IS_CHOSEN}
${modeHint}

Description: "${description.slice(0, 4000)}"

Confidence is "high" only when one situation clearly fits and the others clearly do not. Say "low" when two or more fit about equally, when the description is too thin to tell (a feeling, a worry, or a team problem with no sign of what the person wants to do about it), or when what the person describes is not any of these. A wrong answer given as "high" is worse than "low", because with "low" the conversation asks the person instead of guessing.`;
}

/** The board families drawn for what the check-in is for, never by a kind of work: a new hire's ramp, an evaluation, two sides of an agreement. */
export const HAS_A_BOARD_OF_ITS_OWN: BoardFamily[] = [BoardFamily.ONBOARDING, BoardFamily.EVALUATION, BoardFamily.AGREEMENT];
export function hasABoardOfItsOwn(scenario: GroundScenario | string | null | undefined): boolean {
  return !!scenario && Object.values(GroundScenario).includes(scenario as GroundScenario) && HAS_A_BOARD_OF_ITS_OWN.includes(familyFor(scenario as GroundScenario));
}

/** The answer that says the situation's own board shows the work best, and no kind of work does. */
export const THE_SITUATIONS_OWN_BOARD = "the situation's own board";

/**
 * What each situation's own board shows, said once for the situations that share it. A new hire's, an evaluation's and an agreement's are always
 * their own. A delivery situation has none to give (fix plan 9, L3: D-03-R9-04, D-12-R3-03, D-19-R6-01): its own board was the generic targets
 * board, so a latrine programme, an audit and a kiosk handover read as "the situation's own board" were stored with no kind and drawn as the
 * generic board (Hafsah, 27 November 2026: never the generic board for real tracked work). Each now takes the closest kind.
 */
const WHAT_THE_OWN_BOARD_SHOWS: Partial<Record<BoardFamily, string>> = {
  [BoardFamily.RECURRING]: 'how each person is doing and what is slowing them down, said each time, and how it moves from one check-in to the next; it lists no items, files, targets or deliverables, so it is never the board for work tracked item by item',
  [BoardFamily.SENSING]: 'what happened, what each person said, where people see it differently, what was decided and who owns each next step',
  [BoardFamily.COHORT]: 'many people measured against one shared bar',
  [BoardFamily.SNAPSHOT]: 'one read of what people said and where they differ',
};

/**
 * WHETHER A SITUATION HAS A BOARD OF ITS OWN TO GIVE BY FIT. The board for updates is the generic board, which shows no items, owners or
 * dates, so it is never given (Hafsah, 17 December 2026: never the generic board): a check-in for updates always gets the closest kind.
 */
export function itsOwnBoardMayBeGiven(scenario: string | null | undefined): boolean {
  /* A situation whose board is drawn by the type of what it tracks (collections) has no board of its own apart from that type's. */
  if (!scenario || !Object.values(GroundScenario).includes(scenario as GroundScenario) || TYPES_A_SCENARIO_OFFERS[scenario as GroundScenario]) return false;
  return !!WHAT_THE_OWN_BOARD_SHOWS[familyFor(scenario as GroundScenario)];
}

const THE_OWN_BOARDS_IN_WORDS = (Object.keys(WHAT_THE_OWN_BOARD_SHOWS) as BoardFamily[])
  .map((f) => `- For ${(Object.keys(SCENARIO_FAMILY) as GroundScenario[]).filter((k) => SCENARIO_FAMILY[k] === f && itsOwnBoardMayBeGiven(k)).join(', ')}: ${WHAT_THE_OWN_BOARD_SHOWS[f]}.`)
  .join('\n');

/*
 * THE BOARD IS CHOSEN BY FIT, WITH THE SITUATION'S OWN BOARD AS ONE OF THE CHOICES (20-day run, fix round 3: D-08-02, D-09-02, D-02-R1-03,
 * D-11-02, D-12-03). Since a kind had to be given every time, a studio's mood check got the client delivery board, a break-in at a store got
 * distribution operations, and owned, dated targets got an office's open items: the kind nearest the organisation's work won, whatever the
 * check-in tracked. The situation's own board is now scored beside the sixteen, and the generic board for updates is never given to work that
 * is tracked (Hafsah, 27 November and 17 December 2026).
 */
/*
 * WHAT EACH KIND'S BOARD LISTS, FROM THE BOARDS THEMSELVES (fix plan 10, M5; Hafsah, 27 November: score every board against what the check-in
 * tracks, never by its words). A kiosk handover to a community water committee was given "a government programme", whose board lists counties
 * and their projects, and a year-end audit "a law firm matter", whose board lists deadlines and parties: the read matched words ("community",
 * "opinion") against the kinds' descriptions and never saw what each board would hold. It is handed what each board lists, from the one
 * list the boards are drawn from (RECORDS_FOR_EACH_KIND).
 */
const WHAT_EACH_BOARD_LISTS = KINDS_OF_WORK.map((k) => `- "${k}": ${RECORDS_FOR_EACH_KIND[k].map((r) => r.holds).join('; ')}${WHAT_A_SHAPED_BOARD_SHOWS[k] ? `; and ${WHAT_A_SHAPED_BOARD_SHOWS[k]}` : ''}.`).join('\n');

export const HOW_THE_BOARD_IS_CHOSEN = `The situation is why the check-in is set up. The board is chosen by fit, from what the check-in tracks: its targets and what they count, the items, owners and dates in the lead's words, who is in it, and the work the lead describes. The choices are the sixteen kinds of work and "${THE_SITUATIONS_OWN_BOARD}". Score every choice against what this check-in tracks, and give the one whose board would show it best. How the check-in asks (one question, an update from each person, a report) and what the check-in is for never decide the kind; the work does.

What each kind's board lists, one by one:
${WHAT_EACH_BOARD_LISTS}

The situation's own board shows:
${THE_OWN_BOARDS_IN_WORDS}

To score a board, take what this check-in tracks, its targets, the things the lead names to follow one by one and what its record holds so far, and count how many of them that board would list where they belong. A board whose lists this check-in would leave empty, or fill with things it does not track, does not fit, however many words its description shares with the lead's. A board counts a thing only where the work that board is for is this check-in's own work or the organisation's: a board for work the organisation does not do counts nothing. Give every choice its count in scores, each thing counted only where it belongs on that board, and give as the board the one with the highest count.

A kind of work is right only when the check-in tracks that work itself, not because the organisation or the team does that work. A check-in about how people are doing, their workload, their role or their mood tracks people, not the team's deliveries or releases. A break-in, a theft, an accident or another one-off event tracks what happened and what is done about it, not the running of sites. Where a kind's board already shows what the check-in tracks (its deliverables and milestones, releases and tasks, incidents, deals, tickets, open items), give that kind. The situation's own board is for what no kind's work describes: how people are doing, or a one-off event and what is done about it. Targets, items, places or steps followed up one by one are a kind's work: give the kind whose board lists them. A check-in for ${(Object.keys(SCENARIO_FAMILY) as GroundScenario[]).filter((k) => !itsOwnBoardMayBeGiven(k) && !HAS_A_BOARD_OF_ITS_OWN.includes(SCENARIO_FAMILY[k])).join(' or ')} has no board of its own to give: always give it the closest kind. Never decide from the job titles of the people in it, or from a place or a word that appears in passing; what the lead says about themselves, such as "founder here", is the lead's own words and counts. When the work is selling and nothing says there are several sales teams, it is a "sales team". Say whether the work is described: a lead who says only that something is wrong, or that they are worried, without saying who is involved or what the work is, has not described the work yet, so the conversation asks.`;

/**
 * THE ANSWER'S SHAPE IS THE PRODUCT'S OWN LISTS (typed situations, 22 November 2026). The answer was free text read by a pattern, and
 * the model wrote situations the product does not have ("FOUNDER_OWN_CHECKIN", "A_GOVERNMENT_PROGRAMME", "CLIENT_DELIVERY"); an answer
 * that was not a situation was no answer, so the kind it named went with it and the check-in became a new project. The model now answers
 * by filling these fields, and each one can only be one of the product's own: a situation by its key, and a kind by its name or none.
 */
export const THE_CLASSIFICATION_SCHEMA = {
  name: 'emit_situation_and_kind',
  description: 'Emit which situation this is, how sure you are, and what kind of work it is about.',
  input_schema: {
    type: 'object',
    properties: {
      scenario: { type: 'string', enum: Object.values(GroundScenario), description: 'The situation, by its key.' },
      confidence: { type: 'string', enum: ['high', 'low'] },
      /* The board that fits best: a kind of work by its name exactly, or the situation's own board (fix round 3, D-08-02). */
      kind: { type: 'string', enum: [...KINDS_OF_WORK, THE_SITUATIONS_OWN_BOARD], description: 'The board that fits best: a kind of work by its name exactly, or the situation\'s own board.' },
      workDescribed: { type: 'boolean', description: 'Whether the words say what the work is, or only that something is wrong or worrying.' },
      /* What each board would list from what the check-in tracks: the board is the highest count, read in code (fix plan 12, P5). */
      scores: {
        type: 'array',
        description: 'Every choice, with how many of the things this check-in tracks its board would list where they belong.',
        items: { type: 'object', properties: { board: { type: 'string', enum: [...KINDS_OF_WORK, THE_SITUATIONS_OWN_BOARD] }, lists: { type: 'integer' } }, required: ['board', 'lists'] },
      },
    },
    required: ['scenario', 'confidence', 'kind', 'workDescribed', 'scores'],
  },
};

/** The kind is there only when the reading named one of the sixteen; `ownBoard` when it said the situation's own board fits best. */
export type Classification = { scenario: GroundScenario | null; confidence: 'high' | 'low'; kind?: KindOfWork; workDescribed?: boolean; ownBoard?: boolean };

/**
 * Reads the model's answer. A situation that is not one of ours is no situation; low confidence is no situation. The kind stands on its own.
 *
 * THE BOARD IS THE HIGHEST COUNT, AND A TIE KEEPS THE BOARD IT HAS (fix plan 12, P5: D-12-R12-02). The read named the board as a free
 * choice, so the same record of S3-12's four kiosks gave "a government programme", then "an office's open items", then "a funded project".
 * The read counts what each board would list from what the check-in tracks, and the board is the one with the highest count, read
 * here. Where the board it has is among the highest, it stays: a board moves only when another would list more.
 *
 * AND WHERE THE RECORD HOLDS ITEMS, THE COUNT IS OF THEM, BY WHAT EACH ONE IS (fix plan 13, Q5 and Q5b: D-02-R13-02, D-12-R12-02). The
 * model's count gave the Kitengela cold room's power cut the situation's own board, which lists no incidents, while its two incidents were on
 * record. `itemsOnRecord` is what each item the record holds is, read whatever board it is filed under (board/what-each-item-is.ts): S3-12's
 * nine items were all filed as office items, and counting the kind they were filed under gave the open items' board 9 and every other 0.
 * Each board is counted by how many of them it lists, a board that lists none counts nothing, and the situation's own board, which lists no
 * items, is never the board where a kind's board lists them (Hafsah, 27 November).
 *
 * WHERE NO KIND'S BOARD LISTS ANY OF THEM, THE READ OF THE WHOLE CHECK-IN DECIDES (retest 33, D-10-R26-01, D-11-04). The open items' board,
 * which takes anything, was given then by rule, so S07's vendor portal roll-out with its three owned, dated targets, S12's pump and S3-10's
 * break-in all got the generic board the moment one item on record was read as none of the kinds: what the check-in tracks was thrown away.
 * The read scored every board against what the check-in tracks, its targets, its work and the event it is about, and that count decides.
 */
export function readTheClassification(
  answer: { scenario?: string; confidence?: string; kind?: string; workDescribed?: boolean; scores?: { board?: string; lists?: number }[] } | null | undefined,
  has?: KindOfWork | typeof THE_SITUATIONS_OWN_BOARD | null,
  itemsOnRecord: readonly (readonly string[])[] = [],
): Classification | null {
  if (!answer) return null;
  const key = Object.values(GroundScenario).includes(answer.scenario as GroundScenario) ? (answer.scenario as GroundScenario) : null;
  const confidence: 'high' | 'low' = answer.confidence === 'low' || !key ? 'low' : 'high';
  const itemsCount = KINDS_OF_WORK.filter((k) => k !== THE_BOARD_THAT_LISTS_ANYTHING).map((k) => ({ board: k as string, lists: itemsOnRecord.filter((i) => i.some((x) => itemKindsFor(k).includes(x))).length }));
  const aKindListsTheItems = itemsCount.some((x) => x.lists > 0);
  const modelsCount = (Array.isArray(answer.scores) ? answer.scores : [])
    .filter((x) => (oneOfTheKinds(x?.board) || (!aKindListsTheItems && x?.board === THE_SITUATIONS_OWN_BOARD)) && Number.isFinite(Number(x?.lists)))
    .map((x) => ({ board: String(x.board), lists: Number(x.lists) }));
  const scored = aKindListsTheItems ? itemsCount : modelsCount;
  const top = Math.max(...scored.map((x) => x.lists));
  const highest = scored.filter((x) => x.lists === top).map((x) => x.board);
  const modelsFor = (b: string) => modelsCount.find((x) => x.board === b)?.lists ?? -1;
  const board = !highest.length ? answer.kind
    : has && highest.includes(has) ? has
      : answer.kind && highest.includes(answer.kind) ? answer.kind
        : [...highest].sort((x, y) => modelsFor(y) - modelsFor(x))[0];
  const kind = oneOfTheKinds(board);
  const ownBoard = !kind && !aKindListsTheItems && board === THE_SITUATIONS_OWN_BOARD;
  if (!key && !kind) return null;
  return { scenario: confidence === 'high' ? key : null, confidence, ...(kind ? { kind } : {}), ...(answer.workDescribed === false ? { workDescribed: false } : {}), ...(ownBoard ? { ownBoard: true } : {}) };
}

/** The model's reading call, as the engine's model service makes it. */
type AModel = { extract: (system: string, history: { role: 'user' | 'assistant'; content: string }[], tool: any, options?: any) => Promise<any> };

/**
 * THE ONE READING OF A SITUATION AND ITS KIND, FOR EVERY PATH (typed situations, 22 November 2026). The door (entry classifyIntent),
 * a check-in an admin sets up for a lead, and a lead who changes the brief all read the kind of work with this one call and this
 * one prompt, so no two reads of the same words can disagree.
 */
export async function readTheSituationAndTheKind(model: AModel, words: string, mode?: string, has?: KindOfWork | typeof THE_SITUATIONS_OWN_BOARD | null, itemsOnRecord: readonly (readonly string[])[] = []): Promise<Classification | null> {
  const answer = await model.extract(theClassifierPrompt(words, mode), [{ role: 'user', content: 'Classify.' }], THE_CLASSIFICATION_SCHEMA, { fast: true });
  return readTheClassification(answer, has, itemsOnRecord);
}

/**
 * WHAT ONE READING SETS: THE SITUATION AND THE KIND, BY ONE RULE FOR EVERY DOOR (/start and a check-in set up in the chat, 22 November
 * 2026). A situation she chose stands, with the kind only where it runs as that situation. Otherwise a kind the reading names decides the
 * situation, from its switchboard row, so the conversation, the board and the report agree: a sales team is never "a regular read". Then
 * the situation as read, which is none when the reading was unsure. Null where the reading gave nothing at all.
 */
export function whatTheReadingSets(read: Classification | null | undefined, chosen?: GroundScenario | null): Classification | null {
  if (chosen) {
    const kind = theKindForThisSituation(read, chosen);
    return { scenario: chosen, confidence: 'high', ...(kind ? { kind } : {}) };
  }
  /* Words that only say something is wrong name no work yet, so the conversation asks; a situation with a board of its own keeps it. The
     kind is read again from everything said once the check-in is saved (grounds readTheKindOfWork), so it never ends on the generic board. */
  const kind = theKindItMayKeep(read, read?.scenario) ?? undefined;
  /*
   * A SITUATION THE READING IS SURE OF STANDS, WITH ITS KIND (20-day run, D-08-02, D-09-02, D-10-03). Since the kind is always given, the kind's
   * own situation overrode every reading: a handover, a new project, OKR goals, a crisis decision, drift and a break-in were all stored as
   * "Build a workplan and budget" because their work was client delivery. The board is drawn from the kind in any situation (the-switchboard.ts
   * theRowFor), so the kind is kept and the situation is the one the lead described. Only a general read on live work, or an unsure reading,
   * takes the situation its kind runs as, so a sales team is never just "a regular read".
   */
  if (read?.scenario && read.confidence === 'high' && !A_GENERAL_READ.includes(read.scenario)) {
    return { scenario: read.scenario, confidence: 'high', ...(kind ? { kind } : {}) };
  }
  const implies = theScenarioAKindImplies(kind);
  if (implies) return { scenario: implies, confidence: 'high', kind };
  return read ? { scenario: read.scenario, confidence: read.confidence, ...(kind ? { kind } : {}) } : null;
}

/** The situations that only keep a read on live work: where the kind of work is known, it says which situation the read runs as. */
const A_GENERAL_READ: readonly string[] = [GroundScenario.PULSE_CHECK, GroundScenario.OPEN_READ, GroundScenario.TEAM_UPDATES, GroundScenario.SNAPSHOT];

/**
 * THE KIND A SITUATION MAY KEEP, FOR EVERY DOOR. None where the words name no work, where the situation has a board of its own, and where the
 * situation offers types of its own and the kind is none of them: "follow the invoices our clients owe us" was read as collecting what is owed
 * and kept "an office's open items", which that situation does not have, so its board was never drawn.
 */
export function theKindItMayKeep(read: Classification | null | undefined, scenario: string | null | undefined): KindOfWork | null {
  if (!read?.kind || read.workDescribed === false || hasABoardOfItsOwn(scenario)) return null;
  return theScenarioTakes(scenario, theTypeOfAKind(read.kind)) ? read.kind : null;
}

/** The kind a reading gives a check-in whose situation is already set: kept where the kind runs as that situation, or as none in particular. */
export function theKindForThisSituation(read: Classification | null | undefined, scenario: string | null | undefined): KindOfWork | null {
  const kind = theKindItMayKeep(read, scenario);
  const implies = theScenarioAKindImplies(kind);
  return !implies || implies === scenario ? kind : null;
}

/**
 * THE SITUATION A LATER READ SETS (fix round 3, D-02-R1-03; fix round 5, D-12-R3-03, D-09-R3-01, D-09-R3-02). The board of a check-in whose board
 * was read is read again from the lead's own words; where that reading is sure of the situation and says the situation's own board shows the
 * work best, the check-in takes that situation, so its board is that situation's. A mood check stored as a workplan becomes the pulse it is, and
 * a question about what slows the team down gets the board for what each person says. A new hire's, an evaluation's and an agreement's
 * situations are never moved to or from. Null where nothing moves.
 */
export function theSituationARereadSets(stored: string | null | undefined, read: Classification | null | undefined): GroundScenario | null {
  if (!stored || hasABoardOfItsOwn(stored) || !read?.scenario || read.confidence !== 'high' || !read.ownBoard) return null;
  if (!itsOwnBoardMayBeGiven(read.scenario) || read.scenario === stored) return null;
  return read.scenario;
}
