import type { PrismaService } from '../prisma/prisma.service';

/**
 * THE ORGANISATION'S TEAMS, ONE LIST (D-14-01, 20-day run). "S14 Donor programme", set as a team under People, was missing from the
 * budgets and could not be given a budget owner in Ask ("Choose a team from your staff directory"), because budgets and duties read the
 * staff directory's departments only. A team is a team wherever it was set: the staff directory's department of anybody active, or the
 * team an admin gave somebody under People.
 */
export async function theTeamsHere(prisma: PrismaService | any, organizationId: string): Promise<string[]> {
  const [people, members] = await Promise.all([
    Promise.resolve().then(() => prisma.person.findMany({ where: { organizationId, active: true }, select: { department: true } })).catch(() => []),
    Promise.resolve().then(() => prisma.organizationMembership.findMany({ where: { organizationId, team: { not: null } }, select: { team: true } })).catch(() => []),
  ]);
  const all = [...((people ?? []) as { department?: string | null }[]).map((p) => p.department), ...((members ?? []) as { team?: string | null }[]).map((m) => m.team)];
  return [...new Set(all.map((t) => (typeof t === 'string' ? t.trim() : '')).filter(Boolean))].sort();
}
