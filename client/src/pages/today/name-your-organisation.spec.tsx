import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { NameYourOrganisation } from './NameYourOrganisation'
import { useAuthStore } from '@/stores/auth'

/**
 * PEOPLE SIGNING UP WERE LEFT AS "HAFSAH'S WORKSPACE" (Hafsah, 26 October 2026). An admin whose organisation still has the name
 * Groundwork made up is asked for the real one on Today; anybody else, or an organisation with a real name, sees nothing.
 */
vi.mock('@/api/auth', () => ({ authApi: { renameOrganization: vi.fn() } }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
import { authApi } from '@/api/auth'

/* Whether the name was made up is the server's fact (`organizationNameMadeUp`), never read from the name's letters (D-008). */
function as(role: 'ADMIN' | 'MEMBER', organizationName: string, email = 'hafsah@gmail.com', organizationNameMadeUp = /workspace$/i.test(organizationName)) {
  useAuthStore.setState({ user: { id: 'u1', role, organizationId: 'o1', firstName: 'Hafsah', organizationName, organizationNameMadeUp, email }, token: 't', isAuthenticated: true } as any)
}
const show = () => render(<QueryClientProvider client={new QueryClient()}><NameYourOrganisation /></QueryClientProvider>)

beforeEach(() => { vi.clearAllMocks(); sessionStorage.clear() })

describe('on Today', () => {
  it('Hafsah, an admin of "Hafsah\'s workspace", names it Coamana', async () => {
    as('ADMIN', "Hafsah's workspace")
    vi.mocked(authApi.renameOrganization).mockResolvedValue({ id: 'o1', name: 'Coamana' })
    show()
    expect(screen.getByText('What is your organisation called?')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Your organisation’s name'), { target: { value: 'Coamana' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save the name' }))
    await waitFor(() => expect(authApi.renameOrganization).toHaveBeenCalledWith('Coamana'))
    await waitFor(() => expect(useAuthStore.getState().user?.organizationName).toBe('Coamana'))
    expect(screen.queryByText('What is your organisation called?')).toBeNull()
  })
  it('a member is not asked', () => {
    as('MEMBER', "Hafsah's workspace"); show()
    expect(screen.queryByText('What is your organisation called?')).toBeNull()
  })
  it('an organisation with a real name is not asked', () => {
    as('ADMIN', 'Baridi Appliances'); show()
    expect(screen.queryByText('What is your organisation called?')).toBeNull()
  })
  it('"Not now" hides it for now', () => {
    as('ADMIN', 'My workspace'); show()
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }))
    expect(screen.queryByText('What is your organisation called?')).toBeNull()
  })
})

/*
 * UPDATED 14 December 2026 (20-day run, D-008). This block checked that the name's letters matching the email domain made it a guess.
 * That guess was the defect: Kodi Labs, Tausi Pottery and Mawe Farms were asked for ever. The fact now comes from the record, so the
 * tests say what each admin reads for each fact, whatever the letters.
 */
describe('a name is asked for only when the record says Groundwork made it up', () => {
  it('"Kisumulamps", left as suggested from achieng@kisumulamps.test, is made up, and Achieng is asked', () => {
    as('ADMIN', 'Kisumulamps', 'achieng@kisumulamps.test', true); show()
    expect(screen.getByText('What is your organisation called?')).toBeInTheDocument()
    expect(screen.getByText(/It is called “Kisumulamps” for now\. Give it your organisation’s real name, so your team sees it everywhere\./)).toBeInTheDocument()
  })
  it.each([
    ['Kodi Labs', 'wanjiru@kodilabs.test'],
    ['Tausi Pottery', 'lerato@tausipottery.test'],
    ['Mawe Farms', 'kofi@mawefarms.test'],
    ['Kisumulamps', 'achieng@kisumulamps.test'],
  ])('"%s", given by a person, is never asked about, even with the letters of %s', (name, email) => {
    as('ADMIN', name, email, false); show()
    expect(screen.queryByText('What is your organisation called?')).toBeNull()
    expect(screen.queryByText(/for now/)).toBeNull()
  })
  it('Kofi saves "Mawe Farms" and is not asked again', async () => {
    as('ADMIN', 'Mawefarms', 'kofi@mawefarms.test', true)
    vi.mocked(authApi.renameOrganization).mockResolvedValue({ id: 'o1', name: 'Mawe Farms' })
    show()
    fireEvent.change(screen.getByLabelText('Your organisation’s name'), { target: { value: 'Mawe Farms' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save the name' }))
    await waitFor(() => expect(useAuthStore.getState().user?.organizationNameMadeUp).toBe(false))
    expect(screen.queryByText('What is your organisation called?')).toBeNull()
  })
})
