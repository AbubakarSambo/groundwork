import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TeamBoardsPage } from './TeamBoardsPage'
import { groundsApi } from '@/api/grounds'

/** Team boards is one list, running first, and each board opens on its own page, where it has tabs of its own (23 December). */
vi.mock('@/api/grounds', () => ({ groundsApi: { list: vi.fn() } }))

function open(at = '/boards') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[at]}>
        <Routes>
          <Route path="/boards" element={<TeamBoardsPage />} />
          <Route path="/grounds/:id/board" element={<p>one board</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}
const TWO = [
  { id: 'g1', label: 'Weekly sales push, Nairobi', hasBoard: true, closedAt: null },
  { id: 'g2', label: 'Get a project back on track', hasBoard: true, closedAt: '2026-10-01' },
  { id: 'g3', label: 'Not answered yet', hasBoard: false, closedAt: null },
]

describe('Team boards', () => {
  it('lists every board there is, each opening its own page, and none that does not exist yet', async () => {
    ;(groundsApi.list as any).mockResolvedValue(TWO)
    open()
    expect(await screen.findByRole('link', { name: 'Weekly sales push, Nairobi' })).toHaveAttribute('href', '/grounds/g1/board')
    expect(screen.getByRole('link', { name: 'Get a project back on track' })).toHaveAttribute('href', '/grounds/g2/board')
    expect(screen.queryByText('Not answered yet')).toBeNull()
  })

  it('a link that names a board opens it', async () => {
    ;(groundsApi.list as any).mockResolvedValue(TWO)
    open('/boards?ground=g2')
    expect(await screen.findByText('one board')).toBeTruthy()
  })
})
