import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { AskGroundwork, theReportsThatCameAfter } from './AskGroundwork'
import { askApi } from '@/api/ask'

/**
 * THE REPORT SHOWS IN THE OPEN PANEL WHEN IT IS WRITTEN (the 19 December demo run, issue 10). Hajiya Fatima said yes to the annual report's
 * outline and web Ask showed only "I am writing the report now" until she reloaded, though the report was said in the chat minutes later.
 * The panel now looks for it, and something said in the meantime does not stop the look.
 */
vi.mock('@/stores/auth', () => ({
  useAuthStore: (sel: any) => sel({ user: { id: 'u1', firstName: 'Amina', organizationName: 'Halden' } }),
}))
vi.mock('@/api/grounds', () => ({ groundsApi: { list: vi.fn().mockResolvedValue([]) } }))
vi.mock('@/api/documents', () => ({ documentsApi: { list: vi.fn(), upload: vi.fn() } }))
vi.mock('@/api/ask', () => ({ askApi: { mine: vi.fn(), ask: vi.fn(), answer: vi.fn() } }))

const YES = 'Yes, write it.'
const WRITING = 'I am writing the report now. I will put it here and email you the files when it is ready.'
const REPORT = 'Here is your annual report. Two federal requests were approved this year, worth 185,000,000 naira.'
const page = (turns: any[]) => ({ canAsk: true, about: [], turns, askName: "Amina's assistant", caption: 'Helps you navigate your Halden Desk', addLine: '', welcome: null, starters: [] })

function mount() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <AskGroundwork owedIntervalMs={20} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('the report that came after the writing line', () => {
  /* Changed for recording 15, F2.8: the server says which writing line a report answers (`answers`, that line's id), so the panel no longer
     finds the line by its words or the report by its place. */
  it('is every turn the server says answers a writing line still waiting, and never the answer to a question asked since', () => {
    const turns = [
      { id: 't1', from: 'you' as const, says: YES, at: '1' }, { id: 'w1', from: 'groundwork' as const, says: WRITING, at: '2' },
      { id: 't3', from: 'you' as const, says: 'Is Tunde back?', at: '3' }, { id: 't4', from: 'groundwork' as const, says: 'He is.', at: '4' },
      { id: 't5', from: 'groundwork' as const, says: REPORT, at: '5', answers: 'w1' },
    ]
    expect(theReportsThatCameAfter(['w1'], turns).map((t) => t.says)).toEqual([REPORT])
    expect(theReportsThatCameAfter(['w1'], turns.slice(0, 4))).toEqual([])
    expect(theReportsThatCameAfter(['w2'], turns)).toEqual([])
    /* Landed between her question and its answer: the answer is not taken for the report. */
    expect(theReportsThatCameAfter(['w1'], [turns[0], turns[1], turns[2], turns[4], turns[3]]).map((t) => t.says)).toEqual([REPORT])
  })
})

describe('Ask in the web app: the report shows when it is written', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ;(askApi.ask as any).mockResolvedValue({ blocks: [{ type: 'text', body: WRITING }], composedBy: 'rules', lane: 'report_on_request', comesLater: 'w1' })
  })

  it('shows the writing line, then the report when it lands, and then stops looking', async () => {
    let calls = 0
    ;(askApi.mine as any).mockImplementation(async () => {
      calls += 1
      const asked = [{ from: 'you', says: YES, at: '2027-01-07T09:00:00Z' }, { id: 'w1', from: 'groundwork', says: WRITING, at: '2027-01-07T09:00:01Z' }]
      if (calls <= 3) return page(calls === 1 ? [] : asked)
      return page([...asked, { from: 'groundwork', says: REPORT, at: '2027-01-07T09:05:00Z', answers: 'w1' }])
    })
    mount()
    const field = await screen.findByPlaceholderText(/^Ask (a question|about this check-in)$/)
    await waitFor(() => expect(field).not.toBeDisabled())
    await userEvent.type(field, YES)
    await userEvent.click(screen.getByRole('button', { name: /send/i }))
    expect(await screen.findByText(WRITING)).toBeTruthy()
    expect(await screen.findByText(REPORT)).toBeTruthy()
    const after = calls
    await new Promise((r) => setTimeout(r, 120))
    expect(calls).toBe(after)
  })
})

