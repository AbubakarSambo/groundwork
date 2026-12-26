import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { EntryChatPage } from './EntryChatPage'
import { addThroughTheTeamBox, saveWithMyEmail } from './a-team-read-in-a-spec'

/**
 * SIGNING UP SAVES THE SAME CARD A SIGNED-IN LEAD SAVES (Halden quarter test, R61).
 *
 * Ebele set up her first check-in at /start before she had signed in. She named it "Finance and admin reconciliation", typed Patience
 * and Abubakar with their emails and numbers, and pressed "Save my check-in". The link saved a check-in called "Get updates from your
 * team", with only her on it and no kind of work, in two runs. The three she set up after signing in kept everything. For a visitor
 * who was not signed in the name and the team were asked only after the email, so the first save sent the card without them. The card
 * is one card now: the name and the team are on it before the save, for everybody, and the save sends what was typed.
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
    entrySave: vi.fn().mockResolvedValue({ message: 'Check your email.', email: 'ebele@halden-abuja.test', draftToken: 'dt-ebele' }),
    colleagues: vi.fn().mockResolvedValue([]),
    methods: vi.fn().mockResolvedValue({}),
  },
}))
vi.mock('@/api/billing', () => ({ billingApi: { checkCanCreateGround: vi.fn().mockResolvedValue({ allowed: true }) } }))
/* Nobody is signed in. */
vi.mock('@/stores/auth', () => {
  const state = { user: null, isAuthenticated: false }
  const useAuthStore: any = (sel: any) => sel(state)
  useAuthStore.getState = () => state
  return { useAuthStore }
})
vi.mock('@/api/grounds', () => ({ groundsApi: { get: vi.fn(), addTheirWhatsAppNumber: vi.fn() } }))

const TEAM = [
  'Patience Okoro, patience@halden-abuja.test, +2347000100002',
  'Abubakar Sani, abubakar@halden-abuja.test, +2347000100007',
]

/** Ebele's setup as the conversation left it: the situation and the kind of work read, both people named. */
function seedEbelesSetup() {
  localStorage.setItem('gw_entry_session', JSON.stringify({
    scenario: '', closed: false, onboardingStep: 2, history: [],
    onboardingSelections: {
      mode: 'new',
      initial: 'Finance and admin reconciliation for my Abuja office, every Friday until 30 November.',
      classifiedScenario: 'TEAM_UPDATES',
      kindOfWork: "an office's open items",
      peopleNamed: ['Patience Okoro', 'Abubakar Sani'],
    },
    onboardingHistory: [
      { role: 'assistant', content: 'What should this check-in keep track of?' },
      { role: 'user', content: 'Finance and admin reconciliation for my Abuja office, every Friday until 30 November. Patience Okoro sends the cash book, Abubakar Sani reviews.' },
      { role: 'assistant', content: 'Your check-in is ready to save.' },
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

describe('a lead who is not signed in sets up her first check-in', () => {
  beforeEach(() => { localStorage.clear(); vi.clearAllMocks() })

  it('sees the name and the team on the card before she gives her email, as a signed-in lead does', async () => {
    seedEbelesSetup()
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Finish setting up' }))

    expect(await screen.findByLabelText('Your team, one per line')).toBeTruthy()
    expect(screen.getByLabelText('Name this check-in')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Save my check-in' })).toBeTruthy()
  })

  it('saves the name she typed, both people with their emails and numbers, and the kind of work, in the press that sends the link', async () => {
    seedEbelesSetup()
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Finish setting up' }))
    await screen.findByLabelText('Your team, one per line')

    fireEvent.change(screen.getByLabelText('Name this check-in'), { target: { value: 'Finance and admin reconciliation' } })
    addThroughTheTeamBox(TEAM.join('\n'))
    saveWithMyEmail('ebele@halden-abuja.test')

    const { authApi } = await import('@/api/auth')
    await waitFor(() => expect(authApi.entrySave).toHaveBeenCalledTimes(1))
    const draft = vi.mocked(authApi.entrySave).mock.calls[0][1] as any
    expect(draft.payload.groundLabel).toBe('Finance and admin reconciliation')
    expect(draft.payload.kindOfWork).toBe("an office's open items")
    expect(draft.payload.scenario).toBe('TEAM_UPDATES')
    expect(draft.payload.contributors).toEqual([
      { email: 'patience@halden-abuja.test', displayName: 'Patience Okoro', phone: '+2347000100002' },
      { email: 'abubakar@halden-abuja.test', displayName: 'Abubakar Sani', phone: '+2347000100007' },
    ])
    /* The body this browser sends when the link is opened here is the same card. */
    const mirrored = JSON.parse(localStorage.getItem('gw_commit_payload')!)
    expect(mirrored.groundLabel).toBe('Finance and admin reconciliation')
    expect(mirrored.kindOfWork).toBe("an office's open items")
    expect(mirrored.contributors).toHaveLength(2)
  })

  it('sends a change made after the email to the draft as the whole card, kind of work included', async () => {
    seedEbelesSetup()
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Finish setting up' }))
    await screen.findByLabelText('Your team, one per line')
    addThroughTheTeamBox(TEAM.join('\n'))
    saveWithMyEmail('ebele@halden-abuja.test')

    const { entryApi } = await import('@/api/entry')
    /* The link is sent: the card gives way to the confirmation, and the name stays open below it. */
    await waitFor(() => expect(entryApi.patchDraft).toHaveBeenCalled())
    fireEvent.change(screen.getByLabelText('Name this check-in'), { target: { value: 'Finance and admin reconciliation' } })

    await waitFor(() => expect(vi.mocked(entryApi.patchDraft).mock.calls.some(([, p]: any) => p.groundLabel === 'Finance and admin reconciliation')).toBe(true), { timeout: 3000 })
    const [token, patch] = vi.mocked(entryApi.patchDraft).mock.calls.find(([, p]: any) => p.groundLabel === 'Finance and admin reconciliation') as any
    expect(token).toBe('dt-ebele')
    expect(patch.kindOfWork).toBe("an office's open items")
    expect(patch.scenario).toBe('TEAM_UPDATES')
    expect(patch.contributors.map((c: any) => c.email)).toEqual(['patience@halden-abuja.test', 'abubakar@halden-abuja.test'])
  })
})
