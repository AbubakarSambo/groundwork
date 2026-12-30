/**
 * THE ONLY READS OF A REQUEST TO SPEND THAT ANYTHING OUTSIDE THE SUITES MAKES (22 November 2026). Spending is read in the suites alone, so no request to spend
 * or budget reaches a check-in or a report (the-spending-as-each-reader-reads-it.spec.ts). Three places outside need one: Ask, to put a file someone just added
 * on their own newest waiting request; Ask again, to answer the people who asked for, decided, checked or paid a request; and a senior person's payments, to
 * hold her tracker's lines against the requests on record. All three read here.
 */

/** The asker's own newest request to spend that is still waiting and has nothing attached, made since `since` where given. Nobody else's. */
export async function theirNewestWaitingRequest(prisma: any, a: { organizationId: string; userId: string; since?: Date }): Promise<{ id: string; amount: unknown; what: string | null } | null> {
  return (await Promise.resolve(prisma.spendRequest?.findFirst?.({
    where: { organizationId: a.organizationId, userId: a.userId, status: 'waiting', attachedName: null, ...(a.since ? { createdAt: { gte: a.since } } : {}) },
    orderBy: { createdAt: 'desc' },
    select: { id: true, amount: true, what: true },
  })).catch(() => null)) ?? null;
}

/** The organisation's requests to spend, for a senior person's payments to be held against (principal-work/the-payments-work.ts). */
export async function theOrganisationsSpendRequests(prisma: any, organizationId: string): Promise<any[]> {
  return (await Promise.resolve(prisma.spendRequest?.findMany?.({ where: { organizationId } })).catch(() => [])) ?? [];
}

/**
 * EACH REQUEST TO SPEND THIS PERSON MAY READ, AS ASK READS IT (20-day run, day 01, D-087). Wanjiru asked Ask whether Aisha's test phone had been
 * paid and read "Nothing about a payment ... has come to you here", while it was paid on 11 January with receipt 4471. Ask reads what the
 * spending suite itself lets this person read, by its one rule (SpendingService.mayRead), with each request's own record. Null when there are
 * none, or spending is not on.
 */
export async function theRequestsToSpendTheyHaveAPartIn(prisma: any, a: { organizationId: string; userId: string }): Promise<string | null> {
  const { SpendingService } = await import('./the-spending.service');
  return new SpendingService(prisma).whatAskReads({ organizationId: a.organizationId, userId: a.userId } as any).catch(() => null);
}

/** How spending works here, the route and the receipts, as anybody in the organisation reads it in Ask (D-15-R5-01). Null when spending is off. */
export async function howSpendingWorksHere(prisma: any, a: { organizationId: string; userId: string }): Promise<string | null> {
  const { SpendingService } = await import('./the-spending.service');
  return new SpendingService(prisma).theRulesAskReads({ organizationId: a.organizationId, userId: a.userId } as any).catch(() => null);
}
