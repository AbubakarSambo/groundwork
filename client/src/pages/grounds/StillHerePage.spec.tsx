import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const who = vi.fn()
const off = vi.fn()
vi.mock('@/api/grounds', () => ({ groundsApi: { whoIsStillHere: (...a: any[]) => who(...a), takeSomebodyOff: (...a: any[]) => off(...a) } }))
import { StillHerePage } from './StillHerePage'

const at = (answer: string) => render(
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={[`/grounds/g1/still-here/p1?answer=${answer}`]}>
      <Routes><Route path="/grounds/:id/still-here/:participantId" element={<StillHerePage />} /></Routes>
    </MemoryRouter>
  </QueryClientProvider>,
)
beforeEach(() => { who.mockReset(); off.mockReset(); who.mockResolvedValue({ firstName: 'Rita', checkIn: 'Kijani Cooling, sales', off: false }) })

describe('should I keep asking Rita?', () => {
  it('no: asks once more, and only the button takes her off', async () => {
    off.mockResolvedValue({ participantId: 'p1', name: 'Rita' })
    at('no')
    expect(await screen.findByText('Stop asking Rita?')).toBeTruthy()
    expect(screen.getByText('Everything they already told me is kept.')).toBeTruthy()
    expect(off).not.toHaveBeenCalled()
    fireEvent.click(screen.getByText('Stop asking Rita'))
    expect(await screen.findByText('I have stopped asking Rita')).toBeTruthy()
    expect(off).toHaveBeenCalledWith('g1', 'p1')
  })

  it('yes: asks once more, and writes nothing', async () => {
    at('yes')
    expect(await screen.findByText('Keep asking Rita?')).toBeTruthy()
    fireEvent.click(screen.getByText('Keep asking Rita'))
    expect(await screen.findByText('I will keep asking Rita')).toBeTruthy()
    expect(off).not.toHaveBeenCalled()
  })

  it('says so when she is already off', async () => {
    who.mockResolvedValue({ firstName: 'Rita', checkIn: 'Kijani Cooling, sales', off: true })
    at('no')
    expect(await screen.findByText('Rita is already off this check-in')).toBeTruthy()
    expect(screen.queryByText('Stop asking Rita')).toBeNull()
  })

  it('shows the server’s own refusal to somebody who does not run it', async () => {
    who.mockRejectedValue({ response: { status: 403, data: { message: 'Only the person who runs this check-in can.' } } })
    at('no')
    await waitFor(() => expect(screen.getByText('Only the person who runs this check-in can.')).toBeTruthy())
  })
})
