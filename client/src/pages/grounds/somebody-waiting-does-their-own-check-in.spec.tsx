import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { GroundParticipantPage } from './GroundParticipantPage'
import { groundsApi } from '@/api/grounds'

/**
 * SOMEBODY WAITING FOR AN ADMIN'S YES DOES THEIR OWN CHECK-IN (Hafsah, 26 November 2026; group C sixth review of round 4).
 *
 * Pia was added by a lead and waits for an admin to let her into the organisation. Every sentence she is shown says "You can do your own
 * check-in in the meantime", and her invitation lands on this page's Check-in tab, where the chat is. The server used to
 * refuse her this page, so the tab was never drawn. It now serves her the page narrowed to her own check-in and nothing else
 * (api: whatSomeoneHeldForASeatReads, why 'waiting'). This is that page, in the shape the server serves it, drawn for Pia.
 */
let me: any = { id: 'u-lead', role: 'MEMBER', firstName: 'Akua', email: 'lead@x.test' }
vi.mock('@/pages/chat/ChatPage', () => ({
  ChatPage: ({ checkInId, settled }: any) => <div data-testid="the-conversation" data-check-in={checkInId}>{settled}</div>,
}))
vi.mock('@/stores/auth', () => ({ useAuthStore: (sel: any) => sel({ user: me, isAuthenticated: true }) }))
vi.mock('@/api/grounds', () => ({
  groundsApi: { get: vi.fn(), getMySpecificity: vi.fn().mockResolvedValue(null), myTranscript: vi.fn().mockResolvedValue({ sessions: [] }), myNotes: vi.fn().mockResolvedValue([]), addMyNote: vi.fn(), checkInYourself: vi.fn() },
}))
vi.mock('@/api/reports', () => ({ reportsApi: { get: vi.fn().mockResolvedValue(null) } }))
vi.mock('@/api/participantRequests', () => ({ participantRequestsApi: { list: vi.fn().mockResolvedValue([]) } }))
vi.mock('@/api/documents', () => ({ documentsApi: { list: vi.fn() } }))
vi.mock('@/api/resolution', () => ({ resolutionApi: { get: vi.fn().mockResolvedValue(null), propose: vi.fn() } }))
vi.mock('@/api/conversation', () => ({ conversationApi: { remind: vi.fn() } }))
vi.mock('@/api/billing', () => ({ billingApi: { status: vi.fn().mockResolvedValue(null), getContributorCodeShareCard: vi.fn() } }))
const openSpy = vi.fn()
vi.mock('@/hooks/useOpenSession', () => ({
  useOpenSession: () => ({
    open: openSpy, opening: false, openFailed: false, openError: null, retryOpen: vi.fn(),
    paywall: { show: false, close: vi.fn(), freeExtensionAvailable: false, code: '', setCode: vi.fn(), codeMsg: null, setCodeMsg: vi.fn(), redeem: vi.fn(), claimFreeExtension: vi.fn(), createSubscription: vi.fn() },
  }),
}))


const WAITING = 'An admin has not let you into this organisation yet, so the board and the reports open once they do. You can do your own check-in in the meantime.'
const opensNow = { id: 'c-pia', sessionNumber: 1, status: 'NOT_STARTED', participantId: 'p-pia', availableFrom: new Date(Date.now() - 60_000).toISOString() }
/* Exactly the keys the server's narrowed page carries for somebody waiting, nothing more. */
const herPage = {
  id: 'g1', label: 'Launch week', status: 'ACTIVE', scenario: 'NEW_PROJECT', cadence: 'WEEKLY', timelineDays: 84, runsUntilEnded: false, organizationId: 'org1',
  participants: [{ id: 'p-pia', userId: 'u-pia', email: 'pia@studio.test', partyType: 'PARTICIPANT', accepted: true, firstName: 'Pia', checkIns: [opensNow] }],
  checkIns: [opensNow],
  objectives: [], commitments: [], contextItems: [], signals: [], contextNotes: [], settingsChanges: [],
  report: null, baseline: null, joinToken: null, brief: null, asks: {},
  viewerIsInitiator: false, viewerRunsThisGround: false, mayChangeSetup: false, heldForASeat: false, saying: WAITING,
}

function renderAt(path: string, route: string, page: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]}>
        <Routes><Route path={route} element={page} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('Pia, waiting to be let in, opening her invitation', () => {
  it('lands on her Check-in tab and her own check-in opens there', async () => {
    me = { id: 'u-pia', role: 'MEMBER', firstName: 'Pia', email: 'pia@studio.test' }
    ;(groundsApi.get as any).mockResolvedValue(herPage)
    const { container } = renderAt('/grounds/g1/p?tab=chat', '/grounds/:id/p', <GroundParticipantPage />)
    await waitFor(() => expect(openSpy).toHaveBeenCalledWith(expect.objectContaining({ id: 'c-pia' }), expect.anything()))
    expect(screen.getByText('Getting your first question.')).toBeTruthy()
    expect(container.textContent ?? '').not.toMatch(/Akua|Kwame|Baraka|Mo Test/)
  })
})
