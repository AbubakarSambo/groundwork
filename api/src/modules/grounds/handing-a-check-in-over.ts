import { theyHaveLeft, WHAT_SAYS_THEY_ARE_STILL_HERE } from '../users/still-in-this-organisation';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { CheckInStatus, PartyType } from '@prisma/client';
import { isEvaluationCheckIn, theSubjectOfAnEvaluationCheckIn } from '../reports/is-this-an-evaluation-check-in';
import { NOT_SHARED_YET } from './who-may-read-this-check-in';
import { isTheLeadsOwnToSetUp } from './who-may-confirm-setup';

/**
 * HANDING A CHECK-IN TO SOMEBODY IN IT (Halden round 3, group 6; D3, Hafsah, 1 December 2026: "Musa should lead the IDEC one, not me").
 *
 * A check-in's lead could not be changed by chat or on the web. Now the lead can hand it to somebody in it. It is said back first and done
 * only on her yes (assistant.service.ts, the set-up by talking). This is the one writer for it, and it changes three things at once:
 *
 *   - he runs it (`initiatorId`), and his place in it is the lead's place (`INITIATOR`), one who runs it and is not asked its questions
 *     (`managingOnly`, as a lead set up for somebody else is). His sessions nobody has said anything in yet go, so nothing asks him as one of the
 *     people answering (the 19 December demo run, issue 6: Fatima, made the lead, was asked "How many federal requests are you reporting today?",
 *     and her "Hi" on WhatsApp got "You have more than one check-in open");
 *   - she stays on it as the person it reports to: `createdByUserId`, the field an admin who sets a check-in up for a lead already holds, so
 *     every read that serves that person (who-may-read-this-check-in.ts, `whatTheyMayRead`) serves her as it did, and she keeps reading all
 *     of it;
 *   - her place among the people in it ends (`leftAt`), with everything she said kept. She reads all of it as the person it reports to, so a
 *     place of her own is not needed, and the one she had read as somebody on the team: in the 19 December demo run Abubakar, the admin who
 *     set both check-ins up and handed them to Hajiya Fatima, was given a next step on the board, and the invitations held for the people
 *     in it went to him too, as a place nobody had been invited to yet, signed by the new lead, with no token in the link.
 *
 * He reads what a lead reads for this check-in only, because who reads what is the one rule over `initiatorId`. Nothing else is touched.
 * Somebody else who set it up for her keeps that place, so she does not hand it over by chat: they decide it, or an admin.
 *
 * AN ADMIN CHOOSES THE LEAD TOO, AND THE LEAD NEED NOT HAVE JOINED (the 19 December demo run, issue 6). Abubakar set up both check-ins for the
 * office and asked to make Hajiya Fatima, not yet in either, the lead; he could only add her. An admin of the organisation hands any of its
 * check-ins over, and somebody not in it, or not joined yet, is given their sign-in by the caller's `theirSignIn` (the one way a named lead is
 * made, createForLead's) and is told they run it.
 *
 * A PERFORMANCE CHECK-IN IS HANDED OVER BY ITS LEAD, OR BY AN ADMIN ONCE THE LEAD HAS LEFT, and the person it is about is told who runs it now
 * (Hafsah, 26 December 2026). Nobody is told of one they were never invited to.
 */
export const ONLY_THE_LEAD_HANDS_IT_OVER = 'Only the person who runs a check-in, or an admin of the organisation, can hand it to somebody else.';
export const ONLY_ITS_LEAD_HANDS_THIS_ONE_OVER = 'Only the person who runs this check-in can hand it to somebody else. An admin can only do that once that person has left the organisation.';
export const NOT_IN_IT = 'That person is not in this check-in, so add them to it first.';
export const NOT_JOINED_YET = (name: string) => `${name} has not accepted the invitation yet, so ${name} cannot run it yet.`;
export const SET_UP_BY_SOMEBODY_ELSE = 'Somebody else set this check-in up for you, so they decide who runs it. Ask them, or an admin.';

export type HandedOver = { groundId: string; label: string; to: string; toUserId: string; tell: { email: string; firstName: string | null } | null };

