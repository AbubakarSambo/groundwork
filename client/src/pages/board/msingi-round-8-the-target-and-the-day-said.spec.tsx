import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BoardPage } from './BoardPage'
import { boardApi } from '@/api/board'

/**
 * MSINGI ROUND 8, BARAKA'S TEAM BOARDS AT THE MONTH'S END (R8-11, U-B), rendered as he reads them.
 *
 * The target block read "Up 3 this check-in." beside "3 now, up from 2" and the quick read's "No target changed this check-in.", and
 * "Who owns what" labelled Lerato's 9 November words "Said in check-in 1". The server now serves the quick read's movement as `delta`
 * and the day each line was said as `saidOn`; the page draws them as they come.
 */
vi.mock('@/stores/auth', () => ({ useAuthStore: (sel: any) => sel({ user: { id: 'u-lead', firstName: 'Wairimu', role: 'MEMBER' } }) }))
vi.mock('@/api/board', () => ({ boardApi: { get: vi.fn() } }))
vi.mock('@/api/grounds', () => ({ groundsApi: { get: vi.fn().mockResolvedValue({ initiatorId: 'u-lead', timelineDays: 90, cadence: 'WEEKLY' }) } }))
vi.mock('@/api/today', () => ({ todayApi: { get: vi.fn().mockResolvedValue({ count: 0, line: null, comingUp: [], needs: [] }) } }))
vi.mock('@/components/gw/HowThisHasMoved', () => ({ HowThisHasMoved: () => null }))
vi.mock('@/components/gw/ResolutionPanel', () => ({ ResolutionPanel: () => null }))
vi.mock('@/components/gw/WhatSuccessLooksLike', () => ({ WhatSuccessLooksLikeFor: () => null }))
vi.mock('@/components/gw/TheOtherBoardsYouAreIn', () => ({ TheOtherBoardsYouAreIn: () => null }))

const target = (count: number, delta: number | null) => ({
  id: 'o-depots', name: 'Depots moved onto Ledgerline', count, prevCount: 0, target: 4, delta, isNew: false, askedOf: null,
  suggestedCount: null, notSettled: null,
  journey: { direction: 'up' as const, start: 2, now: count, target: 4, say: '', covered: 75 },
})
const BOARD = (objective: ReturnType<typeof target>) => ({
  groundId: 'g1', renders: true, mode: 'SHARED', family: 'DELIVERY', title: 'Ledgerline stock system move', scenario: 'OKR_ALIGNMENT',
  coverageVariant: 'text', lastChangedAt: '2026-11-26T04:31:00.000Z',
  sections: ['objectives', 'whoOwnsWhat'],
  myParticipantId: 'p-lead', canEditFrame: true, readOnlyNote: null,
  participants: [
    { id: 'p-lead', name: 'Baraka Mutua', role: null, managingOnly: true, signedOffAt: null },
    { id: 'p-lerato', name: 'Lerato Nkosi', role: null, managingOnly: false, signedOffAt: null },
  ],
  objectives: [objective],
  whoOwnsWhat: [{ participantId: 'p-lerato', name: 'Lerato Nkosi', role: null, items: [
    { id: 'l-1', type: 'PROGRESS', text: 'Lerato Nkosi said, "Kisumu goes live today."', sessionNumber: 1, saidOn: '9 November', itsKindIsSaid: true },
  ] }],
})

function renderBoard(board: any) {
  ;(boardApi.get as any).mockResolvedValue(board)
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/grounds/g1/board']}>
        <Routes><Route path="/grounds/:id/board" element={<BoardPage />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('Baraka’s board at the month’s end (Msingi round 8)', () => {
  it('says no change this check-in beside "3 now, up from 2", never "Up 3 this check-in." (R8-11)', async () => {
    renderBoard(BOARD(target(3, 0)))
    await screen.findByRole('heading', { name: 'Ledgerline stock system move' })
    expect(screen.getByText('now, up from 2. The aim is 4.', { exact: false })).toBeTruthy()
    expect(screen.getByText('No change this check-in.')).toBeTruthy()
    expect(screen.queryByText(/Up 3 this check-in/)).toBeNull()
  })

  it('says a fall as a fall, never "No change." (R8-11)', async () => {
    renderBoard(BOARD(target(2, -1)))
    await screen.findByRole('heading', { name: 'Ledgerline stock system move' })
    expect(screen.getByText('Down 1 this check-in.')).toBeTruthy()
  })

  /* D-02-R4-01 (retest 4): Achieng's board said "No change this check-in." beside 5 hours that had been 3, because no count from before
     this check-in was on record to compare with. Nothing to compare with says nothing. */
  it('says nothing of movement where there is no count from before this check-in to compare with (D-02-R4-01)', async () => {
    renderBoard(BOARD(target(3, null)))
    await screen.findByRole('heading', { name: 'Ledgerline stock system move' })
    expect(screen.queryByText('No change this check-in.')).toBeNull()
    expect(screen.queryByText(/this check-in\./)).toBeNull()
  })

  /* D-06-R4-01: the "new" tag is its own word, never "for the team.new". */
  it('reads a new target’s name and its tag as two words (D-06-R4-01)', async () => {
    renderBoard(BOARD({ ...target(3, 0), name: 'Held payments total for the team.', isNew: true }))
    await screen.findByRole('heading', { name: 'Ledgerline stock system move' })
    const nameRow = screen.getByText('Held payments total for the team.', { exact: false })
    expect(nameRow.textContent).not.toMatch(/team\.new/)
    expect(nameRow.textContent).toMatch(/team\. new/)
  })

  it('labels Lerato’s 9 November words with the day she said them, not the check-in they landed in (U-B)', async () => {
    renderBoard(BOARD(target(3, 0)))
    await screen.findByRole('heading', { name: 'Ledgerline stock system move' })
    expect(await screen.findByText('Said on 9 November.')).toBeTruthy()
    expect(screen.queryByText(/Said in check-in/)).toBeNull()
  })
})
