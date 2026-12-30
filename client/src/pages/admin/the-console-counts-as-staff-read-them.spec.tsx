import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { UsageTab, OrgsTab, RecentActivity } from './AdminPage'
import { apiClient } from '@/api/client'

/**
 * THE CONSOLE'S COUNTS, AS STAFF READ THEM (20-day run day 01, D-016).
 *
 * "Check-ins created 4" sat beside "Check-ins completed 36": one word for two things, so the numbers seemed to
 * disagree. A check-in is the thing people answer; each answer is a time somebody checked in. And our own
 * organisation read "Groundwork staffours - not counted", a chip run into its name. Each is now said in its own words.
 */
describe('the console says one word for each thing', () => {
  it('the usage tab counts check-ins created and the times people checked in, under different words', () => {
    render(<UsageTab data={{ range: 'all', since: null, sessionsLast14Days: [], sessionsCompleted: 36, checkInsCreated: 4, reportsReleased: 2, eventTotals: {} }} />)
    expect(screen.getByText('Check-ins created')).toBeTruthy()
    expect(screen.getByText('Times people checked in')).toBeTruthy()
    expect(screen.queryByText('Check-ins completed')).toBeNull()
    expect(screen.getByText('Times people checked in over the last 14 days')).toBeTruthy()
  })

  it('our own organisation says, in a sentence, that it is not counted', () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: {} } as any)
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(<QueryClientProvider client={qc}><MemoryRouter><OrgsTab orgs={[{ id: 'o1', name: 'Groundwork staff', slug: 'gw', email: 'x@y.test', billingActive: false, careFeeStatus: 'NONE', isInternal: true, groundCount: 0, userCount: 1, lastActivity: null, createdAt: '2026-01-01' }]} /></MemoryRouter></QueryClientProvider>)
    expect(screen.getByRole('button', { name: 'Groundwork staff' })).toBeTruthy()
    expect(screen.getByText('This organisation is ours, so it is not counted in the numbers.')).toBeTruthy()
    expect(screen.queryByText(/ours - not counted/)).toBeNull()
  })

  /* D-028 (retest 1 of D-016): Recent activity read "GROUND CREATED" and "CHECKIN COMPLETED", raw codes in two more words for one thing. */
  it('recent activity says what happened in a sentence, in the same words as the counts, and shows no code', () => {
    const at = new Date().toISOString()
    render(<RecentActivity events={[
      { type: 'ground_created', at, orgSlug: 'kiln', groundLabel: 'Glaze orders', said: 'The check-in “Glaze orders” was created at Kiln and Clay.' },
      { type: 'checkin_completed', at, orgSlug: 'kiln', groundLabel: 'Glaze orders', detail: 'Session 2', said: 'Somebody at Kiln and Clay checked in on “Glaze orders”.' },
    ]} />)
    expect(screen.getByText('The check-in “Glaze orders” was created at Kiln and Clay.')).toBeTruthy()
    expect(screen.getByText('Somebody at Kiln and Clay checked in on “Glaze orders”.')).toBeTruthy()
    const page = document.body.textContent ?? ''
    for (const code of ['ground created', 'checkin completed', 'GROUND', 'CHECKIN']) expect(page.toLowerCase()).not.toContain(code.toLowerCase())
  })
})
