/**
 * A GOAL CHANGED BY ITS LEAD, SAID IN HER OWN CONVERSATION (Drop Access and RHEA Soil, 22 November 2026).
 *
 * "Freezers are out of stock, so this week the goal is a waitlist of 50 names." The lead says it in her check-in or on WhatsApp,
 * Groundwork says the change back, and on her yes the one stored goal changes. Nothing is added beside it: the goal row is the one
 * owner, and the board, Today, the summaries and Ask all read that row, so they read the new goal. What it was, when it changed and
 * why are kept once, in the check-in's log (`groundAuditLog.targetChanges`, where a corrected target was already kept), and every
 * reader of "what changed and why" reads that list through `theGoalChangesOn`.
 *
 * The model reads the change from her words (EXPECTATION_PROMPT, goalChanges), and only where she said yes to it. The rules here are
 * the ones every target already keeps: a goal only from the goals on record, a number only from her own words.
 */

import { whenItWas } from '../../common/a-date-reads-the-same-everywhere';
import { thePlannedDayMoved } from '../board/the-plan-on-the-items';

export interface AGoalChangeSaid {
  replaces?: unknown;
  aim?: unknown;
  target?: unknown;
  whose?: unknown;
  because?: unknown;
  stopsTheWork?: unknown;
  dueOn?: unknown;
  /** All they change is the day it is due. */
  onlyTheDay?: unknown;
}

export interface AGoalOnRecord { id: string; name: string; target: number | null; ownerParticipantId: string | null; dueOn?: Date | string | null }

/** One kept change, as the log holds it. A corrected number (from, to) has no names; a changed goal has both. */
export interface AGoalChange {
  objectiveId: string;
  from: number | null;
  to: number | null;
  fromNames?: string[];
  toName?: string;
  because?: string | null;
  stopsTheWork?: boolean;
  byParticipantId: string;
  said: string | null;
  at: string;
}

const dayOf = (d: unknown): string | null => (d ? new Date(d as any).toISOString().slice(0, 10) : null);

/** The change to make, worked out from what the model read and what is on record; null where nothing should change. */
export function theChangeToMake(
  said: AGoalChangeSaid,
  onRecord: readonly AGoalOnRecord[],
  people: readonly { id: string; firstName: string | null }[],
  isHerNumber: (n: number) => boolean,
): { keep: AGoalOnRecord; drop: AGoalOnRecord[]; name: string; target: number | null; ownerParticipantId: string | null; because: string | null; stopsTheWork: boolean; dueOn: string | null; onlyTheReason: boolean; onlyTheDay?: boolean } | null {
  const ids = Array.isArray(said.replaces) ? said.replaces.map((x) => String(x)) : [];
  const replaced = onRecord.filter((o) => ids.includes(o.id));
  /* The day it is due, where she gave one, is kept on the row, not only in the words: "140 by 31 January" kept no due date (D-286M). */
  const day = typeof said.dueOn === 'string' ? said.dueOn.trim() : '';
  const dueOn = /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(day)) ? day : null;
  const reason = String(said.because ?? '').trim().replace(/\s+/g, ' ').slice(0, 300) || null;
  /*
   * A DAY MOVED IS THAT AND NOTHING ELSE (31 December 2026). "Move the start of fieldwork to Wednesday 13 January" was said back as a goal in
   * new words taking the place of itself, with no day in it. Everything but the day is the goal's own, whatever words the reading gave.
   */
  if (said.onlyTheDay === true) {
    const [goal] = replaced;
    if (replaced.length !== 1 || !dueOn || dayOf(goal.dueOn) === dueOn) return null;
    return { keep: goal, drop: [], name: goal.name, target: goal.target, ownerParticipantId: goal.ownerParticipantId, because: reason, stopsTheWork: said.stopsTheWork === true, dueOn, onlyTheReason: false, onlyTheDay: true };
  }
  const name = String(said.aim ?? '').trim().replace(/\s+/g, ' ').slice(0, 160);
  if (!replaced.length || !name) return null;
  const n = typeof said.target === 'number' && Number.isFinite(said.target) && said.target > 0 ? Math.round(said.target) : null;
  /*
   * A CHANGE CHANGES ONLY WHAT IT NAMES; THE REST IS CARRIED WHOLE (D-367M, retest 10). "The 30 collected credit notes are due 26 February, not
   * 19 February. Nothing else changes." moved the date, and Kojo's 12 and Yaw's 18 were stored as no number, because only numbers in her own
   * words were kept. A number already on record for the goal it changes is hers too, set by her before; one nobody said is still never kept.
   */
  const target = n != null && (isHerNumber(n) || replaced.some((o) => o.target === n)) ? n : null;
  /* A goal said to be somebody's is theirs, never the team's: "Aisha 5, Faith 4" was kept as one team row with no owner (D-251M). */
  const whose = String(said.whose ?? '').trim();
  const team = !whose || /^the team$/i.test(whose);
  const owner = team ? null : whoIsNamed(people, whose)?.id ?? null;
  if (!team && !owner) return null;
  const because = reason;
  const [keep, ...drop] = replaced;
  /*
   * THE SAME GOAL WITH A REASON IS THE REASON, NOT A CHANGE (20-day run, day 02, D-347M). "That is not a new target. It is the reason Yaw has
   * the bigger share. Keep it with Yaw's target" was said back as Yaw's goal taking the place of itself, and the board then said the goal had
   * changed. Where nothing about the goal is different, what she gave is what it rests on: kept with it, and nothing else changes.
   */
  const words = (x: string) => x.trim().replace(/[.!?\s]+$/, '').toLowerCase();
  const theSame = drop.length === 0 && words(keep.name) === words(name) && (target === null || keep.target === target) && keep.ownerParticipantId === owner && (!dueOn || dayOf(keep.dueOn) === dueOn);
  if (theSame && !because) return null;
  return { keep, drop, name, target, ownerParticipantId: owner, because, stopsTheWork: said.stopsTheWork === true, dueOn, onlyTheReason: theSame };
}

