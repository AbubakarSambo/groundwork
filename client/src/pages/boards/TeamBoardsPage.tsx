import { WhatItNeeds } from '@/components/gw/ui/CheckInsTable'
import { Skeleton } from '@/components/gw/ui/Skeleton'
import { Navigate, useSearchParams } from 'react-router-dom'
import { Button, CheckInRow, CheckInsTable, Empty, Page, PageTitle, Tag } from '@/components/gw/ui'
import { useAuthStore } from '@/stores/auth'
import { howARowReads } from '@/pages/grounds/how-a-row-reads'
import { useQuery } from '@tanstack/react-query'
import { groundsApi } from '@/api/grounds'
import { whenItWas } from '@/lib/a-date-reads-the-same-everywhere'

/**
 * EVERY BOARD THE VIEWER MAY READ, IN ONE LIST (23 December). It was tabs over one board until boards had tabs of their own.
 *
 * A board lived inside one check-in and nowhere else: to see how three teams were doing you opened
 * three check-ins and clicked Board in each. Asked for directly - "where do I go to see the archive
 * and all team boards" - and the honest answer was that there was no such place.
 *
 * TABS AND NOT CARDS. A summary card is a fourth thing to keep true about a week that the board
 * below it already says, and a manager comparing two teams wants the same board twice, not two
 * paragraphs about two boards. So the tab picks the check-in and the board itself draws, whole,
 * from the component the check-in's own Board page draws. There is one board in this product.
 *
 * WHO SEES WHAT IS NOT DECIDED HERE. `grounds.list` applies who-may-read-this-check-in - an admin
 * gets the organisation's, a lead their department's, everybody else what they take part in - so
 * this page shows whatever that returns and never widens it.
 */
export function TeamBoardsPage() {
  const [params] = useSearchParams()
  const me = useAuthStore(s => s.user?.id)
  const chosen = params.get('ground') ?? ''
  const { data, isLoading } = useQuery({ queryKey: ['grounds'], queryFn: () => groundsApi.list() })

  const all: any[] = ((data as any)?.grounds ?? data ?? []) as any[]
  /* A board exists once a round has produced one. The rest have nothing to open and are not tabs. */
  const boards = all.filter(g => g.hasBoard)
  /* Running first, because that is what somebody came for; finished keep their place at the end. */
  const tabs = [...boards.filter(g => !g.closedAt), ...boards.filter(g => !!g.closedAt)]

  /*
    TWO TABS READING THE SAME WORDS ARE ONE TAB AS FAR AS ANYBODY CAN TELL.

    Seen on real data: five names across ten check-ins, so half the strip was pairs a person had to
    click to tell apart. Nothing is renamed - the name is theirs.

    THE DATE WAS MY FIRST ANSWER AND IT WAS WRONG. All ten started the same day, so every tab grew
    "· from 31 Aug" and none of them became distinguishable. Checked against the payload: those two
    check-ins match on the name, the people, the rounds and the dates. Nothing separates them
    because nothing about them differs except which one it is.

    So: the date where the date actually differs, and a plain count where it does not. "1 of 2" is
    not informative, and it is true - they are two check-ins with one name - which beats a date that
    looks like an answer and is the same on both.
  */
  const qualifierFor = (() => {
    const byLabel = new Map<string, any[]>()
    for (const g of tabs) byLabel.set(g.label, [...(byLabel.get(g.label) ?? []), g])
    const out = new Map<string, string>()
    for (const [, group] of byLabel) {
      if (group.length < 2) continue
      const dates = group.map(g => (g.startsAt ?? g.createdAt) ?? null)
      const datesSeparate = new Set(dates.map(d => (d ? whenItWas(d, 'dayAndMonth') : ''))).size === group.length
      group.forEach((g, i) => {
        out.set(g.id, datesSeparate
          ? `from ${whenItWas(dates[i]!, 'dayAndMonth')}`
          : `${i + 1} of ${group.length}`)
      })
    }
    return out
  })()


  if (isLoading) {
    return <div style={WRAP}><Skeleton what="Getting your boards" shape="lines" count={2} /></div>
  }

  if (tabs.length === 0) {
    return (
      <Page>
        <PageTitle title="Team boards" />
        <Empty title="No boards yet" action={<Button kind="secondary" to="/grounds">See your check-ins</Button>}>A board appears once everybody on a check-in has answered.</Empty>
      </Page>
    )
  }

  /* A LIST OF BOARDS, EACH ON ITS OWN PAGE. A board has tabs of its own now, so a second strip of tabs over it was a page inside a page. A link sent to
     somebody ("/boards?ground=…") opens that board. */
  if (chosen && tabs.some(g => g.id === chosen)) return <Navigate to={`/grounds/${chosen}/board`} replace />
  return (
    <Page>
      <PageTitle title="Team boards" />
      <CheckInsTable label="Team boards">
        {tabs.map(g => {
          const reads = howARowReads(g, me, new Date())
          return <CheckInRow key={g.id} to={`/grounds/${g.id}/board`} name={[g.label, qualifierFor.get(g.id)].filter(Boolean).join(', ')} about={reads.about} forWhat={null} needs={reads.needs && <WhatItNeeds text={reads.needs.text}><Tag tone={reads.needs.tone}>{reads.needs.text}</Tag></WhatItNeeds>} stands={g.closedAt ? 'Finished' : reads.stands} also={reads.also} />
        })}
      </CheckInsTable>
    </Page>
  )
}

const WRAP = { maxWidth: 1100, margin: '0 auto', padding: '28px 20px 80px' } as const
