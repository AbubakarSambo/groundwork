/**
 * A FOLDED ITEM IS ON NO LIST (Halden round 3, review of group 8).
 *
 * When the board reading shows that two items on record are one thing (R74: "HB 1423 solid minerals bill" and "Levy bill"), the other item
 * was deleted: its name, its stages and its risk went with it, and a failure half way aborted the whole batch. It is now kept, pointing at
 * the item it was folded into (`WorkItem.mergedIntoId`), and nothing reads it as an item of its own.
 *
 * Items are listed in some fifty places: the board, the mornings, Ask, reports, the risk writer, the patterns, the carried messages. A
 * filter in each would leave the next one open, so it is done here, beside the other rules on the database client, as a hidden check-in is
 * (a-hidden-check-in-is-on-no-list.ts): every list, count or first-of of items skips a folded one. A read of one item by its id is left
 * alone, so the history is still there to read, and so is a read that names `mergedIntoId` itself.
 */
const LISTS = ['findMany', 'count', 'groupBy', 'aggregate', 'findFirst', 'findFirstOrThrow'];

export function aFoldedItemIsOnNoList<P extends { model?: string; action: string; args?: any }>(params: P): P {
  if (params.model !== 'WorkItem' || !LISTS.includes(params.action)) return params;
  const where = params.args?.where;
  if (where && typeof where === 'object' && JSON.stringify(where).includes('"mergedIntoId"')) return params;
  if (params.action.startsWith('findFirst') && where && typeof where === 'object' && 'id' in where) return params;
  const also = { mergedIntoId: null };
  const next = where && typeof where === 'object' && Object.keys(where).length ? { AND: [where, also] } : also;
  return { ...params, args: { ...(params.args ?? {}), where: next } };
}
