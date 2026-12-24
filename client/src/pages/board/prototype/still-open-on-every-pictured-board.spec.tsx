/**
 * "STILL OPEN" IS ON EVERY BOARD THAT DRAWS "WHAT NEEDS YOU" (round 7 re-review, 6 December, item 2).
 *
 * The server serves a line the person handling it can settle as `stillOpen`, apart from `decisions` (round 6, A8). With the design
 * pass on, the sales, new-project and goals boards drew "What needs you" from the shared sections, which drew no "Still open", so the
 * lead lost the line. The shared section now draws the one StillOpen straight after it, and the matter board draws it after "What
 * you need to decide".
 *
 * Read as Wairimu, who runs Sales team, Q4, on the board the local copy served her, with one still-open line added; and as a
 * participant, on the board as it was served to them.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BoardPage } from '../BoardPage'
import { TheMatterBoard } from '../pictured/TheMatterBoard'
import { boardApi } from '@/api/board'
import { groundsApi } from '@/api/grounds'
import board from '../__fixtures__/sales-team-q4-with-deals-as-wairimu.json'
import ground from '../__fixtures__/sales-team-q4-with-deals-ground-as-wairimu.json'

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

const STILL_OPEN = { question: 'Nobody has said when the Kilimani shelf photos will be sent.', why: 'Chidi should say when he sends the Kilimani shelf photos.' }

function renderIt(served: any, meId: string) {
  localStorage.clear()
  localStorage.setItem('gw-design-pass', 'on')
  who.me = { id: meId, firstName: 'Wairimu', role: 'LEAD' }
  ;(groundsApi.get as any).mockResolvedValue(ground)
  ;(boardApi.get as any).mockResolvedValue(served)
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[`/grounds/${(board as any).groundId}/board`]}>
        <Routes><Route path="/grounds/:id/board" element={<BoardPage />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}
const sectionUnder = (heading: string) => screen.getByRole('heading', { name: heading }).closest('section') as HTMLElement

describe('Still open, on the pictured boards', { timeout: 60000 }, () => {
  beforeEach(() => vi.clearAllMocks())

  it('Wairimu, who runs it, reads the still-open line under "Still open", straight after What needs you, and not inside it', async () => {
    const { container } = renderIt({ ...(board as any), stillOpen: [STILL_OPEN] }, (ground as any).initiatorId)
    await screen.findByRole('heading', { name: 'Still open' }, { timeout: 30000 })
    /* The lead's board: every deal, by where it stands. */
    expect(screen.getByRole('group', { name: 'Show deals' })).toBeTruthy()
    const still = sectionUnder('Still open')
    expect(within(still).getByText(STILL_OPEN.question)).toBeTruthy()
    expect(within(still).getByText(STILL_OPEN.why)).toBeTruthy()
    expect(within(still).getByText('The person handling each of these can settle it.')).toBeTruthy()
    expect(screen.getAllByText(STILL_OPEN.question)).toHaveLength(1)
    expect(within(sectionUnder('Do these first')).queryByText(STILL_OPEN.question)).toBeNull()
    /* By their headings: the tabs above the board say some of the same words. */
    const heads = [...container.querySelectorAll('h2')].map((h) => h.textContent)
    const needs = heads.indexOf('Do these first')
    const open = heads.indexOf('Still open')
    const deals = heads.indexOf('Deals')
    expect(needs).toBeGreaterThanOrEqual(0)
    expect(needs).toBeLessThan(open)
    expect(open).toBeLessThan(deals)
  })

  it('with nothing still open, the lead reads no "Still open" heading at all', async () => {
    renderIt(board, (ground as any).initiatorId)
    await screen.findByRole('heading', { name: 'Do these first' }, { timeout: 30000 })
    expect(screen.queryByRole('heading', { name: 'Still open' })).toBeNull()
  })

  /* A participant reads their own deals (Your deals, day by day), never the lead's board, even where the line was served. */
  it('a participant has no "Still open" section and is never drawn the lead\'s board', async () => {
    const participant = (board as any).participants.find((p: any) => p.id !== (board as any).myParticipantId && !p.managingOnly)
    const { container } = renderIt({ ...(board as any), myParticipantId: participant.id, stillOpen: [STILL_OPEN], decisions: [] }, 'u-a-participant')
    await screen.findByRole('heading', { name: 'Your deals, day by day' }, { timeout: 30000 })
    expect(screen.queryByRole('group', { name: 'Show deals' })).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Still open' })).toBeNull()
    expect(container.textContent ?? '').not.toContain(STILL_OPEN.question)
  })
})

describe('Still open, on the matter board', () => {
  const matter: any = {
    question: 'Where does each matter stand?', intro: 'Two matters are open.', matters: [], mattersEmpty: 'No matters are on record yet.', feesNote: '',
    decide: { heading: 'What you need to decide', rows: [], empty: 'Nothing is waiting for a decision yet.' },
    changed: { heading: 'What changed this week, and what it changed', rows: [], note: '' },
  }
  const wrap = (ui: any) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>)

  it('whoever runs it reads the still-open line under "Still open", after What you need to decide', () => {
    const { container } = wrap(<TheMatterBoard board={matter} b={{ stillOpen: [STILL_OPEN] }} />)
    expect(within(sectionUnder('Still open')).getByText(STILL_OPEN.question)).toBeTruthy()
    const text = container.textContent ?? ''
    expect(text.indexOf('What you need to decide')).toBeLessThan(text.indexOf('Still open'))
  })

  it('with nothing still open, there is no "Still open" heading', () => {
    wrap(<TheMatterBoard board={matter} b={{ stillOpen: [] }} />)
    expect(screen.queryByRole('heading', { name: 'Still open' })).toBeNull()
  })
})
