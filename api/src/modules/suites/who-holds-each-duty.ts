import type { PrismaService } from '../prisma/prisma.service';
import type { AStandInsSuite } from './somebody-approves-in-their-place';

/**
 * WHO HOLDS EACH DUTY, FOR ONE ORGANISATION (decision 85; step 2 of the build list in
 * docs/suites-against-the-workflow-model.md).
 *
 * Decision 85 names approvers by rule, never by person: "the requester's manager", "the budget owner",
 * "finance", "HR", "the department head", "the chief executive". So that a rule can be turned into a
 * person, each organisation says once who holds each duty. The requester's manager is already in the
 * staff directory (`Person.managerExternalId`), so it is not a duty here.
 *
 *   - finance, HR and the chief executive are one person each for the whole organisation;
 *   - the budget owner and the department head are one person for each team in the staff directory.
 *
 * WHERE IT IS KEPT. In the existing `OrganizationSuite` table, one row for each organisation with the
 * key `duties`, which is not one of the ten suites, so the Suites page, switching a suite and every
 * suite's own read never see it. `answers` holds the duties, and `changedById` and `changedAt` say who
 * last changed them and when. No migration was needed. Only an admin sets them (`SuitesService`).
 *
 * WHERE IT IS USED. The one approval resolver (who-may-decide.ts) reads it for the rules "the budget
 * owner", "the department head", "finance", "HR" and "the chief executive". Today only spending over
 * the limit uses any of them: the budget owner of the requester's team, then finance, then the person
 * the admin named.
 */
export const DUTIES_ROW = 'duties';

/** The duties held by one person for the whole organisation, with the question an admin answers. */
export const ORGANISATION_DUTIES = [
  { key: 'finance', ask: 'Who looks after finance?' },
  { key: 'hr', ask: 'Who looks after HR?' },
  { key: 'chiefExecutive', ask: 'Who is the chief executive?' },
] as const;

/** The duties held for each team in the staff directory, with the question an admin answers. */
export const TEAM_DUTIES = [
  { key: 'budgetOwners', ask: 'Who holds each team’s budget?' },
  { key: 'departmentHeads', ask: 'Who heads each team?' },
] as const;

export type OrganisationDuty = (typeof ORGANISATION_DUTIES)[number]['key'];
export type TeamDuty = (typeof TEAM_DUTIES)[number]['key'];

/**
 * SOMEBODY WHO APPROVES IN ANOTHER PERSON'S PLACE, FOR A FEW DAYS (Hafsah, 14 December 2026). An admin, or the person themselves, names
 * a stand-in with a first and a last day. Between those days every step that names that person (as their manager, as finance, HR, the
 * chief executive, a team's head or budget holder, or by name) is the stand-in's, and only those steps. It is worked out from the dates
 * each time it is read (who-may-decide.ts), so it ends by itself after the last day. Kept with the duties, by sign-in; days are YYYY-MM-DD.
 * `suites` is the kinds of request she named ("Brian should approve spending requests"), and only those steps are the stand-in's; left out,
 * all three (20-day run, D-095: she named spending, and leave and hours were handed over too).
 */
export interface AStandIn { forUserId: string; standInUserId: string; from: string; until: string; setById?: string | null; suites?: AStandInsSuite[] }

const SUITES: readonly AStandInsSuite[] = ['leave', 'spend', 'time'];
const suitesFrom = (v: unknown): AStandInsSuite[] | undefined => {
  const kept = Array.isArray(v) ? SUITES.filter((x) => v.includes(x)) : [];
  return kept.length && kept.length < SUITES.length ? kept : undefined;
};

/** Whether this stand-in decides a request of this kind. A kind not known is never handed to a stand-in named for some kinds only. */
export const itCovers = (s: Pick<AStandIn, 'suites'>, suite: AStandInsSuite | null | undefined): boolean => !s.suites?.length || (!!suite && s.suites.includes(suite));

/** Who holds each duty, by sign-in. A duty nobody holds is left out. */
export interface Duties {
  finance?: string;
  hr?: string;
  chiefExecutive?: string;
  budgetOwners?: Record<string, string>;
  departmentHeads?: Record<string, string>;
  standIns?: AStandIn[];
}

