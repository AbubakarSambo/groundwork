import type { Need } from '@/api/today'

/**
 * HOW A LONG "WHAT NEEDS YOU" IS LAID OUT. The server's list is kept whole and in its own order; nothing is dropped, joined or
 * ranked again. A short list (LONG or fewer) is drawn as it comes. A longer one shows its first three, and puts rows that ask for
 * the same press under one line with a count. Groups are read from the action the server already puts on each row. An action this
 * page does not know stays in the main list.
 */
export const LONG = 6
export const FIRST = 3

export interface Laid { rows: Need[]; start: Need | null; startFirst: boolean; starts: Need[]; endings: Need[]; notStarted: Need[] }

export function arrangeWhatNeedsYou(needs: Need[]): Laid {
  if (needs.length <= LONG) return { rows: needs, start: null, startFirst: false, starts: [], endings: [], notStarted: [] }
  const asks = (label: string) => needs.filter(n => n.action.label === label && !n.missedReason)
  const group = (l: Need[]) => (l.length > 1 ? l : [])
  const all = asks('Start it')
  const endings = group(asks('Decide'))
  const notStarted = group(asks('See who has started'))
  const placed = new Set([...all, ...endings, ...notStarted])
  return { rows: needs.filter(n => !placed.has(n)), start: all[0] ?? null, startFirst: !!all[0] && all[0] === needs[0], starts: all.slice(1), endings, notStarted }
}

/** Inside a group the heading already says what is asked, so the row says only which check-in. */
export const theNameIn = (title: string) =>
  /^Your (?:first|own) check-in for (.+)$/.exec(title)?.[1] ?? /^Decide how (.+) ends$/.exec(title)?.[1] ?? title

/** The detail every row in a group shares, said once on the group's line. */
export const theSameDetail = (l: Need[]) => (l.every(n => n.detail === l[0]?.detail) ? l[0]?.detail ?? null : null)
