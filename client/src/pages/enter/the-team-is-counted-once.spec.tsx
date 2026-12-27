import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { EntryChatPage } from './EntryChatPage'
import { saveWithMyEmail } from './a-team-read-in-a-spec'

/**
 * THE TEAM IS COUNTED ONCE (20-day run, day 01, D-011).
 *
 * Signed out, a buyer named six people with their emails in the set-up conversation and saved with her email. The panel then said
 * "Set: a name, a rhythm, a start date and 12 people." The save had moved the six from the box onto the list, and the box filled
 * with the same six again, because "is this person already on the list" compared "Amina" with "Amina (amina@x.test)". What she reads
 * now is the one list, said in a full sentence.
 */
vi.mock('@/api/entry', () => ({
  entryApi: {
    peopleOnLines: vi.fn(async (t: string) => (await import('./a-team-read-in-a-spec')).readLikeTheServer(t)),
    opener: vi.fn().mockResolvedValue({ reply: '' }), chat: vi.fn(), onboard: vi.fn(), classifyIntent: vi.fn(),
    report: vi.fn(() => new Promise(() => {})),
    patchDraft: vi.fn().mockResolvedValue({ ok: true }),
    commit: vi.fn(),
    keepUnfinished: vi.fn().mockResolvedValue({ ok: true }),
  },
}))
vi.mock('@/api/auth', () => ({
  authApi: {
    entrySave: vi.fn().mockResolvedValue({ message: 'Check your email.', email: 'wanjiru@kodilabs.test', draftToken: 'dt-wanjiru' }),
    colleagues: vi.fn().mockResolvedValue([]),
    methods: vi.fn().mockResolvedValue({}),
  },
}))
vi.mock('@/api/billing', () => ({ billingApi: { checkCanCreateGround: vi.fn().mockResolvedValue({ allowed: true }) } }))
vi.mock('@/stores/auth', () => {
  const state = { user: null, isAuthenticated: false }
  const useAuthStore: any = (sel: any) => sel(state)
  useAuthStore.getState = () => state
  return { useAuthStore }
})
vi.mock('@/api/grounds', () => ({ groundsApi: { get: vi.fn(), addTheirWhatsAppNumber: vi.fn() } }))

const SIX = ['Amina Otieno', 'Brian Kamau', 'Cherono Langat', 'Daudi Mwangi', 'Esther Achieng', 'Felix Njoroge']
const emailOf = (n: string) => `${n.split(' ')[0].toLowerCase()}@kodilabs.test`

function seedTheSetup() {
  localStorage.setItem('gw_entry_session', JSON.stringify({
    scenario: '', closed: false, onboardingStep: 2, history: [], cadence: 'WEEKLY', cadenceChosen: true,
    onboardingSelections: {
      mode: 'new',
      initial: 'I run a team of six and want to get updates.',
      classifiedScenario: 'TEAM_UPDATES',
      peopleNamed: SIX,
      peopleEmails: Object.fromEntries(SIX.map((n) => [n, emailOf(n)])),
    },
    onboardingHistory: [
      { role: 'assistant', content: 'Who is on the team?' },
      { role: 'user', content: SIX.map((n) => `${n} ${emailOf(n)}`).join(', ') },
      { role: 'assistant', content: 'Your check-in is ready to save.' },
    ],
  }))
}

describe('a buyer who named six people saves with her email', () => {
  beforeEach(() => { localStorage.clear(); vi.clearAllMocks() })

  it('sends six, keeps six on the list, and the box does not fill with them again', async () => {
    seedTheSetup()
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
        <MemoryRouter initialEntries={['/start']}><EntryChatPage /></MemoryRouter>
      </QueryClientProvider>,
    )
    fireEvent.click(await screen.findByRole('button', { name: 'Finish setting up' }))
    const box = (await screen.findByLabelText('Your team, one per line')) as HTMLTextAreaElement
    expect(box.value.split('\n')).toHaveLength(6)
    fireEvent.change(screen.getByLabelText('Name this check-in'), { target: { value: 'What is finished and what is stuck' } })
    saveWithMyEmail('wanjiru@kodilabs.test')

    const { authApi } = await import('@/api/auth')
    await waitFor(() => expect(authApi.entrySave).toHaveBeenCalledTimes(1))
    expect((vi.mocked(authApi.entrySave).mock.calls[0][1] as any).payload.contributors).toHaveLength(6)
    /* After the save: the six are on the list once, and nobody is put back in the box. */
    expect(await screen.findByText('It has a name, a rhythm, a start date and 6 people.')).toBeTruthy()
    expect(screen.getByText('6 of 6 added')).toBeTruthy()
    const after = screen.queryByLabelText('Your team, one per line') as HTMLTextAreaElement | null
    expect((after?.value ?? '').trim()).toBe('')
    expect(screen.getByText('It has a name, a rhythm, a start date and 6 people.')).toBeTruthy()
    expect(document.body.textContent).not.toMatch(/12 people/)
    expect(document.body.textContent).not.toMatch(/\bSet: /)
  })
})
