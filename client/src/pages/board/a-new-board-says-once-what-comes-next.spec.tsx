import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BoardPage } from './BoardPage'
import { boardApi } from '@/api/board'

/**
 * A NEW BOARD SAYS ONCE WHAT COMES NEXT (20-day run, day 01, D-077).
 *
 * Kevin saved "Nimbus Hosting agreement", which waits for an admin, and opened its board. It said "Your full report is ready in a
 * moment." with nobody invited and nothing answered, and "Nothing is on this board yet" twice: once from the board, once from the
 * situation. Now the board says one true sentence, once.
 *
 * Round 4 review: whether the report line shows is the server's call (fullReportComing), and the page draws whatever it sends. The
 * lead's setup report is written straight after she saves, so the line is true; its words are the server's to fix.
 */
vi.mock('@/stores/auth', () => ({ useAuthStore: (sel: any) => sel({ user: { id: 'kevin', firstName: 'Kevin', role: 'MEMBER' } }) }))
vi.mock('@/api/board', () => ({ boardApi: { get: vi.fn() } }))
vi.mock('@/api/grounds', () => ({ groundsApi: { get: vi.fn().mockResolvedValue({ initiatorId: 'kevin', leadFirstName: 'Kevin' }) } }))
vi.mock('@/api/today', () => ({ todayApi: { get: vi.fn().mockResolvedValue({ count: 0, line: null, comingUp: [], needs: [] }) } }))
vi.mock('@/components/gw/HowThisHasMoved', () => ({ HowThisHasMoved: () => null }))
vi.mock('@/components/gw/ResolutionPanel', () => ({ ResolutionPanel: () => null }))
vi.mock('@/components/gw/WhatSuccessLooksLike', () => ({ WhatSuccessLooksLikeFor: () => null }))
vi.mock('@/components/gw/TheOtherBoardsYouAreIn', () => ({ TheOtherBoardsYouAreIn: () => null }))
vi.mock('@/components/gw/Suggestions', () => ({ SuggestionsForTheLead: () => null }))

const NIMBUS = {
  groundId: 'nimbus', renders: true, mode: 'SHARED', family: 'ONE_TIME', title: 'Nimbus Hosting agreement', sections: ['checkInGrid'],
  releaseEight: true, releaseEightSituations: true, participants: [], label: 'Nimbus Hosting agreement', scenario: 'CONTRACT_REVIEW', groundStatus: 'AWAITING_APPROVAL', notOpenYet: 'Nobody has been invited yet, because an admin has not accepted this check-in.', viewerRunsIt: true,
  kindOfWork: 'Check an agreement before signing', fullReportComing: 'The report on what you set up will be in My work in a moment.',
  checkInGrid: { rows: [], sessions: [] }, workRecords: [], objectives: [], lastChangedAt: '2027-01-11T08:28:30.000Z',
  /* What the situation sends now: no sentence of its own for an empty board. */
  situation: { scenario: 'CONTRACT_REVIEW', situation: 'Check an agreement before signing', group: 'Something is starting', sections: [], stillToCome: null },
}

describe('Kevin opens the board of the check-in he has just saved', () => {
  it('reads one true sentence about the empty board, once, and the server\'s line about his own report, once', async () => {
    ;(boardApi.get as any).mockResolvedValue(NIMBUS)
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/grounds/nimbus/board']}>
          <Routes><Route path="/grounds/:id/board" element={<BoardPage />} /></Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )
    await screen.findByText('Nobody has been invited yet, because an admin has not accepted this check-in.')
    const text = document.body.textContent ?? ''
    expect(text.match(/Nothing is on this board yet/g) ?? []).toHaveLength(1)
    expect(text.match(/The report on what you set up will be in My work in a moment/g) ?? []).toHaveLength(1)
  })
})
