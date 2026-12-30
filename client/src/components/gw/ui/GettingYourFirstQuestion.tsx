import { Note } from './NoteEmpty'
import { Button } from './Button'
import { SubHeading } from './SubHeading'
import { WritingDots } from './GroundworkIsWriting'
import { GETTING_YOUR_FIRST_QUESTION_READY, useAfterAWhile } from '@/lib/opening-is-slow'

/** Said once the wait has gone on longer than a real open usually takes; never how long. */
export const TAKING_LONGER_THAN_USUAL = 'This is taking longer than usual.'

/**
 * THE ONE WAIT FOR A FIRST QUESTION, ON THE CHECK-IN TAB OF EITHER PAGE (screenshot audit, group A).
 *
 * Kevin Mutua's "App release" tab showed only a back link and "Getting your first question." with
 * nothing moving, no name and no way out. Both pages now draw this: the check-in's name when the
 * page has no header of its own, the waiting line with the quiet dots, one true line once it has
 * been a while, and, when the open failed or timed out (useOpenSession), the reason with "Try again".
 */
export function GettingYourFirstQuestion({ title, failed, error, onRetry }: {
  /** The check-in's name, for a page that shows no header while it waits. */
  title?: string
  failed: boolean
  error: string | null
  onRetry: () => void
}) {
  const slow = useAfterAWhile(!failed, 45_000)
  return (
    <>
      {title && <SubHeading>{title}</SubHeading>}
      {failed ? (
        <Note>
          {error}{' '}
          <Button kind="quiet" size="small" onClick={onRetry}>Try again</Button>
        </Note>
      ) : (
        <Note role="status">
          <span className="gwui-writing">{GETTING_YOUR_FIRST_QUESTION_READY}<WritingDots /></span>
          {slow && <>{' '}{TAKING_LONGER_THAN_USUAL}</>}
        </Note>
      )}
    </>
  )
}
