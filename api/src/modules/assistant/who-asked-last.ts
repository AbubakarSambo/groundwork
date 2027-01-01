import { ownAskTurns } from './a-persons-own-ask-turns';
import { CHECK_IN_SETUP_KIND, THE_APPS_OWN_SETUP_KINDS, waitingHere, whenItWasAsked, waitsWhileParked } from './a-check-in-set-up-by-talking';
import { LEAVE_QUESTION_KIND } from '../suites/a-question-about-a-request';
import { CARRY } from '../conversation/what-was-sent-through-groundwork';

/**
 * A PLAIN YES ANSWERS THE LATEST QUESTION GROUNDWORK ASKED THEM, READ FROM THE RECORD (31 December 2026). Femi was asked "Shall I log 6 hours ...
 * and send it to an admin to approve?" with a check-in waiting, his "Yes" was read as the answer in it, the check-in opened and no hours were
 * kept. The same minute two other people's "Yes" went where they should, so it hung on the reading.
 *
 * Every question is kept with the time it was asked: what Ask said back (hours, leave, spending, equipment, a set-up, a report), a colleague's
 * question about their request, a message or an instruction waiting to go, a check-in waiting for its lead, and a check-in's own question or
 * invitation. The latest one is whose yes it is. Null where neither asked last, and the reading stands.
 */
export type WhoAskedLast = { by: 'check_in'; checkInId: string } | { by: 'ask'; is: 'request' | 'carry' | 'instruction' } | null;

const time = (at: unknown): number => (at ? new Date(at as any).getTime() || 0 : 0);
const rows = async (read: () => any): Promise<any[]> => (await Promise.resolve().then(read).catch(() => [])) ?? [];

export async function whoAskedLast(
  prisma: any, organizationId: string, me: { externalId: string; userId: string | null },
  /** The check-ins open to them, and the last message sent to them here about one of those: an invitation or a reminder has no turn of its own. */
  here: { open: string[]; sent?: { checkInId: string; at: number } | null },
): Promise<WhoAskedLast> {
  const [said, parked, jobs, toConfirm, turns] = await Promise.all([
    rows(() => ownAskTurns(prisma, organizationId, me.externalId, { select: { content: true, createdAt: true }, take: 1, role: 'assistant' })),
    rows(() => prisma.assistantProposal?.findMany?.({ where: { organizationId, personExternalId: me.externalId, state: 'PARKED', kind: { notIn: [...THE_APPS_OWN_SETUP_KINDS] }, ...waitingHere() }, orderBy: { createdAt: 'desc' }, take: 5 })),
    me.userId ? rows(() => prisma.persistentJob?.findMany?.({ where: { organizationId, principalUserId: me.userId, state: 'proposed' }, orderBy: { createdAt: 'desc' }, take: 5, select: { kind: true, createdAt: true } })) : [] as any[],
    me.userId ? rows(() => prisma.ground?.findMany?.({ where: { organizationId, initiatorId: me.userId, status: 'AWAITING_LEAD' }, select: { createdAt: true } })) : [],
    here.open.length ? rows(() => prisma.conversationTurn?.findMany?.({ where: { checkInId: { in: here.open }, role: 'AI', checkIn: { status: { not: 'NOT_STARTED' } } }, orderBy: { createdAt: 'desc' }, take: 1, select: { checkInId: true, createdAt: true } })) : [],
  ]);
  const last = said[0];
  /* These are asked on another door, or wait through a side question, so they were asked when they were kept. */
  const askedElsewhere = new Set<string>([LEAVE_QUESTION_KIND, CHECK_IN_SETUP_KIND, ...waitsWhileParked()]);
  const asked = [
    ...parked.map((p) => ({ is: 'request' as const, at: whenItWasAsked(p, last) || (askedElsewhere.has(p.kind) ? time(p.createdAt) : 0) })),
    ...jobs.filter((j) => /^(?:standing|carry):/.test(String(j.kind))).map((j) => ({ is: String(j.kind).startsWith(CARRY) ? 'carry' as const : 'instruction' as const, at: time(j.createdAt) })),
    ...toConfirm.map((g) => ({ is: 'request' as const, at: time(g.createdAt) })),
  ].filter((q) => q.at > 0).sort((a, b) => b.at - a.at)[0];
  const checkIn = [...turns.map((t) => ({ checkInId: String(t.checkInId), at: time(t.createdAt) })), ...(here.sent ? [here.sent] : [])].sort((a, b) => b.at - a.at)[0];
  if (asked && asked.at >= (checkIn?.at ?? 0)) return { by: 'ask', is: asked.is };
  return checkIn && checkIn.at > time(last?.createdAt) ? { by: 'check_in', checkInId: checkIn.checkInId } : null;
}
