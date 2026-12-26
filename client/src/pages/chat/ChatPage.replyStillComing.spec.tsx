import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ChatPage } from './ChatPage'
import { conversationApi } from '@/api/conversation'
import { groundsApi } from '@/api/grounds'

/**
 * D-255A, retest 11. Halima's last answer took over two minutes to be answered; she reloaded in that wait, and the page then waited on
 * nothing, so the reply reached her only on another reload. Loaded ending on her own message, the page says Your assistant is writing and
 * reads the conversation again until the reply is there.
 */
vi.mock('@/stores/auth', () => ({
  useAuthStore: (sel: any) => sel({ user: { id: 'u1', firstName: 'Esther', email: 'esther@kijani.test' } }),
}))
vi.mock('@/api/conversation', () => ({
  conversationApi: {
    transcript: vi.fn(),
    open: vi.fn(),
    complete: vi.fn(),
    artifact: vi.fn().mockResolvedValue({ artifact: null }),
  },
  streamMessage: vi.fn(),
}))
vi.mock('@/api/documents', () => ({ documentsApi: { upload: vi.fn() } }))
vi.mock('@/api/grounds', () => ({
  groundsApi: {
    get: vi.fn().mockResolvedValue({ id: 'g1', label: 'Weekly sales push, Nairobi', aTeamReportComes: false, report: null, checkIns: [] }),
    getMyCheckinStatus: vi.fn().mockResolvedValue({ checkIns: [] }),
  },
}))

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

beforeEach(() => {
  vi.clearAllMocks()
  ;(groundsApi.get as any).mockResolvedValue({ id: 'g1', label: 'Weekly sales push, Nairobi', aTeamReportComes: false, report: null, checkIns: [] })
  ;(groundsApi.getMyCheckinStatus as any).mockResolvedValue({ checkIns: [] })
  ;(conversationApi.artifact as any).mockResolvedValue({ artifact: null })
})

describe('D-255A: a reply still being written when the page loads arrives without another reload', () => {
  it('says Your assistant is writing, then shows the reply once it is saved', async () => {
    const asked = { id: 't1', role: 'AI', content: 'Where do things stand on your side for signing on Friday?' }
    const hers = { id: 't2', role: 'PERSON', content: 'Our director has signed our copy already. That is all from me.' }
    const reply = { id: 't3', role: 'AI', content: 'Here is what I have from what you said today. Is any of that wrong?' }
    ;(conversationApi.transcript as any)
      .mockResolvedValueOnce({ checkIn: { status: 'IN_PROGRESS', sessionNumber: 1, groundId: 'g1' }, turns: [asked, hers] })
      .mockResolvedValue({ checkIn: { status: 'IN_PROGRESS', sessionNumber: 1, groundId: 'g1' }, turns: [asked, hers, reply] })
    renderChat()
    expect(await screen.findByText(/Your assistant is writing/, {}, { timeout: 5000 })).toBeTruthy()
    expect(await screen.findByText(/Is any of that wrong\?/, {}, { timeout: 12000 })).toBeTruthy()
    await waitFor(() => expect(screen.queryByText(/Your assistant is writing/)).toBeNull(), { timeout: 5000 })
    expect(conversationApi.open).not.toHaveBeenCalled()
  }, 20000)
})
