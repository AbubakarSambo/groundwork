import { theDealsOnRecord, theAimsTheDealsCount, theSalesStages, whatASalesAimCounts, type ACountFromTheDeals, type ADealOnRecord } from './a-sales-aim-is-counted-from-the-deals';
import { isASalesKind } from './the-kind-of-work';
import { theThingItsNumberCounts } from './an-aim-is-a-sentence-about-somebody';
import { theReleaseOneSalesBoardIsOn } from './release-one-sales-board';
import { theOrganisationsZone, THE_PRODUCTS_OWN_ZONE } from '../../common/the-organisations-own-day';
import { theMonthItCounts, theMonthsDays } from './a-sales-aim-is-counted-from-the-deals';
import { theCollectionsTypeFor, F } from './the-collections-record';
import { theBillsOnRecord } from './the-collections-board.service';
import { currencyIn } from '../principal-work/the-money';
import { anAmount, thePaidDay, type ABillOnTheBoard } from './the-collections-board';
import { theCountFromTheItems, theAimOnAnItem } from './an-aim-counted-from-its-items';
import { theProofOnEachItem } from './the-proof-on-each-item';
import { theStagesKept } from './a-deals-stages-are-kept';

/**
 * AN AIM'S NUMBER IS COUNTED WHEN IT IS READ, THE SAME WAY ON EVERY PAGE (fix plan, pattern 1; quarter test, 28 October 2026).
 *
 * Kevin's You page read "You have 51 so far, 21 more than the 30" on 20 November and his My work "21 of 30 your target" on 4 December;
 * Joseph's My work read "4 over your target of 10" beside "Grace is waiting on you for proof of payment for 15 units"; Faith read
 * "0 sold" on one page and "You have 2 of 7" on another. The board counted the aims from the deals when it was read, and the You page
 * and My work read the number stored on the aim, written when a round closed, or by a model reading what was said. Every reader now
 * asks here: an aim the deals count is counted from the deals, now, under the lead's rule for proof and in the aim's own month; any
 * other aim keeps its stored number.
 */
export interface AnAimToCount { id: string; name: string | null | undefined; ownerParticipantId?: string | null; count?: number | null; target?: number | null; direction?: string | null; unit?: string | null }

export async function theAimsCountedNow(
  prisma: any,
  ground: { id: string; organizationId?: string | null; kindOfWork?: string | null; workStages?: unknown },
  aims: readonly AnAimToCount[],
  now: Date = new Date(),
  opts: { deals?: ADealOnRecord[]; zone?: string; asOf?: boolean } = {},
): Promise<Map<string, ACountFromTheDeals>> {
  if (!aims.length) return new Map();
  if (!isASalesKind(ground.kindOfWork as any)) {
    const bills = await theAimsTheBillsCount(prisma, ground, aims, now, opts.zone);
    /* Anywhere else, an aim that counts things on record is counted from them (an-aim-counted-from-its-items.ts, U6); with asOf, as the
       items stood at `now`, so a round's own count is read from the same record as today's. */
    const items = await theAimsTheItemsCount(prisma, ground.id, aims.filter((a) => !bills.has(a.id)), opts.asOf ? now : null);
    return new Map<string, ACountFromTheDeals>([...items, ...bills]);
  }
  if (!(await theReleaseOneSalesBoardIsOn(prisma, ground.organizationId ?? null).catch(() => false))) return new Map();
  const deals = opts.deals ?? (await theDealsOnRecord(prisma, ground.id, { paymentRecord: true }).catch(() => [] as ADealOnRecord[]));
  const zone = opts.zone ?? ((ground.organizationId ? await theOrganisationsZone(prisma, ground.organizationId).catch(() => null) : null) ?? THE_PRODUCTS_OWN_ZONE);
  const stages = theSalesStages(ground.workStages);
  const counted = theAimsTheDealsCount(aims.map((a) => ({ id: a.id, name: a.name, ownerParticipantId: a.ownerParticipantId ?? null })), deals, stages, now, zone);
  /*
   * A PERSON'S OWN TARGET THAT NAMES NO MEASURE IS COUNTED IN THE TEAM'S (the two-week check, Joseph). "You are on track for 30" says no
   * unit, so nothing counted it, and Joseph's You page read "0 of 30" while his My work counted 17 sold for his other target. On a sales
   * check-in whose own aims count units, value or sales, a person's numbered target with no measure of its own is counted in that one.
   */
  const allAims = ((await Promise.resolve(prisma.groundObjective?.findMany?.({ where: { groundId: ground.id }, select: { name: true } })).catch(() => null)) ?? aims) as { name: string | null | undefined }[];
  const theTeams = [...aims, ...allAims].map((a) => whatASalesAimCounts(a.name)).find((w) => w && w.counts !== 'new leads') ?? null;
  if (theTeams) {
    for (const a of aims) {
      /* An aim that names its own thing ("Activate 4 Drop Access points per week") is not the team's freezers: counted from the freezer
         deals, it read "3 won deals have no record of how many units" (Drop Access re-read, 22 November). A deal counts only toward an aim
         whose thing it is. */
      if (counted.has(a.id) || !a.ownerParticipantId || whatASalesAimCounts(a.name) || theThingItsNumberCounts(a.name ?? '')) continue;
      const target = (a as any).target;
      if (typeof target !== 'number' || target <= 0) continue;
      const asTheTeams = theTeams.counts === 'value' ? `KES ${target} in sales` : theTeams.counts === 'sales' ? `${target} sales` : `${target} units`;
      const c = theAimsTheDealsCount([{ id: a.id, name: asTheTeams, ownerParticipantId: a.ownerParticipantId }], deals, stages, now, zone).get(a.id);
      if (c) counted.set(a.id, c);
    }
  }
  return counted;
}

