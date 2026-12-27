import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

/**
 * "WELCOME BACK" IS ONLY FOR SOMEBODY WHO HAS BEEN BEFORE, AND NAMES THEM (recording 15, F1.8). Tunde opened his invitation from his
 * email for the first time ever and read "Welcome back - continuing as federal@halden-demo.test": his account was made when Patience
 * invited him, and the greeting was said to anybody with an account, by address. The server now says whether they have been here
 * before (beenHereBefore: an earlier visit confirmed their address), and the greeting names them.
 */
vi.mock('@/lib/whatsapp-is-on', () => ({ useWhatsAppIsOn: () => false }))
vi.mock('react-router-dom', async () => ({ ...(await vi.importActual<typeof import('react-router-dom')>('react-router-dom')), useNavigate: () => vi.fn() }))
vi.mock('@/api', () => ({ participantsApi: { preview: vi.fn(), accept: vi.fn() } }))
vi.mock('@/stores/auth', () => ({ useAuthStore: (sel: any) => sel({ setAuth: vi.fn() }) }))
vi.mock('@/api/auth', () => ({ authApi: { setPhoneNumber: vi.fn(async () => ({})), me: vi.fn() } }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }))

import { participantsApi } from '@/api'
import { toast } from 'sonner'
import { InvitePage } from './InvitePage'

const PREVIEW = { groundLabel: 'Federal requests', initiatorName: 'Fatima Bello', leadFirstName: 'Fatima', scenario: 'WORKPLAN', roleAsDescribed: null, alreadyAccepted: false, organisationName: 'Halden Abuja (demo)' }
const TUNDE = { id: 'u-tunde', email: 'federal@halden-demo.test', firstName: 'Tunde', lastName: 'Adeyemi' }

async function openAndAccept(beenHereBefore: boolean, user: any = TUNDE) {
  ;(participantsApi.preview as any).mockResolvedValue(PREVIEW)
  ;(participantsApi.accept as any).mockResolvedValue({ accessToken: 'jwt-1', user, groundId: 'g-fed', checkInId: 'ci-1', beenHereBefore })
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={['/invite?token=tkn-1']}><Routes><Route path="/invite" element={<InvitePage />} /></Routes></MemoryRouter>
    </QueryClientProvider>,
  )
  fireEvent.click(await screen.findByRole('button', { name: /Answer today’s check-in now/i }))
  await waitFor(() => expect(participantsApi.accept).toHaveBeenCalled())
}

describe('"Welcome back" on accepting an invitation (recording 15, F1.8)', () => {
  beforeEach(() => vi.clearAllMocks())

  it('Tunde, on his first visit, is not welcomed back, and his address is never put where his name goes', async () => {
    await openAndAccept(false)
    await new Promise((r) => setTimeout(r, 0))
    const said = (toast.info as any).mock.calls.map((c: any[]) => String(c[0]))
    expect(said.filter((t: string) => /welcome back/i.test(t))).toEqual([])
    expect(said.join(' ')).not.toContain('federal@halden-demo.test')
  })

  it('somebody who has been before is welcomed back by name', async () => {
    await openAndAccept(true)
    await waitFor(() => expect(toast.info).toHaveBeenCalledWith('Welcome back, Tunde.'))
  })

  it('and with no name on record, by no address either', async () => {
    await openAndAccept(true, { ...TUNDE, firstName: null })
    await waitFor(() => expect(toast.info).toHaveBeenCalledWith('Welcome back.'))
  })
})
