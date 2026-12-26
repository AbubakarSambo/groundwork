/**
 * A FOLDED ITEM IS ON NO LIST (Halden round 3, review of group 8).
 *
 * When the board reading shows that two items on record are one thing (R74: "HB 1423 solid minerals bill" and "Levy bill"), the other item
 * was deleted: its name, its stages and its risk went with it, and a failure half way aborted the whole batch. It is now kept, pointing at
 * the item it was folded into (`WorkItem.mergedIntoId`), and nothing reads it as an item of its own.
 *
 * Items are listed in some fifty places: the board, the mornings, Ask, reports, the risk writer, the patterns, the carried messages. A
 * filter in each would leave the next one open, so it is done here, beside the other rules on the database client, as a hidden check-in is
 * (a-hidden-check-in-is-on-no-list.ts): every list, count or first-of of items skips a folded one. A read that names `mergedIntoId`
 * itself is left alone, so the history is still there to read.
 *
 * A READ OF ONE ITEM BY ITS ID FOLLOWS THE FOLD TO ITS END (fix plan 16, item 0). A page loaded before a fold, a risk or a wait still names
 * the folded item's id, and folds chain: on D2U2 "overtime" (81ca5d10) was folded into "Overtime this week" (b333c011), which was later
 * folded into 8754b22e. A read by id is served the item at the end of the chain, so nothing acts on, or shows, a folded item.
 *
 * AN ITEM THAT IS TAKEN AWAY HANDS ON WHAT WAS FOLDED INTO IT. A re-read then deleted 8754b22e, and b333c011, still "folded" into an item
 * that no longer existed, was on no list at all. Whatever deletes an item, the items folded into it now point where it pointed, or, where
 * it was the end, stand again as items of their own.
 */
const LISTS = ['findMany', 'count', 'groupBy', 'aggregate', 'findFirst', 'findFirstOrThrow'];
const BY_ID = ['findUnique', 'findUniqueOrThrow', 'findFirst', 'findFirstOrThrow'];
const namesTheFold = (where: any) => !!where && typeof where === 'object' && JSON.stringify(where).includes('"mergedIntoId"');

export function aFoldedItemIsOnNoList<P extends { model?: string; action: string; args?: any }>(params: P): P {
  if (params.model !== 'WorkItem' || !LISTS.includes(params.action)) return params;
  const where = params.args?.where;
  if (namesTheFold(where)) return params;
  if (params.action.startsWith('findFirst') && where && typeof where === 'object' && typeof where.id === 'string') return params;
  const also = { mergedIntoId: null };
  const next = where && typeof where === 'object' && Object.keys(where).length ? { AND: [where, also] } : also;
  return { ...params, args: { ...(params.args ?? {}), where: next } };
}

/** A read of one item by its id is served the item at the end of its chain of folds. */
export async function aFoldedItemIsReadAsTheOneItWentInto(params: { model?: string; action: string; args?: any }, next: (p: any) => Promise<any>): Promise<any> {
  const where = params.args?.where;
  const id = where?.id;
  if (params.model === 'WorkItem' && (params.action === 'delete' || params.action === 'deleteMany')) {
    const going: any[] = (await next({ ...params, action: 'findMany', args: { where: where ?? {}, select: { id: true, mergedIntoId: true } } })) ?? [];
    for (const g of going) await next({ ...params, action: 'updateMany', args: { where: { mergedIntoId: g.id }, data: { mergedIntoId: g.mergedIntoId ?? null } } });
    return next(params);
  }
  if (params.model !== 'WorkItem' || !BY_ID.includes(params.action) || typeof id !== 'string' || namesTheFold(where)) return next(params);
  let end = id;
  for (const seen = new Set<string>(); !seen.has(end); ) {
    seen.add(end);
    const row = await next({ ...params, action: 'findUnique', args: { where: { id: end }, select: { mergedIntoId: true } } });
    const onward = row?.mergedIntoId ? await next({ ...params, action: 'findUnique', args: { where: { id: row.mergedIntoId }, select: { id: true } } }) : null;
    if (!onward) break;
    end = onward.id;
  }
  return next(end === id ? params : { ...params, args: { ...params.args, where: { ...where, id: end } } });
}
