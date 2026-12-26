import { createHash } from 'crypto';

/**
 * WHAT THE REPORT LEAVES OPEN, EACH WITH ITS OWN ID (20-day fix plan 13, Q7: D-08-R12-02, D-12-R12-03).
 *
 * Amani's Today said Otieno's booking number three times: the risk on the pages, the wait for the number, and the report's difference
 * about the map ("The next step is for you to get the booking number and Instagram handle by Monday 18 January."). Lilian's said the
 * training count twice: the risk on Training and the report's "four or eight attendants". The one list says a thing once by the records
 * each row is about, and the report's differences, and the lines it leaves open about a wait rather than an item, were about no record.
 *
 * Each of them now has an id, read from what it says as stored, so the same line has the same id wherever it is read. The risk writer is
 * given them with these ids and says which are about the thing its risk is on (ARiskKept.aboutDifferences); the board serves each one with
 * the same id as its ref; and the one list reads the two as one thing. What is still open without a disagreement is the account's, on its
 * own items and waits, so only the differences are here (the 21 December demo run, E).
 */

/** The same entry gives the same text, whatever order its keys were read in. */
const asStored = (v: unknown): string => {
  if (Array.isArray(v)) return `[${v.map(asStored).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.keys(v as object).filter((k) => k !== 'id' && !k.startsWith('thePlace')).sort().map((k) => `${JSON.stringify(k)}:${asStored((v as any)[k])}`).join(',')}}`;
  }
  return JSON.stringify(v ?? null);
};

/** The id of one difference of the report, from what it says as stored. */
export const theIdOfAnOpenLine = (entry: unknown): string => `report-${createHash('sha1').update(asStored(entry)).digest('hex').slice(0, 12)}`;

/** The report with each of its differences carrying its id. Anything else is left as it is. */
export function withTheirIds<R>(report: R): R {
  if (!report || typeof report !== 'object') return report;
  const stamp = (list: unknown) => (Array.isArray(list) ? list.map((x) => (x && typeof x === 'object' ? { ...x, id: theIdOfAnOpenLine(x) } : x)) : list);
  const r = report as any;
  return { ...r, ...(Array.isArray(r.divergences) ? { divergences: stamp(r.divergences) } : {}) };
}

/** Each difference between people the report keeps, said as stored, for the risk writer's reading alone. */
export function whatTheReportLeavesOpenOnNoItem(report: { divergences?: unknown } | null | undefined): { id: string; says: string }[] {
  const words = (...xs: unknown[]) => xs.map((x) => String(x ?? '').trim()).filter(Boolean).join(' ');
  return ((Array.isArray(report?.divergences) ? report!.divergences : []) as any[])
    .filter((d) => d && typeof d === 'object').map((d) => ({ id: theIdOfAnOpenLine(d), says: words(d.topic, d.atStake, d.settledBy) }))
    .filter((x) => x.says);
}
