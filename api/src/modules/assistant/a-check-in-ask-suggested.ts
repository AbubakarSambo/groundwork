/**
 * A CHECK-IN ASK SUGGESTED, AND HER "NOT NOW" TO IT, KEPT WHERE EVERY RECOMMENDATION IS KEPT (20-day run, day 02, D-168, D-183).
 *
 * Zainab said "Not now for the vendor officers. Leave that one." and read "I will hold off", and a minute later the same check-in was
 * offered again: the "not now" lived only in the conversation, and the recommendations table was empty. A check-in Ask suggests is a
 * recommendation like any other, so it is kept on Recommendation, and her answer is its state. What she declined is read back to the
 * set-up conversation every time, so it is never offered again unless she asks for it herself.
 *
 * One owner: Recommendation rows of kind `check_in_suggested` for this person. Nothing else keeps a "not now".
 */
export const A_SUGGESTED_CHECK_IN = 'check_in_suggested';

type Db = {
  recommendation: {
    create: (args: any) => Promise<any>;
    findMany: (args: any) => Promise<any[]>;
    updateMany: (args: any) => Promise<{ count: number }>;
  };
};

/** The check-in Ask suggested, in a few words ("a weekly check-in with your vendor officers"), kept when it is offered. */
export async function aCheckInSuggested(prisma: Db, a: { organizationId: string; personExternalId: string; suggestion: string }): Promise<void> {
  const body = a.suggestion.trim().slice(0, 500);
  if (!body) return;
  const already = await prisma.recommendation.findMany({ where: { organizationId: a.organizationId, personExternalId: a.personExternalId, kind: A_SUGGESTED_CHECK_IN, body }, select: { id: true }, take: 1 }).catch(() => []);
  if (already.length) return;
  await prisma.recommendation.create({
    data: { organizationId: a.organizationId, personExternalId: a.personExternalId, kind: A_SUGGESTED_CHECK_IN, body, rationale: { offeredIn: 'ask' }, sourceDetectorIds: [] },
  }).catch(() => undefined);
}

/** Her "not now" to a suggested check-in: the offer is kept declined, by her, now. Written even when the offer itself was never kept. */
export async function aSuggestionSaidNotNow(prisma: Db, a: { organizationId: string; personExternalId: string; suggestion: string }): Promise<void> {
  const body = a.suggestion.trim().slice(0, 500);
  if (!body) return;
  const now = new Date();
  const { count } = await prisma.recommendation.updateMany({
    where: { organizationId: a.organizationId, personExternalId: a.personExternalId, kind: A_SUGGESTED_CHECK_IN, body, state: 'PROPOSED' },
    data: { state: 'DECLINED', resolvedAt: now, resolvedByExternalId: a.personExternalId },
  }).catch(() => ({ count: 0 }));
  if (count) return;
  await prisma.recommendation.create({
    data: {
      organizationId: a.organizationId, personExternalId: a.personExternalId, kind: A_SUGGESTED_CHECK_IN, body,
      rationale: { offeredIn: 'ask' }, sourceDetectorIds: [], state: 'DECLINED', resolvedAt: now, resolvedByExternalId: a.personExternalId,
    },
  }).catch(() => undefined);
}

/** What she has said not now to, newest first: the set-up conversation reads it before it suggests anything. */
export async function whatSheSaidNotNowTo(prisma: Db, organizationId: string, personExternalId: string): Promise<string[]> {
  const rows = await prisma.recommendation.findMany({
    where: { organizationId, personExternalId, kind: A_SUGGESTED_CHECK_IN, state: 'DECLINED' },
    select: { body: true }, orderBy: { resolvedAt: 'desc' }, take: 20,
  }).catch(() => []);
  return rows.map((r) => String(r.body));
}

/** The line the set-up conversation is given, so a declined check-in is never offered again unless she asks for it herself. Empty when none. */
export function neverOfferAgain(declined: readonly string[]): string {
  return declined.length
    ? `They said not now to these check-ins you suggested. Never suggest them again, and never count them as missing, unless they ask for one themselves: ${declined.map((d) => `"${d}"`).join('; ')}.`
    : '';
}