/** The one person a name means: the name on the record, or its first word ("Nana" for Nana Ama) where only one person has it. Null where it names nobody, or more than one. */
export function whoIsNamed<P extends { firstName: string | null }>(people: readonly P[], said: string): P | null {
  const first = (x: string) => x.trim().split(/\s+/)[0].toLowerCase();
  const name = said.trim().toLowerCase();
  if (!name) return null;
  const exactly = people.filter((p) => (p.firstName ?? '').trim().toLowerCase() === name);
  const byFirst = people.filter((p) => p.firstName && first(p.firstName) === first(name));
  return exactly.length === 1 ? exactly[0] : byFirst.length === 1 ? byFirst[0] : null;
}

/** A goal as it was, said so a reader knows whose it was: Amani's "Sell 10 freezers a week", or the team's. */
export function theGoalAsItWas(o: AGoalOnRecord, people: readonly { id: string; firstName: string | null }[]): string {
  const name = `“${o.name.trim().replace(/[.!?\s]+$/, '')}”`;
  const first = o.ownerParticipantId ? people.find((p) => p.id === o.ownerParticipantId)?.firstName?.trim() : null;
  return first ? `${first}’s ${name}` : `the team’s ${name}`;
}

/** Every kept change of a goal on this check-in, oldest first, read from its log. */
export function theGoalChangesOn(groundAuditLog: unknown): AGoalChange[] {
  const log = groundAuditLog && typeof groundAuditLog === 'object' && !Array.isArray(groundAuditLog) ? (groundAuditLog as any) : null;
  const rows = Array.isArray(log?.targetChanges) ? log.targetChanges : [];
  return rows.filter((r: any) => r && typeof r.objectiveId === 'string' && typeof r.at === 'string');
}

/** The newest change that made this goal what it is now, where it was changed into something else (not only a new number). */
export function theChangeThatMadeThisGoal(changes: readonly AGoalChange[], objectiveId: string): AGoalChange | null {
  const mine = changes.filter((c) => c.objectiveId === objectiveId && c.toName);
  return mine.length ? mine[mine.length - 1] : null;
}

