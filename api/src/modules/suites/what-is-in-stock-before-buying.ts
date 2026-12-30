import type { StockService } from './the-stock.service';
import { howMany, type AStockItem } from './the-stock-said';

/**
 * WHAT IS ALREADY IN THE OFFICE, SAID BEFORE MORE IS BOUGHT (29 December 2026). "I want to order 10 cartons of printer paper" was answered with who can
 * switch spending on, and nothing about the 14 cartons counted four days before. The model says which things on the list they mean to buy more
 * of; the counts are the list's own, and only for somebody who may read the list. Null where nothing on it is what they want.
 */
export const BUYING_WHAT_IS_IN_STOCK_PROMPT = 'Somebody at work wants to buy something. Below is the numbered list of what the office has in stock, then their words. Give the numbers of the things on the list that are the same kind of thing they want to buy, in whatever words or language they used ("printer paper" is the "Paper" on the list). Give none where nothing on the list is what they want.';
const SCHEMA = { name: 'the_things_they_want_to_buy', description: 'The things on the stock list they want to buy more of.', input_schema: { type: 'object', properties: { numbers: { type: 'array', items: { type: 'integer' } } }, required: ['numbers'] } };

export async function whatIsInStockBeforeBuying(stock: Pick<StockService, 'theStock' | 'theStockListSaid' | 'theLastMoves'> | undefined, engine: any, a: { organizationId: string; userId: string; message: string; day: (d: Date) => string }): Promise<string | null> {
  if (!stock || typeof engine?.extract !== 'function' || !(await stock.theStockListSaid(a.organizationId, a.userId).catch(() => null))) return null;
  const list = (await stock.theStock(a.organizationId).catch((): AStockItem[] => [])).filter((x) => x.count !== null);
  if (!list.length) return null;
  const read: any = await engine.extract(BUYING_WHAT_IS_IN_STOCK_PROMPT, [{ role: 'user', content: `${list.map((x, i) => `${i + 1}. ${x.name}`).join('\n')}\n\nTheir words: ${a.message}` }], SCHEMA, { fast: true }).catch(() => null);
  const numbers: unknown[] = Array.isArray(read?.numbers) ? read.numbers : [];
  const found = list.filter((_, i) => numbers.includes(i + 1));
  if (!found.length) return null;
  const moves = await stock.theLastMoves(a.organizationId).catch(() => new Map());
  return found.map((x) => {
    const at = moves.get(x.id)?.at;
    return `The office stock list has ${howMany(x.count!, x)}${at ? `, last changed on ${a.day(new Date(at))}` : ''}.`;
  }).join(' ');
}