const A_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The stand-ins as kept, read with care: anything without two people and two days is left out. */
function standInsFrom(v: unknown): AStandIn[] {
  if (!Array.isArray(v)) return [];
  return v.filter((x: any) => x && typeof x.forUserId === 'string' && x.forUserId && typeof x.standInUserId === 'string' && x.standInUserId
    && x.forUserId !== x.standInUserId && A_DAY.test(String(x.from)) && A_DAY.test(String(x.until)) && x.from <= x.until)
    .map((x: any) => ({ forUserId: x.forUserId, standInUserId: x.standInUserId, from: x.from, until: x.until, setById: typeof x.setById === 'string' ? x.setById : null, ...(suitesFrom(x.suites) ? { suites: suitesFrom(x.suites) } : {}) }));
}

/** Who stands in for whom on this day, by the away person's sign-in. Nobody stands in for a stand-in who is away too (`away`). */
export function theStandInsOn(duties: Duties, day: string, away: { has: (id: string) => boolean } = new Set<string>()): Map<string, AStandIn> {
  const named = new Map<string, AStandIn>();
  for (const s of duties.standIns ?? []) if (s.from <= day && day <= s.until && !away.has(s.standInUserId)) named.set(s.forUserId, s);
  return named;
}

/** The refusals for a stand-in, in plain full sentences. */
export const STAND_IN_REFUSED = {
  notTheirs: 'Only an admin, or the person who will be away, can name somebody to approve in their place.',
  notAPerson: 'Choose somebody in this organisation.',
  themselves: 'Somebody cannot stand in for themselves. Choose somebody else.',
  badDays: 'Give the first and the last day. The last day must be on or after the first, and not already past.',
};

/**
 * A stand-in named, laid over what is kept: it replaces any stand-in for the same person whose days overlap, and stand-ins whose last day
 * has passed are let go. `standInUserId` null ends that person's stand-in now. Returns the duties to keep, or the refusal.
 */
export function aStandInChanged(
  kept: Duties, input: { forUserId: string; standInUserId: string | null; from?: string | null; until?: string | null; setById?: string | null; suites?: AStandInsSuite[] | null },
  people: Set<string>, today: string,
): { duties: Duties } | { refused: string } {
  const next: Duties = JSON.parse(JSON.stringify(kept));
  const still = (next.standIns ?? []).filter((s) => s.until >= today);
  if (!people.has(input.forUserId)) return { refused: STAND_IN_REFUSED.notAPerson };
  if (input.standInUserId === null) {
    const left = still.filter((s) => s.forUserId !== input.forUserId);
    if (left.length) next.standIns = left; else delete next.standIns;
    return { duties: next };
  }
  if (!people.has(input.standInUserId)) return { refused: STAND_IN_REFUSED.notAPerson };
  if (input.standInUserId === input.forUserId) return { refused: STAND_IN_REFUSED.themselves };
  const from = String(input.from ?? ''), until = String(input.until ?? '');
  if (!A_DAY.test(from) || !A_DAY.test(until) || until < from || until < today) return { refused: STAND_IN_REFUSED.badDays };
  const left = still.filter((s) => s.forUserId !== input.forUserId || s.until < from || s.from > until);
  const suites = suitesFrom(input.suites);
  next.standIns = [...left, { forUserId: input.forUserId, standInUserId: input.standInUserId, from, until, setById: input.setById ?? null, ...(suites ? { suites } : {}) }];
  return { duties: next };
}

/** The refusals, in plain full sentences. */
export const DUTIES_REFUSED = {
  onlyAnAdmin: 'Only an admin can say who holds each duty.',
  notAPerson: 'Choose somebody in this organisation.',
  notATeam: 'Choose a team from your staff directory.',
};