const ended = (s: string) => (/[.!?]$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);
const theDay = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'Africa/Lagos' });
/** A sentence's first letter made small to sit inside another, unless its first word is a name (a person on the check-in, or a capital pair like "KES"). */
const lowerFirst = (s: string, names: readonly string[]) => {
  const first = s.split(/\s+/)[0] ?? '';
  if (!/^[A-Z][a-z]/.test(first) || names.some((n) => n.toLowerCase() === first.replace(/[^\w'’-]/g, '').toLowerCase())) return s;
  return s.charAt(0).toLowerCase() + s.slice(1);
};

/**
 * THE CHANGE, IN PLAIN SENTENCES FOR WHOEVER MAY READ THE GOAL, with no colons: "On 22 November the goal changed, because freezers
 * are out of stock. Before that, the goal was that Amani sells 10 freezers a week." `names` are the first names on the check-in, so
 * a name keeps its capital inside the sentence.
 */
/*
 * `whatItWas` only for whoever runs the check-in: the old goals may be other people's numbers, which a team member does not read. Nor does a
 * team member read a reason that is about a person in the check-in: it is the lead's view of that person (a participant never reads the lead's
 * judgement), and on D2R build Mondays "because Faith is still finishing the login fix" told Aisha why Faith's share was the smaller (D-383M).
 * Every reader of the log (the board, the check-in, Ask) reads it through here, so the rule is kept once.
 */
export function theChangeAsASentence(c: AGoalChange, names: readonly string[] = [], whatItWas = true): string {
  const low = (x: string) => lowerFirst(x, names);
  const reason = c.because && (whatItWas || !aboutSomebodyIn(c.because, names)) ? c.because : null;
  const why = reason ? `, because ${low(reason.replace(/[.!?\s]+$/, ''))}` : '';
  const before = (c.fromNames ?? []).map((n) => n.replace(/[.!?\s]+$/, '')).filter(Boolean);
  const was = before.length === 1 ? ` Before that, the goal was ${before[0]}.` : before.length > 1 ? ` Before that, the goals were ${before.slice(0, -1).join(', ')} and ${before[before.length - 1]}.` : '';
  return ended(`On ${theDay(c.at)} the goal changed${why}`) + (whatItWas ? was : '');
}

/** Whether these words name somebody on the check-in, by the names on the record. */
function aboutSomebodyIn(words: string, names: readonly string[]): boolean {
  const said = words.toLowerCase().split(/[^\p{L}'’-]+/u).map((w) => w.replace(/['’]s$/, ''));
  return names.some((n) => n.split(/\s+/).some((part) => part.length > 1 && said.includes(part.toLowerCase())));
}

/** One change, kept once in the check-in's log beside the ones before it, so its history stays (the one writer of `targetChanges`). */
export async function keepAGoalChange(prisma: any, groundId: string, change: Omit<AGoalChange, 'at'>): Promise<void> {
  const g: any = await prisma.ground.findUnique({ where: { id: groundId }, select: { groundAuditLog: true } }).catch(() => null);
  const raw = g?.groundAuditLog;
  const log: any = raw && !Array.isArray(raw) && typeof raw === 'object' ? { ...raw } : { timeline: Array.isArray(raw) ? raw : [], contextNotes: [] };
  log.targetChanges = [...(Array.isArray(log.targetChanges) ? log.targetChanges : []), { ...change, said: change.said?.slice(0, 400) ?? null, at: new Date().toISOString() }];
  await prisma.ground.update({ where: { id: groundId }, data: { groundAuditLog: log } }).catch(() => undefined);
}

export type AChangeToMake = NonNullable<ReturnType<typeof theChangeToMake>>;

/**
 * THE CHANGE PUT ON THE ONE GOAL ROW, wherever the lead said yes to it: her check-in (keepTheAimsTheySaid) or Ask (a-goal-changed-in-ask).
 * The goal row changes in place, any other goal it replaces goes, and what it was, when and why are kept once in the log.
 */
export async function putTheChangeOnTheGoal(
  prisma: any,
  groundId: string,
  change: AChangeToMake,
  by: { participantId: string; said: string | null; sessionNumber: number | null },
  people: readonly { id: string; firstName: string | null }[],
): Promise<{ objectiveId: string }> {
  /* Only a reason: kept with the goal as what it rests on (assumes, which the board reads), and nothing else is written or logged as a change. */
  if (change.onlyTheReason && change.because) {
    const row: any = await prisma.groundObjective.findUnique({ where: { id: change.keep.id }, select: { assumes: true } }).catch(() => null);
    const before: string[] = Array.isArray(row?.assumes) ? row.assumes : [];
    const reason = change.because;
    const kept = await prisma.groundObjective.update({ where: { id: change.keep.id }, data: { assumes: before.includes(reason) ? before : [...before, reason] } });
    return { objectiveId: kept?.id ?? change.keep.id };
  }
  /* The row it wrote is handed back, so whoever says it changed says so from the write (assistant/what-was-done.ts). */
  const kept = await prisma.groundObjective.update({
    where: { id: change.keep.id },
    /* A day moved writes the day alone: how far the goal has got stays as it was. */
    data: change.onlyTheDay ? { dueOn: new Date(`${change.dueOn}T00:00:00Z`) } : { name: change.name, target: change.target, ownerParticipantId: change.ownerParticipantId, ...(change.dueOn ? { dueOn: new Date(`${change.dueOn}T00:00:00Z`) } : {}), count: 0, prevCount: 0, suggestedCount: null, suggestedSaid: null, suggestedAtSession: null, addedAtSession: by.sessionNumber, setByParticipantId: by.participantId },
  });
  if (change.dueOn) await thePlannedDayMoved(prisma, change.keep.id);
  if (change.drop.length) await prisma.groundObjective.deleteMany({ where: { id: { in: change.drop.map((d) => d.id) }, groundId } });
  await keepAGoalChange(prisma, groundId, {
    objectiveId: change.keep.id, from: change.keep.target, to: change.target, byParticipantId: by.participantId, said: by.said,
    fromNames: [change.keep, ...change.drop].map((o) => `${theGoalAsItWas(o, people)}${change.onlyTheDay && o.dueOn ? `, due on ${whenItWas(o.dueOn as any, 'weekdayAndDay', 'UTC')}` : ''}`), toName: String(kept?.name ?? change.name), because: change.because, stopsTheWork: change.stopsTheWork,
  });
  return { objectiveId: kept?.id ?? change.keep.id };
}
