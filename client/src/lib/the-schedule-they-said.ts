/**
 * THE END THE LEAD SAID, READ FROM HER OWN WORDS (setup page, piece 3a).
 *
 * Walked on 13 October: a lead typed "Daily, weekdays only, until 30 December" and the summary showed an end in January. This takes
 * an end said with "until", "till", "to", "ends" or "ending" followed by a day and a month, and "until I end it". A date that has
 * already passed this year is taken as next year's. Two different end dates is not one answer, so nothing is taken.
 *
 * THE DAYS ARE NOT READ HERE (recording 24, F5), nor the rhythm (D-039). A pattern here read "weekdays only" and a default beside it
 * made a daily check-in Monday to Friday, while the setup reading on the server, which the save uses, read the days its own way: the
 * panel said "Every week" for a check-in saved as every weekday. The days are the setup reading's (res.extracted.workingDays) alone.
 */
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
const MONTH = `(${MONTHS.join('|')}|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)`

export interface TheScheduleTheySaid {
  /** The last day, as YYYY-MM-DD; absent when they named none. */
  endsOn?: string
  /** True when they said it runs until they end it themselves. */
  runsUntilEnded?: boolean
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

function monthIndex(word: string): number {
  const w = word.toLowerCase()
  return MONTHS.findIndex((m) => m.startsWith(w.slice(0, 3)))
}

export function theScheduleTheySaid(texts: (string | null | undefined)[], today: Date = new Date()): TheScheduleTheySaid {
  const out: TheScheduleTheySaid = {}
  const ends = new Set<string>()
  for (const raw of texts) {
    const t = (raw ?? '').toLowerCase().replace(/[’']/g, "'")
    if (/\buntil i (?:end|stop|close) it\b|\bwhen i end it\b|\bno end\b|\bno fixed end\b|\bopen[- ]ended\b/.test(t)) {
      out.runsUntilEnded = true
    }
    /* THE RHYTHM IS NOT READ HERE (20-day run, D-039). A pattern here read "the delivery every two weeks is part of the agreement,
       not how often we check in" as every two weeks and overwrote "one time only", which the setup reading on the server had
       understood. How often is the server's reading alone (res.extracted.cadence); this page shows what it heard. */
    const re = new RegExp(`\\b(?:until|till|til|to|ends?|ending|end on|finish(?:es|ing)? on|through)\\s+(?:the\\s+)?(?:(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}|${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?)(?:,?\\s+(\\d{4}))?\\b`, 'g')
    for (const m of t.matchAll(re)) {
      const day = Number(m[1] ?? m[4])
      const month = monthIndex(m[2] ?? m[3])
      if (!day || month < 0) continue
      let year = m[5] ? Number(m[5]) : today.getFullYear()
      let d = new Date(year, month, day)
      if (d.getMonth() !== month) continue
      const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate())
      if (!m[5] && d < startOfToday) { year += 1; d = new Date(year, month, day) }
      ends.add(iso(d))
    }
    /* "Until the end of the year", "to the end of December", "until month end" (local test, 15 October): Muchemi's
       "every working day until the end of the year" ended on 26 December because no end was read at all. */
    const yearEnd = /\b(?:until|till|til|to|through|by|ends?|ending)\s+(?:the\s+)?(?:end of (?:the |this )?year|year[- ]end)\b/.test(t)
    const monthEnd = t.match(new RegExp(`\\b(?:until|till|til|to|through|by|ends?|ending)\\s+(?:the\\s+)?end of ${MONTH}\\b`))
    if (yearEnd) ends.add(iso(new Date(today.getFullYear(), 11, 31)))
    if (monthEnd) {
      const month = monthIndex(monthEnd[1])
      let d = new Date(today.getFullYear(), month + 1, 0)
      if (d < new Date(today.getFullYear(), today.getMonth(), today.getDate())) d = new Date(today.getFullYear() + 1, month + 1, 0)
      if (month >= 0) ends.add(iso(d))
    }
  }
  if (ends.size === 1) out.endsOn = [...ends][0]
  if (out.endsOn) delete out.runsUntilEnded
  return out
}
