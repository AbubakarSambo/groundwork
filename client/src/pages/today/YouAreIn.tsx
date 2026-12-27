import { Fragment } from 'react'
import { Link } from 'react-router-dom'
import { Callout } from '@/components/gw/ui'
import { theCheckInsTheyOnlyRun, yourOwnCheckIns } from '@/components/gw/your-organisations'

/**
 * "YOU ARE IN." The line after joining, on Today and on the check-ins list (U.3 review).
 *
 * It said "Open one to start contributing." to everybody, including somebody with no check-in to
 * open. Now it says only what is true: with check-ins, open one; with none, one will appear here when
 * somebody adds you; while the list is not known yet, neither.
 *
 * REBUILT FROM THE SHARED PARTS (group 2): `Callout` with `tone="success"` for the prototype's
 * green line, in place of the page's own `gw-today-in` class.
 */
export function YouAreIn({ checkIns, me, mayStart = false }: {
  /** The check-ins on their list, each with whether it is theirs to run (the list's `viewerIsInitiator`) and its people; null while not known yet. */
  checkIns: readonly { id?: string; label?: string | null; viewerIsInitiator?: boolean; participants?: readonly { userId: string | null }[] }[] | null
  /** Who is reading, so the check-ins they only read (an admin reads them all) are not taken for theirs. */
  me: string | null | undefined
  /** Whether this person may open check-ins themselves; then the line with none says they can start one (U.5 review). */
  mayStart?: boolean
}) {
  /* Only the check-ins that are theirs say "take part" (yourOwnCheckIns). Somebody who runs every one they are on takes part in none: "Open
     one to take part" was untrue of Hajiya Fatima (recording 15, F1.8), and of Patience, an admin on none (recording 16, F1.5). */
  const own = yourOwnCheckIns(checkIns ?? [], me)
  const onlyRuns = theCheckInsTheyOnlyRun(own)
  /* The check-ins it refers to are named, each a link, so "Open one" and "the others" point at something on the page (recording 17, F1.5
     and F1.8: Patience read "the others" with none named, and Fatima "Open one" with none listed). */
  const all = checkIns ?? []
  const named = (list: typeof all, or = false) => <Named list={list} or={or} />
  const body = checkIns === null
    ? <>You will see your check-ins and reports here.</>
    : own.length > 0
      ? <>You will see your check-ins and reports here. You {onlyRuns ? 'run' : 'are on'} {named(own)}. Open {own.length === 1 ? 'it' : 'one'} {onlyRuns ? 'to see where it stands.' : 'to take part.'}</>
      : all.length > 0
        ? <>You do not run or take part in a check-in yet. You can open {named(all, true)} to see where {all.length === 1 ? 'it stands' : 'they stand'}.{mayStart ? ' You can also start one.' : ''}</>
        : mayStart
          ? <>You have no check-ins yet. Start one, or when someone adds you to one, you will see it here.</>
          : <>You have no check-ins yet. When someone adds you to one, you will see it here.</>
  return (
    <Callout tone="success" role="status">
      <b>You are in.</b> {body}
    </Callout>
  )
}

/** "National Assembly and Federal requests", each a link to its check-in; "or" where the reader may open any of them. */
function Named({ list, or }: { list: readonly { id?: string; label?: string | null }[]; or: boolean }) {
  const shown = list.filter((g) => g.id && g.label)
  if (!shown.length) return <>{list.length === 1 ? 'it' : `${list.length} check-ins`}</>
  return (
    <>
      {shown.map((g, i) => (
        <Fragment key={g.id}>
          {i > 0 ? (i === shown.length - 1 ? (or ? ' or ' : ' and ') : ', ') : ''}
          <Link to={`/grounds/${g.id}`} className="ds-link">{g.label}</Link>
        </Fragment>
      ))}
    </>
  )
}