/*
 * THREE REPORTS ASKED FOR ONE AFTER ANOTHER (the 21 December demo run, F2.8). Each took about ten minutes, so after Hajiya Fatima's second yes
 * the annual report landed, the panel took it for the quarterly one and stopped looking, and the quarterly report showed only after her third
 * yes. Each report now shows as it lands, under its own "I am writing it" message, which is the one thing that says it is being written (recording 21, F2.8).
 */
describe('Ask in the web app: two reports asked for, each shown as it lands', () => {
  const WRITING_2 = 'I am writing the report now. I will email it to you, with the Word and Excel files, when it is ready.'
  const ANNUAL = 'Here is your report, "Whole office annual report, 2026".'
  const QUARTER = 'Here is your report, "Halden Abuja report, October to December 2026".'
  beforeEach(() => { vi.clearAllMocks() })

  it('the annual report lands after the second yes, the quarterly one is never taken for it, and then shows', async () => {
    const before = [{ from: 'you', says: YES, at: '1' }, { id: 'w1', from: 'groundwork', says: WRITING, at: '2' }, { from: 'you', says: 'Now the quarterly one.', at: '3' }, { from: 'groundwork', says: 'Here is a first outline.', at: '4' }]
    const second = [...before, { from: 'you', says: YES, at: '5' }, { id: 'w2', from: 'groundwork', says: WRITING_2, at: '6' }]
    let stage = 0
    ;(askApi.mine as any).mockImplementation(async () => page(stage === 0 ? [] : stage === 1 ? second : stage === 2 ? [...second, { from: 'groundwork', says: ANNUAL, at: '7', answers: 'w1' }] : [...second, { from: 'groundwork', says: ANNUAL, at: '7', answers: 'w1' }, { from: 'groundwork', says: QUARTER, at: '8', answers: 'w2' }]))
    ;(askApi.ask as any)
      .mockResolvedValueOnce({ blocks: [{ type: 'text', body: WRITING }], composedBy: 'rules', lane: 'report_on_request', comesLater: 'w1' })
      .mockResolvedValueOnce({ blocks: [{ type: 'text', body: WRITING_2 }], composedBy: 'rules', lane: 'report_on_request', comesLater: 'w2' })
    mount()
    const field = await screen.findByPlaceholderText(/^Ask (a question|about this check-in)$/)
    await waitFor(() => expect(field).not.toBeDisabled())
    await userEvent.type(field, YES)
    await userEvent.click(screen.getByRole('button', { name: /send/i }))
    await screen.findByText(WRITING)
    await waitFor(() => expect(field).not.toBeDisabled())
    await userEvent.type(field, YES)
    await userEvent.click(screen.getByRole('button', { name: /send/i }))
    await screen.findByText(WRITING_2)
    stage = 2
    expect(await screen.findByText(ANNUAL)).toBeTruthy()
    /* The annual report is not taken for the quarterly one. Changed for recording 15, F2.8: it sits under the first "I am writing it" line, so
       the quarterly one's writing line is still the last thing said, and no second line repeats that it is being written. */
    expect(screen.getByText(WRITING).closest('.ds-chat-turn')!.nextElementSibling).toBe(screen.getByText(ANNUAL).closest('.ds-chat-turn'))
    expect(screen.getByText(WRITING_2).closest('.ds-chat-turn')!.nextElementSibling?.textContent ?? '').not.toContain('Here is your report')
    expect(screen.queryByText(/I am still writing/)).toBeNull()
    console.log(`HAJIYA FATIMA READS\n${screen.getAllByText(/./).map((e) => e.textContent).filter((t, i, a) => t && a.indexOf(t) === i).slice(-4).join('\n')}`)
    stage = 3
    expect(await screen.findByText(QUARTER)).toBeTruthy()
    await waitFor(() => expect(screen.queryByText(/I am still writing/)).toBeNull())
  })
})

/*
 * A REPORT THAT LANDS DURING ANOTHER EXCHANGE IS ITS OWN MESSAGE (the 21 December demo run, F2.8, seventh recording). The annual report landed
 * just after the quarterly outline, and drawn a bubble a paragraph it ran straight on from the outline's last bubble. Each of Groundwork's
 * messages is one group, and one that follows another of Groundwork's opens under a rule (.ds-chat-turn + .ds-chat-turn, blocks.css), both
 * in what the panel shows live and in the conversation it loads.
 */