export async function handTheCheckInTo(
  prisma: any,
  input: { groundId: string; organizationId: string; userId: string; anAdmin?: boolean; participantId?: string; email?: string; name?: string },
  theirSignIn?: (email: string, name: string) => Promise<string>,
): Promise<HandedOver> {
  const ground = await prisma.ground.findFirst({
    where: { id: input.groundId, organizationId: input.organizationId },
    select: { id: true, label: true, initiatorId: true, createdByUserId: true, scenario: true, status: true },
  });
  if (!ground) throw new NotFoundException('That check-in could not be found, so go back to your check-ins and open it from the list.');
  const byTheLead = ground.initiatorId === input.userId;
  if (!byTheLead && !input.anAdmin) throw new ForbiddenException(ONLY_THE_LEAD_HANDS_IT_OVER);
  if (byTheLead && !input.anAdmin && ground.createdByUserId && ground.createdByUserId !== input.userId) throw new ForbiddenException(SET_UP_BY_SOMEBODY_ELSE);
  if (!byTheLead && isTheLeadsOwnToSetUp(ground) && ground.initiatorId) {
    const lead = await prisma.user.findUnique({ where: { id: ground.initiatorId }, select: WHAT_SAYS_THEY_ARE_STILL_HERE });
    if (!theyHaveLeft(lead, input.organizationId)) throw new ForbiddenException(ONLY_ITS_LEAD_HANDS_THIS_ONE_OVER);
  }

  const email = input.email?.trim().toLowerCase() || null;
  const him = input.participantId
    ? await prisma.groundParticipant.findFirst({ where: { id: input.participantId, groundId: ground.id, leftAt: null }, select: { id: true, userId: true, email: true, nameGiven: true, user: { select: { firstName: true, lastName: true } } } })
    : email ? await prisma.groundParticipant.findFirst({ where: { groundId: ground.id, email, leftAt: null }, select: { id: true, userId: true, email: true, nameGiven: true, user: { select: { firstName: true, lastName: true } } } }) : null;
  if (!him && !email) throw new NotFoundException(NOT_IN_IT);
  const name = [him?.user?.firstName, him?.user?.lastName].filter(Boolean).join(' ').trim() || String(him?.nameGiven ?? '').trim() || input.name?.trim() || 'That person';
  const address = String(him?.email ?? email ?? '').toLowerCase();
  const toUserId: string | null = him?.userId ?? (address && theirSignIn ? await theirSignIn(address, name) : null);
  if (!toUserId) throw new BadRequestException(NOT_JOINED_YET(name));
  if (toUserId === ground.initiatorId) throw new BadRequestException(byTheLead ? 'You already run this check-in.' : `${name} already runs this check-in.`);

  const before = await prisma.groundParticipant.findMany({ where: { groundId: ground.id, userId: ground.initiatorId, leftAt: null }, select: { id: true } });
  await prisma.$transaction([
    prisma.ground.update({ where: { id: ground.id }, data: { initiatorId: toUserId, createdByUserId: ground.createdByUserId ?? ground.initiatorId } }),
    him
      ? prisma.groundParticipant.update({ where: { id: him.id }, data: { userId: toUserId, partyType: PartyType.INITIATOR, managingOnly: true } })
      : prisma.groundParticipant.create({ data: { groundId: ground.id, userId: toUserId, email: address, partyType: PartyType.INITIATOR, managingOnly: true } }),
    /* His sessions nobody has said anything in: nothing in them is lost, and nothing asks him as one of the people answering. */
    ...(him ? [prisma.checkIn.deleteMany({ where: { participantId: him.id, status: CheckInStatus.NOT_STARTED, turns: { none: {} }, recordEntries: { none: {} } } })] : []),
    ...before.map((r: { id: string }) => prisma.groundParticipant.update({ where: { id: r.id }, data: { partyType: PartyType.PARTICIPANT, managingOnly: true, leftAt: new Date() } })),
  ]);
  /* The person it is about, read once it is handed over, so never the new lead. */
  const people = isEvaluationCheckIn(ground.scenario) && !NOT_SHARED_YET.includes(ground.status)
    ? await prisma.groundParticipant.findMany({ where: { groundId: ground.id, leftAt: null }, select: { id: true, userId: true, email: true, partyType: true, managingOnly: true, createdAt: true, invitedAt: true, user: { select: { firstName: true } } } })
    : [];
  const about = people.find((p: { id: string }) => p.id === theSubjectOfAnEvaluationCheckIn(people));
  const tell = about?.email && (about.userId || about.invitedAt) ? { email: about.email, firstName: about.user?.firstName ?? null } : null;
  return { groundId: ground.id, label: ground.label, to: name, toUserId, tell };
}
