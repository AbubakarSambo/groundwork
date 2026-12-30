import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { apiClient } from '@/api/client'
import { InvitePeople } from './InvitePeople'

/*
 * THE CHECK-INS THEY JOIN, CHOSEN AS THEY ARE INVITED (the 19 December demo run, F1.6): Patience invited the team from People with no way to say
 * which check-in each person belongs to. The open check-ins are listed to tick; the ones ticked go with the invitation.
 */
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }))
const wrap = (ui: any) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>)
beforeEach(() => {
  vi.restoreAllMocks()
  vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => ({
    data: url === '/users/organization/adding-people' ? { rolesYouMayGive: ['MEMBER', 'ADMIN'] }
      : url === '/grounds' ? [{ id: 'g1', label: 'Federal requests', status: 'ACTIVE' }, { id: 'g2', label: 'National Assembly', status: 'ACTIVE' }, { id: 'g3', label: 'Last year', status: 'CLOSED' }]
        : {},
  }) as any)
})

describe('inviting people to the check-ins they join', () => {
  it('lists the open check-ins and sends the ones ticked', async () => {
    const post = vi.spyOn(apiClient, 'post').mockImplementation(async (_u: string, body: any) => ({
      data: { preview: body.preview, seatsLeft: null, rows: [{ email: 'tunde@x.test', result: 'invited' }], summary: '1 person was invited.' },
    }) as any)
    wrap(<InvitePeople />)
    fireEvent.change(screen.getByLabelText('Write one person on each line, with their name, their email and their phone number. Or paste a list from a spreadsheet.'), { target: { value: 'Tunde Federal, tunde@x.test' } })
    fireEvent.click(await screen.findByLabelText('Federal requests'))
    expect(screen.queryByLabelText('Last year')).toBeNull()
    expect(screen.getByText('They’ll get a welcome from you to each check-in ticked, with a link to start.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Send their invitations' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/users/invitations', { pasted: 'Tunde Federal, tunde@x.test', preview: false, role: 'MEMBER', checkIns: ['g1'] }))
  })

  /* Recording 19, F1.6: after Send, "1 person was invited." sat below the list of ten places, out of view. */
  it('says what sending did straight under the form, before the places on the plan', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => ({
      data: url === '/users/organization/adding-people' ? { rolesYouMayGive: ['MEMBER'] }
        : url === '/billing/status' ? { people: { count: 5, cap: 10, inTheSeats: [] } }
          : url === '/grounds' ? [] : {},
    }) as any)
    vi.spyOn(apiClient, 'post').mockImplementation(async (_u: string, body: any) => ({
      data: { preview: body.preview, seatsLeft: null, rows: [{ email: 'tunde@x.test', result: 'invited' }], summary: '1 person was invited.' },
    }) as any)
    wrap(<InvitePeople />)
    await screen.findByText(/5 places left on your plan/)
    fireEvent.change(screen.getByLabelText('Write one person on each line, with their name, their email and their phone number. Or paste a list from a spreadsheet.'), { target: { value: 'Tunde Federal, tunde@x.test' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send their invitations' }))
    const said = await screen.findByText('1 person was invited.')
    const places = screen.getByText(/5 places left on your plan/)
    expect(said.compareDocumentPosition(places) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})
