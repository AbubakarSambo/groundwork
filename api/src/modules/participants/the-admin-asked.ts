/**
 * THE ADMIN ASKED TO LET SOMEBODY IN: the owner when they are an active admin; otherwise the admin who has been one longest. One reader,
 * for "Almost in", "Remind" and the invitation's sentence on who adds them (D-02-R15-04).
 */
export async function theAdminAskedAt(prisma: any, organizationId: string): Promise<{ id: string; email: string; firstName: string | null; lastName: string | null } | null> {
  const org = await prisma.organization.findUnique({ where: { id: organizationId }, select: { ownerUserId: true } });
  const admins: any[] = await prisma.user.findMany({
    where: { organizationId, role: 'ADMIN', isActive: true, deletedAt: null },
    orderBy: { createdAt: 'asc' },
    select: { id: true, email: true, firstName: true, lastName: true },
  });
  return admins.find((a) => a.id === org?.ownerUserId) ?? admins[0] ?? null;
}
