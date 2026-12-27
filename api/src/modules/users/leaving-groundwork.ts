/**
 * LEAVING, THE ONE ACTION (Hafsah, 11 December 2026). The Leave button in Your settings (`POST /users/me/leave`) and leaving by asking, on
 * email, WhatsApp or Ask, do this and nothing else, so the two can never differ. It removes the way in and keeps the record: their sign-in is
 * turned off, and everything they said in their check-ins stays (delete the way in, not the record).
 */
type Db = {
  user: {
    update: (a: { where: { id: string }; data: { isActive: boolean } }) => Promise<unknown>;
    count: (a: { where: Record<string, unknown> }) => Promise<number>;
    findUnique: (a: { where: { id: string }; select: { role: true } }) => Promise<{ role: string } | null>;
  };
};

export async function leaveGroundwork(prisma: Db, userId: string): Promise<{ left: true }> {
  await prisma.user.update({ where: { id: userId }, data: { isActive: false } });
  return { left: true as const };
}

/** They are an admin here and no other admin is: once they leave, nobody here can do what only an admin does. Counted as the People page counts admins. */
export async function isTheOnlyAdmin(prisma: Db, organizationId: string, userId: string): Promise<boolean> {
  const me = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (me?.role !== 'ADMIN') return false;
  const others = await prisma.user.count({ where: { organizationId, role: 'ADMIN', isActive: true, deletedAt: null, id: { not: userId } } });
  return others === 0;
}
