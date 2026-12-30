import type { PrismaService } from '../prisma/prisma.service';
import { theirRosterEntries, theirRosterEntry, withTheirSignIns } from './a-roster-entry-and-its-sign-in';

/**
 * EVERYBODY HERE, AS THE SUITES' RULES AND THE SETUP CHECK READ THEM (Batch S, S1 and S3).
 *
 * One read of the organisation: each member who is not a guest, with their name, their app role, their job title and team from
 * the staff directory (or the team an admin set on the People page), and who they report to. Who they report to is worked out
 * the same way the approval resolver does it (who-may-decide.ts): the line an admin set on the People page or by chat, or else the
 * manager the staff directory names, when that manager signs in here. The People page reads it from here too (users.service.ts),
 * so the page and the approvals never disagree (Batch S, round 2, T7). Nobody reports to themselves, and a guest is nobody's
 * manager.
 */
export interface APersonHere {
  userId: string;
  name: string;
  firstName: string;
  /** ADMIN, LEAD or MEMBER. */
  appRole: string;
  /** Their job title in the staff directory, or null. */
  title: string | null;
  /** Their team (aPersonsTeam): the team set under People, or else the staff directory's department. */
  team: string | null;
  /** Who they report to here, or null when nobody. */
  managerUserId: string | null;
}

export async function thePeopleHere(prisma: PrismaService, organizationId: string): Promise<APersonHere[]> {
  const members: any[] = await (prisma as any).organizationMembership?.findMany?.({
    where: { organizationId },
    select: { userId: true, role: true, team: true, reportsToUserId: true, user: { select: { firstName: true, lastName: true } } },
  })?.catch?.(() => []) ?? [];
  const here = (members ?? []).filter((m) => m?.userId && m.role && m.role !== 'GUEST');
  const ids = new Set(here.map((m) => m.userId as string));
  const entries: any[] = await (prisma as any).person?.findMany?.({
    where: { organizationId, active: true },
    select: { externalId: true, linkedUserId: true, email: true, title: true, department: true, managerExternalId: true },
  })?.catch?.(() => []) ?? [];
  const signed = await withTheirSignIns(prisma, organizationId, entries ?? []).catch(() => [] as any[]);
  const byExternalId = new Map<string, any>(signed.map((p: any) => [p.externalId, p]));
  const entryOf = new Map<string, any>();
  for (const p of signed) if (p.userId && !entryOf.has(p.userId)) entryOf.set(p.userId, p);
  return here.map((m) => {
    const e = entryOf.get(m.userId);
    const first = String(m.user?.firstName ?? '').trim();
    const name = `${first} ${String(m.user?.lastName ?? '').trim()}`.trim();
    const fromDirectory = e?.managerExternalId ? byExternalId.get(e.managerExternalId)?.userId ?? null : null;
    const set = m.reportsToUserId ?? null;
    /* The line an admin set on the People page or by chat comes first, then the staff directory's: the same order the approval resolver reads (who-may-decide.ts, theLineAbove). */
    const managerUserId = [set, fromDirectory].find((id) => id && id !== m.userId && ids.has(id)) ?? null;
    return {
      userId: m.userId, name, firstName: first, appRole: String(m.role),
      title: e?.title?.trim() || null,
      team: aPersonsTeam(m.team, e?.department),
      managerUserId,
    };
  });
}

/**
 * WHO HEADS EACH TEAM, AS PEOPLE SHOWS IT (D-07-R10-01, day 7). Orion's People page has Sipho in Payables reporting to Thandiwe, and Lerato
 * and Johan in Payables under him, yet the direction said "Nobody heads Payables yet": its heads were read only from the department-heads
 * duty, which nobody had filled. A team's head is the one person in it whose own manager sits outside it (or who reports to nobody). Where
 * the line does not single out one person, the team has no head here, and only the duty can name one.
 */
export function theHeadOfEachTeamFrom(people: APersonHere[]): Map<string, string> {
  const teamOf = new Map(people.map((p) => [p.userId, p.team?.trim().toLocaleLowerCase('en') ?? null]));
  const tops = new Map<string, string[]>();
  for (const p of people) {
    const team = p.team?.trim();
    if (!team) continue;
    const key = team.toLocaleLowerCase('en');
    if (p.managerUserId && teamOf.get(p.managerUserId) === key) continue;
    tops.set(team, [...(tops.get(team) ?? []), p.userId]);
  }
  return new Map([...tops].filter(([, ids]) => ids.length === 1).map(([team, ids]) => [team, ids[0]]));
}

