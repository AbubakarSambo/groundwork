import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Routes, Route, Link } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

/**
 * HOME IS TODAY (C1, U.5), AS IN THE PROTOTYPE. Signed in, the root opens Today, and so does the
 * first page after signing in, unless an organisation is offered first. The check-ins list keeps its
 * own address, and opening it on purpose opens it.
 */
vi.mock('@/pages/grounds/GroundsListPage', () => ({ GroundsListPage: () => <p>The check-ins list</p> }))
vi.mock('@/components/gw/your-organisations', async (orig) => ({
  ...(await orig<any>()),
  useYourOrganisations: () => ({ myOrgs: [{ id: 'o1', name: 'Baridi', role: 'MEMBER', active: true }], loaded: true }),
}))
vi.mock('@/api/auth', async (orig) => {
  const real = await orig<any>()
  return {
    ...real,
    authApi: {
      ...real.authApi,
      whereCanIJoin: vi.fn(async () => ({ byDomain: [] })),
      /* B-202's own check, run at this same choke point: nobody here is waiting to be let in. */
      myWaiting: vi.fn(async () => ({ waiting: false })),
    },
  }
})
import { HomeOrChooseAnOrganisation } from './App'
import { justSignedIn } from '@/lib/choose-an-organisation'

function at(path: string, home?: 'today' | 'list') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/" element={<HomeOrChooseAnOrganisation home={home} />} />
          <Route path="/grounds" element={<HomeOrChooseAnOrganisation home={home} />} />
          <Route path="/today" element={<p>Today</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => { window.sessionStorage.clear() })

describe('where a signed-in person lands', () => {
  it('the root opens Today', async () => {
    at('/', 'today')
    expect(await screen.findByText('Today')).toBeTruthy()
  })

  it('right after signing in, the first page is Today, even though sign-in sent them to the list', async () => {
    justSignedIn()
    at('/grounds')
    expect(await screen.findByText('Today')).toBeTruthy()
  })

  /* D-12-R16-07 (retest 16): Grace's sign-in went straight to Today, and her first press on Check-ins went back to Today, with no reason. */
  it('signed in straight to Today, a press on Check-ins opens the check-ins list', async () => {
    justSignedIn()
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/today']}>
          <Routes>
            <Route path="/grounds" element={<HomeOrChooseAnOrganisation />} />
            <Route path="/today" element={<Link to="/grounds">Check-ins</Link>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )
    fireEvent.click(screen.getByText('Check-ins'))
    expect(await screen.findByText('The check-ins list')).toBeTruthy()
  })

  it('the check-ins list, opened on purpose, is the check-ins list', async () => {
    at('/grounds')
    expect(await screen.findByText('The check-ins list')).toBeTruthy()
  })
})
