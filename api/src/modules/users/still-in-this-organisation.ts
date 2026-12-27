/**
 * STILL IN THIS ORGANISATION: THE ONE ANSWER TO "HAS THE LEAD LEFT?" (27 December 2026).
 *
 * "The lead has left" was read off `User.isActive`, the sign-in. Somebody removed on People, or who leaves one organisation, but still belongs to
 * another keeps their sign-in (their-way-in-ends.ts), so their check-ins here waited for ever on a lead who was gone: no admin could take over the
 * setup or share the report, and the lead's morning messages about this organisation still went to them. Leaving an organisation ends the
 * membership in it, whatever else they belong to, so the membership is what says whether they are still here. Setup (who-may-confirm-setup.ts),
 * sharing the report, Ask's take-over and every message to a lead about a check-in read it from here.
 *
 * A person read without their memberships says nothing either way, and counts as still here: nobody is let in on a guess.
 */
export const WHAT_SAYS_THEY_ARE_STILL_HERE = { isActive: true, deletedAt: true, memberships: { select: { organizationId: true } } } as const;

/** The same answer as a filter on a user, for a query that finds them. */
export const stillIn = (organizationId: string) => ({ isActive: true, deletedAt: null, memberships: { some: { organizationId } } });

/** For somebody read with WHAT_SAYS_THEY_ARE_STILL_HERE. Nobody read at all has not left. */
export function theyHaveLeft(person: { isActive?: boolean | null; deletedAt?: Date | string | null; memberships?: { organizationId: string }[] } | null | undefined, organizationId: string | null | undefined): boolean {
  if (!person) return false;
  if (person.isActive === false || !!person.deletedAt) return true;
  return Array.isArray(person.memberships) && !!organizationId && !person.memberships.some((m) => m.organizationId === organizationId);
}
