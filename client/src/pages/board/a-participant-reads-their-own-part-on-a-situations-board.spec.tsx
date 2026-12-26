import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BoardPage } from './BoardPage'
import { boardApi } from '@/api/board'

/**
 * D-276W: Thabo checks in to Freight operations, a weekly pulse check drawn as its situation's board. None of the situation's sections had
 * anything for him, so his board drew only "Last updated" and the link to the whole board. A person in a check-in reads their own part
 * and the team's picture first, on a situation's board too.
 */
vi.mock('@/stores/auth', () => ({ useAuthStore: (sel: any) => sel({ user: { id: 'thabo', firstName: 'Thabo', role: 'MEMBER' } }) }))
vi.mock('@/api/board', () => ({ boardApi: { get: vi.fn() } }))
vi.mock('@/api/grounds', () => ({ groundsApi: { get: vi.fn().mockResolvedValue({ initiatorId: 'achieng', leadFirstName: 'Achieng' }) } }))
vi.mock('@/api/today', () => ({ todayApi: { get: vi.fn().mockResolvedValue({ count: 0, line: null, comingUp: [], needs: [] }) } }))
vi.mock('@/components/gw/HowThisHasMoved', () => ({ HowThisHasMoved: () => null }))
vi.mock('@/components/gw/ResolutionPanel', () => ({ ResolutionPanel: () => null }))
vi.mock('@/components/gw/WhatSuccessLooksLike', () => ({ WhatSuccessLooksLikeFor: () => null }))
vi.mock('@/components/gw/TheOtherBoardsYouAreIn', () => ({ TheOtherBoardsYouAreIn: () => null }))
vi.mock('@/components/gw/Suggestions', () => ({ SuggestionsForTheLead: () => null }))

const FREIGHT = {
  groundId: 'freight', renders: true, mode: 'SHARED', family: 'RECURRING', title: 'Freight operations, weekly', sections: [],
  releaseEight: true, releaseEightSituations: true, label: 'Freight operations, weekly', scenario: 'PULSE_CHECK', groundStatus: 'ACTIVE', viewerRunsIt: false,
  myParticipantId: 'p-thabo',
  participants: [{ id: 'p-achieng', name: 'Achieng Oduya', managingOnly: true }, { id: 'p-thabo', name: 'Thabo Ndlovu', managingOnly: false }],
  teamPicture: { shared: true, forDay: '4 January' },
  workRecords: [], objectives: [], lastChangedAt: '2027-01-04T15:09:00.000Z',
  situation: { scenario: 'PULSE_CHECK', situation: 'Keep a read on live work', group: 'Keeping a read', sections: [], stillToCome: null },
}

describe('Thabo opens the board of a check-in he is in, drawn as its situation', () => {
  it('reads his own part and the team’s report first, not a page with only its date', async () => {
    ;(boardApi.get as any).mockResolvedValue(FREIGHT)
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={['/grounds/freight/board']}>
          <Routes><Route path="/grounds/:id/board" element={<BoardPage />} /></Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )
    expect(await screen.findByText('The team’s report for 4 January is shared.')).toBeTruthy()
  })
})
