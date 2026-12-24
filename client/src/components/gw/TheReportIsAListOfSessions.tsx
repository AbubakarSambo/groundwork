import { TheRing } from '@/components/gw/ui/ThingsToDo'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { whenItWas } from '@/lib/a-date-reads-the-same-everywhere'
import { Tag } from './kit'
import { atTheStart } from '@/lib/a-colleague'

/**
 * EVERY SESSION: THE BOARD, THEN ONE LINE FOR EACH SESSION, NEWEST FIRST (U.9, B4).
 *
 * The words are the prototype's, from docs/prototype/screens/B4-reports-and-sharing/sessions.txt:
 * "Every session", "Below is the board, then one line for each session, newest first. Open a
 * session to see its report.", "The board", "Everything so far", and for each row "Session 37",
 * "Tue, 22 Sept", "6 of 6 checked in" and "Shared" or "Not shared".
 *
 * WHAT IT REPLACED. "Session reports · 12, 11 released", folded under the board, with rows reading
 * "3 of 5 answered · waiting on Omar, Brian" and a pill saying "Released", "Ready to release" or
 * "Forming". Pieces joined with dots, and three words for two states.
 *
 * SHARED IS NOT THE SAME FACT AS CLOSED (screen fault 1, final walk). A round is "closed" once
 * everybody in it has answered (`roundCompletions`); it is "shared" once the lead has actually
 * released that session's report (`report.releasedAt` / `report.releasedSessions`, decision 76).
 * A lead can release a session before everyone has answered, and a closed round is not shared
 * until released - so the tag below reads `shared`, never `closed`. See `isSessionShared` in
 * lib/session-rows.ts.
 *
 * WHO IT IS WAITING FOR STAYS, AS A SENTENCE. The prototype's row has no such line, but the product
 * has had one since Hafsah asked to "see who's checked in, the report is counting". It is kept, and
 * said as a sentence: "Omar has not checked in yet."
 *
 * The list is no longer folded under the board. The prototype shows every row open below it.
 */
export interface SessionRow {
  /** The session number. */
  sessionNumber: number
  /** The check-in id of the reader's OWN session at this number, when they have one. */
  myCheckInId: string | null
  /**
   * How many people have answered this session, and how many the report is waiting for. `null`
   * when this reader's own data cannot say - a restricted roster, on a round still open - rather
   * than a smaller, false count (lib/session-rows.ts).
   */
  answered: number | null
  total: number | null
  /** True once everybody in this round has answered. NOT the same fact as `shared` - a lead can
      release a session before everyone has answered, and a round that finished is not shared
      until the lead releases it. Kept for the counting logic that needs it (session-rows.ts). */
  closed: boolean
  /** True once this session's team picture has actually been released (`report.releasedAt` /
      `report.releasedSessions`) - the fact the "Shared"/"Not shared" tag and "Share it" must use. */
  shared: boolean
  /** Names of the people who have not answered yet, for the line under the row. */
  waitingOn: string[]
  /** When this session really opened (its first completed check-in), for "Wed 23 Sept". Absent
      when nobody has started it yet. */
  opened?: string | null
  /** The day this session is scheduled to open, for a round nobody has started - "opens on 6
      Oct", never shown once `opened` is known. */
  opensOn?: string | null
}

export const EVERY_SESSION = {
  heading: 'Every check-in',
  board: 'The board',
  boardSub: 'Everything so far',
  shared: 'Shared',
  notShared: 'Not shared',
  nothingYet: 'No check-in has finished yet. Each one gets its own report here as it completes.',
} as const

/** "Wed, 23 Sept", as the prototype's rows read. */
export function sessionDay(d: string | Date): string {
  return whenItWas(d, 'shortWeekdayAndDay').replace(/^(\S+) /, '$1, ')
}

/** `null` when this reader has no count to give, truthfully - see `SessionRow.answered`. */
export function checkedIn(answered: number | null, total: number | null): string | null {
  if (answered == null || total == null) return null
  return `${answered} of ${total} checked in`
}

