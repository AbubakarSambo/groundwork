import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { EntryChatPage } from './EntryChatPage'

/**
 * THE CHECK-IN IS NAMED FROM WHAT BARAKA SAID, AS HE READS IT ON /start (Msingi round 3, M10; test data only).
 *
 * Baraka described "the new stock system, four depots" and "depot spend", and the web setup named them "Operations updates" and "Get
 * updates from your team": a list of words on this page, and the situation's own title. The setup reading on the server names the
 * check-in from what he said it is about, and that is the name on the card he sends from. No list of words names it here any more.
 */
const onboardStream = vi.fn()
vi.mock('@/api/entry', () => ({
  entryApi: {
    opener: vi.fn().mockResolvedValue({ reply: '' }), chat: vi.fn(), report: vi.fn(), onboard: vi.fn(),
    classifyIntent: vi.fn().mockResolvedValue({ scenario: null }),
    patchDraft: vi.fn().mockResolvedValue({ ok: true }),
    peopleOnLines: vi.fn().mockResolvedValue([]),
    onboardStream: (...a: unknown[]) => onboardStream(...a),
  },
}))
vi.mock('@/api/auth', () => ({ authApi: { entrySave: vi.fn(), colleagues: vi.fn().mockResolvedValue([]) } }))
vi.mock('@/api/billing', () => ({ billingApi: { checkCanCreateGround: vi.fn().mockResolvedValue({ allowed: true }) } }))
vi.mock('@/stores/auth', () => ({ useAuthStore: (sel: any) => sel({ user: { id: 'u-baraka', email: 'baraka@msingi.test', firstName: 'Baraka' }, isAuthenticated: true }) }))
vi.mock('@/api/grounds', () => ({ groundsApi: { get: vi.fn(), addTheirWhatsAppNumber: vi.fn() } }))

const HIS_WORDS = 'We are moving our four depots, Nairobi, Nakuru, Kisumu and Mombasa, off our old stock system and onto a new one from Ledgerline. I want a weekly check-in with the four people doing the move.'
const THE_READING = {
  mode: 'something_new',
  name: 'The new stock system, four depots',
  initial: 'Moving four depots onto a new stock system',
  peopleNamed: ['Kito Dube'],
  peopleEmails: { 'Kito Dube': 'kito@msingi.test' },
  classifiedScenario: 'TEAM_UPDATES',
  kindName: 'Get updates from your team',
}
const DONE = 'That’s everything I need to start. Send the invitation when you are ready.'

function openStart() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={['/start']}><EntryChatPage /></MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('the check-in is named from what Baraka said', () => {
  beforeEach(() => { localStorage.clear(); onboardStream.mockReset() })

  it('the card he sends from carries the reading’s name, never "Operations updates"', async () => {
    onboardStream.mockResolvedValueOnce({ reply: `\n\n${DONE}`, extracted: THE_READING, ready: true, needsPeople: false })
    openStart()
    fireEvent.change(await screen.findByLabelText('What do you need updates on, or want to track?'), { target: { value: HIS_WORDS } })
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await waitFor(() => expect(document.body.textContent).toContain(DONE))
    await waitFor(() => expect(document.body.textContent).toContain('The new stock system, four depots'))
    expect(document.body.textContent).not.toContain('Operations updates')
  })
})
