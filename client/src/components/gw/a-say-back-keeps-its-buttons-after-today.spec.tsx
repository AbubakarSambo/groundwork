import { describe, it, expect, vi, beforeEach } from 'vitest'
import { askIsReady } from '@/test/ask-is-ready'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AskGroundwork } from './AskGroundwork'
import type { AskPage as AskPageData } from '@/api/ask'

/**
 * THE ROLE INTERVIEW'S SAY-BACK KEEPS ITS YES AND NO (20-day run, day 16, retest 8, D-16-R8-03). Mercy's four answers were said back, she
 * went to Today and came back, and the say-back was there without its buttons. At 1280 Lilian's first say-back kept its buttons beside
 * the second one until she saved. The buttons now come from the say-back the server says still waits, and are drawn once, on the newest.
 */
vi.mock('@/api/ask', () => ({ askApi: { mine: vi.fn(), ask: vi.fn(), answer: vi.fn() } }))
import { askApi } from '@/api/ask'

const SAY_BACK = 'You said you own "Staff records and leave for the whole department, and since October all the casual labour contracts for the field teams", you decide "Leave dates for anyone below deputy director", you depend on "the deputy directors", and "every casual labourer" depend on you. You changed what you own, and I keep what you said when you changed it. Shall I save this for the role map?'

const MERCY: AskPageData = {
  canAsk: true,
  about: [],
  turns: [
    { from: 'you', says: 'Every casual labourer waiting on a contract before they can start.', at: '2027-01-16T01:39:00Z' },
    { from: 'groundwork', says: SAY_BACK, at: '2027-01-16T01:39:01Z' },
  ],
  sayBack: { proposalId: 'iv-mercy', summary: SAY_BACK },
  askName: 'Mercy\'s assistant',
  caption: 'Helps you navigate your Mavuno Desk',
  addLine: '',
  welcome: null,
  starters: ['What are the company\'s priorities right now?'],
}

function chat() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/chat']}>
        <AskGroundwork pollIntervalMs={1} pollTimeoutMs={30} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('Mercy comes back to Chat while her say-back waits', () => {
  it('reads the say-back once, with Yes and No under it, and Yes answers it', async () => {
    vi.mocked(askApi.mine).mockResolvedValue(MERCY)
    vi.mocked(askApi.answer).mockResolvedValue({ lane: 'role_interview', composedBy: 'rules', blocks: [{ type: 'text', body: 'I have saved this for the role map. It shows what the Human resource management officer job owns. It is about the job and not about you.' }] })
    chat()
    await askIsReady()
    expect(await screen.findAllByText(SAY_BACK)).toHaveLength(1)
    expect(screen.getAllByRole('button', { name: 'Yes' })).toHaveLength(1)
    expect(screen.getAllByRole('button', { name: 'No' })).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Yes' }))
    await waitFor(() => expect(askApi.answer).toHaveBeenCalledWith('iv-mercy', 'yes'))
    expect(await screen.findByText(/I have saved this for the role map\./)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Yes' })).toBeNull()
  })

  it('draws no buttons when nothing waits for her yes', async () => {
    vi.mocked(askApi.mine).mockResolvedValue({ ...MERCY, sayBack: null })
    chat()
    await askIsReady()
    await screen.findAllByText(SAY_BACK)
    expect(screen.queryByRole('button', { name: 'Yes' })).toBeNull()
  })
})

describe('Lilian changes two answers at the say-back', () => {
  it('only the newest say-back has Yes and No, though both are the same request', async () => {
    vi.mocked(askApi.mine).mockResolvedValue({ ...MERCY, turns: [], sayBack: null })
    vi.mocked(askApi.ask)
      .mockResolvedValueOnce({ lane: 'role_interview', composedBy: 'rules', blocks: [{ type: 'text', body: 'First say-back.' }, { type: 'proposal', proposalId: 'iv-lilian', summary: 'First say-back.' }] })
      .mockResolvedValueOnce({ lane: 'role_interview', composedBy: 'rules', blocks: [{ type: 'text', body: 'I have changed what you decide yourself and who you depend on.' }, { type: 'text', body: 'Second say-back.' }, { type: 'proposal', proposalId: 'iv-lilian', summary: 'Second say-back.' }] })
    chat()
    await askIsReady()
    const input = screen.getByPlaceholderText(/^Ask (a question|about this check-in)$/)
    fireEvent.change(input, { target: { value: 'The water committees.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    await screen.findByText('First say-back.')
    fireEvent.change(input, { target: { value: 'No, not quite. Two things are off.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    await screen.findByText('Second say-back.')
    expect(screen.getAllByRole('button', { name: 'Yes' })).toHaveLength(1)
    const yes = screen.getByRole('button', { name: 'Yes' })
    expect(yes.closest('.ds-chat-ask')?.textContent ?? '').not.toContain('First say-back.')
  })
})
