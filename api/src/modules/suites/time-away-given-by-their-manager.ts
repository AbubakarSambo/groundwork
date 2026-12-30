import type { PrismaService } from '../prisma/prisma.service';

/**
 * TIME AWAY A MANAGER GIVES SOMEBODY BY SAYING SO (29 December 2026). "Tomas has had a loss, give them space" is a decision, not a request, so it is
 * approved leave from the start, and everything that asks who is away (who-is-away.ts) leaves Tomas alone from then. The caller has checked that
 * they report to the person saying it. Only the type of leave is kept, never what happened. Said again about the same days, the leave there is only changed.
 */
export async function theyAreGivenTimeAway(prisma: PrismaService, a: { organizationId: string; userId: string; by: string; from: Date; until: Date | null; standInUserId: string | null; now: Date }): Promise<{ until: Date; isNew: boolean }> {
  const until = a.until ?? new Date(a.from.getTime() + 6 * 86_400_000);
  const standIn = a.standInUserId ? { standInUserId: a.standInUserId } : {};
  const has: any = await Promise.resolve(prisma.leaveRequest.findFirst({ where: { organizationId: a.organizationId, userId: a.userId, status: 'approved', startsOn: { lte: until }, endsOn: { gte: a.from } }, select: { id: true, endsOn: true } })).catch(() => null);
  if (has) {
    await prisma.leaveRequest.update({ where: { id: has.id }, data: { ...standIn, ...(a.until ? { endsOn: a.until } : {}) } });
    return { until: a.until ?? has.endsOn, isNew: false };
  }
  await prisma.leaveRequest.create({ data: { organizationId: a.organizationId, userId: a.userId, startsOn: a.from, endsOn: until, kind: 'compassionate', status: 'approved', decidedById: a.by, decidedAt: a.now, ...standIn } });
  return { until, isNew: true };
}
