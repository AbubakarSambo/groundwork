import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { AskGroundwork, GIVE_ME_A_MOMENT, STILL_OWED, theLateAnswerTo } from './AskGroundwork'
import { askApi } from '@/api/ask'

/**
 * A LATE ANSWER SHOWS IN THE OPEN PANEL WHEN IT LANDS (channels month, R8-2). When the answer could not be made at once, the server keeps
 * the question and the sweep answers it a minute or two later. The web panel showed nothing until a reload. Now it says "Give me a
 * moment.", checks its own turns while the answer is owed, shows the answer when it lands, and then stops checking.
 */
vi.mock('@/stores/auth', () => ({
  useAuthStore: (sel: any) => sel({ user: { id: 'u1', firstName: 'Amani', organizationName: 'Tumaini Water Services' } }),
}))
vi.mock('@/api/grounds', () => ({ groundsApi: { list: vi.fn().mockResolvedValue([]) } }))
vi.mock('@/api/documents', () => ({ documentsApi: { list: vi.fn(), upload: vi.fn() } }))
vi.mock('@/api/ask', () => ({ askApi: { mine: vi.fn(), ask: vi.fn(), answer: vi.fn() } }))

const QUESTION = 'Are we going to hit 18.5 million in February?'
const ANSWER = 'On what Halima sent, it will be hard: January closed at 16.4 million against 18 million.'
const page = (turns: any[]) => ({ canAsk: true, about: [], turns, askName: "Amani's assistant", caption: 'Helps you navigate your Tumaini Water Services Desk', addLine: '', welcome: null, starters: [] })

function mount(props: Record<string, unknown> = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <AskGroundwork owedIntervalMs={20} {...props} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

async function askIt() {
  const field = await screen.findByPlaceholderText(/^Ask (a question|about this check-in)$/)
  await waitFor(() => expect(field).not.toBeDisabled())
  await userEvent.type(field, QUESTION)
  await userEvent.click(screen.getByRole('button', { name: /send/i }))
}

describe('Ask in the web app: an answer made later shows when it lands', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ;(askApi.ask as any).mockResolvedValue({ blocks: [], composedBy: 'rules', lane: 'left_without_a_reply:web', notReached: true })
  })

  it('says "Give me a moment.", shows the answer when the sweep has written it, and then stops checking', async () => {
    let calls = 0
    ;(askApi.mine as any).mockImplementation(async () => {
      calls += 1
      /* The panel's own load, then two checks with nothing yet, then the answer. */
      if (calls <= 3) return page(calls === 1 ? [] : [{ from: 'you', says: QUESTION, at: '2027-02-10T09:00:00Z' }])
      return page([{ from: 'you', says: QUESTION, at: '2027-02-10T09:01:00Z' }, { from: 'groundwork', says: ANSWER, at: '2027-02-10T09:01:02Z' }])
    })
    mount()
    await askIt()
    expect(await screen.findByText(GIVE_ME_A_MOMENT)).toBeTruthy()
    expect(await screen.findByText(ANSWER)).toBeTruthy()
    console.log(`WHAT AMANI READS\n${document.querySelector('.ds-chat-body')?.textContent}`)
    expect(screen.queryByText(GIVE_ME_A_MOMENT)).toBeNull()
    expect(screen.getAllByText(QUESTION)).toHaveLength(1)
    const after = calls
    await new Promise((r) => setTimeout(r, 120))
    expect(calls).toBe(after)
  })

  it('stops checking after a while, and says the answer will be here next time', async () => {
    ;(askApi.mine as any).mockResolvedValue(page([]))
    mount({ owedForMs: 60 })
    await askIt()
    expect(await screen.findByText(STILL_OWED)).toBeTruthy()
    const after = (askApi.mine as any).mock.calls.length
    await new Promise((r) => setTimeout(r, 120))
    expect((askApi.mine as any).mock.calls.length).toBe(after)
  })

  it('an answer given at once is never checked for', async () => {
    ;(askApi.mine as any).mockResolvedValue(page([]))
    ;(askApi.ask as any).mockResolvedValue({ blocks: [{ type: 'text', body: ANSWER }], composedBy: 'model', lane: 'question' })
    mount()
    await askIt()
    expect(await screen.findByText(ANSWER)).toBeTruthy()
    await new Promise((r) => setTimeout(r, 80))
    expect((askApi.mine as any).mock.calls.length).toBe(1)
    expect(screen.queryByText(GIVE_ME_A_MOMENT)).toBeNull()
  })

  it('the answer is the one after the latest time the question was asked', () => {
    expect(theLateAnswerTo(QUESTION, [{ from: 'you', says: QUESTION }, { from: 'groundwork', says: 'old' }, { from: 'you', says: QUESTION }])).toBeNull()
    expect(theLateAnswerTo(QUESTION, [{ from: 'you', says: QUESTION }, { from: 'groundwork', says: ANSWER }])).toBe(ANSWER)
  })
})
