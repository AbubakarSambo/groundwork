/**
 * A NEW PROJECT, PORTED FROM THE PROTOTYPE'S MARKUP, AS BARAKA (WHO RUNS IT) READS IT (Hafsah, 21 November 2026). The board the local
 * copy served Baraka for "The new stock system, four depots", saved as it came after its kind of work was read again (distribution
 * operations, so its records are incidents). With the design switch on he reads the prototype's new-project board
 * (engineering-release-as-lead.html) in its order and words; with it off, none of it is drawn.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BoardPage } from '../BoardPage'
import { boardApi } from '@/api/board'
import { groundsApi } from '@/api/grounds'
import board from '../__fixtures__/the-new-stock-system-as-baraka.json'
import ground from '../__fixtures__/the-new-stock-system-ground-as-baraka.json'

const who = vi.hoisted(() => ({ me: { id: '', firstName: 'Wairimu', role: 'LEAD' } as { id: string; firstName: string; role: string } }))
vi.mock('@/stores/auth', () => ({ useAuthStore: (sel: any) => sel({ user: who.me }) }))
vi.mock('@/api/board', () => ({ boardApi: { get: vi.fn() } }))
vi.mock('@/api/grounds', () => ({ groundsApi: { get: vi.fn() } }))
vi.mock('@/api/patterns', () => ({ patternsApi: { answer: vi.fn() } }))
vi.mock('@/api/today', () => ({ todayApi: { get: vi.fn().mockResolvedValue({ count: 0, line: null, comingUp: [], needs: [] }) } }))
vi.mock('@/api/check-in-links', () => ({ checkInLinksApi: { get: vi.fn().mockResolvedValue({ waitingOnOtherTeams: [] }) } }))
vi.mock('@/components/gw/HowThisHasMoved', () => ({ HowThisHasMoved: () => null }))
vi.mock('@/components/gw/ResolutionPanel', () => ({ ResolutionPanel: () => null }))
vi.mock('@/components/gw/WhatSuccessLooksLike', () => ({ WhatSuccessLooksLikeFor: () => null }))
vi.mock('@/components/gw/TheOtherBoardsYouAreIn', () => ({ TheOtherBoardsYouAreIn: () => null }))
vi.mock('@/components/gw/Suggestions', () => ({ SuggestionsForTheLead: () => null }))

function renderIt(designPass: boolean) {
  localStorage.clear()
  if (designPass) localStorage.setItem('gw-design-pass', 'on')
  who.me = { id: (ground as any).initiatorId, firstName: 'Baraka', role: 'LEAD' }
  ;(groundsApi.get as any).mockResolvedValue(ground)
  ;(boardApi.get as any).mockResolvedValue(board)
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[`/grounds/${(board as any).groundId}/board`]}>
        <Routes><Route path="/grounds/:id/board" element={<BoardPage />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}


/** The board's headings, as they stand on it. */
const headings = (container: HTMLElement) => [...container.querySelectorAll('.nl-board-body h2, .nl-board-body summary .ds-text-section')].map((h) => h.textContent ?? '')

describe('a new project ported from the prototype, as Baraka reads it', { timeout: 60000 }, () => {
  beforeEach(() => vi.clearAllMocks())

  it('with the switch off, none of the port is drawn', async () => {
    const { container } = renderIt(false)
    await screen.findAllByText(/stock system/, undefined, { timeout: 30000 })
    expect(container.querySelector('.gw-proto')).toBeNull()
    /* What only the board with the switch off has: the port keeps each person's record on their own page. */
    expect(await screen.findByRole('heading', { name: 'Each person, in detail' })).toBeTruthy()
  })

  it('with it on, he reads the prototype\'s parts in its order and words, with this check-in\'s own records', async () => {
    const { container } = renderIt(true)
    await screen.findByText('Do these first', undefined, { timeout: 30000 })
    const text = container.textContent ?? ''
    /* Changed 24 November 2026: rebuilt on the design system. A part with nothing in it is not drawn (rule 10), so "Where each target
       stands" with no target is gone, and the Reports section's one link is "All N sessions" (bug 42), not a second "Every session". */
    /* Problems people only said, with no stage and nothing filed, are read as who said what, not as "Incidents"; and "Who checked in" is
       under each name in Your team. */
    const order = ['Do these first', 'Problems people raised', 'Your team', 'What’s stuck', 'Reports', 'What should you do next?']
    expect(headings(container).filter((h) => order.includes(h))).toEqual(order)
    expect(screen.queryByRole('heading', { name: 'Each person, in detail' })).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Who checked in' })).toBeNull()
    const team = within(screen.getByRole('list', { name: 'Your team' })).getAllByRole('listitem')
    expect(team).toHaveLength(4)
    for (const r of team) expect(within(r).getByRole('img', { name: /^Checked in \d of the last 5$/ })).toBeTruthy()
    expect(text).not.toContain('Targets')
    expect(text).toContain('The one thing slowing me down')
    expect(text).not.toContain('Baraka has')
    /* The word "ground" is never on screen: the targets prompt says "this check-in" (release test, 21 November 2026, bug 41). */
    expect(text).not.toMatch(/\bground\b/i)
    expect(container.querySelector('.askdock')).toBeNull()
  })

  /* Bug 42 (release test, 21 November 2026): "14 Nov, session 4: 2 of 3 checked in" against "4 of 5" on the check-ins page. The rows
     counted for themselves; they read the count the server serves for each session now, as the check-ins page does. */
  it('each report row reads the served count for its session, and "All N check-ins" is the header\'s own check-in', async () => {
    const { container } = renderIt(true)
    await screen.findByText('Reports', undefined, { timeout: 30000 })
    const text = container.textContent ?? ''
    const served = (n: number) => (board as any).theCount.bySession[String(n)]
    for (const n of [3, 4]) expect(text).toContain(`${served(n).answered.length} of ${served(n).onTheCheckIn.length} checked in.`)
    expect(text).toContain(`All ${(board as any).theCount.session} check-ins`)
    /* Changed 24 November 2026: the frame's line, as on every board since journey 3, says "Check-in", not "Session". */
    expect(text).toContain(`Check-in ${(board as any).theCount.session} of 12.`)
  })
})
