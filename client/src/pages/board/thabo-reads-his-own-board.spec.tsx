import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BoardPage } from './BoardPage'
import { boardApi } from '@/api/board'
import THABO from './__fixtures__/twenty-day-thabo-freight-board.json'

/**
 * THABO, WHO ANSWERED FOUR WEEKS, READS HIS OWN BOARD (20-day run, day 01, D-034, the participant's side).
 *
 * The fixture is the board the server served Thabo on Freight operations, read on a copy of the 20-day bed
 * (gw_sweep_twentyday_style_r2boards) after the fix. Before it, a participant's board was cut to a list of fields that left out the one
 * count, so the page read nobody as having answered and he was told "Nothing is on this board yet. Nobody has checked in yet."
 */
vi.mock('@/stores/auth', () => ({ useAuthStore: (sel: any) => sel({ user: { id: '546891ab-5e3a-4883-8e4e-d2053957cc8a', firstName: 'Thabo', role: 'MEMBER' } }) }))
vi.mock('@/api/board', () => ({ boardApi: { get: vi.fn() } }))
vi.mock('@/api/grounds', () => ({ groundsApi: { get: vi.fn().mockResolvedValue({ initiatorId: '7600ad3f-9aae-47ea-a6eb-e6877508311b', leadFirstName: 'Achieng' }) } }))
vi.mock('@/api/today', () => ({ todayApi: { get: vi.fn().mockResolvedValue({ count: 0, line: null, comingUp: [], needs: [] }) } }))
vi.mock('@/components/gw/HowThisHasMoved', () => ({ HowThisHasMoved: () => null }))
vi.mock('@/components/gw/ResolutionPanel', () => ({ ResolutionPanel: () => null }))
vi.mock('@/components/gw/WhatSuccessLooksLike', () => ({ WhatSuccessLooksLikeFor: () => null }))
vi.mock('@/components/gw/TheOtherBoardsYouAreIn', () => ({ TheOtherBoardsYouAreIn: () => null }))
vi.mock('@/components/gw/Suggestions', () => ({ SuggestionsForTheLead: () => null }))

function renderBoard(b: any) {
  ;(boardApi.get as any).mockResolvedValue(b)
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[`/grounds/${b.groundId}/board`]}>
        <Routes><Route path="/grounds/:id/board" element={<BoardPage />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('Thabo reads the board of Freight operations, weekly', () => {
  it('is served his own count, and only his own', () => {
    const me = (THABO as any).myParticipantId
    for (const s of Object.values((THABO as any).theCount.bySession) as any[]) {
      for (const k of ['onTheCheckIn', 'answered', 'notYet', 'notJoined', 'declined', 'notLetIn']) expect(s[k].every((id: string) => id === me)).toBe(true)
    }
    expect((THABO as any).theCount.said).toBeNull()
  })

  it('never tells him nobody has checked in, or that the board is empty', async () => {
    renderBoard(THABO)
    await screen.findByRole('heading', { name: 'Freight operations, weekly' })
    const text = document.body.textContent ?? ''
    expect(text).not.toMatch(/Nothing is on this board yet/)
    expect(text).not.toMatch(/Nobody has checked in yet/)
    expect(text).not.toMatch(/send the invitations/)
  })
})
