import { useQuery } from '@tanstack/react-query'
import { groundsApi } from '@/api/grounds'
import { CheckInRow, CheckInsTable, Section, Tag } from '@/components/gw/ui'
import { WhatItNeeds } from '@/components/gw/ui/CheckInsTable'
import { useAuthStore } from '@/stores/auth'
import { howARowReads, type ListRow } from '@/pages/grounds/how-a-row-reads'
import { theServersNow } from '@/lib/a-date-reads-the-same-everywhere'

/**
 * WHAT YOU LEAD, ON YOUR DESK (recording 21, F3.7A). Fatima runs two check-ins, and her Desk said "No priorities yet." over an empty Goals
 * tab: nothing on it was hers. The prototype's Desk shows what is being worked on and who feeds it; for a lead it now shows the check-ins
 * she runs, from the record, each as the check-in lists draw it (howARowReads), with its board a tap away. A reader who runs none is shown
 * nothing here. Who may read which check-in is the server's (GET /grounds).
 */
export function TheCheckInsYouRun() {
  const me = useAuthStore(s => s.user?.id ?? null)
  const { data } = useQuery({ queryKey: ['grounds'], queryFn: () => groundsApi.list(), enabled: !!me, retry: false, staleTime: 30_000 })
  const all = (((data as any)?.grounds ?? data ?? []) as ListRow[])
  const mine = all.filter(g => !!me && g.initiatorId === me && !(g as any).closedAt)
  if (!mine.length) return null
  const now = theServersNow()
  return (
    <Section heading="The check-ins you run">
      <CheckInsTable label="The check-ins you run">
        {mine.map(g => {
          const reads = howARowReads(g, me, now)
          return <CheckInRow key={g.id} to={`/grounds/${g.id}/board`} name={g.label} about={reads.about} forWhat={null} needs={reads.needs && <WhatItNeeds text={reads.needs.text}><Tag tone={reads.needs.tone}>{reads.needs.text}</Tag></WhatItNeeds>} stands={reads.stands} also={reads.also} />
        })}
      </CheckInsTable>
    </Section>
  )
}
