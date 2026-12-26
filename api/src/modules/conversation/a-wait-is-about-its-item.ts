/**
 * A WAIT IS ABOUT THE ITEM ITS OWN MESSAGE PUT ON RECORD (the 21 December demo run, F2.3).
 *
 * Tunde said "The ministry approved the IDEC for the sugar refinery spare parts today." The item writer moved the spare parts item to Done,
 * while the wait for that approval, a separate row read by a separate model, stayed open, so Hajiya Fatima's board said in one list that the
 * spare parts were said to be done and that she should decide on an approval still waiting on the ministry. One fact had two owners.
 *
 * Both come from the same read. A wait is dated by the message it was raised in (whenItWasSaid), and each line on the record is dated by
 * the message it came from; the item writer reads those lines and says which item each one is. So the wait's item is the item the lines of
 * its own message were put on, read from what the item writer did, never from the words. A message whose lines went to more than one item
 * names no one item, and the wait keeps its own status. Run by both writers once they have written (the item writer with the lines it has
 * just put on items, the wait writer with what is on record), so whichever finishes second makes the link. A link once made stays.
 *
 * ONLY IN THE READ OF ITS OWN MESSAGE (the 21 December demo run, wait "the sugar refinery spare parts IDEC"). An item's line on record
 * moves to the newest line that spoke of it, so read again days later, a message's lines no longer show where they went. Tunde's 8 January
 * message had one line on the spare parts and one on the packaging machinery, and named no one item. On 11 January his new line on the
 * spare parts moved that item's line, a later read found only the packaging item still on his 8 January line, and linked the spare parts
 * wait to it; his "Done" on the packaging then cleared the wait. So each writer links only the waits of what it has just read: the item
 * writer the waits raised with the lines it has just put on items, the wait writer the waits it has just written.
 * Returns how many waits were linked. Never throws.
 */
export async function linkTheWaitsToTheirItems(prisma: any, groundId: string, justRead: { itemOfLine?: Map<string, string>; waitIds?: string[] }): Promise<number> {
  try {
    const itemOfLine = justRead.itemOfLine ?? new Map<string, string>();
    /* The moments of the messages just read: a wait raised in one of them is dated by it (whenItWasSaid). */
    const justSaid: { createdAt: Date }[] = justRead.waitIds ? [] : ((await prisma.recordEntry.findMany({ where: { id: { in: [...itemOfLine.keys()] } }, select: { createdAt: true } })) ?? []);
    if (!justRead.waitIds?.length && !justSaid.length) return 0;
    const waits: { id: string; fromParticipantId: string; createdAt: Date }[] = (await prisma.groundDependency.findMany({
      where: { groundId, workItemId: null, ...(justRead.waitIds ? { id: { in: justRead.waitIds } } : { createdAt: { in: justSaid.map((l) => l.createdAt) } }) },
      select: { id: true, fromParticipantId: true, createdAt: true },
    })) ?? [];
    if (!waits.length) return 0;
    const lines: { id: string; participantId: string; createdAt: Date }[] = (await prisma.recordEntry.findMany({
      where: { participantId: { in: [...new Set(waits.map((w) => w.fromParticipantId))] }, createdAt: { in: waits.map((w) => w.createdAt) } },
      select: { id: true, participantId: true, createdAt: true },
    })) ?? [];
    if (!lines.length) return 0;
    const onFile: { id: string; sourceEntryId: string | null }[] = (await prisma.workItem.findMany({
      where: { groundId, mergedIntoId: null, sourceEntryId: { in: lines.map((l) => l.id) } },
      select: { id: true, sourceEntryId: true },
    })) ?? [];
    const itemOf = (lineId: string) => itemOfLine.get(lineId) ?? onFile.find((i) => i.sourceEntryId === lineId)?.id ?? null;
    let linked = 0;
    for (const w of waits) {
      const at = new Date(w.createdAt).getTime();
      const items = new Set(lines.filter((l) => l.participantId === w.fromParticipantId && new Date(l.createdAt).getTime() === at).map((l) => itemOf(l.id)).filter((x): x is string => !!x));
      if (items.size !== 1) continue;
      const done = await prisma.groundDependency.updateMany({ where: { id: w.id, workItemId: null }, data: { workItemId: [...items][0] } });
      linked += done?.count ?? 0;
    }
    return linked;
  } catch {
    return 0;
  }
}
