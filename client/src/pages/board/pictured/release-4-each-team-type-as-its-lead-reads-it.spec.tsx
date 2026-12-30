import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ThePicturedBoard } from './ThePicturedBoard'
import { TheBoardFrame } from '../TheBoardFrame'
import { RELEASE_4_ORDERS, theRelease4Order } from '../release-4-orders'
import operations from '../../preview/__fixtures__/release-4-operations.json'
import engineering from '../../preview/__fixtures__/release-4-engineering.json'
import salesOrg from '../../preview/__fixtures__/release-4-sales-org.json'
import subscriptions from '../../preview/__fixtures__/release-4-subscriptions.json'
import leadership from '../../preview/__fixtures__/release-4-leadership.json'
import supportDesk from '../../preview/__fixtures__/release-4-support-desk.json'
import { aSpecsToday, todaysShareOfABoard } from '@/test/todays-share-of-a-board'
/* The board draws Today's share for its check-in (R7-4): what the server puts on Today for the board this spec serves. */
vi.mock('@/lib/the-leads-share-of-today', async () => (await import('@/test/todays-share-of-a-board')).theLeadsShareForASpec)

/**
 * RELEASE 4, EACH TEAM TYPE AS ITS LEAD READS IT, from its hand-written test organisation: the sections in the kit picture's order
 * (ops.jpg, eng.jpg, salesorg.jpg, mvq4.jpg), what needs you in whole sentences with no colon, and the fold where the type has one.
 */
function draw(b: any) {
  aSpecsToday.share = todaysShareOfABoard(b, b.groundId)
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        {/* Drawn in the board's own frame, as the page draws it: the frame is what says each heading in everyday words. */}
        <TheBoardFrame title="The board" tabs={[{ key: 'board', label: 'Board' }]}><ThePicturedBoard runsIt order={RELEASE_4_ORDERS[b.kindOfWork]} b={b} groundId={b.groundId}
          sessionRows={[]} renderActions={() => null} overTime={null} recommendations={[]} onAnswerRecommendation={() => undefined}
          recommendationBusy={false} onRecordTheDecision={() => undefined} navigate={() => undefined} /></TheBoardFrame>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}
const heads = () => screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent ?? '')
const inOrder = (want: string[]) => expect(heads().filter((h) => want.includes(h))).toEqual(want)

describe('Release 4: each team type, as its lead reads it', () => {
  it('operations, as ops.jpg, with incidents by site and type', () => {
    const { container } = draw(operations)
    /* The team today before every incident, on the first screen, as on Grace's board (boards audit R4-1, 30 October). */
    inOrder(['Targets', 'Do these first', 'Your team', 'Incidents', 'Incidents by site and type, last 8 weeks', 'By site', 'Who checked in', 'What’s stuck', 'What keeps coming up'])
    expect(container.querySelectorAll('.pb-heat tbody tr').length).toBe(4)
    expect(container.querySelector('.pb-heat-3')?.textContent).toBe('3')
  })

  /* D-244W: the Reports section ends with "Every check-in", and the order drew it a second time after it. */
  it('draws "Every check-in" once, as the Reports section\'s own last line', () => {
    for (const order of Object.values(RELEASE_4_ORDERS)) if (order.includes('reports')) expect(order).not.toContain('everySession')
  })

  it('engineering, as eng.jpg, with what was reported against the evidence', () => {
    draw(engineering)
    inOrder(['Targets', 'Do these first', 'Your team', 'Tasks', 'How far the work has got', 'By area of work', 'Who checked in', 'What’s stuck'])
  })

  it('a sales organisation, as salesorg.jpg, by team', () => {
    draw(salesOrg)
    expect(heads()).toContain('Sales')
    expect(heads()).toContain('By team')
    /* The team today comes first, then every sale (boards audit R4-1, 30 October; this pinned the team after the sales, folded). */
    expect(heads().indexOf('Your team')).toBeLessThan(heads().indexOf('Sales'))
  })

  it('MarketView Q4, as mvq4.jpg: one screen, nothing folded', () => {
    const { container } = draw(subscriptions)
    inOrder(['Do these first', 'What the systems show', 'Where what people said and the systems differ', 'What should you do next?'])
    expect(container.querySelector('.pb-folded')).toBeNull()
  })

  it('writes each target with its unit, as the pictures do', () => {
    let r = draw(supportDesk)
    expect(screen.getByText('91% now. The target is 90%.')).toBeTruthy()
    expect(screen.getByText('4.1% so far. The limit is 3%.')).toBeTruthy()
    r.unmount()
    r = draw(operations)
    expect(screen.getByText('9.5h so far. The limit is 6h.')).toBeTruthy()
    r.unmount()
    draw(salesOrg)
    expect(screen.getByText('KES 7 million of KES 8 million.')).toBeTruthy()
  })

  it('leadership, as a member of the leadership team reads it (leadership-board.jpg)', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    qc.setQueryData(['company'], (leadership as any)._company)
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <ThePicturedBoard runsIt order={theRelease4Order('leadership', false)!} b={leadership as any} groundId="baridi-leadership" leadFirstName="Amani"
            sessionRows={[]} renderActions={() => null} overTime={null} recommendations={[]} onAnswerRecommendation={() => undefined}
            recommendationBusy={false} onRecordTheDecision={() => undefined} navigate={() => undefined} />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    expect(screen.queryByText(/You’re a participant here/)).toBeNull()
    inOrder(['The priorities this quarter', 'Your part'])
    expect(screen.getByText('Bring the pipeline numbers')).toBeTruthy()
    expect(screen.getByText('At risk')).toBeTruthy()
  })

  it('says what needs the lead in whole sentences, never joined with a colon', () => {
    for (const b of [operations, engineering, salesOrg, subscriptions]) {
      const r = draw(b)
      const needs = screen.getAllByRole('heading', { level: 2 }).find((h) => /^Do these first$/.test(h.textContent ?? ''))!.closest('section')!
      expect(needs.textContent).not.toMatch(/[A-Za-z]: [a-z]/)
      r.unmount()
    }
  })
})
