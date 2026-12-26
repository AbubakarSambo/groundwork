import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/api/grounds', () => ({ groundsApi: { get: vi.fn(() => new Promise(() => {})) } }))
vi.mock('./GroundAdminPage', () => ({ GroundAdminPage: () => <p>The Check-in tab</p> }))
vi.mock('./GroundParticipantPage', () => ({ GroundParticipantPage: () => <p>The Check-in tab</p> }))
import { GroundPage } from './GroundPage'

/* D-310A: a check-in opened at ?tab=board showed the Check-in tab with an empty note box. The board is its own address. */
describe('a link to a check-in at ?tab=board', () => {
  it('opens the board, not the Check-in tab', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/grounds/g1?tab=board']}>
          <Routes>
            <Route path="/grounds/:id" element={<GroundPage />} />
            <Route path="/grounds/:id/board" element={<p>The board</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )
    expect(screen.getByText('The board')).toBeTruthy()
    expect(screen.queryByText('The Check-in tab')).toBeNull()
  })
})
