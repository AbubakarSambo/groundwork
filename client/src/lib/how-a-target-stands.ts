/**
 * HOW A TARGET STANDS, ONE SENTENCE FOR EVERY VIEW (20-day run, day 02, D-247W).
 *
 * A limit not to go over ("Keep each under 2,000 dollars a week") reads "At most 2,000. 0 so far.", in the set-up's own word for a limit
 * (aTargetSaid), never as progress. Only the pictured board said it; the whole board read "0 of 2,000." and the team rows "Thabo Ndlovu
 * has none of their 2,000 yet.". Every view that says where a target stands reads this one rule.
 */
import { whenItWas } from './a-date-reads-the-same-everywhere'

export interface ATargetToSay {
  count?: number | null
  /** No number: a target with only a date, or none set yet. */
  target: number | null | undefined
  /** The date to meet, for a target with a date (D-336W). */
  dueOn?: string | Date | null
  direction?: string | null
  journey?: { direction?: string | null } | null
  /** What people have reported against it, where the view serves it: none, and a count of 0 is nothing reported, not a 0 (D-322W). */
  said?: unknown[] | null
  /** The board's own flag for the same thing: false is nothing reported (D-322W). */
  reported?: boolean | null
  /** What people said is still being read against it: no count is said until it is (R7-03). */
  beingRead?: boolean | null
  /** The target's unit as the lead gave it ("hours", "%", "KES"), said beside every number (D-372W). */
  unit?: string | null
}

/* The direction the lead set is the answer; only where nobody set one is the way the number should go read (decision 69). Hamid's aim of 25
   was read as "Hamid Qureshi's limit" because a number that should go down was taken for a limit (D-322W). */
export const isALimit = (o: { direction?: string | null; journey?: { direction?: string | null } | null } | null | undefined): boolean =>
  !!o && (o.direction ? o.direction === 'LIMIT' : o.journey?.direction === 'down')

/** A number with its unit, as support.jpg writes it: "91%", "9.5h", "KES 7,000", "3 hours". Without one, the number alone. */
export function withItsUnit(n: number, unit: string | null | undefined): string {
  const v = Number(n).toLocaleString('en-GB')
  const u = String(unit ?? '').trim()
  if (!u) return v
  if (/^[A-Z]{3}\b/.test(u)) return `${u.slice(0, 3)} ${v}${u.slice(3)}`
  return /^[%a-z]{1,3}$/.test(u) ? `${v}${u}` : `${v} ${u}`
}

/**
 * "At most 2,000. 1,800 so far." for a limit; "3 of 8." for an aim. With nothing reported yet, it says so, never "0 of 30" or "0 so far"
 * (D-322W): "At most 30. Nothing has been reported yet." and "The aim is 8. Nothing has been reported yet.". `say` writes a number, with
 * its unit where the view has one; by default the target's own unit, so every view says "At most 3 hours. 5 hours so far." (D-372W).
 */
export function howATargetStands(o: ATargetToSay, say: (n: number) => string = (n) => withItsUnit(n, o.unit)): string {
  /* A target with only a date reads its date, never "no number" with the date nowhere (D-336W). */
  if (o.target == null) {
    /* A count on record is said, the same figure the weekly report says ("It is at 1"), never "no number" beside it (fix plan 17, W5: D-02-R17-05). */
    const at = Number(o.count ?? 0) > 0 ? `It is at ${say(Number(o.count))}.` : null
    const due = o.dueOn ? `Due on ${whenItWas(String(o.dueOn).slice(0, 10) + 'T12:00:00Z', 'weekdayAndDay', 'UTC')}.` : null
    return [at, due].filter(Boolean).join(' ') || 'No number has been set.'
  }
  const nothingReported = !Number(o.count ?? 0) && (o.reported === false || (Array.isArray(o.said) && o.said.length === 0))
  const limit = isALimit(o)
  if (o.beingRead && !Number(o.count ?? 0)) return `${isALimit(o) ? `At most ${say(o.target)}` : `The aim is ${say(o.target)}`}. What people said about it is still being read.`
  if (nothingReported) return `${limit ? `At most ${say(o.target)}` : `The aim is ${say(o.target)}`}. Nothing has been reported yet.`
  const count = say(Number(o.count ?? 0))
  return limit ? `${count} so far. The limit is ${say(o.target)}.` : /%$/.test(count) ? `${count} now. The target is ${say(o.target)}.` : `${count} of ${say(o.target)}.`
}