/** One person, as the suites' rules read them (who-a-rule-is-for.ts): their app role, job title and team. Null when not here. */
export async function thePersonForRules(prisma: PrismaService, organizationId: string, userId: string): Promise<Pick<APersonHere, 'userId' | 'appRole' | 'title' | 'team'> | null> {
  const m: any = await (prisma as any).organizationMembership?.findUnique?.({
    where: { userId_organizationId: { userId, organizationId } }, select: { role: true, team: true },
  })?.catch?.(() => null);
  if (!m?.role || m.role === 'GUEST') return null;
  const e: any = await theirRosterEntry(prisma, organizationId, userId, { title: true, department: true }).catch(() => null);
  return { userId, appRole: String(m.role), title: e?.title?.trim() || null, team: aPersonsTeam(m.team, e?.department) };
}

/**
 * WHO IS IN THIS PERSON'S TEAM HAS ONE ANSWER (D-13-R2-02, D-13-03, D-14-01, 20-day run). Clare asked who in her team is off in
 * February and was told "Nobody", while Brian and Daniel were approved on clashing days: their team was set under People, and
 * every leave reader read only the staff directory's department. A person's team is the team set under People, or else the staff
 * directory's department. People, the leave board, who else is off, the clash warning, the approvals and the rules all read it here.
 */
export function aPersonsTeam(setUnderPeople: string | null | undefined, department: string | null | undefined): string | null {
  return setUnderPeople?.trim() || department?.trim() || null;
}

/** Where one person sits, as every leave reader reads it: their team, who they report to, and their staff directory entry. */
export interface WhereTheySit { userId: string; team: string | null; reportsToUserId: string | null; externalId: string | null; managerExternalId: string | null }

/**
 * Where each of these people sits, by sign-in: their team (aPersonsTeam), the line set under People, and their staff directory
 * entry (linked, or matched by address). Everybody asked about is in the map, with or without a directory entry.
 */
export async function whereTheySit(prisma: PrismaService, organizationId: string, userIds: string[]): Promise<Map<string, WhereTheySit>> {
  const ids = [...new Set(userIds.filter(Boolean))];
  const out = new Map<string, WhereTheySit>();
  if (!ids.length) return out;
  const [entries, members] = await Promise.all([
    theirRosterEntries(prisma, organizationId, ids, { externalId: true, department: true, managerExternalId: true }).catch(() => new Map<string, any>()),
    Promise.resolve().then(() => (prisma as any).organizationMembership?.findMany?.({ where: { organizationId, userId: { in: ids } }, select: { userId: true, team: true, reportsToUserId: true } })).catch(() => []),
  ]);
  const memberOf = new Map<string, any>(((members ?? []) as any[]).filter((m) => m?.userId).map((m) => [m.userId, m]));
  for (const userId of ids) {
    const e = entries.get(userId);
    const m = memberOf.get(userId);
    out.set(userId, {
      userId, team: aPersonsTeam(m?.team, e?.department), reportsToUserId: m?.reportsToUserId ?? null,
      externalId: e?.externalId ?? null, managerExternalId: e?.managerExternalId ?? null,
    });
  }
  return out;
}

/**
 * WHETHER SOMEBODY IS IN A LEAD'S TEAM (a-leads-team.ts, with the team and line set under People): they report to the lead,
 * set under People or in the staff directory, or they share the lead's team. A blank team is nobody's, and a lead is not in
 * their own team.
 */
export function inTheTeamOf(lead: WhereTheySit | null | undefined, person: WhereTheySit | null | undefined): boolean {
  if (!lead || !person || person.userId === lead.userId) return false;
  if (person.reportsToUserId && person.reportsToUserId === lead.userId) return true;
  if (person.managerExternalId && lead.externalId && person.managerExternalId === lead.externalId) return true;
  const mine = lead.team?.trim().toLocaleLowerCase('en');
  return !!mine && person.team?.trim().toLocaleLowerCase('en') === mine;
}
