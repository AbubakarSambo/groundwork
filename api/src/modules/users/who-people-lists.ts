import { theInvitationsWaiting } from './invitations-waiting-for-a-seat';
import { theRosterOnlyPeople } from '../../common/the-directory';

/**
 * WHO THE PEOPLE PAGE LISTS WITH NO MEMBERSHIP HERE, read once for People's rows and for the number Plan and billing says beside the seats
 * (20-day run, D-069: People read "20 people" and Plan and billing worked its own number out by paging the same list). Somebody on a
 * check-in with no seat for them, or invited by address with no sign-in yet; an invitation from a paste kept until there is a seat; and
 * everybody on the roster who never signs in. Anybody with a membership here is a membership row instead.
 */
/** `invitedTo`: how many of those check-ins actually sent them an invitation (invitedAt); the rest are still held (F1.6). */
export type AHeldRow = { id: string; email: string; createdAt: Date; name?: string | null; seat?: boolean; invitedTo: number; checkIns: { id: string; label: string | null; runsIt: boolean }[] };

export async function theRowsWithNoMembership(prisma: any, organizationId: string): Promise<{ held: Map<string, AHeldRow>; rosterOnly: any[] }> {
  const withAMembership = new Set<string>(((await Promise.resolve().then(() => prisma.organizationMembership.findMany({ where: { organizationId }, select: { user: { select: { email: true } } } })).catch(() => [])) as any[] ?? [])
    .map((m) => String(m?.user?.email ?? '').toLowerCase()).filter(Boolean));
  const rows: any[] = await prisma.groundParticipant.findMany({
    /* Also somebody invited by address who has no account yet and has not left (run 8, Ruth). They hold no seat-wait; they are invited. */
    /* Nobody named on a check-in still waiting for its approval: the approval places them (group C review). */
    /* Nobody whose place ended (leftAt), whichever way they are held: the check-in's own rule (the 21 December demo run, F1.6). */
    where: { leftAt: null, OR: [{ awaitingSeat: true }, { userId: null, partyType: { not: 'INITIATOR' } }], ground: { organizationId, status: { not: 'AWAITING_APPROVAL' } } },
    orderBy: { createdAt: 'asc' },
    /* The name the lead typed beside the address (journey test, 12 October). */
    select: { id: true, email: true, createdAt: true, nameGiven: true, awaitingSeat: true, invitedAt: true, ground: { select: { id: true, label: true } } },
  }) ?? [];
  const held = new Map<string, AHeldRow>();
  for (const h of rows) {
    const key = (h.email ?? '').toLowerCase();
    if (!key || withAMembership.has(key)) continue;
    const row: AHeldRow = held.get(key) ?? { id: h.id, email: h.email, createdAt: h.createdAt, name: h.nameGiven ?? null, seat: !!h.awaitingSeat, invitedTo: 0, checkIns: [] };
    if (h.awaitingSeat) row.seat = true;
    if (!row.name?.trim() && h.nameGiven?.trim()) row.name = h.nameGiven;
    if (!row.checkIns.some((c) => c.id === h.ground.id)) {
      row.checkIns.push({ id: h.ground.id, label: h.ground.label, runsIt: false });
      if (h.invitedAt) row.invitedTo += 1;
    }
    held.set(key, row);
  }
  /* The people a paste invited who had no seat, kept until there is room (B-129). */
  for (const w of await theInvitationsWaiting(prisma, organizationId)) {
    const key = w.email.toLowerCase();
    if (withAMembership.has(key) || held.has(key)) continue;
    held.set(key, { id: `invite-${key}`, email: w.email, createdAt: new Date(w.at), name: w.name, seat: true, invitedTo: 0, checkIns: [] });
  }
  /* The roster-only people, by the reader the Desk's directory and its count use (D-009). */
  const rosterOnly: any[] = await theRosterOnlyPeople(prisma, organizationId, [...withAMembership, ...held.keys()]).catch(() => []);
  return { held, rosterOnly };
}

/** How many people the People page lists: everybody with a membership here who is active, and the rows above. */
export async function howManyPeopleAreListed(prisma: any, organizationId: string): Promise<number> {
  const [members, rest] = await Promise.all([
    prisma.organizationMembership.count({ where: { organizationId, user: { deletedAt: null, isActive: true } } }),
    theRowsWithNoMembership(prisma, organizationId),
  ]);
  return members + rest.held.size + rest.rosterOnly.length;
}