/** What is kept, read with care: anything that is not a sign-in id is left out. */
export function dutiesFrom(answers: unknown): Duties {
  const a = (answers && typeof answers === 'object' ? answers : {}) as Record<string, unknown>;
  const out: Duties = {};
  for (const { key } of ORGANISATION_DUTIES) if (typeof a[key] === 'string' && a[key]) out[key] = a[key] as string;
  for (const { key } of TEAM_DUTIES) {
    const m = a[key];
    if (!m || typeof m !== 'object' || Array.isArray(m)) continue;
    const kept = Object.fromEntries(Object.entries(m as Record<string, unknown>).filter(([t, u]) => t.trim() && typeof u === 'string' && u));
    if (Object.keys(kept).length) out[key] = kept as Record<string, string>;
  }
  const standIns = standInsFrom(a.standIns);
  if (standIns.length) out.standIns = standIns;
  return out;
}

/** The organisation's duties as kept. Nothing kept reads as nobody holding any duty. */
export async function readDuties(prisma: PrismaService, organizationId: string): Promise<Duties> {
  const row = await (prisma as any).organizationSuite
    ?.findUnique?.({ where: { organizationId_suite: { organizationId, suite: DUTIES_ROW } }, select: { answers: true } })
    ?.catch?.(() => null);
  return dutiesFrom(row?.answers);
}

/** Who holds one duty: for a team duty, the holder for that team. Null when nobody does. */
export function whoHolds(duties: Duties, duty: OrganisationDuty | TeamDuty, team?: string | null): string | null {
  if (duty === 'budgetOwners' || duty === 'departmentHeads') return (team?.trim() && duties[duty]?.[team.trim()]) || null;
  return duties[duty] ?? null;
}

/**
 * WHO READS THE ORGANISATION BY THEIR DUTY (Hafsah's brief of December 2026, item 4): the chief executive and whoever looks after finance, while they hold
 * the duty and are somebody in the organisation. Read again each time, so giving the duty to somebody else ends it at once. A stand-in
 * approves in their place and reads nothing more. What they may read is who-may-read-this-check-in.ts (readsByTheirDuty).
 */
export async function readsTheOrganisationByDuty(prisma: any, userId: string | null | undefined, organizationId: string | null | undefined, through: readonly ('chiefExecutive' | 'finance')[] = ['chiefExecutive', 'finance']): Promise<boolean> {
  if (!userId || !organizationId) return false;
  const duties = await readDuties(prisma, organizationId).catch((): Duties => ({}));
  if (!through.some((d) => duties[d] === userId)) return false;
  const here = await Promise.resolve(prisma?.organizationMembership?.findUnique?.({
    where: { userId_organizationId: { userId, organizationId } }, select: { role: true, heldForASeat: true },
  })).catch(() => null);
  return !!here && here.role !== 'GUEST' && !here.heldForASeat;
}

/**
 * An admin's change, laid over what is kept. A duty given as null or an empty string is cleared; a
 * duty left out is kept. Every person must be somebody in this organisation who is not a guest, and
 * every team must be one in the staff directory. Returns the duties to keep, or the refusal.
 */
export function changeDuties(kept: Duties, input: unknown, people: Set<string>, teams: Set<string>): { duties: Duties } | { refused: string } {
  const given = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const next: Duties = JSON.parse(JSON.stringify(kept));
  for (const { key } of ORGANISATION_DUTIES) {
    if (given[key] === undefined) continue;
    const v = given[key];
    if (v === null || v === '') { delete next[key]; continue; }
    if (typeof v !== 'string' || !people.has(v)) return { refused: DUTIES_REFUSED.notAPerson };
    next[key] = v;
  }
  for (const { key } of TEAM_DUTIES) {
    if (given[key] === undefined) continue;
    const m = given[key];
    if (!m || typeof m !== 'object' || Array.isArray(m)) return { refused: DUTIES_REFUSED.notATeam };
    const held = { ...(next[key] ?? {}) };
    for (const [rawTeam, v] of Object.entries(m as Record<string, unknown>)) {
      const team = rawTeam.trim();
      if (!teams.has(team)) return { refused: DUTIES_REFUSED.notATeam };
      if (v === null || v === '') { delete held[team]; continue; }
      if (typeof v !== 'string' || !people.has(v)) return { refused: DUTIES_REFUSED.notAPerson };
      held[team] = v;
    }
    if (Object.keys(held).length) next[key] = held; else delete next[key];
  }
  return { duties: next };
}