/** "Omar has not checked in yet." Names, never a count alone, because the lead needs to know who. */
export function stillToCheckIn(given: string[]): string {
  if (given.length === 0) return ''
  /* "a colleague" starts the sentence here, so it takes the capital (request 36). */
  const names = given.map((n, i) => (i === 0 ? (n === 'you' ? 'You' : atTheStart(n)) : n))
  if (names.length === 1) return names[0] === 'You' ? 'You have not checked in yet.' : `${names[0]} has not checked in yet.`
  if (names.length === 2) return `${names[0]} and ${names[1]} have not checked in yet.`
  if (names.length === 3) return `${names[0]}, ${names[1]} and ${names[2]} have not checked in yet.`
  const more = names.length - 2
  return `${names[0]}, ${names[1]} and ${more} others have not checked in yet.`
}

export function TheReportIsAListOfSessions({
  rows,
  boardRenders,
  onOpenBoard,
  onOpenSession,
  onOpenWeek,
}: {
  rows: SessionRow[]
  boardRenders: boolean
  onOpenBoard: () => void
  /** Opening a session with no check-in of your own on it - the lead's view of a round. */
  onOpenSession: (sessionNumber: number) => void
  /**
   * THE WEEKLY REPORT (B4, "This week"; docs/prototype/screens/B5-the-board/board-as-lead.txt's
   * own "This week" report row). Optional because a check-in that does not run often enough to
   * have one still lists its sessions - the weekly report page itself says so when there is
   * nothing to show for a given week, so this entry point is safe to always offer once a caller
   * passes it.
   */
  onOpenWeek?: () => void
}) {
  const navigate = useNavigate()

  return (
    <section aria-labelledby="every-session" className="ds-section">
      <h2 id="every-session" className="ds-text-section">{EVERY_SESSION.heading}</h2>
      {(boardRenders || onOpenWeek) && (
        <div className="nl-ors">
          {boardRenders && (<AWayIn name={EVERY_SESSION.board} sub={EVERY_SESSION.boardSub} onClick={onOpenBoard} />)}
          {onOpenWeek && <AWayIn name="This week" sub="What keeps happening, check-in after check-in" onClick={onOpenWeek} />}
        </div>
      )}
      <div className="nl-ors nl-sessions">
        {rows.length === 0 ? <p className="nl-nothing">{EVERY_SESSION.nothingYet}</p> : rows.map((r) => {
          const when = r.opened ? sessionDay(r.opened) : r.opensOn ? `opens on ${sessionDay(r.opensOn)}` : null, count = checkedIn(r.answered, r.total)
          return (
            <AWayIn key={r.sessionNumber} ring={r.answered != null && r.total ? [r.answered, r.total] : undefined} name={`Check-in ${r.sessionNumber}`} onClick={() => (r.myCheckInId ? navigate(`/checkin/${r.myCheckInId}/report`) : onOpenSession(r.sessionNumber))}
              sub={<>{when && <span>{when}</span>}{when && count && <span>. </span>}{count && <span>{count}</span>}{(when || count) && '.'}{!r.closed && r.waitingOn.length > 0 && <span className="nl-block">{stillToCheckIn(r.waitingOn)}</span>}</>}
              side={<Tag tone={r.shared ? 'proven' : 'attention'}>{r.shared ? EVERY_SESSION.shared : EVERY_SESSION.notShared}</Tag>} />
          )
        })}
      </div>
    </section>
  )
}

/** One row that opens a page. */
function AWayIn({ ring, name, sub, side, onClick }: { /** How many of how many have checked in, as a ring. */ ring?: [number, number]; name: string; sub?: ReactNode; side?: ReactNode; onClick: () => void }) {
  return (
    <div className="nl-or">
      <button type="button" className="nl-or-head" onClick={onClick}>
        {ring && <TheRing n={ring[0]} of={ring[1]} />}
        <span className="nl-or-main"><b>{name}</b>{sub && <span>{sub}</span>}</span>
        {side && <span className="nl-or-side">{side}</span>}
        <svg className="nl-chev" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 6l6 6-6 6" /></svg>
      </button>
    </div>
  )
}
