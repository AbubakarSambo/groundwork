import { inPlainWords } from '@/lib/said-the-way-people-talk'
/**
 * THE BOARD'S WORDS, AS SOMEBODY WOULD SAY THEM. The server's sentences are right and written for a record. These turn the ones people see
 * first into what a colleague would say, from the same facts. A sentence that is not known here is shown as the server wrote it.
 */
const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)
/** The year is dropped where it is this year's or next year's end: nobody says "28 January 2027" of next month. */
const noYear = (s: string) => s.replace(/(\d{1,2} [A-Z][a-z]+) 20\d\d/g, '$1')

/** "Will we reach 120 units sold by 30 October?" reads "120 units sold by 30 October". */
export function theGoalIs(question: string | null | undefined): string | null {
  const q = noYear(String(question ?? '').trim())
  const reach = /^Will we reach (.+?)\?$/.exec(q)
  if (reach) return cap(reach[1])
  const we = /^(?:Do|Will|Can) we (.+?)\?$/.exec(q)
  return we ? cap(we[1]) : q || null
}

export function saidPlainly(text: string | null | undefined): string {
  const s = noYear(String(text ?? '').trim())
  const none = /^Nothing has been counted yet\. (.+?) (?:more )?are needed by (.+?)\.$/.exec(s)
  if (none) return `None yet. ${none[1]} to go by ${none[2]}.`
  if (/^No targets set yet, so there is nothing/.test(s)) return 'There’s no target yet. Add two or three things this team is aiming for.'
  return inPlainWords(s)
}

export const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to.slice(0, 10)}T12:00:00Z`) - Date.parse(`${from.slice(0, 10)}T12:00:00Z`)) / 86_400_000)
export const daysLeft = (today: string, end: string | null | undefined): string | null => {
  if (!end) return null
  const n = daysBetween(today, end)
  return n > 1 ? `${n} days left` : n === 1 ? '1 day left' : n === 0 ? 'Ends today' : null
}
export const howLongAgo = (today: string, on: string): string => {
  const n = daysBetween(on, today)
  return n <= 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`
}

/** The words somebody said, and the day they said them, out of "On Friday 6 November, Juma said, “…”". */
export function whatTheySaid(line: string | null | undefined): { words: string; on: string | null } {
  const m = /^On (?:\w+day )?(\d{1,2} \w+), .+? said, “(.+)”\.?$/s.exec(String(line ?? '').trim())
  return m ? { words: `“${cap(m[2])}”`, on: m[1] } : { words: String(line ?? ''), on: null }
}

/** The headings, as people say them. */
const HEADINGS: [RegExp, string][] = [
  [/^What needs you in this check-in$/, 'Do these first'], [/^What needs you$/, 'Do these first'], [/^The team today$/, 'Your team'], [/^Blockers$/, 'What’s stuck'], [/^Risks$/, 'What could go wrong'],
  [/^Every deal, day by day$/, 'Deals'], [/^Every (\w+), and what shows it$/, ''], [/^Open issues$/, 'Still to sort out'], [/^Where this is heading$/, 'What should you do next?'],
  [/^(?:Reported vs (?:criteria met|evidence), stage by stage|How far the work has got.*)$/, 'How far the work has got'], [/^Where each target stands$/, 'Targets'], [/^Your team, person by person$/, 'Each person, in detail'],
  [/^What changed this week, and what it changed$/, 'What changed this week'], [/^Follow-up given, and whether it helped$/, 'What chasing has worked'], [/^How this team’s work moves$/, 'The steps your work goes through'],
  [/^Asked for, not answered$/, 'Still waiting for an answer'], [/^Decisions needed$/, 'You need to decide'], [/^Volume from the helpdesk, causes from the check-ins$/, 'How many tickets, and why'],
]
export function headingInPlainWords(h: string): string {
  if (h === 'Every problem people raised') return 'Problems people raised'
  const every = /^Every (\w+), and what shows it$/.exec(h)
  if (every) return cap({ item: 'items', county: 'counties', priority: 'priorities' }[every[1]] ?? `${every[1]}s`)
  return HEADINGS.find(([re]) => re.test(h))?.[1] ?? h
}

/**
 * EACH PERSON'S OWN NUMBER AGAINST THEIR OWN TARGET, as served, on every board that draws the team (boards audit S3): "49 sold, 46 with proof
 * of payment. Kevin’s target is 30." A nought nobody gave is not said beside a figure they did: "Blessing said 11 lamps on Monday 4 January,
 * with no proof yet. Blessing’s target is 10 lamps."
 */
export function theirOwnTarget(b: any, participantId: string, first: string): string | null {
  const o = ((b.objectives ?? []) as any[]).find((x) => x.ownerParticipantId === participantId && x.target != null)
  if (!o) return null
  const n = (x: number) => Number(x).toLocaleString('en-GB')
  const done = o.fromTheDeals?.says ?? (o.count ? `${n(o.count)} so far.` : o.saidSoFar || o.count == null ? null : 'None so far.')
  return [done, o.saidSoFar?.says, `${first}’s target is ${o.unit === '%' ? `${n(o.target)}%` : [n(o.target), o.unit].filter(Boolean).join(' ')}.`].filter(Boolean).join(' ')
}
