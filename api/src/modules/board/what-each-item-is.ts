import { KINDS_OF_WORK, RECORDS_FOR_EACH_KIND, KINDS_THAT_ARE_NOT_WORK, itemKindsFor, type KindOfWork } from './the-kind-of-work';
import { WHAT_A_SHAPED_BOARD_SHOWS } from './each-kind-gets-its-own-board';

/**
 * WHAT EACH ITEM ON RECORD IS, WHATEVER BOARD IT IS FILED UNDER (fix plan 13, Q5b: D-12-R12-02). One read, by the items themselves, that the
 * board's count and the filing for a new board both take.
 *
 * S3-12's nine items were all filed as office items, so counting each board by the kind each item was filed under gave "an office's open
 * items" 9 and every other board 0: an item is filed for the board it is on, and the open items' board takes anything, so the count only
 * repeated the board it had. Each item is read for what it is, in the kinds of item the boards list (a milestone, money, a stakeholder, a
 * project, an incident and the rest), never "an open item", and never told the board it is filed under.
 *
 * THE ITEMS ARE FILED FOR A NEW BOARD IN THE SAME STEP AS THE BOARD CHANGES (fix plan 12, P5). When the read gave S3-12 a new kind, its board
 * read "No item is on record yet" for minutes while nine items were on record, filed under the old board's kind of item. The items are moved
 * by this same read, written together with the kind. An item the new board has no list for keeps its kind.
 */
type AModel = { extract: (system: string, history: { role: 'user' | 'assistant'; content: string }[], tool: any, options?: any) => Promise<any> };

/** The open items' board, which lists anything: given only where no other board lists any of the items (which-situation-this-is.ts). */
export const THE_BOARD_THAT_LISTS_ANYTHING = KINDS_OF_WORK.find((k) => itemKindsFor(k).includes('office item')) as KindOfWork;
/* Each kind of item with what its list holds and the boards that list it, so "task" is read as a release's task, never any task. */
const THE_LISTS = (() => {
  const lists = new Map<string, { itemKinds: string[]; holds: string; boards: string[] }>();
  for (const k of KINDS_OF_WORK.filter((x) => x !== THE_BOARD_THAT_LISTS_ANYTHING)) {
    for (const r of RECORDS_FOR_EACH_KIND[k].filter((x) => x.itemKinds.length)) {
      const key = r.itemKinds.join('|');
      const had = lists.get(key) ?? { itemKinds: r.itemKinds, holds: r.holds, boards: [] };
      had.boards.push(k);
      lists.set(key, had);
    }
  }
  return [...lists.values()];
})();
export const WHAT_AN_ITEM_MAY_BE: string[] = [...new Set(THE_LISTS.flatMap((r) => r.itemKinds))];
const THE_LISTS_IN_WORDS = THE_LISTS.map((r) => `- ${r.itemKinds.map((k) => `"${k}"`).join(' or ')}: ${r.holds}, as the board for ${r.boards.map((b) => `"${b}"${WHAT_A_SHAPED_BOARD_SHOWS[b as KindOfWork] ? ` (which also shows ${WHAT_A_SHAPED_BOARD_SHOWS[b as KindOfWork]})` : ''}`).join(' or ')} lists them`).join('\n');

/**
 * AN ITEM SAID IN A CHECK-IN STANDS WHILE THE LINE IT WAS READ FROM STANDS: the one reading every page takes of which items are on record
 * (retest 24, D-08-R23-01). The board left out the stakeholder "Baraka", read from a line that a later read of the same check-in no longer held
 * and so took away, and from a line its person took back; Ask read every item row and listed it beside the board's one contact. An item added
 * on the board, with no line behind it, stands.
 *
 * AN ITEM READ FROM A FILE OR FROM THE SET-UP STANDS WHILE THE FILE DOES (the 21 December demo run, recording 9, F2.6 and F5.E5). A file, and what
 * the lead listed at set-up, are read as one line of their sender's whose id is the file's (or `set-up:` and the check-in's), never a line on
 * record, so every such item was taken for one whose line was taken away: the sugar bill was missing from the account, the risk writer never
 * read it, and the email office's morning had nothing to say for three days.
 */
