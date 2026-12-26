import { describe, it, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { apiClient } from '@/api/client'
import { OpsDeploymentPage } from './OpsSellingPages'

/*
 * 20-day run day 01, D-018: nine organisations had signed up and /ops/deployment said "Nobody is being deployed." As ops staff read it, every
 * company that has signed up is listed, with how far it has got and what it has asked for, above the deployments.
 */
describe('the switchboard, as ops staff read it', () => {
  it('lists every company that has signed up, how far it has got, and its coaching request', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/ops/signed-up') return { data: [
        { id: 'tausi', name: 'Tausi Pottery', signedUpAt: '2027-01-11T08:00:00Z', howFar: 'Its people have checked in 5 times, and it is not paying yet.', asked: 'It has asked for coaching, and nobody has closed that yet.' },
        { id: 'kodi', name: 'Kodi Labs', signedUpAt: '2027-01-10T08:00:00Z', howFar: 'It has signed up, and nothing else has happened yet.', asked: null },
      ] } as any
      if (url === '/ops/deployments') return { data: [] } as any
      return { data: null } as any
    })
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><OpsDeploymentPage /></MemoryRouter></QueryClientProvider>)
    const list = within(await screen.findByRole('region', { name: 'Companies that have signed up' }))
    expect(await list.findByText('Tausi Pottery')).toBeTruthy()
    expect(list.getByText('Its people have checked in 5 times, and it is not paying yet.')).toBeTruthy()
    expect(list.getByText('It has asked for coaching, and nobody has closed that yet.')).toBeTruthy()
    expect(list.getByText('Kodi Labs')).toBeTruthy()
    expect(list.getByText('Nothing yet.')).toBeTruthy()
    expect(screen.queryByText(/Nobody is being deployed/)).toBeNull()
    expect(await screen.findByText('No deployment has been started yet. Start one for a company above once it converts.')).toBeTruthy()
  })
})
