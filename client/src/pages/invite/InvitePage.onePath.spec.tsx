import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { InvitePage } from './InvitePage'
import { participantsApi } from '@/api'

/**
 * ONE-PATH guard (design decision): participants go through the REAL
 * conversation engine, never the entry pipeline. Accepting the invite signs
 * them in and lands them directly in /checkin/:id on the initiator's ground
 * (the existing session-1 check-in row - no second row, no navigation).
 * The old inline invite-page chat (participantApi.chat) and its solo entry
 * report (entryApi.report / "not cross-referenced with any other account
 * yet") are gone from this path. Reintroduce either -> this bites.
 */

const mockedNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom')
  return { ...actual, useNavigate: () => mockedNavigate }
})
vi.mock('@/api', () => ({ participantsApi: { preview: vi.fn(), accept: vi.fn() } }))
vi.mock('@/stores/auth', () => ({ useAuthStore: (sel: any) => sel({ setAuth: vi.fn() }) }))

const PREVIEW = {
  groundLabel: 'Groundwork project',
  initiatorName: 'Sarah Okonkwo',
  leadFirstName: 'Sarah',
  whoCanReadWhatYouSay: 'You see your own report straight away. Sarah shares a team report when it is ready. Nobody else reads your conversation.',
  scenario: 'NEW_PROJECT',
  roleAsDescribed: null,
  alreadyAccepted: false,
  organisationName: 'Acme Inc',
  takes: 'About ten minutes', /* as the server serves it, from A_CHECK_IN_TAKES */
}

function renderInvite() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/invite?token=tkn-1']}>
        <Routes><Route path="/invite" element={<InvitePage />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('ONE-PATH: invite accept lands in the real engine', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ;(participantsApi.preview as any).mockResolvedValue(PREVIEW)
    ;(participantsApi.accept as any).mockResolvedValue({
      accessToken: 'jwt-1',
      user: { id: 'u-p', email: 'p@x.test' },
      groundId: 'g-1',
      checkInId: 'ci-1',
      existingAccount: false,
    })
  })

  it('accepting routes straight into /checkin/:id on the right ground (seamless handoff)', async () => {
    renderInvite()
    await screen.findByText('Sarah invited you to the Groundwork project check-in' /* F5, stage 6 */)
    fireEvent.click(screen.getByRole('button', { name: /Answer today’s check-in now/i }))
    await waitFor(() => expect(mockedNavigate).toHaveBeenCalled())
    const [path, opts] = mockedNavigate.mock.calls[0]
    expect(path).toBe('/checkin/ci-1')
    expect(opts?.state?.groundId).toBe('g-1')
    expect(opts?.state?.sessionNumber).toBe(1)
  })

  it('falls back to the check-in participant page when no open check-in exists', async () => {
    ;(participantsApi.accept as any).mockResolvedValue({
      accessToken: 'jwt-1', user: { id: 'u-p', email: 'p@x.test' }, groundId: 'g-1', checkInId: null,
    })
    renderInvite()
    await screen.findByText('Sarah invited you to the Groundwork project check-in' /* F5, stage 6 */)
    fireEvent.click(screen.getByRole('button', { name: /Answer today’s check-in now/i }))
    await waitFor(() => expect(mockedNavigate).toHaveBeenCalledWith('/grounds/g-1/p', { replace: true }))
  })

  /* U.3: the invitation now reads as the prototype's (join-invite.txt). The old
     top box ("builds the shared report") and footer ("come back any time to add to") are replaced by
     the prototype's box and "About ten minutes. You choose how you sign in afterwards."
     U.20 fifth review (Hafsah, pictured at 1440px): "What happens to what you write" no longer
     prints in full on the page (it made the page twice the prototype's length, which has none of
     it) - it is a plain link that opens the same four claims in the shared Modal, so this test now
     opens it before checking the words are still there.

     UPDATED 29 September, item 11 conflict A: the callout is now built from the check-in's own
     scenario (`whoSeesYourAnswers`), not a fixed sentence, and the two held sentences ("Nobody else
     reads your answers.", "Wairimu reads the report, not your words.") are dropped for good, not
     just held - they are not true once admins and the people in a check-in can read it (decision 1).
     NEW_PROJECT is not a performance plan, a promotion or a renewal, so the admins sentence is
     included. The old "Nobody you work with reads it" panel said the opposite of decision 1 and is
     replaced by "Who can read what you write", carrying the same true sentence as the callout.

     B-205: THE SENTENCE NAMES THE ORGANISATION RATHER THAN CALLING IT "YOURS". The preview is read
     before anyone signs in, so the server cannot yet tell a colleague from an outsider added as a
     guest (one read "Admins in your organisation can read every check-in." about an organisation
     that was not theirs). Naming the organisation is true either way, so PREVIEW above now carries
     `organisationName` and the assertions read the named form. */
  /* CHANGED 15 NOVEMBER 2026 (audit of the check-in pages, rows 12 and 14): the privacy modal behind "What happens to what you write" is
     deleted, and the callout is folded into "Who sees your answers", so the one true sentence about who can read it is said once. */
  it('says nothing about who can read it, with no privacy modal behind a link', async () => {
    renderInvite()
    await screen.findByText('Sarah invited you to the Groundwork project check-in' /* F5, stage 6 */)
    /* Changed 13 December 2026 (channels month, run 12, R12-11; Hafsah's standards of 2 November 2026: "no privacy notes in messages or screens"): no "Who sees your answers" block and no sentence about who reads it, even though this fake server still sends one. */
    expect(document.body.textContent).not.toMatch(/Nobody else reads your conversation|can see what you say in it|Admins at/)
    expect(screen.queryByText('Who sees your answers')).toBeNull()
    expect(screen.queryByText('Nobody you work with reads it')).toBeNull()
    expect(screen.queryByRole('button', { name: 'What happens to what you write' })).toBeNull()
    expect(screen.queryByText(/dress up/)).toBeNull()
    /* Changed 15 November 2026: "Nobody else reads your conversation." is back, as the end of the server's one sentence (Hafsah's decision), so it is no longer barred; "reads the report, not your words" still is. */
    expect(screen.queryByText(/reads the report, not your words/i)).toBeNull()
    expect(screen.getByText('About ten minutes. You choose how you sign in afterwards.')).toBeTruthy()
  })

  it('the inline entry-pipeline chat is gone (no onboarding cards, no chat input)', async () => {
    renderInvite()
    await screen.findByText('Sarah invited you to the Groundwork project check-in' /* F5, stage 6 */)
    expect(screen.queryByText(/Type anything to continue/i)).toBeNull()
    expect(screen.queryByPlaceholderText(/Type your/i)).toBeNull()
  })

  it('source-level: InvitePage no longer imports the entry pipeline', () => {
    const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'InvitePage.tsx'), 'utf8')
    expect(src).not.toMatch(/from '@\/api\/entry'/)
    expect(src).not.toMatch(/participantApi\.chat\(/)
    expect(src).not.toMatch(/entryApi\.report\(/)
    expect(src).not.toMatch(/not been cross-referenced with any other account/)
  })
})
