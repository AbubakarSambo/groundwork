import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { CheckInStatus, PartyType } from '@prisma/client';
import { A_GROUND_IS_HELD, A_GROUND_IS_OVER, A_GROUND_HAS_STOPPED, WHILE_IT_IS_HELD } from './a-ground-that-has-ended';

/**
 * THE LEAD RUNS THE CHECK-IN AND IS NOT ONE OF THE PEOPLE IN IT, UNLESS SHE ASKS TO BE (Hafsah, 30 November 2026,
 * tests/halden-quarter/fix-plan-round-2.md, decision 1).
 *
 * Setting a check-in up made the lead its first participant, with a session 1 of her own. So her later messages were filed into it,
 * Today showed her "Your first check-in for ...", the reminders chased her, and she counted in "1 of 4 has checked in". Her setup
 * answers are the check-in's brief, not her first check-in. So her row is made `managingOnly` (not taking part, which every count,
 * list and reminder already reads), and its one check-in row is the setup itself (`isSetup`, done), which holds what she said at
 * setup for the brief's readers and which no session count, Today or reminder reads. Every lead right reads `initiatorId`, so
 * none of them changes. The way to take part is hers to ask for: "Check in yourself" (openTheLeadsCheckIn, below).
 */
export async function theLeadsPlaceIn(tx: any, groundId: string, lead: { userId: string; email: string | null; roleAsDescribed?: string | null }) {
  const row = await tx.groundParticipant.create({
    data: { groundId, userId: lead.userId, email: lead.email, partyType: PartyType.INITIATOR, managingOnly: true, ...(lead.roleAsDescribed ? { roleAsDescribed: lead.roleAsDescribed } : {}) },
  });
  await tx.checkIn.create({
    data: { groundId, participantId: row.id, sessionNumber: 1, status: CheckInStatus.COMPLETED, completedAt: new Date(), isSetup: true, optional: true },
  });
  return row;
}

/**
 * "CHECK IN YOURSELF" (decision 133, change 6).
 *
 * After their first check-in the lead checks in when they choose, so nothing is scheduled for them.
 * This opens one for them on demand, any time the check-in is running: an open one of theirs is used
 * again, otherwise a new one is made for the round the team is on (or the next number, when they
 * already checked in this round). It is marked optional, so it is never counted as missed.
 *
 * This is how a lead asks to take part, so it makes her one of the people in it (`managingOnly: false`). It is opened only when she
 * asks: the button, her own words asking for it, or Add something on her own check-in. A message she sends is never filed into one.
 */
export const ONLY_THE_LEAD_CHECKS_IN_HERE = 'Only the person who runs this check-in can use Check in yourself.';
export const THIS_CHECK_IN_HAS_ENDED = 'This check-in has ended, so there is nothing more to check in to.';
export const THIS_CHECK_IN_HAS_STOPPED = 'This check-in has stopped. Give it more time on People and setup before you check in again.';

export async function openTheLeadsCheckIn(prisma: any, groundId: string, organizationId: string | null | undefined, userId: string) {
  const ground = await prisma.ground.findUnique({ where: { id: groundId }, select: { id: true, status: true, initiatorId: true, organizationId: true } });
  if (!ground || (organizationId && ground.organizationId && ground.organizationId !== organizationId)) {
    throw new NotFoundException('That check-in could not be found.');
  }
  if (ground.initiatorId !== userId) throw new ForbiddenException(ONLY_THE_LEAD_CHECKS_IN_HERE);
  if (A_GROUND_IS_OVER.includes(ground.status)) throw new BadRequestException(THIS_CHECK_IN_HAS_ENDED);
  if (A_GROUND_HAS_STOPPED.includes(ground.status)) throw new BadRequestException(THIS_CHECK_IN_HAS_STOPPED);
  if (A_GROUND_IS_HELD.includes(ground.status)) throw new BadRequestException(WHILE_IT_IS_HELD);

  const lead = await prisma.groundParticipant.findFirst({ where: { groundId, userId, partyType: PartyType.INITIATOR }, select: { id: true, managingOnly: true } });
  if (!lead) throw new ForbiddenException(ONLY_THE_LEAD_CHECKS_IN_HERE);
  if (lead.managingOnly) await prisma.groundParticipant.update({ where: { id: lead.id }, data: { managingOnly: false } });

  const open = await prisma.checkIn.findFirst({
    where: { participantId: lead.id, status: { in: [CheckInStatus.NOT_STARTED, CheckInStatus.IN_PROGRESS] } },
    orderBy: { sessionNumber: 'asc' },
    select: { id: true, sessionNumber: true },
  });
  if (open) return { checkInId: open.id, sessionNumber: open.sessionNumber, opened: false };

  const theTeams = await prisma.checkIn.aggregate({ where: { groundId, isSetup: false }, _max: { sessionNumber: true } });
  const mine = await prisma.checkIn.aggregate({ where: { participantId: lead.id }, _max: { sessionNumber: true } });
  const round = Math.max(theTeams?._max?.sessionNumber ?? 1, (mine?._max?.sessionNumber ?? 0) + 1);
  const made = await prisma.checkIn.create({
    data: { groundId, participantId: lead.id, sessionNumber: round, status: CheckInStatus.NOT_STARTED, optional: true },
    select: { id: true, sessionNumber: true },
  });
  return { checkInId: made.id, sessionNumber: made.sessionNumber, opened: true };
}
