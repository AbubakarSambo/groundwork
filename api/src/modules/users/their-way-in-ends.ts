import type { PrismaService } from '../prisma/prisma.service';

/**
 * THEIR WAY IN HERE ENDS, AND THE RECORD STAYS: the one write behind removing somebody on People and the leaving list's access step
 * (D-06-11, 20-day run: Craig Naidoo left on 30 November, his leaving list ran, and his password still signed him in, he was offered as a
 * goal owner, and People said he reported to them). Whoever calls it has already checked who may do it.
 *
 *   - off every check-in here (leftAt), so nothing is sent to them and they are not counted as missing;
 *   - off this organisation's list of people for anything new (the roster line is marked inactive, never deleted);
 *   - the membership here goes, so no list of the people here offers them;
 *   - somebody who belongs to no other organisation: the sign-in is deactivated and its address anonymised;
 *   - somebody who also belongs elsewhere: their sign-in points at their next organisation.
 */
export async function theirWayInEnds(prisma: PrismaService | any, user: { id: string; organizationId: string }, organizationId: string): Promise<{ message: string; keptElsewhere?: true }> {
  const id = user.id;
  await Promise.resolve().then(() => prisma.person?.updateMany?.({ where: { organizationId, linkedUserId: id, active: true }, data: { active: false, deactivatedAt: new Date() } })).catch(() => undefined);
  /*
   * REMOVED MEANS OFF THE TEAM, WHEREVER THE TEAM IS READ (fix plan 17 November, group C). Nineteen places already ask whether a person
   * has left a check-in (`GroundParticipant.leftAt`: the mail that opens a round, the lead's morning, the board's missed rounds, the
   * count of who is on the team), and nothing ever wrote it. Mary was removed on day 28 and for sixty more days was mailed "Your next
   * check-in is open", counted as missing, and named in the lead's lines. Stamped here, once, in this organisation's check-ins only,
   * so each of those readers is right without being changed; the rows and what she said stay (delete the way in, not the record).
   */
  await prisma.groundParticipant.updateMany({
    where: { userId: id, leftAt: null, ground: { organizationId } },
    data: { leftAt: new Date() },
  });

  const elsewhere = await prisma.organizationMembership.findMany({
    where: { userId: id, organizationId: { not: organizationId } },
    orderBy: { createdAt: 'asc' },
    select: { organizationId: true, role: true, heldForASeat: true },
  });

  if (elsewhere.length === 0) {
    /* Their only organisation. The membership here is the way in too, so it goes as it does for somebody who belongs elsewhere: every list of
       the people here reads memberships, and Craig, removed, was still offered as a goal owner from his (D-06-11). Then soft-delete: stamp
       deletedAt, anonymise email, deactivate. */
    await prisma.organizationMembership.deleteMany({ where: { userId: id, organizationId } });
    await prisma.user.update({
      where: { id },
      data: {
        isActive: false,
        deletedAt: new Date(),
        email: `deleted-${id}@groundwork.deleted`,
      },
    });
    return { message: 'User deactivated' };
  }

  /* Their next organisation: one they have been told about before one held for a seat. */
  const next = elsewhere.find((m: { heldForASeat: boolean }) => !m.heldForASeat) ?? elsewhere[0];
  await prisma.$transaction(async (tx: any) => {
    await tx.organizationMembership.deleteMany({ where: { userId: id, organizationId } });
    if (user.organizationId === organizationId) {
      await tx.user.update({ where: { id }, data: { organizationId: next.organizationId, role: next.role } });
    }
  });
  return { message: 'Removed from this organisation', keptElsewhere: true };
}