/** The aims with their number as it is counted now: the deals' count where the deals count it, the stored one otherwise. */
export async function withTheirCountNow<A extends AnAimToCount>(
  prisma: any,
  ground: { id: string; organizationId?: string | null; kindOfWork?: string | null; workStages?: unknown },
  aims: readonly A[],
  now: Date = new Date(),
): Promise<(A & { fromTheDeals?: ACountFromTheDeals })[]> {
  const counted = await theAimsCountedNow(prisma, ground, aims, now);
  return aims.map((a) => (counted.has(a.id) ? { ...a, count: counted.get(a.id)!.count, fromTheDeals: counted.get(a.id)! } : a));
}

/* "Collect KES 720,000 in November", "Fee notes collected": an aim about money collected. */
const COLLECTED = /\b(?:collect(?:ed|ions?)?|paid|received|recovered)\b/i;

/**
 * A COLLECTIONS AIM IS COUNTED FROM THE BILLS ON RECORD (fix plan, pattern 1). On a collections check-in, an aim about money collected
 * is the amounts of the bills that moved to Paid, the person's own where it is theirs, in the aim's own month where it names one. Nothing
 * else counted it, so it stayed at whatever a model had read from what was said, beside a report that counted the bills.
 */
async function theAimsTheBillsCount(
  prisma: any,
  ground: { id: string; organizationId?: string | null },
  aims: readonly AnAimToCount[],
  now: Date,
  zoneGiven?: string,
): Promise<Map<string, ACountFromTheDeals>> {
  const out = new Map<string, ACountFromTheDeals>();
  const theirs = aims.filter((a) => COLLECTED.test(String(a.name ?? '')));
  if (!theirs.length || !(await theCollectionsTypeFor(prisma, ground.id).catch(() => null))) return out;
  const zone = zoneGiven ?? ((ground.organizationId ? await theOrganisationsZone(prisma, ground.organizationId).catch(() => null) : null) ?? THE_PRODUCTS_OWN_ZONE);
  const bills: ABillOnTheBoard[] = await theBillsOnRecord(prisma, ground.id).catch(() => []);
  for (const a of theirs) {
    const m = theMonthItCounts(String(a.name ?? ''));
    const days = m.window === 'month' ? theMonthsDays(m.month, now, zone) : null;
    let count = 0;
    let proven = 0;
    /* Counted in the aim's own currency, and a payment in another is never added to it. */
    let currency: string | null = currencyIn(String(a.name ?? ''));
    for (const b of bills) {
      if (a.ownerParticipantId && b.ownerParticipantId !== a.ownerParticipantId) continue;
      const paid = thePaidDay(b, zone);
      if (!paid || (days && (paid < days.from || paid > days.to))) continue;
      const amt = anAmount((b.fields ?? {})[F.amount]);
      if (!amt || (currency && amt.currency !== currency)) continue;
      currency = amt.currency;
      count += amt.value;
      if (b.proof.length) proven += amt.value;
    }
    out.set(a.id, { counts: 'value', count, proven, leftOut: 0, thing: 'collected', currency, window: m.window, says: '' } as ACountFromTheDeals);
  }
  return out;
}

/**
 * AN AIM COUNTED FROM THE ITEMS ON RECORD THE READING LINKED TO IT (an-aim-counted-from-its-items.ts; Msingi, U6): the items said done,
 * and of them the ones the record proves (the-proof-on-each-item.ts). An aim no item is linked to keeps its stored number, as before.
 */
async function theAimsTheItemsCount(prisma: any, groundId: string, aims: readonly AnAimToCount[], asOf: Date | null = null): Promise<Map<string, ACountFromTheDeals>> {
  const out = new Map<string, ACountFromTheDeals>();
  if (!aims.length || !prisma.workItem?.findMany) return out;
  const onRecord = ((await Promise.resolve(prisma.workItem.findMany({ where: { groundId }, select: { id: true, name: true, stage: true, fields: true, ownerParticipantId: true, createdAt: true, sourceEntryId: true } })).catch(() => [])) ?? []) as any[];
  /* As they stood at a moment: each item at the latest stage kept by then, and none that came on record after it. */
  const items = asOf ? onRecord.filter((i) => !i.createdAt || new Date(i.createdAt) <= asOf).map((i) => {
    const kept = theStagesKept(i.fields);
    return kept.length ? { ...i, stage: kept.filter((x) => new Date(x.on) <= asOf).pop()?.stage ?? null } : i;
  }) : onRecord;
  const linked = items.filter((i) => theAimOnAnItem(i.fields)?.objectiveId);
  if (!linked.length) return out;
  const proven = new Set((await theProofOnEachItem(prisma, groundId, linked, asOf)).keys());
  for (const a of aims) {
    const c = theCountFromTheItems({ id: a.id, name: String(a.name ?? ''), target: a.target ?? null, direction: a.direction ?? null, unit: a.unit ?? null }, linked.map((i) => ({ ...i, proven: proven.has(String(i.id)) })));
    if (c) out.set(a.id, c as unknown as ACountFromTheDeals);
  }
  return out;
}

