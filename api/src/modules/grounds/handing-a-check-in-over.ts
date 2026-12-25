import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { PartyType } from '@prisma/client';

/**
 * HANDING A CHECK-IN TO SOMEBODY IN IT (Halden round 3, group 6; D3, Hafsah, 1 December 2026: "Musa should lead the IDEC one, not me").
 *
 * A check-in's lead could not be changed by chat or on the web. Now the lead can hand it to somebody in it. It is said back first and done
 * only on her yes (assistant.service.ts, the set-up by talking). This is the one writer for it, and it changes three things at once:
 *
 *   - he runs it (`initiatorId`), and his place in it is the lead's place (`INITIATOR`); he checks in as he did before;
 *   - she stays on it as the person it reports to: `createdByUserId`, the field an admin who sets a check-in up for a lead already holds, so
 *     every read that serves that person (who-may-read-this-check-in.ts, `whatTheyMayRead`) serves her as it did, and she keeps reading all
 *     of it;
 *   - her place in it is `managingOnly`, as a lead who does not check in is now, so she is never counted as somebody who owes an answer.
 *
 * He reads what a lead reads for this check-in only, because who reads what is the one rule over `initiatorId`. Nothing else is touched.
 * Somebody else who set it up for her keeps that place, so it is not handed over by chat: they decide it.
 */
export const ONLY_THE_LEAD_HANDS_IT_OVER = 'Only the person who runs a check-in can hand it to somebody else.';
export const NOT_IN_IT = 'That person is not in this check-in, so add them to it first.';
export const NOT_JOINED_YET = (name: string) => `${name} has not accepted the invitation yet, so ${name} cannot run it yet.`;
export const SET_UP_BY_SOMEBODY_ELSE = 'Somebody else set this check-in up for you, so they decide who runs it. Ask them, or an admin.';

export type HandedOver = { groundId: string; label: string; to: string; toUserId: string };

export async function handTheCheckInTo(prisma: any, input: { groundId: string; organizationId: string; userId: string; participantId: string }): Promise<HandedOver> {
  const ground = await prisma.ground.findFirst({
    where: { id: input.groundId, organizationId: input.organizationId },
    select: { id: true, label: true, initiatorId: true, createdByUserId: true },
  });
  if (!ground) throw new NotFoundException('That check-in could not be found, so go back to your check-ins and open it from the list.');
  if (ground.initiatorId !== input.userId) throw new ForbiddenException(ONLY_THE_LEAD_HANDS_IT_OVER);
  if (ground.createdByUserId && ground.createdByUserId !== input.userId) throw new ForbiddenException(SET_UP_BY_SOMEBODY_ELSE);

  const him = await prisma.groundParticipant.findFirst({
    where: { id: input.participantId, groundId: ground.id, leftAt: null },
    select: { id: true, userId: true, nameGiven: true, user: { select: { firstName: true, lastName: true } } },
  });
  if (!him) throw new NotFoundException(NOT_IN_IT);
  const name = [him.user?.firstName, him.user?.lastName].filter(Boolean).join(' ').trim() || String(him.nameGiven ?? '').trim() || 'That person';
  if (!him.userId) throw new BadRequestException(NOT_JOINED_YET(name));
  if (him.userId === input.userId) throw new BadRequestException('You already run this check-in.');

  const hers = await prisma.groundParticipant.findMany({ where: { groundId: ground.id, userId: input.userId, leftAt: null }, select: { id: true } });
  await prisma.$transaction([
    prisma.ground.update({ where: { id: ground.id }, data: { initiatorId: him.userId, createdByUserId: input.userId } }),
    prisma.groundParticipant.update({ where: { id: him.id }, data: { partyType: PartyType.INITIATOR } }),
    ...hers.map((r: { id: string }) => prisma.groundParticipant.update({ where: { id: r.id }, data: { partyType: PartyType.PARTICIPANT, managingOnly: true } })),
  ]);
  return { groundId: ground.id, label: ground.label, to: name, toUserId: him.userId };
}
