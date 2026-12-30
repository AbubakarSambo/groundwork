import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AppShell } from '@/components/gw/AppShell'
import { TodayPage } from './TodayPage'
import { apiClient } from '@/api/client'
import { useAuthStore } from '@/stores/auth'

/**
 * BARAKA'S SIDE MENU AND HIS TODAY SAY THE SAME NUMBER (Msingi round 5, R5-2). The side menu said "10 things need you" while the page
 * said "14 things, most important first", because the page added two more reads of its own. Both now draw the one list GET /today serves,
 * so the side menu's count, the page's count and the rows drawn are the same. Mounted together, with GET /today as the server serves
 * Baraka's list (each thing once, most important first), and read as he reads it.
 */
const BARAKA = { id: 'u-b', firstName: 'Baraka', lastName: 'Mutua', role: 'ADMIN', organizationId: 'o-msingi', organizationName: 'Msingi Foods' } as any
const row = (key: string, title: string, detail: string | null) => ({ key, kind: 'look', title, detail, action: { label: 'Open it', to: '/grounds/g-move' }, groundId: 'g-move', organizationId: 'o-msingi' })
const NEEDS = [
  row('outstanding-needs-you-0', 'Cold room at the Nakuru depot has about 2.3m at stake on the record and has stayed at Logged.', 'Today, Friday 13 November, is the latest useful day to act. It would cost 2,300,000. Kito is the one to act on it.'),
  row('board-decision-g-move-0', 'Tobi Adeyemi is waiting on the port for the release of the scanners for the Mombasa depot from a standards check.', 'They cannot move until it comes.'),
  row('board-decision-g-move-1', 'Nobody has an individual target against the 4 depots.', 'You should assign each depot this week.'),
  row('board-action-g-move-nobody-named-w', 'You need to find out who can provide the scanners for Mombasa depot that Lerato Nkosi is waiting for.', 'It was first said on 12 November.'),
  row('outstanding-needs-you-2', 'The yearly inspection from County health people at the Nakuru depot is due on 24 November 2026.', 'The latest useful day to act is Tuesday 24 November. Kito is the one to act on it.'),
]
const TODAY = { count: NEEDS.length, needs: NEEDS, line: null, comingUp: [], now: new Date(2026, 10, 13, 14, 0).toISOString() }

beforeEach(() => {
  vi.restoreAllMocks()
  vi.spyOn(apiClient, 'get').mockResolvedValue({ data: null } as any)
  useAuthStore.setState({ user: BARAKA, token: 't', isAuthenticated: true } as any)
})

function barakasToday(unfinished: unknown = null) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
  qc.setQueryData(['my-waiting'], { waiting: false })
  qc.setQueryData(['grounds'], [])
  qc.setQueryData(['today'], TODAY)
  qc.setQueryData(['my-organizations'], [{ id: 'o-msingi', name: 'Msingi Foods', role: 'ADMIN', active: true }])
  qc.setQueryData(['unfinished-setup'], unfinished)
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/today']}>
        <AppShell><TodayPage /></AppShell>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('Baraka’s side menu and Today count one list', () => {
  it('says "5 things need you" in the side menu and "5 things, most important first" on the page, with five rows drawn', async () => {
    const { container } = barakasToday()
    const rail = container.querySelector('.gw-sidebar-desktop') as HTMLElement
    expect(within(rail).getByText('5 things need you')).toBeTruthy()
    expect(await screen.findByText('5 things, most important first')).toBeTruthy()
    const list = screen.getByRole('list', { name: 'What needs you' })
    expect(list.querySelectorAll('.ds-row')).toHaveLength(5)
  })

  it('draws the rows in the order served, the cold room first and the port wait after it, each once', async () => {
    barakasToday()
    const list = await screen.findByRole('list', { name: 'What needs you' })
    const titles = [...list.querySelectorAll('.ds-row .ds-text-card')].map((t) => t.textContent)
    expect(titles).toEqual(NEEDS.map((n) => n.title))
    expect(titles.filter((t) => /cold room/i.test(t ?? ''))).toHaveLength(1)
  })

  /* 20-day run, day 01, D-029: Lerato's side menu said 2 while Today said 3, because Today also counts a setup she left unfinished. */
  it('counts a setup left unfinished in the side menu too, so both say the same number', async () => {
    const { container } = barakasToday({ onboardingHistory: [{ role: 'user', content: 'A check-in on the clay supply agreement.' }], onboardingSelections: { initial: 'Clay supply agreement' } })
    const rail = container.querySelector('.gw-sidebar-desktop') as HTMLElement
    expect(await within(rail).findByText('6 things need you')).toBeTruthy()
    expect(await screen.findByText('6 things, most important first')).toBeTruthy()
    expect(screen.getByRole('list', { name: 'What needs you' }).children).toHaveLength(6)
  })
})
