import { aFirstName } from '@/lib/a-first-name'
import { useContext } from 'react'
import { GoToTab } from '@/components/gw/ui/go-to-tab'
import { daysBetween } from './in-plain-words'

type Any = any
const first = (n: string | null | undefined) => aFirstName(n)
const list = (n: string[]) => (n.length < 2 ? n[0] ?? '' : `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`)
const low = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)

/**
 * WHAT WHOEVER RUNS IT WANTS TO KNOW FIRST, under the goal: who has not checked in, what is stuck and for how long, and which deals have gone
 * quiet. Each names the person or the thing, and opens the tab that has the rest. Nothing is said where the board does not know it, or where
 * there is nothing wrong.
 */
export function FirstLook({ b, today, quietDeals = 0 }: { b: Any; today: string; quietDeals?: number }) {
  const go = useContext(GoToTab)
  const team = ((b.eachPersonToday ?? []) as Any[]).filter((r) => r.participantId !== b.myParticipantId)
  /* On a day nobody was due the server sends the day each was last in, and nobody is late. */
  const member = b.canEditFrame === false
  const nobodyDue = team.length > 0 && !team.some((r) => r.checkedInToday) && team.some((r) => r.lastIn)
  const out = nobodyDue || member ? [] : team.filter((r) => r.checkedInToday === false).map((r) => first(r.who)).filter(Boolean)
  const stuck = ((b.blockers ?? []) as Any[]).filter((x) => x.state !== 'cleared' && (!member || [x.fromParticipantId, x.onParticipantId].includes(b.myParticipantId)))
  const days = (x: Any) => (x.raised?.firstRaisedAt ? daysBetween(String(x.raised.firstRaisedAt), today) : 0)
  /* The one that waits on the reader comes first, then the oldest. */
  const worst = [...stuck].sort((a, c) => Number(c.onParticipantId === b.myParticipantId) - Number(a.onParticipantId === b.myParticipantId) || days(c) - days(a))[0]
  const who = !worst ? '' : worst.fromParticipantId && worst.fromParticipantId === b.myParticipantId ? 'You' : first(worst.who)
  const lines: { key: string; tab: string; says: string }[] = []
  /* Somebody on the team is told their own next job, not who else is late. */
  const next = member ? ((b.workRecords ?? []) as Any[]).flatMap((w) => w.rows ?? []).filter((r) => r.name && r.ownerParticipantId === b.myParticipantId && r.group !== 'won' && !/^(done|paid|won|closed)$/i.test(r.stage ?? '') && (r.nextStep ?? r.next)).sort((a, c) => String(a.due ?? '9').localeCompare(String(c.due ?? '9')))[0] : null
  if (next) lines.push({ key: 'next', tab: 'work', says: `Do next: ${next.name}. ${next.nextStep ?? next.next}` })
  if (worst) {
    const what = String(worst.name ?? worst.says ?? '').replace(/[.]+$/, '')
    const n = days(worst)
    lines.push({ key: 'stuck', tab: 'problems', says: `${who && worst.name ? `${who === 'You' ? 'You’re' : `${who} is`} stuck on ${low(what)}` : what}${worst.onParticipantId && worst.onParticipantId === b.myParticipantId ? ', waiting on you' : ''}${n > 1 ? ` for ${n} days` : ''}.${stuck.length > 1 ? ` ${stuck.length - 1} more stuck.` : ''}` })
  }
  if (out.length) lines.push({ key: 'team', tab: 'people', says: out.length > 3 ? `${out.length} people haven’t checked in today.` : `${list(out)} ${out.length === 1 ? 'hasn’t' : 'haven’t'} checked in today.` })
  if (quietDeals > 0) lines.push({ key: 'quiet', tab: 'work', says: `${quietDeals === 1 ? 'One deal has' : `${quietDeals} deals have`} gone quiet.` })
  if (!lines.length) return null
  return (
    <div className="nl-look" role="list" aria-label="What to know first">
      {lines.map((l) => (
        <div role="listitem" key={l.key}>
          <button type="button" onClick={() => go?.(l.tab)}><i className={`nl-look-${l.key}`} aria-hidden /><span>{l.says}</span>
            <svg className="nl-chev" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 6l6 6-6 6" /></svg></button>
        </div>
      ))}
    </div>
  )
}
