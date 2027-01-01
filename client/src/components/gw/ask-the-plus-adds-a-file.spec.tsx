import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { askIsReady } from '@/test/ask-is-ready'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AskGroundwork } from './AskGroundwork'
import type { AskPage as AskPageData } from '@/api/ask'
import { useAuthStore } from '@/stores/auth'

/**
 * THE PAPERCLIP BESIDE ASK'S MESSAGE BOX (Hafsah, 15 October 2026). Adding a file in Ask works as it does in the check-in chat:
 * a paperclip beside the box, shown to whoever may add a document (Wanjiru, a lead, for the check-ins she runs; Grace, an
 * admin, for the whole organisation), opening the file picker at once. After the file is chosen, Ask says back what it
 * read and asks before anything is kept, exactly as the typed way does. Miriam, who only takes part, has none.
 * Changed after the Brightwater demo: the panel no longer says "I want to add a document" for the person. The file goes with their own words to
 * the one decision the server makes for a file on WhatsApp too.
 */
vi.mock('@/api/ask', () => ({ askApi: { mine: vi.fn(), ask: vi.fn(), answer: vi.fn(), sendAFile: vi.fn() } }))
vi.mock('@/api/documents', () => ({ documentsApi: { upload: vi.fn(), list: vi.fn() } }))
vi.mock('@/api/grounds', () => ({ groundsApi: { list: vi.fn().mockResolvedValue([]) } }))
import { askApi } from '@/api/ask'
import { documentsApi } from '@/api/documents'

const PAGE = (addsContext: boolean): AskPageData => ({
  canAsk: true, about: [], turns: [], askName: 'Ask Msingi Foods', caption: 'Ask about the company, your work or your check-ins.',
  addLine: 'You can also add context or documents to your check-ins here.', welcome: null, starters: [], addsContext,
} as AskPageData)

const CLIP = 'Add a photo or a document'
const IT_IS_ON = '“Price list.pdf” is on your check-in "Sales team, Q3". Only you can see it until you say otherwise.'
const SAID_BACK = 'I have read Price list. It holds 12 prices. Who should be able to read it?'

function as(role: 'ADMIN' | 'MEMBER') {
  useAuthStore.setState({ user: { id: 'u1', role, organizationId: 'o1', firstName: 'X' }, token: 't', isAuthenticated: true } as unknown as Parameters<typeof useAuthStore.setState>[0])
}

function panel() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/today']}>
        <AskGroundwork onClose={() => {}} pollIntervalMs={1} pollTimeoutMs={5} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const picker = (c: HTMLElement) => c.querySelector('input[type="file"]') as HTMLInputElement

beforeEach(() => { vi.clearAllMocks() })
afterEach(() => { vi.restoreAllMocks() })

describe('who sees the paperclip', () => {
  it('Wanjiru, a lead who may add context, sees it', async () => {
    as('MEMBER'); vi.mocked(askApi.mine).mockResolvedValue(PAGE(true))
    panel()
    await askIsReady()
    expect(screen.getByRole('button', { name: CLIP })).toBeInTheDocument()
  })

  it('Grace, an admin, sees it for the whole organisation', async () => {
    as('ADMIN'); vi.mocked(askApi.mine).mockResolvedValue(PAGE(false))
    panel()
    expect(await screen.findByRole('button', { name: CLIP })).toBeInTheDocument()
  })

  it('Miriam, who only takes part, does not', async () => {
    as('MEMBER'); vi.mocked(askApi.mine).mockResolvedValue(PAGE(false))
    panel()
    await askIsReady()
    expect(screen.queryByRole('button', { name: CLIP })).toBeNull()
  })
})

describe('pressing it opens the file picker straight away', () => {
  it('nothing is sent to Ask until a file is chosen', async () => {
    as('MEMBER'); vi.mocked(askApi.mine).mockResolvedValue(PAGE(true))
    const { container } = panel()
    const clicked = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {})
    fireEvent.click(await screen.findByRole('button', { name: CLIP }))
    expect(clicked).toHaveBeenCalledTimes(1)
    expect(clicked.mock.instances[0]).toBe(picker(container))
    expect(picker(container).accept).toContain('.jpg')
    expect(picker(container).accept).toContain('.pdf')
    expect(askApi.ask).not.toHaveBeenCalled()
  })
})

