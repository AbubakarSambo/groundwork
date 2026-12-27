import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { toast } from 'sonner'
import { EntryChatPage } from './EntryChatPage'

/**
 * ROUND 6, THE LAW FIRM LEAD (1 November 2026, rated it 1).
 *
 * 1. She asked eleven times to add her team while she talked, and the side panel only said "You mentioned ...". The panel's "Who’s in it"
 *    now holds the one team box (the prototype's "Let Daniel share his side / His email, once you’re ready", start-chat.txt), filled with
 *    everybody named, the same lines the save card takes.
 * 2. "The save button did not work and there was no message to say why." A press that does not save says why, beside the button.
 * 3. She corrected the setup's report ("Esther is my finance officer in charge of billing") and the next screen still had it wrong. A
 *    correction on the card goes into the setup's conversation, so it is saved with it, and a report made before it is not sent: the
 *    server makes the report from the whole conversation.
 */
vi.mock('sonner', () => ({ toast: { info: vi.fn(), error: vi.fn(), warning: vi.fn(), success: vi.fn() } }))
vi.mock('@/api/entry', () => ({
  entryApi: {
    unfinished: vi.fn().mockResolvedValue(null),
    keepUnfinished: vi.fn().mockResolvedValue({ ok: true }),
    peopleOnLines: vi.fn(async (t: string) => (await import('./a-team-read-in-a-spec')).readLikeTheServer(t)),
    opener: vi.fn().mockResolvedValue({ reply: '' }), onboard: vi.fn(), classifyIntent: vi.fn(),
    chat: vi.fn().mockResolvedValue({ reply: 'Thank you. Esther is your finance officer and is in charge of billing.', sessionComplete: false }),
    report: vi.fn().mockResolvedValue({ report: { alignmentStatus: 'Clear', whatGroundworkSaw: 'Joseph handles billing.', alignmentBasis: '', areasRequiringAlignment: [], alignmentReached: [], honestClose: { aligned: '', open: '', revisit: '', risk: '' }, mentionedPeople: [], suggestedParties: [] } }),
    patchDraft: vi.fn().mockResolvedValue({ ok: true }),
    commit: vi.fn().mockResolvedValue({ groundId: 'g-created' }),
  },
}))
vi.mock('@/api/auth', () => ({ authApi: { entrySave: vi.fn(), colleagues: vi.fn().mockResolvedValue([]) } }))
vi.mock('@/api/billing', () => ({ billingApi: { checkCanCreateGround: vi.fn().mockResolvedValue({ allowed: true }) } }))
vi.mock('@/stores/auth', () => {
  const state = { user: { id: 'u-amina', email: 'amina@law.test', firstName: 'Amina' }, isAuthenticated: true }
  const useAuthStore: any = (sel: any) => sel(state)
  useAuthStore.getState = () => state
  return { useAuthStore }
})
vi.mock('@/api/grounds', () => ({ groundsApi: { get: vi.fn(), addTheirWhatsAppNumber: vi.fn() } }))
import { entryApi } from '@/api/entry'

const NAMED = ['David Ochieng', 'Ebele Kariuki', 'Joseph Muthama', 'Esther Wanjiru']

function seedHerSetup() {
  localStorage.setItem('gw_entry_session', JSON.stringify({
    scenario: 'NEW_PROJECT', closed: false, onboardingStep: 3, history: [],
    onboardingSelections: { mode: 'new', initial: 'The firm is drowning in paperwork.', peopleNamed: NAMED },
    onboardingHistory: [
      { role: 'assistant', content: 'What do you want your team to check in about?' },
      { role: 'user', content: 'The firm is drowning in paperwork.' },
      { role: 'assistant', content: 'Who is involved?' },
      { role: 'user', content: 'My team is David Ochieng, Ebele Kariuki, Joseph Muthama and Esther Wanjiru. They have the details. Let me add them.' },
    ],
  }))
}

function open() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={['/start']}><EntryChatPage /></MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('the law firm lead, while she is still talking', () => {
  beforeEach(() => { localStorage.clear(); vi.clearAllMocks() })

  /* Changed in F5 (the approved journey, stage 3): the team is given in the conversation and shown in the panel; the box opens from
     "Change", so there is one place to type. */
  it('finds her four people in the panel beside the conversation, and what she writes in the box is kept with the setup', async () => {
    seedHerSetup()
    open()
    const panel = (await screen.findByText('Who’s in it')).closest('aside') as HTMLElement
    expect(within(panel).getByText('You mentioned David Ochieng, Ebele Kariuki, Joseph Muthama and Esther Wanjiru. Add their emails here when you have them.')).toBeTruthy()
    expect(within(panel).queryByLabelText('Your team, one per line')).toBeNull()
    fireEvent.click(within(panel).getByRole('button', { name: 'Change' }))
    const box = within(panel).getByLabelText('Your team, one per line') as HTMLTextAreaElement
    expect(box.value.split('\n')).toEqual(NAMED)

    const lines = NAMED.map((n) => `${n}, ${n.split(' ')[0].toLowerCase()}@law.test`).join('\n')
    fireEvent.change(box, { target: { value: lines } })
    expect(JSON.parse(localStorage.getItem('gw_entry_session')!).teamText).toBe(lines)
    expect(within(panel).getByText('4 people')).toBeTruthy()
  })

  it('and once she ends the setup, the save card has the same lines in its box', async () => {
    seedHerSetup()
    open()
    const panel = (await screen.findByText('Who’s in it')).closest('aside') as HTMLElement
    fireEvent.click(within(panel).getByRole('button', { name: 'Change' }))
    const lines = NAMED.map((n) => `${n}, ${n.split(' ')[0].toLowerCase()}@law.test`).join('\n')
    fireEvent.change(within(panel).getByLabelText('Your team, one per line'), { target: { value: lines } })
    fireEvent.click(screen.getByRole('button', { name: 'Finish setting up' }))
    await waitFor(() => expect(screen.getAllByLabelText('Your team, one per line').length).toBeGreaterThan(0))
    for (const box of screen.getAllByLabelText('Your team, one per line')) expect((box as HTMLTextAreaElement).value).toBe(lines)
  })
})

