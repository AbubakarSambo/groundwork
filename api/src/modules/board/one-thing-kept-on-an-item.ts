/** One writer's key on an item, over the item as it is now, so nothing written during a model call is put back (recording 13, F2.8). */
export async function keepOnTheItem(db: any, itemId: string, key: string, value: unknown, asRead?: unknown): Promise<void> {
  const fresh: any = await Promise.resolve(db.workItem.findUnique?.({ where: { id: itemId }, select: { fields: true } })).catch(() => null);
  const now = fresh?.fields ?? asRead;
  const fields = { ...(now && typeof now === 'object' ? now : {}) } as Record<string, unknown>;
  if (value == null) delete fields[key];
  else fields[key] = value;
  await db.workItem.update({ where: { id: itemId }, data: { fields } });
}
