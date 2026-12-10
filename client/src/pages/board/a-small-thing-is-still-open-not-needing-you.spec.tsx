import { describe, it, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BoardPage } from './BoardPage'
import { WhatNeedsYou } from './pictured/ThePicturedSalesBoard'
import { boardApi } from '@/api/board'
import { aSpecsToday, todaysShareOfABoard } from '@/test/todays-share-of-a-board'
/* The board draws Today's share for its check-in (R7-4): what the server puts on Today for the board this spec serves. */
vi.mock('@/lib/the-leads-share-of-today', async () => (await import('@/test/todays-share-of-a-board')).theLeadsShareForASpec)

/**
 * A SMALL THING THE PERSON HANDLING IT CAN SETTLE IS ON THE BOARD AS STILL OPEN, NOT UNDER WHAT NEEDS YOU (Msingi round 6, A8).
 *
 * The server serves it as `stillOpen`, apart from `decisions`, so the lead's "What needs you" (and its count, which Today shares)
 * holds only what needs her, and the line is still on the board under "Still open".
 */
vi.mock('@/stores/auth', () => ({ useAuthStore: (sel: any) => sel({ user: { id: 'u-lead', firstName: 'Amina', role: 'MEMBER' } }) }))
vi.mock('@/api/board', () => ({ boardApi: { get: vi.fn() } }))
vi.mock('@/api/grounds', () => ({ groundsApi: { get: vi.fn().mockResolvedValue({ initiatorId: 'u-lead' }) } }))
vi.mock('@/api/today', () => ({ todayApi: { get: vi.fn().mockResolvedValue({ count: 0, line: null, comingUp: [], needs: [] }) } }))
vi.mock('@/components/gw/HowThisHasMoved', () => ({ HowThisHasMoved: () => null }))
vi.mock('@/components/gw/ResolutionPanel', () => ({ ResolutionPanel: () => null }))
vi.mock('@/components/gw/WhatSuccessLooksLike', () => ({ WhatSuccessLooksLikeFor: () => null }))
vi.mock('@/components/gw/TheOtherBoardsYouAreIn', () => ({ TheOtherBoardsYouAreIn: () => null }))

const SCANNERS = { question: 'Nobody has said whether the Mombasa scanners clear the port before the 4 December cutover.', why: 'Ask Lerato when the Mombasa scanners clear the port.', owner: 'You', source: 'still open' }
const SCREEN = { question: "Nakuru's receiving screen lags during busy mornings, with no fix reported.", why: "Kito Dube should confirm who fixes Nakuru's receiving screen." }

const board = {
  groundId: 'g1', renders: true, mode: 'SHARED', family: 'DELIVERY', title: 'Stock system move', scenario: 'NOT_A_REAL_SCENARIO',
  coverageVariant: 'text', lastChangedAt: '2026-11-12T15:02:00.000Z',
  sections: ['decisions'], myParticipantId: 'p-lead', canEditFrame: true, readOnlyNote: null,
  participants: [
    { id: 'p-lead', name: 'Amina Odhiambo', role: null, managingOnly: true, signedOffAt: null },
    { id: 'p-kito', name: 'Kito Dube', role: null, managingOnly: false, signedOffAt: null },
  ],
  decisions: [SCANNERS],
  stillOpen: [SCREEN],
}

const wrap = (ui: any) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={['/grounds/g1/board']}><Routes><Route path="/grounds/:id/board" element={ui} /></Routes></MemoryRouter>
  </QueryClientProvider>,
)

const sectionUnder = (heading: string) => screen.getByRole('heading', { name: heading }).closest('section') ?? screen.getByRole('heading', { name: heading }).parentElement!.parentElement!

describe('as Amina, who runs the check-in', () => {
  it('the board: the scanners under What needs you, the screen under Still open, once each', async () => {
    ;(boardApi.get as any).mockResolvedValue(board)
    wrap(<BoardPage />)
    await screen.findByText(SCREEN.question)
    expect(screen.getAllByText(SCREEN.question)).toHaveLength(1)
    expect(screen.getAllByText(SCANNERS.question)).toHaveLength(1)
    const needsYou = sectionUnder('What needs you in this check-in')
    expect(within(needsYou).queryByText(SCREEN.question)).toBeNull()
    expect(within(needsYou).getByText(SCANNERS.question)).toBeTruthy()
    const stillOpen = sectionUnder('Still open')
    expect(within(stillOpen).getByText(SCREEN.question)).toBeTruthy()
    expect(within(stillOpen).getByText(SCREEN.why)).toBeTruthy()
    expect(within(stillOpen).getByText('The person handling each of these can settle it.')).toBeTruthy()
  })

  it('the pictured board: the same', async () => {
    aSpecsToday.share = todaysShareOfABoard(board, 'g')
    wrap(<WhatNeedsYou b={board} renderActions={() => null} groundId="g1" deals={null} sessionRows={[]} />)
    await screen.findByText(SCREEN.question)
    const needsYou = sectionUnder('What needs you in this check-in')
    expect(within(needsYou).queryByText(SCREEN.question)).toBeNull()
    expect(within(needsYou).getByText(SCANNERS.question)).toBeTruthy()
    expect(within(sectionUnder('Still open')).getByText(SCREEN.question)).toBeTruthy()
  })
})