describe('the file goes to the server with whatever is typed, and the server decides what it is for', () => {
  const choose = async (container: HTMLElement, file: File) => {
    fireEvent.click(await screen.findByRole('button', { name: CLIP }))
    fireEvent.change(picker(container), { target: { files: [file] } })
  }
  beforeEach(() => { vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {}) })

  it('Adam, asked who should be in his new check-in, attaches the workplan: nothing is said for him and the set-up goes on', async () => {
    as('ADMIN'); vi.mocked(askApi.mine).mockResolvedValue(PAGE(false))
    vi.mocked(askApi.sendAFile).mockResolvedValue({ lane: 'start_a_check_in', composedBy: 'model', blocks: [{ type: 'text', body: 'I have Zainab and Daniel from the workplan. What are their email addresses?' }] })
    const { container } = panel()
    await askIsReady()
    fireEvent.change(screen.getByPlaceholderText(/^Ask (a question|about this check-in)$/), { target: { value: 'The people are in this plan.' } })
    const file = new File(['x'], 'Workplan.xlsx')
    await choose(container, file)
    await waitFor(() => expect(askApi.sendAFile).toHaveBeenCalledWith(file, 'The people are in this plan.', undefined))
    expect(askApi.ask).not.toHaveBeenCalled()
    expect(await screen.findByText('I have Zainab and Daniel from the workplan. What are their email addresses?')).toBeInTheDocument()
    expect(screen.getByText('The people are in this plan.')).toBeInTheDocument()
    expect(screen.getByText('Here is Workplan.xlsx.')).toBeInTheDocument()
    expect(screen.getByPlaceholderText(/^Ask (a question|about this check-in)$/)).toHaveValue('')
  })

  it('for Wanjiru: on her check-in it waits for its reading, says what is in it, and asks before keeping any numbers', async () => {
    as('MEMBER'); vi.mocked(askApi.mine).mockResolvedValue(PAGE(true))
    vi.mocked(askApi.sendAFile).mockResolvedValue({ lane: 'add_a_document', composedBy: 'rules', addedTo: { groundId: 'g-sales', documentId: 'doc-2' }, blocks: [{ type: 'text', body: IT_IS_ON }] })
    vi.mocked(askApi.ask).mockResolvedValue({ lane: 'add_a_document', composedBy: 'rules', blocks: [
      { type: 'text', body: SAID_BACK }, { type: 'proposal', proposalId: 'pr-1', summary: 'Who should be able to read Price list?' },
    ] })
    vi.mocked(documentsApi.list).mockResolvedValue([
      { id: 'doc-1', assessment: { suggests: ['An older price list.'] } },
      { id: 'doc-2', assessment: { suggests: ['Twelve prices for the new season.'] } },
    ] as never)
    const { container } = panel()
    await choose(container, new File(['x'], 'Price list.pdf', { type: 'application/pdf' }))
    expect(await screen.findByText(IT_IS_ON)).toBeInTheDocument()
    expect(await screen.findByText('Price list.pdf: Twelve prices for the new season.')).toBeInTheDocument()
    expect(screen.queryByText(/An older price list/)).toBeNull()
    /* The server has it already: it is never sent up twice. */
    expect(documentsApi.upload).not.toHaveBeenCalled()
    await waitFor(() => expect(askApi.ask).toHaveBeenLastCalledWith("I've uploaded it.", 'g-sales'))
    expect(await screen.findByText(SAID_BACK)).toBeInTheDocument()
    expect(askApi.answer).not.toHaveBeenCalled()
  })

  it('for Grace: a document for everyone is said back, and kept only on her yes', async () => {
    as('ADMIN'); vi.mocked(askApi.mine).mockResolvedValue(PAGE(false))
    vi.mocked(askApi.sendAFile).mockResolvedValue({ lane: 'add_a_document', composedBy: 'rules', blocks: [
      { type: 'text', body: 'I have read Staff handbook. Nothing is added yet.' },
      { type: 'proposal', proposalId: 'pr-hb', summary: "Add Staff handbook to Msingi Foods' handbook?" },
    ] })
    vi.mocked(askApi.answer).mockResolvedValue({ lane: 'add_a_document', composedBy: 'rules', blocks: [{ type: 'text', body: 'I have added Staff handbook.' }] })
    const { container } = panel()
    await choose(container, new File(['x'], 'Staff handbook.pdf'))
    expect(await screen.findByText('I have read Staff handbook. Nothing is added yet.')).toBeInTheDocument()
    expect(askApi.answer).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Yes' }))
    await waitFor(() => expect(askApi.answer).toHaveBeenCalledWith('pr-hb', 'yes'))
  })

  it('a file that did not send is said so, and the words go back in the box', async () => {
    as('ADMIN'); vi.mocked(askApi.mine).mockResolvedValue(PAGE(false))
    vi.mocked(askApi.sendAFile).mockRejectedValue(new Error('network'))
    const { container } = panel()
    await askIsReady()
    fireEvent.change(screen.getByPlaceholderText(/^Ask (a question|about this check-in)$/), { target: { value: 'Our plan' } })
    await choose(container, new File(['x'], 'a.pdf'))
    expect(await screen.findByText('a.pdf did not send. Choose it again to try once more.')).toBeInTheDocument()
    expect(screen.getByPlaceholderText(/^Ask (a question|about this check-in)$/)).toHaveValue('Our plan')
  })
})
