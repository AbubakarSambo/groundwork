import { Button } from '@/components/gw/ui'
import { CheckInHeader } from '@/components/gw/ui/CheckInHeader'
import { theScheduleInWords } from '@/pages/board/pictured/ThePicturedSalesBoard'
import { plannedSessionsFor } from '@/lib/sessionCount'
import { timesAWeek } from '@/lib/cadence'
import { useAuthStore } from '@/stores/auth'
import { checkInHeaderTabs, theButtonToTheirCheckIn } from '@/pages/grounds/ground-tabs'

type Any = any

/**
 * THE CHECK-IN'S OWN HEADER ON A REPORT WITH NOTHING IN IT YET (faith90-team-report.jpg, faith90-weekly-report.jpg; screens 57
 * and 58): the title, how many people and the schedule, "Your check-in", and the tabs this person has, as the board draws them.
 */
export function TheCheckInsOwnHeader({ groundId, ground, sessionNumber, label }: { groundId: string; ground: Any; sessionNumber?: number | null; label: string }) {
  const me = useAuthStore((st) => st.user?.id)
  const people = (ground?.participants ?? []).length
  const planned = plannedSessionsFor(ground?.timelineDays, ground?.cadence, ground?.plannedSessions, ground?.cadenceDays)
  const now = sessionNumber ?? null
  return (
    <CheckInHeader
      crumbs={[{ label: 'Check-ins', to: '/grounds' }, { label }]}
      title={label}
      subtitle={[
        people ? `${people} ${people === 1 ? 'person' : 'people'}.` : null,
        theScheduleInWords(ground, null),
        /* A week holds one session only when it meets once a week; twice a week, a session is not a week. */
        planned && now ? `${ground?.cadence === 'WEEKLY' && !timesAWeek(ground?.cadence, ground?.cadenceDays) ? 'Week' : 'Check-in'} ${now} of ${planned}.` : null,
      ].filter(Boolean).join(' ')}
      action={<YourCheckIn groundId={groundId} ground={ground} />}
      active=""
      /* The one list of which tabs this person has (ground-tabs.ts), the same on every page of the check-in (recording 18, F4). */
      tabs={checkInHeaderTabs(groundId, ground, me)}
    />
  )
}

/** The button to the reader's own check-in, worded by its one owner (theButtonToTheirCheckIn); none for somebody who answers none of it. */
export function YourCheckIn({ groundId, ground }: { groundId: string; ground: unknown }) {
  const me = useAuthStore((st) => st.user?.id)
  const says = theButtonToTheirCheckIn(ground, me)
  return says ? <Button kind="primary" to={`/grounds/${groundId}`}>{says}</Button> : null
}
