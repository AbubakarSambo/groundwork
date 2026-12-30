import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { EntryChatPage } from './EntryChatPage'
import { ReadyToSend } from './FillsInAsYouTalk'

vi.mock('@/api/entry', () => ({
  entryApi: {
    unfinished: vi.fn().mockResolvedValue(null),
    keepUnfinished: vi.fn().mockResolvedValue({ ok: true }),
    peopleOnLines: vi.fn(async (t: string) => (await import('./a-team-read-in-a-spec')).readLikeTheServer(t)),
    opener: vi.fn().mockResolvedValue({ reply: '' }), onboard: vi.fn(), classifyIntent: vi.fn(), chat: vi.fn(),
    report: vi.fn(() => new Promise(() => {})),
    patchDraft: vi.fn().mockResolvedValue({ ok: true }),
    commit: vi.fn().mockResolvedValue({ groundId: 'g-created' }),
  },
}))
vi.mock('@/api/auth', () => ({ authApi: { entrySave: vi.fn(), colleagues: vi.fn().mockResolvedValue([]) } }))
vi.mock('@/api/billing', () => ({ billingApi: { checkCanCreateGround: vi.fn().mockResolvedValue({ allowed: true }) } }))
vi.mock('@/stores/auth', () => {
  const state = { user: { id: 'u-stella', email: 'stella@example.test', firstName: 'Stella' }, isAuthenticated: true }
  const useAuthStore: any = (sel: any) => sel(state)
  useAuthStore.getState = () => state
  return { useAuthStore }
})
vi.mock('@/api/grounds', () => ({ groundsApi: { get: vi.fn(), addTheirWhatsAppNumber: vi.fn() } }))
import { entryApi } from '@/api/entry'


/**
 * A CHECK-IN SOMEBODY ELSE RUNS GOES TO THEM FIRST, AS BARAKA READS IT (20-day run day 02, D-190).
 *
 * Baraka said "Thabo runs it, not me. He should look it over and confirm before anyone is asked." The panel read "1 person gets an
 * invitation now" above "Send 1 invitation", and Thabo was emailed as a participant. With the set-up's reading naming Thabo as the lead,
 * the panel says it goes to Thabo first and nobody is invited until he confirms.
 */
/* Recording 18, F4.F1.2: Abubakar chose "Check in on your own first, invite later" and the main button turned to "Sending…", though
   nothing was sent. Only the button pressed says what it is doing, in its own words. */
describe('the ready panel while it saves', () => {
  it('says the main button is sending only when it was pressed, and "send the invitations later" says it saves with nobody invited', () => {
    const { rerender } = render(<ReadyToSend people={1} opens="Their first check-in opens as soon as you send this." onSend={vi.fn()} onLater={vi.fn()} sending={false} />)
    fireEvent.click(screen.getByRole('button', { name: 'Save it, and send the invitations later' }))
    rerender(<ReadyToSend people={1} opens="Their first check-in opens as soon as you send this." onSend={vi.fn()} onLater={vi.fn()} sending={true} />)
    expect(screen.queryByText('Sending…')).toBeNull()
    expect(screen.getByRole('button', { name: 'Send 1 invitation' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Saving it, with nobody invited yet…' })).toBeInTheDocument()
  })

  it('says "Sending…" on the main button when that is the one pressed', () => {
    const { rerender } = render(<ReadyToSend people={1} opens="x" onSend={vi.fn()} onLater={vi.fn()} sending={false} />)
    fireEvent.click(screen.getByRole('button', { name: 'Send 1 invitation' }))
    rerender(<ReadyToSend people={1} opens="x" onSend={vi.fn()} onLater={vi.fn()} sending={true} />)
    expect(screen.getByRole('button', { name: 'Sending…' })).toBeDisabled()
  })
})

describe('the ready panel, when the set-up heard that somebody else runs it', () => {
  it('says it goes to the lead first, and the button sends it to him', () => {
    render(<ReadyToSend people={2} opens="Their first check-in opens on Monday 18 January." onSend={vi.fn()} onLater={vi.fn()} sending={false} leadName="Thabo Ndlovu" />)
    expect(screen.getByText('Thabo Ndlovu runs this check-in. It goes to Thabo to look over and confirm, and nobody else is invited until Thabo does.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Send it to Thabo' })).toBeTruthy()
    expect(screen.queryByText(/gets an invitation now/)).toBeNull()
    expect(screen.queryByText('Check in on your own first, invite later')).toBeNull()
  })
})

/** WHO LEADS IT, CHOSEN FROM THE PEOPLE NAMED IN THE CHAT (25 December 2026). The list held only people a save had already put on it, so nobody just named could be chosen. */
describe('who leads it, on the set-up page', () => {
  beforeEach(() => { localStorage.clear(); vi.clearAllMocks() })
  const open = async (named = ['Rita', 'Remy Otieno']) => {
    localStorage.setItem('gw_entry_session', JSON.stringify({
      scenario: 'PULSE_CHECK', closed: false, onboardingStep: 3, history: [],
      onboardingSelections: { mode: 'new', initial: 'I want updates from my sales team.', peopleNamed: named, peopleEmails: { Rita: 'rita@example.test', 'Remy Otieno': 'remy@example.test' } },
      onboardingHistory: [{ role: 'assistant', content: 'Who is on the team?' }, { role: 'user', content: 'Rita, rita@example.test, Remy Otieno, remy@example.test.' }],
    }))
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}><MemoryRouter initialEntries={['/start']}><EntryChatPage /></MemoryRouter></QueryClientProvider>)
    return (await screen.findByLabelText('Choose who leads it')) as HTMLSelectElement
  }

  it('offers everybody named, and the one chosen is saved as the lead', async () => {
    const list = await open()
    expect([...list.options].map((o) => o.text)).toEqual(['You', 'Rita', 'Remy Otieno'])
    fireEvent.change(list, { target: { value: 'Remy Otieno' } })
    fireEvent.click(await screen.findByRole('button', { name: 'Finish setting up' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Send it to Remy' }))
    await waitFor(() => expect(entryApi.commit).toHaveBeenCalledTimes(1))
    const { contributors } = vi.mocked(entryApi.commit).mock.calls[0][0] as any
    expect(contributors.filter((c: any) => c.runsIt).map((c: any) => c.email)).toEqual(['remy@example.test'])
  })

  it('says what is missing when the one chosen has no email yet', async () => {
    fireEvent.change(await open(['Rita', 'Juma']), { target: { value: 'Juma' } })
    expect(await screen.findByText('Add an email address for Juma, so they can lead it. Until then, you lead it.')).toBeTruthy()
  })
})