export async function theItemsThatStand<T extends { sourceEntryId?: string | null }>(prisma: any, items: readonly T[]): Promise<T[]> {
  const ids = [...new Set(items.map((i) => i.sourceEntryId).filter((x): x is string => !!x))];
  if (!ids.length) return [...items];
  const [lines, files] = await Promise.all([
    Promise.resolve(prisma.recordEntry?.findMany?.({ where: { id: { in: ids }, disputedAt: null }, select: { id: true } })).catch(() => null),
    Promise.resolve(prisma.groundDocument?.findMany?.({ where: { id: { in: ids } }, select: { id: true } })).catch(() => []),
  ]);
  const standing = new Set([...(lines ?? ids.map((id) => ({ id }))), ...(files ?? [])].map((l: any) => String(l.id)));
  return items.filter((i) => !i.sourceEntryId || i.sourceEntryId.startsWith('set-up:') || standing.has(String(i.sourceEntryId)));
}

export interface AnItemOnRecord { id: string; kind: string; name: string; stage?: string | null; says?: string }
/** Every kind of item it is, as the boards that would list it call it: none where no board but the open items' lists it. */
export interface WhatAnItemIs extends AnItemOnRecord { is: string[] }

/** The items on record, which every board would list one by one. */
export async function theItemsOnRecord(prisma: any, groundId: string): Promise<AnItemOnRecord[]> {
  const rows: any[] = await theItemsThatStand(prisma, (await Promise.resolve(prisma.workItem?.findMany?.({ where: { groundId, kind: { notIn: KINDS_THAT_ARE_NOT_WORK } }, select: { id: true, kind: true, name: true, stage: true, fields: true, sourceEntryId: true }, orderBy: { createdAt: 'asc' }, take: 60 })).catch(() => [])) ?? []);
  /* What the record says of each, from its own fields ("In the way", "Activity"), never the board's own keys. */
  const says = (f: unknown) => Object.entries((f ?? {}) as Record<string, unknown>).filter(([k, v]) => !k.startsWith('_') && typeof v === 'string' && v.trim()).map(([k, v]) => `${k}: ${String(v).trim()}`).join('; ');
  return rows.filter((i) => String(i.name ?? '').trim()).map((i) => ({ id: String(i.id), kind: String(i.kind ?? ''), name: String(i.name).trim(), stage: i.stage ?? null, says: says(i.fields) }));
}

/** What each item is, by one read of the items themselves, with what the check-in is about. Null where the read did not come back. */
export async function whatEachItemIs(model: AModel, items: AnItemOnRecord[], about: string): Promise<WhatAnItemIs[] | null> {
  if (!items.length) return [];
  const answer = await Promise.resolve(model.extract(
    `Each item below is followed one by one on a check-in's record. Say what each item itself is, by its id: every one of these kinds of item it is, where a board that lists that kind would list it, or none:\n${THE_LISTS_IN_WORDS}\n\nRead each item from its name, what the record says of it and what the check-in is about, never from the words alone: an item is a kind only where the check-in's own work is the work of a board that lists it, never because its name could be one. A check-in about one thing that happened, such as a break-in, a theft or an accident, is about that event: the event and the steps taken about it, such as a police report, are none, unless the organisation's own work is the work of the board that lists them. Give every item, once.\n\nWhat the check-in is about:\n${about.slice(0, 3000)}`,
    [{ role: 'user', content: items.map((i) => `[${i.id}] ${i.name}${i.stage ? `, ${i.stage}` : ''}${i.says ? ` (${i.says.slice(0, 300)})` : ''}`).join('\n') }],
    {
      name: 'emit_what_each_item_is',
      description: 'Emit what each item is, by its id.',
      input_schema: {
        type: 'object',
        properties: { items: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, is: { type: 'array', items: { type: 'string', enum: WHAT_AN_ITEM_MAY_BE } } }, required: ['id', 'is'] } } },
        required: ['items'],
      },
    },
  )).catch(() => null);
  if (!Array.isArray(answer?.items)) return null;
  const read = new Map((answer.items as any[]).map((x) => [String(x?.id), (Array.isArray(x?.is) ? x.is : []).map(String).filter((k: string) => WHAT_AN_ITEM_MAY_BE.includes(k))]));
  return items.map((i) => ({ ...i, is: read.get(i.id) ?? [] }));
}

/** Each item that moves to the new board, with the kind it moves to: what it is, where the new board lists that and it is not filed so already. */
export function theItemsFiledForANewBoard(items: WhatAnItemIs[], kind: KindOfWork): { id: string; kind: string }[] {
  const allowed = itemKindsFor(kind);
  /* The open items' board lists every item, whatever it is. */
  const goesAs = (i: WhatAnItemIs) => (kind === THE_BOARD_THAT_LISTS_ANYTHING ? allowed[0] : i.is.find((k) => allowed.includes(k)) ?? null);
  return items.filter((i) => !allowed.includes(i.kind) && goesAs(i)).map((i) => ({ id: i.id, kind: goesAs(i)! }));
}
