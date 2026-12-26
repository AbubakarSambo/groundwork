/**
 * A SALES ORGANISATION'S GOALS, PORTED FROM THE PROTOTYPE'S MARKUP, AS MIRA (WHO RUNS IT) READS IT (Hafsah, 21 November 2026). The
 * board the local copy served Mira for Riverbank's "Sales organisation", saved as it came: a goals check-in with no targets and no
 * sales on record yet, and two of its people with no name on record. With the design switch on she reads the prototype's goals
 * board (sales-org-as-lead.html) in its order and words, with its empty parts said in a sentence; with it off, none of it is drawn.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BoardPage } from '../BoardPage'
import { boardApi } from '@/api/board'
import { groundsApi } from '@/api/grounds'
import board from '../__fixtures__/riverbank-sales-organisation-as-mira.json'
import ground from '../__fixtures__/riverbank-sales-organisation-ground-as-mira.json'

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
  who.me = { id: (ground as any).initiatorId, firstName: 'Mira', role: 'ADMIN' }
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

const at = (text: string, words: string) => {
  const i = text.indexOf(words)
  expect(i, `"${words}" is on the board`).toBeGreaterThanOrEqual(0)
  return i
}

/** The board's headings, as they stand on it. */
const headings = (container: HTMLElement) => [...container.querySelectorAll('.nl-board-body h2, .nl-board-body summary .ds-text-section')].map((h) => h.textContent ?? '')

describe('a sales organisation\'s goals ported from the prototype, as Mira reads it', { timeout: 60000 }, () => {
  beforeEach(() => vi.clearAllMocks())

  it('with the switch off, none of the port is drawn', async () => {
    const { container } = renderIt(false)
    await screen.findAllByText(/Sales organisation/, undefined, { timeout: 30000 })
    expect(container.querySelector('.gw-proto')).toBeNull()
    /* What only the board with the switch off has: the port keeps each person's record on their own page. */
    expect(await screen.findByRole('heading', { name: 'Each person, in detail' })).toBeTruthy()
  })

  it('with it on, she reads the prototype\'s parts in its order and words, and nobody is called by half a sentence', async () => {
    const { container } = renderIt(true)
    await screen.findByText('Sales', undefined, { timeout: 30000 })
    const text = container.textContent ?? ''
    /* Changed 24 November 2026: rebuilt on the design system inside the board's frame. Riverbank has no target, no stage, no team and
       nothing that keeps coming up yet, so those parts are not drawn (rule 10); the sentences that explained the screen are gone (rule 6);
       the one Ask is the header's. Every section that has something is still there, in salesorg.txt's order and words. */
    /* "Who checked in" is under each name in Your team now. */
    const parts = ['Do these first', 'Sales', 'Your team', 'What’s stuck', 'Reports', 'What should you do next?']
    expect(headings(container).filter((h) => parts.includes(h))).toEqual(parts)
    expect(screen.queryByRole('heading', { name: 'Each person, in detail' })).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Who checked in' })).toBeNull()
    const order = ['Each person’s own, the team’s once shared, and a weekly one', 'Your own report', 'Only you see it', 'This week', 'Patterns, once they’ve held for two weeks',
      'What should you do next?', 'Carry on as you are']
    for (let i = 1; i < order.length; i++) expect(at(text, order[i - 1]), `${order[i - 1]} before ${order[i]}`).toBeLessThan(at(text, order[i]))
    expect(text).toContain('No sales yet.')
    for (const empty of ['Targets', 'Reported vs criteria met', 'How far the work has got', 'By team', 'Over time']) expect(text).not.toContain(empty)
    expect(container.querySelector('.askdock')).toBeNull()
    /* Never the prototype's example numbers or people. */
    expect(text).not.toMatch(/Kamau|Gikomba|KES 8 million|87 of the 100/)
    const rows = within(screen.getByRole('list', { name: 'Your team' })).getAllByRole('listitem')
    const team = rows.map((r) => r.querySelector('.nl-person-top a, .nl-person-top b')?.textContent)
    expect(team).toEqual(['One colleague', 'Dov', 'Pia', 'Another colleague'])
    for (const r of rows) expect(within(r).getByRole('img', { name: /^Checked in \d of the last 4$/ })).toBeTruthy()
    expect(team).not.toContain('One')
    expect(team).not.toContain('Another')
  })
})