describe('the law firm lead on the save card', () => {
  beforeEach(() => { localStorage.clear(); vi.clearAllMocks() })

  /* Changed in the team-skip hotfix (live pilot): this pinned "This was not saved. Add an email for ...". A name with no email never blocks
     the save now; it saves in one press and says who is not on the check-in yet. */
  it('saves in one press when none of her four has an email, and says they are not on the check-in yet', async () => {
    seedHerSetup()
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Finish setting up' }))
    await screen.findByLabelText('Your team, one per line')
    fireEvent.click(screen.getByRole('button', { name: 'Save this' }))
    await waitFor(() => expect(entryApi.commit).toHaveBeenCalledTimes(1))
    expect(toast.info).toHaveBeenCalledWith('David Ochieng, Ebele Kariuki, Joseph Muthama and Esther Wanjiru are not on the check-in yet, because there is no email for them. Add them under People when you have their emails.', expect.anything())
    expect(screen.queryByText(/This was not saved/)).toBeNull()
  })

  it('a correction she makes is saved with the setup, and the report made before it is not sent', async () => {
    seedHerSetup()
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Finish setting up' }))
    fireEvent.click(await screen.findByText('This isn’t right, correct it'.replace('’', "'")))
    fireEvent.change(screen.getByPlaceholderText('e.g. The deadline is not May - it is March 1.'), { target: { value: 'Esther is my finance officer in charge of billing.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    await waitFor(() => expect(entryApi.chat).toHaveBeenCalled())

    fireEvent.change(screen.getByLabelText('Your team, one per line'), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save this' }))
    /* Her four are named and the box is empty: one press saves without them and says so (changed in the team-skip hotfix; it used to need a second press). */
    await waitFor(() => expect(entryApi.commit).toHaveBeenCalledTimes(1))
    const payload = vi.mocked(entryApi.commit).mock.calls[0][0] as any
    expect(payload.history.map((t: any) => t.content).join(' ')).toContain('Esther is my finance officer in charge of billing.')
    expect(payload.reportSummary).toBeUndefined()
  })
})

/*
 * ROUND 7: ON A PHONE (375 wide), WHILE SHE TALKS. The panel was hidden below 1000px, so a lead on a phone could not reach the team box
 * until setup ended. The same panel now sits at the top of the conversation where it does not fit beside it: one panel, one box.
 */
describe('the law firm lead on a phone, 375px wide, while she is still talking', () => {
  const wide = window.matchMedia
  beforeEach(() => {
    localStorage.clear(); vi.clearAllMocks()
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 375 })
    window.matchMedia = ((q: string) => ({ matches: /min-width:\s*(\d+)px/.test(q) ? 375 >= Number(q.match(/min-width:\s*(\d+)px/)![1]) : false, media: q, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, onchange: null, dispatchEvent: () => false })) as any
  })
  afterEach(() => { window.matchMedia = wide })

  /* Changed in F5 (stage 3): on a phone the panel is one line above the conversation, which opens it; the box opens from Change.
     Changed 3 November evening: the line is Hafsah's "4 people · Sales team" form, with no count of what is set, and it is pinned
     above the conversation rather than scrolling away with it. */
  it('reads one line above the conversation, opens it, and reaches the one team box from Change', async () => {
    seedHerSetup()
    open()
    await waitFor(() => expect(document.querySelector('details.gwui-ec-panel-line > summary')).toBeTruthy())
    const line = document.querySelector('details.gwui-ec-panel-line > summary') as HTMLElement
    expect(line.textContent).not.toMatch(/of 4 set/)
    expect(line.closest('.gwui-ec-messages')).toBeNull()
    expect(document.querySelector('.gw-fills-in')).toBeNull()
    fireEvent.click(line)
    fireEvent.click(screen.getByRole('button', { name: 'Change' }))
    const boxes = screen.getAllByLabelText('Your team, one per line')
    expect(boxes).toHaveLength(1)
    const box = boxes[0] as HTMLTextAreaElement
    expect(box.value.split('\n')).toEqual(NAMED)
    const lines = NAMED.map((n) => `${n}, ${n.split(' ')[0].toLowerCase()}@law.test`).join('\n')
    fireEvent.change(box, { target: { value: lines } })
    expect(JSON.parse(localStorage.getItem('gw_entry_session')!).teamText).toBe(lines)
    expect(line.textContent).toMatch(/^4 people/)
    /* The conversation goes on below it. */
    expect(screen.getByPlaceholderText('Type your answer')).toBeTruthy()
  })
})
