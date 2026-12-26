import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { GroundParticipantPage } from './GroundParticipantPage'
import { groundsApi } from '@/api/grounds'
import { reportsApi } from '@/api/reports'

/**
 * THE SERVER SAYS WHETHER A CHECK-IN IS OPEN, AND WHO ENDS IT (20-day run, day 01, D-066).
 *
 * At 11:19 on Monday 11 January Thabo read on his check-in tab "Every Monday, until you end it." and "Your next check-in opens on
 * Monday 11 January at 8am.", while Today said his check-in was open. His browser's clock was a month behind the server's, and the page
 * compared check-in 5's opening time with the browser's. Here the opening time is still weeks away by this test's clock, as it was by
 * his browser's, and the server says it is open: the page says nothing about it opening later. Achieng runs the check-in, so Thabo reads
 * that she ends it.
 */
let user = { id: 'u-thabo', firstName: 'Thabo', lastName: 'Ndlovu', email: 'thabo@baraka.test' }
vi.mock('@/stores/auth', () => ({ useAuthStore: (sel: any) => sel({ user }) }))
vi.mock('@/api/grounds', () => ({
  groundsApi: { get: vi.fn(), getMySpecificity: vi.fn(), myTranscript: vi.fn(), myNotes: vi.fn() },
}))
vi.mock('@/api/reports', () => ({ reportsApi: { get: vi.fn() } }))

/* 8am on Monday 11 January by the server; weeks ahead by the clock this test (and Thabo's browser) runs on. */
const CHECK_IN_FIVE_OPENS = new Date(Date.now() + 28 * 86_400_000).toISOString()
const freight = (opensLater: boolean, untilItIsEnded: string) => ({
  id: 'g1', label: 'Freight operations, weekly', scenario: 'TEAM_UPDATES', status: 'ACTIVE', cadence: 'WEEKLY', cadenceAnchorDay: 1, runsUntilEnded: true,
  untilItIsEnded, leadFirstName: 'Achieng',
  participants: [{ id: 'p-thabo', userId: 'u-thabo', email: 'thabo@baraka.test', partyType: 'PARTICIPANT' }],
  checkIns: [
    { id: 'c4', participantId: 'p-thabo', sessionNumber: 4, status: 'COMPLETED', completedAt: '2027-01-04T09:00:00.000Z', availableFrom: '2027-01-04T05:00:00.000Z', opensLater: false },
    { id: 'c5', participantId: 'p-thabo', sessionNumber: 5, status: 'NOT_STARTED', completedAt: null, availableFrom: CHECK_IN_FIVE_OPENS, opensLater },
  ],
  signals: [],
})

function renderPage(query: string) {
  window.history.pushState({}, '', `/grounds/g1/p${query}`)
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[`/grounds/g1/p${query}`]}>
        <Routes><Route path="/grounds/:id/p" element={<GroundParticipantPage />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  ;(reportsApi.get as any).mockResolvedValue(null)
  ;(groundsApi.getMySpecificity as any).mockResolvedValue(null)
  ;(groundsApi.myTranscript as any).mockResolvedValue({ sessions: [] })
  ;(groundsApi.myNotes as any).mockResolvedValue([])
})

describe('Thabo, a participant, on the morning check-in 5 opened', () => {
  it('is not told it opens later when the server says it is open', async () => {
    ;(groundsApi.get as any).mockResolvedValue(freight(false, 'until Achieng ends it'))
    renderPage('?tab=context')
    await screen.findByText('Every Monday, until Achieng ends it.')
    expect(document.body.textContent).not.toMatch(/opens on/)
    expect(document.body.textContent).not.toMatch(/until you end it/)
  })

  it('is told when it opens while the server says it opens later', async () => {
    ;(groundsApi.get as any).mockResolvedValue(freight(true, 'until Achieng ends it'))
    renderPage('?tab=context')
    expect(await screen.findByText(/Your next check-in opens on/)).toBeTruthy()
  })
})

describe('Achieng, who runs it, reads that she ends it', () => {
  it('reads "until you end it"', async () => {
    user = { id: 'u-thabo', firstName: 'Achieng', lastName: 'Oduya', email: 'achieng@baraka.test' }
    ;(groundsApi.get as any).mockResolvedValue(freight(false, 'until you end it'))
    renderPage('?tab=context')
    expect(await screen.findByText('Every Monday, until you end it.')).toBeTruthy()
  })
})
