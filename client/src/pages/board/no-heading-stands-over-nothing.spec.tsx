import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BoardPage } from './BoardPage'
import { boardApi } from '@/api/board'
import ACHIENG from './__fixtures__/twenty-day-achieng-freight-board.json'

/**
 * NO HEADING STANDS OVER NOTHING (20-day run, day 01, D-060). Achieng's board of Freight operations drew "How what people say can run
 * ahead of what happened" with nothing under it, and each person's part drew "Thabo’s check-ins" with nothing beside it.
 *
 * The fixture is the board the server served Achieng, read on a copy of the 20-day bed (gw_sweep_twentyday_style_r2boards). Both patterns
 * on it are about the work, and each person's check-ins are said at the top of their part.
 */
vi.mock('@/stores/auth', () => ({ useAuthStore: (sel: any) => sel({ user: { id: '7600ad3f-9aae-47ea-a6eb-e6877508311b', firstName: 'Achieng', role: 'MEMBER' } }) }))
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

describe('Achieng reads the board of Freight operations, weekly', () => {
  it('reads "What keeps coming up" about each person’s work, and no second heading with nothing under it', async () => {
    renderBoard(ACHIENG)
    await screen.findByRole('heading', { name: 'What keeps coming up' })
    expect(screen.getByRole('heading', { name: 'About each person’s work' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'How what people say can run ahead of what happened' })).toBeNull()
  })

  it('draws no row in a person’s part that has nothing beside it', async () => {
    renderBoard(ACHIENG)
    await screen.findByRole('heading', { name: 'Each person, in detail' })
    expect(document.body.textContent).toContain('Thabo did four of four check-ins, all on time.')
    for (const name of ['Thabo', 'Musa', 'Wairimu']) expect(screen.queryByText(`${name}’s check-ins`)).toBeNull()
    /* Musa's blockers have something beside them, so they stay. */
    expect(screen.getByText('Musa raised three blockers.')).toBeTruthy()
  })
})
