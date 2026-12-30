import { nowToldOnce, whenItWasTold } from './a-message-sent-once';

/**
 * WHO THE LEAD WAS ASKED ABOUT IN "IS RITA STILL ON YOUR TEAM?" (who-has-gone-quiet.ts), so her morning email does not say the same person every
 * day after it (Hafsah, 30 December 2026). It holds until that person checks in again: then going quiet later is new.
 */
const key = (participantId: string) => `gone-quiet-person.${participantId}`;

export async function nowAskedAbout(prisma: any, participantIds: readonly string[]): Promise<void> {
  for (const id of new Set(participantIds)) await nowToldOnce(prisma, key(id), 'sent');
}

export async function theyWereAskedAbout(prisma: any, participantIds: readonly string[]): Promise<Set<string>> {
  const out = new Set<string>();
  for (const id of new Set(participantIds)) {
    const at = await whenItWasTold(prisma, key(id));
    if (!at) continue;
    const since = await Promise.resolve(prisma?.checkIn?.findFirst?.({ where: { participantId: id, turns: { some: { role: 'PERSON', createdAt: { gt: at } } } }, select: { id: true } })).catch(() => null);
    if (!since) out.add(id);
  }
  return out;
}
