import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

/* 20-day run day 01, D-020: Lerato says Tausi Pottery works on Nairobi time, in Settings, as an admin reads it. */
vi.mock('@/api/client', () => ({ apiClient: { get: vi.fn(), patch: vi.fn() } }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
import { apiClient } from '@/api/client'
import { TheOrganisationsTimeZone } from './TheOrganisationsTimeZone'
import { FieldRows } from '@/components/gw/ui'

describe('your organisation’s time zone', () => {
  it('reads the zone in use and why, and an admin sets it by saying the city', async () => {
    ;(apiClient.get as any).mockResolvedValue({ data: { timeZone: null, inUse: 'Africa/Lagos', says: 'Nobody has set your organisation’s time zone yet, so Groundwork uses Africa/Lagos. Change it to the zone your people work in.' } })
    ;(apiClient.patch as any).mockResolvedValue({ data: { timeZone: 'Africa/Nairobi', inUse: 'Africa/Nairobi', says: 'Your organisation’s days run on Africa/Nairobi time. Check-ins open, and reports and boards are dated, in it.' } })
    render(<QueryClientProvider client={new QueryClient()}><FieldRows><TheOrganisationsTimeZone /></FieldRows></QueryClientProvider>)
    expect(await screen.findByText('Africa/Lagos')).toBeTruthy()
    expect(screen.getByText('Nobody has set your organisation’s time zone yet, so Groundwork uses Africa/Lagos. Change it to the zone your people work in.')).toBeTruthy()
    fireEvent.click(screen.getByText('Change'))
    fireEvent.change(screen.getByLabelText('Time zone'), { target: { value: 'Nairobi' } })
    fireEvent.click(screen.getByText('Save'))
    await waitFor(() => expect(apiClient.patch).toHaveBeenCalledWith('/users/organization/time-zone', { timeZone: 'Nairobi' }))
    expect(await screen.findByText('Africa/Nairobi')).toBeTruthy()
    expect(screen.getByText('Your organisation’s days run on Africa/Nairobi time. Check-ins open, and reports and boards are dated, in it.')).toBeTruthy()
  })
})
