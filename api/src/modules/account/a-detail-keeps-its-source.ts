import { whatTheLeadSet } from '../board/what-the-lead-set-stays-set';
import { withOneBuyingDate } from '../board/a-deals-value-and-buying-date';
import { theDocumentBehind, type ALineToProve } from '../board/the-proof-on-each-item';

/**
 * A DETAIL KEEPS WHERE IT CAME FROM (one-source plan, step 1, part 5, 23 December 2026).
 *
 * An item's details were one flat object, and each reading spread its own over the last ({ ...before, ...after }). So a line anchored on a
 * forwarded file replaced a detail a person had given, and nothing kept that the person ever said otherwise: the account said the letter's
 * figure as if it were the only one. Now each detail is written with its source (a line, the file the line was read from, who said it and
 * when) under `_from`, beside the value; a later reading that says it differently adds to the list rather than wiping it. The value that
 * stands is the one said last (withTheirSources); what changes is that nothing is lost and the account can say both. No migration: a
 * detail written before has no source, and the account says so (null) rather than guessing one.
 */
export const DETAILS_FROM = '_from';

/** Where a detail came from: a line somebody said, a file, the lead on the board. */
export interface WhereADetailCameFrom { kind: 'a line' | 'a file' | 'the lead'; entryId?: string | null; documentId?: string | null; by?: string | null; on?: string | null }
export interface ADetail { label: string; value: string; from: WhereADetailCameFrom | null; /** What other sources said of the same detail, where it differs. */ alsoSaid: { value: string; from: WhereADetailCameFrom }[] }

const asObject = (v: unknown): Record<string, any> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, any>) : {});

/** The source of a reading of one line: the line, and the file it was read from where it was anchored on one. */
export function theSourceOfALine(l: (ALineToProve & { id?: string | null; participantId?: string | null; createdAt?: Date | string | null }) | null | undefined): WhereADetailCameFrom | null {
  if (!l) return null;
  /* The document behind the line, as the one owner of proof reads it (theDocumentBehind). */
  const documentId = theDocumentBehind(l);
  return { kind: documentId ? 'a file' : 'a line', entryId: l.id ?? null, documentId, by: l.participantId ?? null, on: l.createdAt ? new Date(l.createdAt).toISOString() : null };
}

/**
 * The fields after a reading, with each detail it gave kept beside where it came from. The one writer of `_from`. The value that stands is
 * the one said last, never the one read last (fix round 25, D-03-R25-01): a line read again after a newer one keeps its older figure under
 * its source, not over the newer. A value that came from no source kept here (the lead's, or one kept before sources were) stays.
 */
export function withTheirSources(fields: Record<string, unknown>, said: unknown, from: WhereADetailCameFrom | null): Record<string, unknown> {
  if (!from) return fields;
  const kept: Record<string, { value: string; from: WhereADetailCameFrom }[]> = { ...asObject(fields[DETAILS_FROM]) };
  const out: Record<string, unknown> = { ...fields, [DETAILS_FROM]: kept };
  const when = (x: { from?: WhereADetailCameFrom | null }) => new Date(x.from?.on ?? 0).getTime();
  for (const [label, value] of Object.entries(asObject(said))) {
    if (label.startsWith('_') || typeof value !== 'string' || !value.trim()) continue;
    const list = Array.isArray(kept[label]) ? kept[label] : [];
    kept[label] = list.some((x) => x.value === value.trim() && x.from?.entryId === from.entryId) ? list : [...list, { value: value.trim(), from }];
    if (kept[label].some((x) => x.value === String(out[label] ?? '').trim())) out[label] = [...kept[label]].sort((a, b) => when(a) - when(b)).pop()!.value;
  }
  return out;
}

/** The fields less the sources of each line a reading reads whole again and of each detail it takes away, so a value stays on a detail only
    while a reading ties its line to that item (F5.E5: Kevin's "Ministry of Finance", said of the packaging, stood under the export permit). */
export const withoutTheSourcesOf = (fields: Record<string, unknown>, gone: { lines?: ReadonlySet<string>; labels?: readonly string[] }): Record<string, unknown> => (!(DETAILS_FROM in fields) ? fields
  : { ...fields, [DETAILS_FROM]: Object.fromEntries(Object.entries(asObject(fields[DETAILS_FROM])).filter(([label]) => !gone.labels?.includes(label))
    .map(([label, list]) => [label, (Array.isArray(list) ? list : []).filter((x) => !gone.lines?.has(String(x?.from?.entryId)))] as const).filter(([, list]) => list.length)) });

