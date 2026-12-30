/**
 * THE USERS OF A SPEC'S DATABASE, WITH THE MEMBERSHIP EACH OF THEM HOLDS (test data only; 28 December 2026).
 *
 * Only a member of a check-in's organisation reads it (refuseSomeoneNoLongerIn, held-for-a-seat.ts). A spec that says which organisation a
 * person's account is in has said where they belong, so the membership is read from that one answer: a member of that organisation and of no
 * other. Somebody whose account is elsewhere, or who has none, holds no membership here and is refused, as in the product. `guests` names the
 * people from another organisation who were added to a check-in here, each of whom holds a guest's membership (theirPlaceHereOnceAdded).
 */
export const usersWhoBelongAtHome = <T extends { findUnique: any; [method: string]: any }>(user: T, guests: string[] = []) => ({
  user,
  organizationMembership: {
    findUnique: async ({ where }: any): Promise<any> => {
      const { userId, organizationId } = where.userId_organizationId;
      if (guests.includes(userId)) return { id: `m-${userId}`, userId, organizationId, role: 'GUEST', heldForASeat: false };
      const account = await user.findUnique({ where: { id: userId } });
      return account?.organizationId === organizationId ? { id: `m-${userId}`, userId, organizationId, role: account.role ?? 'MEMBER', heldForASeat: false } : null;
    },
    findFirst: async (): Promise<any> => null,
    findMany: async (): Promise<any[]> => [],
    count: async (): Promise<number> => 0,
  },
});
