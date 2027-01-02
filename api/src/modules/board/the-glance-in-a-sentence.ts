import { theDayInItsSentence } from '../grounds/when-a-wait-began';
import { inWords } from '../../common/how-long-a-check-in-takes';
/**
 * WHAT IS IN THE WAY, IN FULL SENTENCES (request 134 item 6). The header put a count and a name together in the screen
 * ("1 thing is in the way, the oldest being the tax view, waiting since 29 September."), which said "the oldest" of one
 * thing and did not say who waits. The engine says it, to this reader, from the Blockers list they are served:
 *   "One thing is in the way. You have been waiting for the tax view since 29 September."
 *   "Amani Wekesa has been waiting for the tax view since 29 September."
 *   "2 things are in the way. The one waiting longest is the tax view, since 29 September."
 */
export interface AListedBlocker { who?: string | null; name?: string | null; raised?: { firstRaisedAt?: string | null; theDayWasSaid?: boolean } | null }

const bare = (s: string) => s.trim().replace(/^["“](.*)["”]$/, '$1').replace(/[.!?]+$/, '');

/**
 * A WORRY ON RECORD IS NOT "NOTHING IS IN THE WAY" (B-165). Esther said three shops were waiting on a credit decision and she could not
 * move them until it came back; the worry was on record, no wait row was, and the board read "Nothing is in the way." Where there are
 * no listed blockers but worries are on record, the sentence says both facts.
 */
export function theGlanceInASentence(blockers: AListedBlocker[], dayOf: (iso: string) => string | null, worries = 0): string {
  const n = blockers.length;
  if (n === 0 && worries > 0) return `No one has named a person they are waiting for, but people raised ${worries === 1 ? 'one worry' : `${inWords(worries)} worries`}.`;
  if (n === 0) return 'Nothing is in the way.';
  const dated = [...blockers].filter((b) => b.raised?.firstRaisedAt).sort((a, b) => String(a.raised!.firstRaisedAt).localeCompare(String(b.raised!.firstRaisedAt)));
  const oldest = dated[0] ?? blockers[0];
  const thing = oldest.name ? bare(String(oldest.name)) : '';
  const day = oldest.raised?.firstRaisedAt ? dayOf(String(oldest.raised.firstRaisedAt)) : null;
  const itsDay = oldest.raised?.theDayWasSaid === false ? { saidOn: day } : { since: day };
  if (n === 1) {
    if (!thing) return 'One thing is in the way.';
    const who = (oldest.who ?? '').trim();
    const subject = who === 'You' ? 'You have' : who ? `${who} has` : 'Somebody has';
    const { since, told } = theDayInItsSentence(itsDay, who || 'Somebody');
    return `One thing is in the way. ${subject} been waiting for ${thing}${since}.${told}`;
  }
  if (!thing) return `${n} things are in the way.`;
  return `${n} things are in the way. ${itsDay.saidOn ? `The oldest is ${thing}, which was said on ${itsDay.saidOn}` : `The one waiting longest is ${thing}${day ? `, since ${day}` : ''}`}.`;
}

/**
 * THE BLOCKERS TILE IS THE TOP LINE, COUNTED ONCE (fix plan 15, U2b). S3-12's tile said "Blockers: 3" (the hard waits of the open round, by
 * the tile's own count) while the page said "5 things are in the way" (the Blockers list, read from the wait table as this reader may read
 * it). The tile gives the list's count and the top line's whole sentence. A tile that counts no wait (worries, "None") over an empty list is
 * left as it is.
 */
export function theBlockersTileIsTheTopLine<T extends { label?: string; value?: unknown; sub?: unknown; tone?: unknown }>(
  tiles: T[] | null | undefined, blockers: readonly { state?: string | null }[], says: string,
): T[] | null | undefined {
  if (!Array.isArray(tiles)) return tiles;
  const countsWaits = (v: unknown) => /^\d+( waiting)?$/.test(String(v ?? ''));
  return tiles.map((t) => (t?.label !== 'Blockers' || (!blockers.length && !countsWaits(t.value)) ? t : {
    ...t,
    value: blockers.length ? String(blockers.length) : 'None',
    sub: '',
    says,
    tone: blockers.some((b) => b?.state === 'blocking') ? 'bad' : blockers.length ? 'warn' : 'good',
  }));
}
