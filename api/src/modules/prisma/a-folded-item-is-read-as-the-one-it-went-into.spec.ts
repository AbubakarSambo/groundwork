import { aFoldedItemIsOnNoList, aFoldedItemIsReadAsTheOneItWentInto } from './a-folded-item-is-on-no-list';

/**
 * A FOLDED ITEM IS READ AS THE ONE IT WENT INTO (fix plan 16, item 0). D2U2 has a chain of folds: "overtime" (81ca5d10) into "Overtime this
 * week" (b333c011) into 8754b22e, and a re-read then deleted 8754b22e. Read through the rule on the database client, the way Prisma runs
 * it, on a stand-in table of items.
 */
function aTable(rows: any[]) {
  const matches = (r: any, w: any): boolean => !w || Object.entries(w).every(([k, v]) => (k === 'AND' ? (v as any[]).every((x) => matches(r, x)) : (r[k] ?? null) === v));
  const run = async (p: any): Promise<any> => {
    const w = p.args?.where;
    if (p.action === 'findMany') return rows.filter((r) => matches(r, w));
    if (p.action === 'findUnique' || p.action === 'findFirst') return rows.find((r) => matches(r, w)) ?? null;
    if (p.action === 'updateMany') { const hit = rows.filter((r) => matches(r, w)); for (const r of hit) Object.assign(r, p.args.data); return { count: hit.length }; }
    if (p.action === 'delete') { rows.splice(rows.findIndex((r) => matches(r, w)), 1); return {}; }
    throw new Error(p.action);
  };
  return (action: string, args: any) => aFoldedItemIsReadAsTheOneItWentInto(aFoldedItemIsOnNoList({ model: 'WorkItem', action, args }), run);
}

const D2U2 = () => [
  { id: 'overtime', name: 'overtime', mergedIntoId: 'overtime-this-week' },
  { id: 'overtime-this-week', name: 'Overtime this week', mergedIntoId: 'yard-overtime' },
  { id: 'yard-overtime', name: 'Yard overtime', mergedIntoId: null },
  { id: 'float', name: 'Kiosk float', mergedIntoId: null },
];

describe('a folded item is on no list, and a read of it by its id is the item at the end of its chain', () => {
  it('leaves every folded item off a list of items', async () => {
    const db = aTable(D2U2());
    expect((await db('findMany', { where: {} })).map((r: any) => r.name)).toEqual(['Yard overtime', 'Kiosk float']);
  });

  it('serves a read by id, or by id and more, the item at the end of the chain', async () => {
    const db = aTable(D2U2());
    expect((await db('findUnique', { where: { id: 'overtime' } })).name).toBe('Yard overtime');
    expect((await db('findFirst', { where: { id: 'overtime-this-week' } })).name).toBe('Yard overtime');
    expect((await db('findUnique', { where: { id: 'float' } })).name).toBe('Kiosk float');
  });

  it('hands on what was folded into an item that is taken away, so nothing is left on no list', async () => {
    const rows = D2U2();
    const db = aTable(rows);
    await db('delete', { where: { id: 'yard-overtime' } });
    expect((await db('findMany', { where: {} })).map((r: any) => r.name)).toEqual(['Overtime this week', 'Kiosk float']);
    expect((await db('findUnique', { where: { id: 'overtime' } })).name).toBe('Overtime this week');
  });

  it('stops at the last item that still exists, for a chain whose end was taken away before this rule', async () => {
    const db = aTable(D2U2().filter((r) => r.id !== 'yard-overtime'));
    expect((await db('findUnique', { where: { id: 'overtime' } })).name).toBe('Overtime this week');
  });
});
