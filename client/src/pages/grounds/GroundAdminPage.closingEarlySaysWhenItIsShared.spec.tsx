import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { GroundAdminPage } from './GroundAdminPage'
import { groundsApi } from '@/api/grounds'
import { reportsApi } from '@/api/reports'

/**
 * WHEN THE REPORT GOES OUT, FROM ITS ONE OWNER (fix plan 19, Y5: D-12-R19-03). S3-12 repeats, so its report shares itself at its set time,
 * and "Closing a check-in early" said "When the last person answers, the report goes out to everybody on its own". The note now says the
 * sentence the board and the report read (howTodaysReportIsShared).
 */
vi.mock('@/stores/auth', () => ({
  useAuthStore: (sel: any) => sel({ user: { id: 'u-lead', role: 'MEMBER', email: 'lead@x.test' }, isAuthenticated: true }),
}))
vi.mock('@/api/grounds', () => ({ groundsApi: { get: vi.fn() } }))
vi.mock('@/api/participantRequests', () => ({ participantRequestsApi: { list: vi.fn().mockResolvedValue([]) } }))
vi.mock('@/api/reports', () => ({ reportsApi: { get: vi.fn().mockResolvedValue(null), sharing: vi.fn() } }))
vi.mock('@/api/board', () => ({ boardApi: { get: vi.fn().mockResolvedValue({}) } }))
vi.mock('@/api/documents', () => ({ documentsApi: { list: vi.fn().mockResolvedValue([]) } }))
vi.mock('@/api/resolution', () => ({ resolutionApi: { get: vi.fn().mockResolvedValue(null), propose: vi.fn() } }))
vi.mock('@/api/conversation', () => ({ conversationApi: { remind: vi.fn() } }))
vi.mock('@/api/billing', () => ({ billingApi: { status: vi.fn().mockResolvedValue(null), getContributorCodeShareCard: vi.fn() } }))

const GROUND = {
  id: 'g1', label: 'S3-12 Chemka kiosk handover', status: 'ACTIVE', scenario: 'TEAM', timelineDays: 90, cadence: 'WEEKLY',
  daysLeft: 40, overdue: 0, initiatorId: 'u-lead',
  participants: [
    { id: 'p-lead', userId: 'u-lead', email: 'lead@x.test', partyType: 'INITIATOR', user: { firstName: 'Lilian', lastName: 'Chebet' } },
    { id: 'p2', userId: 'u2', email: 'ruth@x.test', partyType: 'PARTICIPANT', user: { firstName: 'Ruth', lastName: 'Wambui' } },
  ],
  checkIns: [],
  report: { releasedAt: null },
  boardRenders: true,
}

describe('Closing a check-in early, as the lead reads it', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ;(groundsApi.get as any).mockResolvedValue(GROUND)
    ;(reportsApi.sharing as any).mockResolvedValue({ sessionNumber: 1, shared: false, held: false, at: '6:30pm', says: 'Today’s report shares itself at 6:30pm.' })
  })

  it('says when the report is shared as its owner says it, never that it goes out when the last person answers', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/grounds/g1?tab=report']}>
          <Routes><Route path="/grounds/:id" element={<GroundAdminPage />} /></Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )
    fireEvent.click(await screen.findByText('Close this check-in early'))
    expect(await screen.findByText(/Today’s report shares itself at 6:30pm\. Don’t want to wait\? You can close this check-in and share what there is\. Anyone who hasn’t answered will be left out\./)).toBeTruthy()
    expect(screen.queryByText(/When the last person answers/)).toBeNull()
  })
})
