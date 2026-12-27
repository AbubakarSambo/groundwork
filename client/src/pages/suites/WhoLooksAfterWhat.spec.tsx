import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

/* Polish round 1 (26 October): Wanjiru makes Njeri the finance person on the Suites page; a lead is offered nothing. */
let role = 'ADMIN'
vi.mock('@/stores/auth', () => ({ useAuthStore: (sel: any) => sel({ user: { role } }) }))
vi.mock('@/api/client', () => ({ apiClient: { get: vi.fn(), put: vi.fn() } }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
import { apiClient } from '@/api/client'
import { WhoLooksAfterWhat } from './WhoLooksAfterWhat'

const DUTIES = { organisation: [{ key: 'finance', ask: 'Who looks after finance?', holder: null }], people: [{ id: 'u-njeri', name: 'Njeri Wambui' }], said: [] }
const draw = () => render(<QueryClientProvider client={new QueryClient()}><WhoLooksAfterWhat /></QueryClientProvider>)

describe('who looks after what', () => {
  it('an admin names Njeri as the finance person', async () => {
    role = 'ADMIN'
    ;(apiClient.get as any).mockResolvedValue({ data: DUTIES })
    ;(apiClient.put as any).mockResolvedValue({ data: { ...DUTIES, organisation: [{ ...DUTIES.organisation[0], holder: { id: 'u-njeri', name: 'Njeri Wambui' } }] } })
    draw()
    fireEvent.change(await screen.findByLabelText('Who looks after finance?'), { target: { value: 'u-njeri' } })
    await waitFor(() => expect(apiClient.put).toHaveBeenCalledWith('/suites/duties', { finance: 'u-njeri' }))
  })

  it('an admin names Brian to approve in Tomas’s place from 18 to 22 January, and reads it listed in a full sentence (Hafsah, 14 December 2026)', async () => {
    role = 'ADMIN'
    const people = [{ id: 'u-tomas', name: 'Tomas Okello' }, { id: 'u-brian', name: 'Brian Otieno' }]
    const listed = { forUserId: 'u-tomas', standInUserId: 'u-brian', from: '2027-01-18', until: '2027-01-22', said: 'Brian Otieno approves in Tomas Okello’s place from 18 to 22 January 2027.' }
    ;(apiClient.get as any).mockResolvedValue({ data: { ...DUTIES, people, standIns: [listed] } })
    ;(apiClient.put as any).mockResolvedValue({ data: {} })
    draw()
    expect(await screen.findByText('Brian Otieno approves in Tomas Okello’s place from 18 to 22 January 2027.')).toBeTruthy()
    expect(screen.getByText('On the days you choose, the requests that would go to the person who is away go to the person you name, and only those. After the last day they go back by themselves.')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Who will be away?'), { target: { value: 'u-tomas' } })
    fireEvent.change(screen.getByLabelText('Who approves in their place?'), { target: { value: 'u-brian' } })
    fireEvent.change(screen.getByLabelText('First day'), { target: { value: '2027-01-18' } })
    fireEvent.change(screen.getByLabelText('Last day'), { target: { value: '2027-01-22' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(apiClient.put).toHaveBeenCalledWith('/suites/duties/stand-in', { forUserId: 'u-tomas', standInUserId: 'u-brian', from: '2027-01-18', until: '2027-01-22' }))
    fireEvent.click(screen.getByRole('button', { name: 'End it now' }))
    await waitFor(() => expect(apiClient.put).toHaveBeenCalledWith('/suites/duties/stand-in', { forUserId: 'u-tomas', standInUserId: null }))
  })

  it('a lead is shown nothing, and nothing is asked of the server', async () => {
    role = 'LEAD'
    ;(apiClient.get as any).mockClear()
    draw()
    expect(screen.queryByText('Who looks after what')).toBeNull()
    expect(apiClient.get).not.toHaveBeenCalled()
  })
})
