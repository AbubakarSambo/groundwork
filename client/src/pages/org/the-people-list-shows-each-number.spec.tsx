import { describe, it, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { apiClient } from '@/api/client'

/**
 * EACH PERSON'S PHONE NUMBER IS ON THE PEOPLE LIST ITSELF (recording 15, F1.6). The new list put each number inside the row, behind its
 * arrow, so an admin opened each person to read one. Hafsah's standard: phone numbers are always shown and editable under People. Each row
 * now carries the number and its Change on the row, outside the part that opens.
 */
vi.mock('@/stores/auth', () => ({ useAuthStore: (sel?: any) => { const s = { user: { id: 'patience', role: 'ADMIN', organizationName: 'Halden Abuja (demo)' } }; return sel ? sel(s) : s } }))
vi.mock('@/lib/whatsapp-is-on', () => ({ useWhatsAppIsOn: () => false }))
vi.mock('@/lib/the-design-pass', async (orig) => ({ ...(await orig() as any), useTheDesignPass: () => true }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }))

const PEOPLE = [
  { id: 'tunde', email: 'federal@halden-demo.test', firstName: 'Tunde', lastName: 'Adeyemi', role: 'MEMBER', isEmailVerified: false, state: 'invited', phoneNumber: '+2347000000114', phoneLine: '+2347000000114, not connected yet.', checkInsOn: 1, checkInsAnswered: 0, level: null, team: null, reportsTo: null, checkIns: [{ id: 'fed', label: 'Federal requests', runsIt: false }] },
  { id: 'ngozi', email: 'assembly@halden-demo.test', firstName: 'Ngozi', lastName: 'Eze', role: 'MEMBER', isEmailVerified: false, state: 'invited', phoneNumber: null, checkInsOn: 1, checkInsAnswered: 0, level: null, team: null, reportsTo: null, checkIns: [{ id: 'nass', label: 'National Assembly', runsIt: false }] },
]

describe('the People list, as Patience (an admin) reads it', () => {
  it('shows each person\'s number, or that there is none, with Change or Add, on the row and not only inside it', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.startsWith('/users?')) return { data: { data: PEOPLE, meta: { total: PEOPLE.length } } } as any
      if (url === '/users/organization/owner') return { data: { ownerUserId: 'abubakar' } } as any
      if (url === '/billing/status') return { data: { people: { count: 2, cap: 10 } } } as any
      return { data: [] } as any
    })
    const { EveryoneHere } = await import('./EveryoneHere')
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter><EveryoneHere orgName="Halden Abuja (demo)" ownerId="abubakar" /></MemoryRouter>
      </QueryClientProvider>,
    )
    const rowOf = async (name: string) => (await screen.findByText(name)).closest('[role="listitem"]') as HTMLElement
    const onTheRow = (row: HTMLElement) => row.querySelector(':scope > .nl-or-act') as HTMLElement
    const tunde = onTheRow(await rowOf('Tunde Adeyemi'))
    const ngozi = onTheRow(await rowOf('Ngozi Eze'))
    console.log(`PATIENCE READS ON EACH ROW\nTunde Adeyemi: ${tunde.textContent?.trim()}\nNgozi Eze: ${ngozi.textContent?.trim()}`)
    expect(within(tunde).getByText(/\+2347000000114, not connected yet\./)).toBeTruthy()
    expect(within(tunde).getByRole('button', { name: 'Change the phone number for Tunde' })).toBeTruthy()
    expect(within(ngozi).getByText(/No phone number yet\./)).toBeTruthy()
    expect(within(ngozi).getByRole('button', { name: 'Add the phone number for Ngozi' })).toBeTruthy()
    /* Said once: the number is not repeated inside the part that opens. */
    expect((await rowOf('Tunde Adeyemi')).querySelectorAll('[data-testid="their-number"]')).toHaveLength(1)
  })
})
