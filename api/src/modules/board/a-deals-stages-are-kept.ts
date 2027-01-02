/**
 * EACH STAGE A DEAL IS PUT AT IS KEPT, WITH ITS DAY (Drop Access, 17 October 2026; Hafsah's answer: "the weekly report gives
 * check-ins made, deals that moved stage, deals won (proven and said), value won, new leads and deals that stalled").
 *
 * A deal kept only its stage now. When Kevin's Savannah Cafe went from Contacted to Quoted, the old stage was written over, so
 * nothing on record could say a deal moved stage this week. From now on, each time a check-in or the lead on the board puts a
 * deal at a stage it was not at, the stage and the day are added to the deal's own list of stages.
 *
 * KEPT ON THE DEAL'S OWN `fields`, under a key that is never served, like a claim on a record (a-claim-on-a-record-is-checked-
 * first): `plainFields` serves only text values, and this list is not text. No new column, and the details a reader sees are
 * unchanged.
 *
 * NEVER INVENTED. A deal that came onto the record before its stages were kept has no list. It is read as being at its stage
 * as of the day of the line its stage came from, and that is never counted as a move, because nothing on record says where it
 * was before.
 */
import { isLost } from './the-kind-of-work';
import { STAGE_DONE } from './an-offices-steps';

export const STAGES_KEPT = '_stages';

export interface AStageOnRecord {
  stage: string;
  /** The day it was put at this stage, as an ISO time. */
  on: string;
  /** Who put it there: a line said in a check-in, the lead on the board, or a document that shows it (proof-filed-on-its-item.ts). */
  by: 'check-in' | 'board' | 'document';
  /** The first entry of a deal kept before its stages were: where it stood then, not a move to it. */
  asOf?: boolean;
  /**
   * The line said in a check-in that put it at this stage, by its record entry id: what the stage rests on (recording 15, F2.8). Tunde's "Done."
   * moved the packaging certificate to Done, and nothing on the item said which line did, so a report read his word apart from the item and
   * gave it a second reading. The account ties this line to the item (its saidSince), and every writer reads it beside the item.
   */
  from?: string;
  /** They took back the stage before this one: it never came to that (Femi's two facilities, "paid out", then "not submitted yet"). Both stay, each with its day. */
  tookBack?: boolean;
}

const asObject = (fields: unknown): Record<string, unknown> =>
  fields && typeof fields === 'object' && !Array.isArray(fields) ? { ...(fields as Record<string, unknown>) } : {};

const same = (a: string | null | undefined, b: string | null | undefined) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();

/* WHERE AN ITEM STANDS HAS ONE OWNER (recording 9, F5.E1): its stages in the order they were said or shown, never read, so a re-read of
   Tunde's "approved" never undid the letter after it. A document's Done stands over later words (rule 3); a step the lead or a document
   puts where a check-in already said is kept as theirs too, so taking that check-in's stages off never takes off what they showed. */
function inTheOrderTheyHappened(kept: readonly AStageOnRecord[]): AStageOnRecord[] {
  const out: AStageOnRecord[] = [];
  let shownDone = false;
  for (const s of [...kept].sort((a, b) => new Date(a.on).getTime() - new Date(b.on).getTime())) {
    if (s.by === 'check-in' && shownDone) continue;
    if (s.by !== 'check-in') shownDone = s.by === 'document' && same(s.stage, STAGE_DONE);
    const last = out[out.length - 1];
    if (last && same(last.stage, s.stage) && (s.by === 'check-in' || last.by === s.by)) continue;
    out.push(s);
  }
  return out;
}

/** The stages kept on a deal, in the order they happened. Empty for a deal kept before its stages were. */
export function theStagesKept(fields: unknown): AStageOnRecord[] {
  const list = asObject(fields)[STAGES_KEPT];
  if (!Array.isArray(list)) return [];
  return inTheOrderTheyHappened(list
    .filter((s: any) => s && typeof s.stage === 'string' && s.stage.trim() && typeof s.on === 'string' && !Number.isNaN(new Date(s.on).getTime()))
    .map((s: any) => ({ stage: s.stage, on: s.on, by: s.by === 'board' || s.by === 'document' ? s.by : 'check-in', ...(s.asOf ? { asOf: true } : {}), ...(typeof s.from === 'string' && s.from ? { from: s.from } : {}), ...(s.tookBack ? { tookBack: true } : {}) })));
}

/** Where the item stands, from its stages kept; null for one kept before its stages were. */
export const whereItStands = (fields: unknown): string | null => theStagesKept(fields).slice(-1)[0]?.stage ?? null;

