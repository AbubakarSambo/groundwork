/**
 * ONE CHECK-IN AS THE DATABASE GIVES IT TO THE ONE COUNT OF THE ROUND (grounds/this-sessions-count.ts, theRoundOn), for Ask's beds: its
 * people, and a finished check-in of everybody in it but the lead for each round finished, on the day it finished. Where nobody but the
 * lead is named, one person stands in as whoever answered.
 */
export function aCheckInWithItsRounds(
  g: { id: string; organizationId?: string | null; initiatorId?: string | null; scenario?: string | null; participants?: { userId?: string | null }[] | null },
  rounds: { sessionNumber: number; completedAt: Date }[],
) {
  const named = (g.participants ?? []).filter((p) => p.userId);
  const people = (named.some((p) => p.userId !== g.initiatorId) ? named : [...named, { userId: `u-answered-${g.id}` }])
    .map((p) => ({ id: `p-${g.id}-${p.userId}`, userId: p.userId, partyType: p.userId === g.initiatorId ? 'INITIATOR' : 'PARTICIPANT' }));
  const checkIns = rounds.flatMap((r) => people.filter((p) => p.partyType !== 'INITIATOR').map((p) => ({
    id: `c-${p.id}-${r.sessionNumber}`, participantId: p.id, sessionNumber: r.sessionNumber, status: 'COMPLETED',
    createdAt: r.completedAt, availableFrom: r.completedAt, completedAt: r.completedAt, turns: [{ id: `t-${p.id}-${r.sessionNumber}` }],
  })));
  return { ...g, organizationId: g.organizationId ?? null, scenario: g.scenario ?? null, participants: people, checkIns };
}