/**
 * THE FIELDS A READING STARTS FROM, FOR AN ITEM IT READS WHOLE AGAIN: what the lines it reads now gave is theirs to give again, and what lines
 * said elsewhere gave stays, as last said there, until somebody says something else. Jabali said what a deal was for and that it was about
 * $180,000; a week later "We sent the proposal. Nothing else has changed." made the deal that week's item, and its reading took both off (the
 * Busara run, B2.3). A detail kept with no source is the reading's own, as before.
 */
export function whatOtherLinesGave(fields: Record<string, unknown>, readAgain: ReadonlySet<string>): Record<string, unknown> {
  const left = withoutTheSourcesOf(fields, { lines: readAgain });
  const from = asObject(left[DETAILS_FROM]);
  return Object.fromEntries(Object.entries(left).flatMap(([k, v]) => {
    if (k.startsWith('_')) return [[k, v]];
    const last = (Array.isArray(from[k]) ? [...from[k]] : []).sort((a, b) => new Date(a.from?.on ?? 0).getTime() - new Date(b.from?.on ?? 0).getTime()).pop();
    return last ? [[k, last.value]] : [];
  }));
}

/**
 * THE FIELDS LESS WHAT THESE LINES GAVE, ONCE THEIR SPEAKER HAS TAKEN THEM BACK: a detail only they gave goes, and one another line gave too says
 * what that line said. Unlike a reading (above), nothing is given again here, so a detail kept with no source stays. `gone` is each detail
 * that went or changed, as it was said.
 */
export function withoutWhatTheseLinesGave(fields: Record<string, unknown>, takenBack: ReadonlySet<string>): { fields: Record<string, unknown>; gone: { label: string; was: string }[] } {
  const had = asObject(fields[DETAILS_FROM]);
  const theirs = Object.keys(had).filter((k) => Array.isArray(had[k]) && had[k].some((x: any) => takenBack.has(String(x?.from?.entryId))));
  const left = whatOtherLinesGave(fields, takenBack);
  const out: Record<string, unknown> = { ...fields, ...(DETAILS_FROM in fields ? { [DETAILS_FROM]: left[DETAILS_FROM] } : {}) };
  const gone: { label: string; was: string }[] = [];
  for (const label of theirs) {
    if (out[label] === undefined || out[label] === left[label]) continue;
    gone.push({ label, was: String(out[label]) });
    if (left[label] === undefined) delete out[label]; else out[label] = left[label];
  }
  return { fields: out, gone };
}

/** The sources of two items folded into one, each detail's list from both, so a fold loses nobody's word. */
export function theSourcesTogether(a: unknown, b: unknown): Record<string, unknown[]> {
  const out: Record<string, unknown[]> = {};
  for (const f of [asObject(asObject(a)[DETAILS_FROM]), asObject(asObject(b)[DETAILS_FROM])]) {
    for (const [label, list] of Object.entries(f)) if (Array.isArray(list)) out[label] = [...(out[label] ?? []), ...list];
  }
  return out;
}

/** Each detail of an item with where it came from, and what other sources said of it. The one reader of `_from`. A file taken back is no
    source (retest 24, D-12-R24-06: S3-12's account item kept "as shown by account-letter-stamped.txt" after Mercy took the letter back): a
    detail that stood on one alone says what its newest standing source said, and is gone where none is left. */
export function theDetailsWithTheirSources(fields: unknown, takenBack: ReadonlySet<string> = new Set()): ADetail[] {
  const f = asObject(fields);
  const from = asObject(f[DETAILS_FROM]);
  const lead = new Set(whatTheLeadSet(fields).details);
  const stands = (x: { from?: WhereADetailCameFrom | null }) => !x.from?.documentId || !takenBack.has(String(x.from.documentId));
  return withOneBuyingDate(Object.entries(f)
    .filter(([k, v]) => !k.startsWith('_') && typeof v === 'string' && v.trim())
    .flatMap(([label, value]): ADetail[] => {
      const all = (Array.isArray(from[label]) ? from[label] : []) as { value: string; from: WhereADetailCameFrom }[];
      const kept = all.filter(stands);
      const onATakenBackFile = !lead.has(label) && all.some((x) => String(x.value).trim() === String(value).trim()) && !kept.some((x) => String(x.value).trim() === String(value).trim());
      const said = onATakenBackFile ? [...kept].sort((a, b) => new Date(a.from?.on ?? 0).getTime() - new Date(b.from?.on ?? 0).getTime()).pop()?.value.trim() : String(value).trim();
      if (!said) return [];
      const source = lead.has(label) ? { kind: 'the lead' as const } : (kept.filter((x) => String(x.value).trim() === said).slice(-1)[0]?.from ?? null);
      return [{ label, value: said, from: source, alsoSaid: kept.filter((x) => String(x.value).trim() !== said) }];
    }));
}
