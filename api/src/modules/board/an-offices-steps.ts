export const STAGE_DONE = 'Done';
export const STAGE_WAITING = 'Waiting on someone else';
export const STAGE_IN_PROGRESS = 'In progress';
/** The step an item starts at, kept as the record keeps it. Said to people as "Written down": "Logged" is office jargon (recording 15, F2.3). */
export const STAGE_LOGGED = 'Logged';
export const theStepSaid = (stage: string): string => (stage === STAGE_LOGGED ? 'Written down' : stage);

/**
 * THE STEPS A DOCUMENT CAN SHOW OF AN ITEM (fix-plan-round-2, change D). A certificate received shows it done, a filing receipt or a query
 * letter shows it waiting on someone else, and work under way shows it in progress. "Logged" is never a step a document shows: the item is
 * already on record. The step a document shows is kept on its evidence row as what it counts as on this board (proof-filed-on-its-item.ts).
 */
export const THE_STEPS_A_DOCUMENT_SHOWS: readonly string[] = [STAGE_IN_PROGRESS, STAGE_WAITING, STAGE_DONE];

/**
 * HOW MANY ITEMS ARE NOT DONE, DONE WITH PROOF, AND DONE ON SOMEBODY'S WORD: THE ONE COUNT (recording 24, fix 1). The Federal requests board
 * and Ask each tallied the items their own way, so Ask said "only one request is still waiting" beside a board that said otherwise, counting
 * an approval nobody had shown as settled. An item is done at Done; it is done with proof where the one owner of proof (the-proof-on-each-item.ts)
 * has something on it, and on somebody's word otherwise. The board counts its items with it once, and its headline and Ask read that count.
 */
export type TheItemsCounted = { notDone: number; doneWithProof: number; doneOnTheirWord: number };
export function theItemsCounted(items: readonly { stage?: string | null; proof: readonly unknown[] }[]): TheItemsCounted {
  const done = items.filter((i) => i.stage === STAGE_DONE);
  const withProof = done.filter((i) => i.proof.length > 0).length;
  return { notDone: items.length - done.length, doneWithProof: withProof, doneOnTheirWord: done.length - withProof };
}

/**
 * WHO AN ITEM WAITS FOR, ONE READING (31 December 2026). A form "waiting for Adam to sign it" said "Waiting on someone else" on Adam's own
 * board. The wait on record says who it is on; where none is, the item's own detail does, as it was named. A person on the check-in is
 * given by id, so each reader reads "you" or the name; anybody else is given as named.
 */
export const WAITING_ON = 'Waiting on';
export type WhoItWaitsFor = { participantId: string | null; label: string | null };
export function whoAnItemWaitsFor(
  item: { stage?: string | null; fields?: unknown },
  waits: readonly { open: boolean; onParticipantId: string | null; onLabel: string | null }[],
  people: readonly { id: string; firstName?: string | null; name?: string | null }[],
): WhoItWaitsFor | null {
  if (item.stage !== STAGE_WAITING) return null;
  const wait = waits.find((w) => w.open && (w.onParticipantId || w.onLabel));
  if (wait) return { participantId: wait.onParticipantId, label: wait.onLabel };
  const named = String(((item.fields ?? {}) as Record<string, unknown>)[WAITING_ON] ?? '').trim();
  if (!named) return null;
  const is = (x: string | null | undefined) => !!x && x.trim().toLowerCase() === named.toLowerCase();
  const them = people.filter((p) => is(p.name)).concat(people.filter((p) => is(p.firstName)));
  return new Set(them.map((p) => p.id)).size === 1 ? { participantId: them[0].id, label: null } : { participantId: null, label: named };
}
