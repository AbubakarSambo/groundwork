import { BadRequestException } from '@nestjs/common';
import { A_GROUND_IS_OVER } from '../grounds/a-ground-that-has-ended';
import { theirWayInEnds } from './their-way-in-ends';

/**
 * LEAVING, THE ONE ACTION (Hafsah, 11 December 2026). The Leave button in Your settings (`POST /users/me/leave`) and leaving by asking, on
 * email, WhatsApp or Ask, do this and nothing else, so the two can never differ. It removes the way in and keeps the record: everything they
 * said in their check-ins stays (delete the way in, not the record).
 *
 * LEAVING ONE ORGANISATION, NOT ALL OF THEM (DIL recording, 27 December 2026). Somebody who belongs to two organisations, an admin of one and a
 * member of another, pressed Leave in one and lost the other too: leaving turned their whole sign-in off. Leaving now ends their place in the
 * organisation they are in, by the same write as an admin removing them on People (their-way-in-ends.ts), and nothing else. Their sign-in and
 * their other organisations stay, and they are taken to the next one. Where it is the last organisation they belong to, their sign-in is turned
 * off, as before, so an admin can still turn it back on.
 *
 * WHAT CANNOT HAPPEN, said plainly before they confirm (`whatLeavingMeans`, read by Settings and by Ask alike):
 *   - the only admin of an organisation others belong to cannot leave it until somebody else is an admin;
 *   - somebody who still runs a check-in there and belongs elsewhere hands it over or ends it first. Decided for the client: once they leave,
 *     their sign-in is still on, so the product's "the lead has left, an admin takes over" (who-may-confirm-setup.ts) would never start, and
 *     the check-in would wait on a lead who is gone. Handing it over is the existing hand-over (handing-a-check-in-over.ts), by asking or on
 *     the check-in. Somebody leaving their last organisation is unchanged: their sign-in goes off, and that existing take-over starts.
 */
export type WhyNot = 'theOnlyAdmin' | 'runsCheckIns' | null;
export type WhatLeavingMeans = { organisation: string; mayLeave: boolean; whyNot: WhyNot; says: string; keptIn: string[] };

const listOf = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

export async function whatLeavingMeans(prisma: any, organizationId: string, userId: string): Promise<WhatLeavingMeans> {
  const [org, here, elsewhere, othersHere, otherAdmins, theyRun] = await Promise.all([
    prisma.organization.findUnique({ where: { id: organizationId }, select: { name: true } }).catch(() => null),
    prisma.organizationMembership.findUnique({ where: { userId_organizationId: { userId, organizationId } }, select: { role: true } }).catch(() => null),
    prisma.organizationMembership.findMany({ where: { userId, organizationId: { not: organizationId } }, orderBy: { createdAt: 'asc' }, select: { organization: { select: { name: true } } } }).catch(() => []),
    prisma.organizationMembership.count({ where: { organizationId, userId: { not: userId }, user: { isActive: true, deletedAt: null } } }).catch(() => 0),
    theOtherAdmins(prisma, organizationId, userId),
    prisma.ground.findMany({ where: { organizationId, initiatorId: userId, status: { notIn: A_GROUND_IS_OVER } }, select: { label: true } }).catch(() => []),
  ]);
  const organisation = org?.name?.trim() || 'your organisation';
  const keptIn: string[] = (elsewhere ?? []).map((m: any) => String(m.organization?.name ?? '').trim()).filter(Boolean);
  const runs: string[] = (theyRun ?? []).map((g: any) => `"${g.label}"`);
  if (here?.role === 'ADMIN' && otherAdmins === 0 && othersHere > 0) {
    return { organisation, keptIn, mayLeave: false, whyNot: 'theOnlyAdmin', says: [
      `You are the only admin of ${organisation}, so you cannot leave it yet.`,
      `Once you leave, nobody there would be able to add people, change the organisation's settings or make somebody else an admin.`,
      `Make somebody else an admin first, and then you can leave.`,
    ].join(' ') };
  }
  if (keptIn.length && runs.length) {
    return { organisation, keptIn, mayLeave: false, whyNot: 'runsCheckIns', says: [
      `You still run ${runs.length === 1 ? 'the check-in' : 'the check-ins'} ${listOf(runs)} in ${organisation}, so you cannot leave it yet.`,
      `Hand ${runs.length === 1 ? 'it' : 'each one'} to somebody else, or end ${runs.length === 1 ? 'it' : 'them'}, and then you can leave.`,
    ].join(' ') };
  }
  return { organisation, keptIn, mayLeave: true, whyNot: null, says: keptIn.length
    ? `If you leave, you will no longer be part of ${organisation}, and nothing more will be sent to you from it. You keep your sign-in and your place in ${listOf(keptIn)}. What you said in your check-ins stays on the record.`
    : `If you leave, you will lose access to ${organisation} straight away, and your sign-in will be turned off, because it is the only organisation you belong to. What you said in your check-ins stays on the record.` };
}

/** Leaves the organisation they are in now, and only that one. Refused, in the words they were shown, when they may not leave yet. */
export async function leaveGroundwork(prisma: any, userId: string, organizationId: string): Promise<{ left: true; organisation: string; keptIn: string[]; next: string | null }> {
  const means = await whatLeavingMeans(prisma, organizationId, userId);
  if (!means.mayLeave) throw new BadRequestException(means.says);
  if (!means.keptIn.length) {
    await prisma.user.update({ where: { id: userId }, data: { isActive: false } });
    return { left: true, organisation: means.organisation, keptIn: [], next: null };
  }
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, organizationId: true } });
  await theirWayInEnds(prisma, { id: userId, organizationId: user?.organizationId ?? organizationId }, organizationId);
  const after = await prisma.user.findUnique({ where: { id: userId }, select: { organizationId: true } });
  return { left: true, organisation: means.organisation, keptIn: means.keptIn, next: after?.organizationId ?? null };
}

/** How many other admins this organisation has, by membership here, as People counts them. Shared with removing somebody on People. */
export async function theOtherAdmins(prisma: any, organizationId: string, userId: string): Promise<number> {
  return prisma.organizationMembership.count({ where: { organizationId, role: 'ADMIN', userId: { not: userId }, user: { isActive: true, deletedAt: null } } }).catch(() => 0);
}
