import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { EntryChatPage } from './EntryChatPage'

/**
 * THE BOX OPENS WITH THE REPLY (20-day run, day 01, D-076). Kevin read Groundwork's question and the answer box stayed shut for about 45
 * seconds with nothing shown as running: the page waited for the reading of the conversation that comes after the reply. Here the
 * server has sent the reply and not yet the reading: the question is on screen, nothing says Groundwork is still writing, and the box
 * takes the next answer.
 */
let sayTheReply!: (r: { reply: string; ready: boolean }) => void
let finishTheReading!: () => void
/* Each message sent: what it carried, how to say its reply and how to finish its reading. */
const sent: { known: any; say: (r: { reply: string; ready: boolean }) => void; read: (res: any) => void }[] = []
const onboardStream = vi.fn().mockImplementation((...a: any[]) => {
  sayTheReply = a[6]
  return new Promise((resolve) => {
    sent.push({ known: a[4], say: a[6], read: resolve })
    finishTheReading = () => resolve({ reply: 'What are the main terms you want to confirm with Peter before Friday?', ready: false, extracted: {} })
  })
})
vi.mock('@/api/entry', () => ({
  entryApi: {
    opener: vi.fn().mockResolvedValue({ reply: '' }),
    chat: vi.fn(), onboard: vi.fn(), classifyIntent: vi.fn(),
    onboardStream: (...a: unknown[]) => onboardStream(...a),
  },
}))
vi.mock('@/api/auth', () => ({ authApi: { entrySave: vi.fn() } }))
vi.mock('@/stores/auth', () => ({ useAuthStore: (sel: any) => sel({ user: null, isAuthenticated: false }) }))

function openStart() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/start']}>
        <EntryChatPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('the set-up chat: the box opens with the reply, not with the reading after it', () => {
  beforeEach(() => { localStorage.clear(); onboardStream.mockClear(); sent.length = 0 })

  it('shows the question and lets the lead answer while the reading is still coming', async () => {
    openStart()
    const field = await screen.findByLabelText('What do you need updates on, or want to track?')
    fireEvent.change(field, { target: { value: 'We are about to sign a cloud hosting agreement with Nimbus Hosting.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await screen.findByText('Your assistant is writing…')).toBeTruthy()

    sayTheReply({ reply: 'What are the main terms you want to confirm with Peter before Friday?', ready: false })
    expect(await screen.findByText('What are the main terms you want to confirm with Peter before Friday?')).toBeTruthy()
    expect(screen.queryByText('Your assistant is writing…')).toBeNull()
    await waitFor(() => {
      const box = screen.getAllByRole('textbox').find((t) => !(t as HTMLTextAreaElement).disabled)
      expect(box).toBeTruthy()
    })

    /* When the reading comes, the question is there once, not twice. */
    finishTheReading()
    await waitFor(() => expect(screen.getAllByText('What are the main terms you want to confirm with Peter before Friday?')).toHaveLength(1))
  })

  /*
   * Round 4 review: Kevin typed after the closing reply and before its reading came, and the terms it held were thrown away. Every reading
   * joins what setup knows, in order: an older reading never overwrites a newer one, whichever arrives first. The conversation follows the
   * latest message.
   */
  const keyFacts = [{ label: 'Uptime', fact: '99.9% uptime' }, { label: 'Exit', fact: '30-day exit' }]
  const closingReading = { name: 'Nimbus Hosting agreement', keyFacts, counterparty: 'Nimbus Hosting' }
  const secondReading = { name: 'Nimbus agreement, draft by Thursday', endsOn: '2027-01-14' }

  async function kevinWritesAgainBeforeTheClosingReading() {
    openStart()
    const field = await screen.findByLabelText('What do you need updates on, or want to track?')
    fireEvent.change(field, { target: { value: 'We sign the Nimbus Hosting agreement on Friday. Terms are 99.9% uptime and a 30-day exit.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await waitFor(() => expect(sent).toHaveLength(1))
    const closing = 'Thank you. I have what I need to set this up.'
    sent[0].say({ reply: closing, ready: true })
    expect(await screen.findByText(closing)).toBeTruthy()
    const box = await waitFor(() => {
      const b = screen.getAllByRole('textbox').find((t) => !(t as HTMLTextAreaElement).disabled) as HTMLTextAreaElement
      expect(b).toBeTruthy()
      return b
    })
    fireEvent.change(box, { target: { value: 'One more thing, Peter needs the draft by Thursday.' } })
    fireEvent.keyDown(box, { key: 'Enter' })
    await waitFor(() => expect(sent).toHaveLength(2))
    sent[1].say({ reply: 'Noted. Is there anything else?', ready: false })
    return closing
  }

  async function whatTheNextMessageCarries() {
    expect(await screen.findByText('Noted. Is there anything else?')).toBeTruthy()
    expect(screen.getByText('One more thing, Peter needs the draft by Thursday.')).toBeTruthy()
    const next = await waitFor(() => {
      const b = screen.getAllByRole('textbox').find((t) => !(t as HTMLTextAreaElement).disabled) as HTMLTextAreaElement
      expect(b).toBeTruthy()
      return b
    })
    fireEvent.change(next, { target: { value: 'No, that is all.' } })
    fireEvent.keyDown(next, { key: 'Enter' })
    await waitFor(() => expect(sent).toHaveLength(3))
    return sent[2].known
  }

  it('keeps both readings when the closing one arrives first', async () => {
    const closing = await kevinWritesAgainBeforeTheClosingReading()
    sent[0].read({ reply: closing, ready: true, extracted: closingReading })
    sent[1].read({ reply: 'Noted. Is there anything else?', ready: false, extracted: secondReading })
    const known = await whatTheNextMessageCarries()
    expect(known.keyFacts).toEqual(keyFacts)
    expect(known.counterparty).toBe('Nimbus Hosting')
    expect(known.name).toBe('Nimbus agreement, draft by Thursday')
    expect(known.endsOn).toBe('2027-01-14')
  })

  it('keeps the newer values when the closing reading arrives last, and adds only what they left empty', async () => {
    const closing = await kevinWritesAgainBeforeTheClosingReading()
    sent[1].read({ reply: 'Noted. Is there anything else?', ready: false, extracted: secondReading })
    sent[0].read({ reply: closing, ready: true, extracted: closingReading })
    const known = await whatTheNextMessageCarries()
    expect(known.keyFacts).toEqual(keyFacts)
    expect(known.counterparty).toBe('Nimbus Hosting')
    /* The newer name stands: the older reading does not overwrite it. */
    expect(known.name).toBe('Nimbus agreement, draft by Thursday')
    expect(known.endsOn).toBe('2027-01-14')
  })
})
