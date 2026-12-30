import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { GroundAdminPage } from './GroundAdminPage'
import { groundsApi } from '@/api/grounds'
import { reportsApi } from '@/api/reports'
import { documentsApi } from '@/api/documents'

/**
 * TODAY'S "LOOK AT IT" OPENS THE APPROVAL (20-day run, day 01, D-053). Wanjiru, an admin, read "Launch campaign photos is waiting for you
 * to approve it ... Look at it". It opened the check-in's own address, which lands an admin who is not in it on the board, and the board
 * said "This check-in waits for an admin to say yes" with no Approve. Today links to People and setup now (what-needs-you.ts), and this is
 * that address as Wanjiru opens it.
 */
vi.mock('@/api/grounds', () => ({ groundsApi: { get: vi.fn(), approvingGives: vi.fn().mockResolvedValue(null) } }))
vi.mock('@/api/participantRequests', () => ({ participantRequestsApi: { list: vi.fn().mockResolvedValue([]) } }))
vi.mock('@/api/reports', () => ({ reportsApi: { get: vi.fn() } }))
vi.mock('@/api/documents', () => ({ documentsApi: { list: vi.fn() } }))
vi.mock('@/api/resolution', () => ({ resolutionApi: { get: vi.fn().mockResolvedValue(null), propose: vi.fn() } }))
vi.mock('@/stores/auth', () => ({
  useAuthStore: (sel: any) => sel({ user: { id: 'u-wanjiru', role: 'ADMIN', email: 'wanjiru@kodilabs.test', organizationId: 'o' }, isAuthenticated: true }),
}))

const WAITING = {
  id: 'g-photos', label: 'Launch campaign photos', status: 'AWAITING_APPROVAL', scenario: 'PULSE_CHECK', cadence: 'ONE_TIME', organizationId: 'o',
  initiatorId: 'u-mercy',
  participants: [
    { id: 'p-mercy', userId: 'u-mercy', email: 'mercy@kodilabs.test', partyType: 'INITIATOR', user: { firstName: 'Mercy', lastName: 'Wambui' } },
    { id: 'p-kevin', userId: 'u-kevin', email: 'kevin@kodilabs.test', partyType: 'PARTICIPANT', user: { firstName: 'Kevin', lastName: 'Otieno' } },
  ],
  checkIns: [],
  boardRenders: true,
}

let where = ''
function Where() { where = useLocation().pathname; return null }

describe('Wanjiru opens "Look at it" from Today', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ;(reportsApi.get as any).mockResolvedValue(null)
    ;(documentsApi.list as any).mockResolvedValue([])
    ;(groundsApi.get as any).mockResolvedValue(WAITING)
  })

  it('stays on the check-in, on People and setup, and reads Approve and Not this one', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/grounds/g-photos?tab=people']}>
          <Routes>
            <Route path="/grounds/:id" element={<><GroundAdminPage /><Where /></>} />
            <Route path="/grounds/:id/board" element={<Where />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )
    await waitFor(() => expect(screen.getByRole('heading', { name: 'This check-in is waiting for you to approve it' })).toBeTruthy())
    expect(screen.getByText('Mercy Wambui set it up. Nobody has been invited to it yet. Nothing goes out until you say so.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Approve' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Not this one' })).toBeTruthy()
    /* Nothing sends her on to the board once the check-in has loaded. */
    await new Promise((r) => setTimeout(r, 100))
    expect(where).toBe('/grounds/g-photos')
    expect(screen.getByRole('button', { name: 'Approve' })).toBeTruthy()
  })
})
