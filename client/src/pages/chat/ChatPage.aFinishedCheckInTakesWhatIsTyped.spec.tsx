import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ChatPage } from './ChatPage'
import { conversationApi, streamMessage } from '@/api/conversation'

/**
 * D-329A (20-day run, day 01, retest 17, Halima on D1V Office plants care). Her one-time check-in closed after one question; she typed her
 * price, day and terms and read "This check-in is finished, so I did not add what you typed. Anything new can go in your next check-in.", and
 * none of it was kept. A finished check-in now takes what is typed into its own record (the server reopens it, aFinishedSessionTakesWords).
 * This replaces run 5's test (19 November), which pinned the refusal.
 */
vi.mock('@/stores/auth', () => ({
  useAuthStore: (sel: any) => sel({ user: { id: 'u1', firstName: 'Rukia', email: 'rukia@x.test' } }),
}))
vi.mock('@/api/conversation', () => ({
  conversationApi: { transcript: vi.fn(), open: vi.fn(), complete: vi.fn(), send: vi.fn() },
  streamMessage: vi.fn(),
}))
vi.mock('@/api/documents', () => ({ documentsApi: { upload: vi.fn() } }))

function renderChat() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/checkin/ci1']}>
        <Routes><Route path="/checkin/:checkInId" element={<ChatPage />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const TERMS = 'GHS 450 a month, every Tuesday, and if a plant dies we replace it at our cost. Six months to start.'

describe('typing into a check-in that is already finished', () => {
  it('sends what Halima typed into that check-in, and never says it was not added', { timeout: 20000 }, async () => {
    ;(conversationApi.transcript as any).mockResolvedValue({
      checkIn: { status: 'COMPLETED', sessionNumber: 1, groundId: 'g1' },
      mayCompleteAfter: 3,
      turns: [{ id: 't0', role: 'AI', content: 'What would you charge each month to water and look after the twelve office plants?' }],
    })
    ;(streamMessage as any).mockResolvedValue({ started: true, reply: 'Thank you, Halima. I have added that.' })
    renderChat()
    await screen.findByText(/What would you charge each month/, {}, { timeout: 6000 })
    const box = screen.getByPlaceholderText(/Type your answer|Add/i) as HTMLTextAreaElement
    fireEvent.change(box, { target: { value: TERMS } })
    fireEvent.keyDown(box, { key: 'Enter' })
    await vi.waitFor(() => expect((streamMessage as any).mock.calls.some((c: any[]) => c.includes('ci1') && c.some((x: any) => x === TERMS || (typeof x === 'object' && JSON.stringify(x ?? '').includes('GHS 450'))))).toBe(true), { timeout: 6000 })
    expect(screen.queryByText(/so I did not add what you typed/)).toBeNull()
  })
})