/**
 * The fields with this stage kept, where the deal was not already at it. `before` is where a deal kept before its stages were
 * stood, and since when: it is kept first, as where it stood, so the move from it is a move.
 */
export function withTheStageKept(
  fields: unknown,
  stage: string | null | undefined,
  at: Date,
  by: AStageOnRecord['by'],
  before?: { stage: string | null | undefined; since: Date | null } | null,
  from?: string | null,
  tookBack = false,
): Record<string, unknown> {
  const out = asObject(fields);
  if (!stage || !String(stage).trim()) return out;
  const kept = theStagesKept(out);
  if (!kept.length && before?.stage && String(before.stage).trim()) {
    kept.push({ stage: String(before.stage).trim(), on: (before.since ?? at).toISOString(), by: 'check-in', asOf: true });
  }
  return { ...out, [STAGES_KEPT]: inTheOrderTheyHappened([...kept, { stage: String(stage).trim(), on: at.toISOString(), by, ...(from ? { from } : {}), ...(tookBack ? { tookBack: true } : {}) }]) };
}

/** What the deal holds that is not one of its details, kept when its details are written again. */
export function theStagesToKeep(fields: unknown): Record<string, unknown> {
  const f = asObject(fields);
  const list = f[STAGES_KEPT];
  /* Which check-in said each of a deal's four criteria (a-deals-four-criteria) is kept the same way. */
  const said = f._criteriaSaid;
  return { ...(Array.isArray(list) ? { [STAGES_KEPT]: list } : {}), ...(said && typeof said === 'object' && !Array.isArray(said) ? { _criteriaSaid: said } : {}) };
}

/**
 * A deal's stages as the record shows them: the kept list, or, for a deal kept before its stages were, its stage as of the
 * day of the line it came from (or the day it came onto the record).
 */
export function theStagesOnRecord(d: { stage: string | null; stagesKept?: AStageOnRecord[]; stageSaidOn?: Date | null; firstOnRecordAt: Date }): AStageOnRecord[] {
  if (d.stagesKept && d.stagesKept.length) return d.stagesKept;
  if (!d.stage) return [];
  return [{ stage: d.stage, on: (d.stageSaidOn ?? d.firstOnRecordAt).toISOString(), by: 'check-in', asOf: true }];
}

/** The days, inside [from, to], on which the deal moved from one stage to another. A deal's first stage on record is not a move, and a deal lost has left, which is said on its own. */
export function theMovesBetween(stages: AStageOnRecord[], from: Date, to: Date): AStageOnRecord[] {
  const out: AStageOnRecord[] = [];
  for (let i = 1; i < stages.length; i += 1) {
    const t = new Date(stages[i].on).getTime();
    if (!same(stages[i].stage, stages[i - 1].stage) && !isLost(stages[i].stage) && t >= from.getTime() && t <= to.getTime()) out.push(stages[i]);
  }
  return out;
}

/** The day the record first shows the deal at the last stage, since it was last somewhere else. Null where it is not there now. */
export function theDayItWasWon(stages: AStageOnRecord[], lastStage: string): Date | null {
  if (!stages.length || !same(stages[stages.length - 1].stage, lastStage)) return null;
  let i = stages.length - 1;
  while (i > 0 && same(stages[i - 1].stage, lastStage)) i -= 1;
  return new Date(stages[i].on);
}

/**
 * A CHECK-IN READ AGAIN PUTS ITS STAGES AGAIN (20-day run, retest 8, D-12-R3-02). Lilian's board said "Chemka 2 is under way" for a kiosk
 * that failed its inspection. An older reading of Peter's "We hand over all four together once Chemka 2 is fixed" had put Chemka 2 at
 * In progress; the reading now gives it no stage, and a reading with no stage left the old one in place, so nothing could take it back.
 * Where an item stands is the latest reading of the record: the stages a check-in's own lines put (each kept with the moment its line was
 * said) are taken off before that check-in is read again, and the item stands where the stages left on it say. What the lead put on the
 * board and what a document shows are never a check-in's, so they stay. Null where this check-in put no stage on the item.
 */
export function withoutTheStagesItsLinesPut(fields: unknown, saidAt: ReadonlySet<string>): { fields: Record<string, unknown>; stage: string | null } | null {
  const kept = theStagesKept(fields);
  const left = kept.filter((s) => !(s.by === 'check-in' && saidAt.has(new Date(s.on).toISOString())));
  if (left.length === kept.length) return null;
  const out = asObject(fields);
  if (left.length) out[STAGES_KEPT] = left; else delete out[STAGES_KEPT];
  return { fields: out, stage: left.length ? left[left.length - 1].stage : null };
}