describe('Ask in the web app: a report that lands after the next outline is its own message, where it was asked for', () => {
  const OUTLINE = 'Here is a first outline to check. It has 3 sections.\n\nTell me what to change.'
  const ANNUAL = 'Here is your report, "Whole office annual report, 2026".\n\nThe office filed two applications.'
  beforeEach(() => { vi.clearAllMocks() })

  it('live: the outline is one group and the report that lands after it is the next group', async () => {
    const before = [{ from: 'you', says: YES, at: '1' }, { id: 'w1', from: 'groundwork', says: WRITING, at: '2' }]
    let stage = 0
    ;(askApi.mine as any).mockImplementation(async () => page(stage === 0 ? [] : stage === 1 ? before
      : [...before, { from: 'you', says: 'Now the quarterly one.', at: '3' }, { from: 'groundwork', says: OUTLINE, at: '4' }, { from: 'groundwork', says: ANNUAL, at: '5', answers: 'w1' }]))
    ;(askApi.ask as any)
      .mockResolvedValueOnce({ blocks: [{ type: 'text', body: WRITING }], composedBy: 'rules', lane: 'report_on_request', comesLater: 'w1' })
      .mockResolvedValueOnce({ blocks: [{ type: 'text', body: OUTLINE }], composedBy: 'rules', lane: 'report_on_request' })
    mount()
    const field = await screen.findByPlaceholderText(/^Ask (a question|about this check-in)$/)
    await waitFor(() => expect(field).not.toBeDisabled())
    await userEvent.type(field, YES)
    await userEvent.click(screen.getByRole('button', { name: /send/i }))
    await screen.findByText(WRITING)
    stage = 1
    await waitFor(() => expect(field).not.toBeDisabled())
    await userEvent.type(field, 'Now the quarterly one.')
    await userEvent.click(screen.getByRole('button', { name: /send/i }))
    await screen.findByText(/Here is a first outline/)
    stage = 2
    const report = await screen.findByText(/Here is your report/)
    const reportTurn = report.closest('.ds-chat-turn') as HTMLElement
    const outlineTurn = screen.getByText(/Here is a first outline/).closest('.ds-chat-turn') as HTMLElement
    expect(reportTurn).toBeTruthy()
    expect(outlineTurn).toBeTruthy()
    expect(reportTurn).not.toBe(outlineTurn)
    expect(reportTurn.textContent).not.toContain('Tell me what to change')
    /* Changed for recording 15, F2.8: the report sits under the "I am writing it" line it answers, not under the next outline. */
    const writingTurn = screen.getByText(WRITING).closest('.ds-chat-turn') as HTMLElement
    expect(writingTurn.nextElementSibling).toBe(reportTurn)
    expect(reportTurn.compareDocumentPosition(outlineTurn) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    /* And each message is one bubble: the outline's paragraphs are in it, not a column of bubbles. */
    expect(screen.getByText(/Here is a first outline/).textContent).toContain('Tell me what to change')
    expect(outlineTurn.querySelectorAll('.ds-bubble')).toHaveLength(1)
    /* Every report asked for is in, so nothing says one is still being written. */
    expect(screen.queryByText(/I am still writing/)).toBeNull()
  })

  /* Changed for recording 15, F2.8: after a reload the report sits under the writing line it answers, as it did live, not after the outline. */
  it('loaded: after a reload the report is still its own group, under the writing line it answers', async () => {
    ;(askApi.mine as any).mockResolvedValue(page([
      { id: 't1', from: 'you', says: YES, at: '1' }, { id: 'w1', from: 'groundwork', says: WRITING, at: '2' },
      { id: 't3', from: 'you', says: 'Now the quarterly one.', at: '3' }, { id: 't4', from: 'groundwork', says: OUTLINE, at: '4' },
      { id: 't5', from: 'groundwork', says: ANNUAL, at: '5', answers: 'w1' },
    ]))
    mount()
    const report = (await screen.findByText(/Here is your report/)).closest('.ds-chat-turn') as HTMLElement
    const writingTurn = screen.getByText(WRITING).closest('.ds-chat-turn') as HTMLElement
    const outlineTurn = screen.getByText(/Here is a first outline/).closest('.ds-chat-turn') as HTMLElement
    expect(writingTurn.nextElementSibling).toBe(report)
    expect(report).not.toBe(outlineTurn)
    expect(report.compareDocumentPosition(outlineTurn) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    console.log(`AFTER A RELOAD, AMINA READS\n${[...document.querySelectorAll('.ds-bubble')].map((e) => e.textContent).join('\n')}`)
  })
})
