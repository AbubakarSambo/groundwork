import { aFirstName } from '@/lib/a-first-name'
import { FirstLook } from './FirstLook'
import { daysLeft, saidPlainly } from './in-plain-words'

type Any = any
const firstName = (n: string | null | undefined) => aFirstName(n)
const list = (n: string[]) => (n.length < 2 ? n[0] ?? '' : `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`)

/**
 * HOW IT'S GOING, on a board with no number to count towards (Hafsah, 24 December: "2 incidents on record so far" told nobody anything about
 * the project). Four plain facts from what the board already holds: what needs the reader, who has checked in, what people raised, and how
 * long is left. Then the one thing that is missing, a target. A fact that is not known is left out.
 */
export function HowItsGoing({ b, today, needsYou, raised }: { b: Any; today: string; needsYou?: number; raised?: string | null }) {
  const at = b.howItIsGoing?.glance?.progress ?? null
  const nameOf = new Map<string, string>((b.participants ?? []).map((p: Any) => [p.id, p.id === b.myParticipantId ? 'you' : p.name ? firstName(p.name) : '']))
  const waiting = ((at?.waitingOn ?? []) as string[]).map((id) => nameOf.get(id)).filter(Boolean) as string[]
  const left = daysLeft(today, b.phaseSpine?.endsAt)
  const lines = [
    at?.ofPeople > 1 && at.answeredThisRound != null
      ? at.answeredThisRound === 0 ? 'Nobody has checked in yet this time.' : at.answeredThisRound >= at.ofPeople ? 'Everybody has checked in.'
        : `${at.answeredThisRound} of ${at.ofPeople} people have checked in.${waiting.length && waiting.length <= 3 && waiting.length === (at.waitingOn ?? []).length ? ` Still waiting for ${list(waiting)}.` : ''}`
      : null,
    raised ?? null,
  ].filter(Boolean) as string[]
  const first = needsYou == null ? null : needsYou === 0 ? 'Nothing needs you right now' : needsYou === 1 ? 'One thing needs you' : `${needsYou} things need you`
  const noTarget = b.objectivesPrompt ? saidPlainly(b.objectivesPrompt).replace(/^There’s no target yet\./, 'There’s no target yet, so I can’t say if this is on track.') : null
  if (!first && !lines.length && !noTarget) return null
  return (
    <section className="nl-goal" aria-label="How it’s going">
      <h2>How it’s going</h2>
      {(first || left) && <p className="nl-goal-n"><span className="nl-going-first">{first}</span>{left && <span className="nl-left">{left}</span>}</p>}
      {lines.map((l) => <p key={l} className="nl-goal-says">{l}</p>)}
      <FirstLook b={{ ...b, eachPersonToday: [] }} today={today} />
      {noTarget && <p className="nl-goal-note">{noTarget}</p>}
    </section>
  )
}
