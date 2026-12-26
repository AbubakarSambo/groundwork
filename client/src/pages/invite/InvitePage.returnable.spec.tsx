import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { InvitePage } from './InvitePage'
import { participantsApi } from '@/api/participants'

/**
 * AN INVITE LINK YOU CAN COME BACK TO.
 *
 * The link was destroyed on first use. That closed a real hole - it mints a
 * signed session, so a link that always works is a password anyone forwarded the
 * email could use, and what it opens is the participant's private account on a
 * ground their manager is also in.
 *
 * But it also meant someone who joined, got pulled into something else, and came
 * back to their own email was told their link was "invalid". In a product people
 * use in the middle of a working day, clicking, getting distracted, and coming
 * back is the normal path, not the exception.
 *
 * The link now lives forever and what changes is what clicking it does:
 *
 *   never joined          -> join, account created, signed in
 *   joined, this browser   -> straight back in, carrying the session they were
 *                             given when they joined
 *   joined, anywhere else  -> nothing minted here; a fresh sign-in link is sent
 *                             to the address that was invited
 *
 * Nobody meets a dead end, nobody is told their link is invalid, and a forwarded
 * link is worth nothing to whoever received it. The security property and the
 * annoyance were never the same thing.
 */

vi.mock('@/api/participants', () => ({
  participantsApi: { preview: vi.fn(), accept: vi.fn() },
}))
vi.mock('@/stores/auth', () => ({
  useAuthStore: (sel: any) => sel({ setAuth: vi.fn(), user: null, isAuthenticated: false }),
}))

const told: string[] = []
vi.mock('sonner', () => ({ toast: { info: (m: string) => { told.push(m) }, error: () => undefined, success: () => undefined } }))

const navigated: string[] = []
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<any>('react-router-dom')
  return { ...actual, useNavigate: () => (to: string) => { navigated.push(to) } }
})

function renderInvite(url = '/join?token=tok') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[url]}>
        <Routes><Route path="/join" element={<InvitePage />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('coming back to an invite link you have already used', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    navigated.length = 0
    ;(participantsApi.preview as any).mockResolvedValue({
      groundLabel: 'New hire', initiatorName: 'Hafsah', alreadyAccepted: true,
    })
  })

  /*
   * B-205 (review round 2): THE BUTTON'S WORDS CHANGED, THE REASON IS IN InvitePage.tsx's OWN
   * COMMENT ABOVE THE `alreadyAccepted` RETURN.
   *
   * "Pick up where I left off" promised a continuation that, signed out, never happened - this
   * browser holds no session for the server to pick up, so every one of these tests (all signed
   * out, per the `@/stores/auth` mock above) was clicking a button whose own words were not true of
   * what it was about to do. What the button reliably does from here is ask for a way in, which the
   * server emails - true whether the server's own answer turns out to be `resumed`, `emailed`, or a
   * first-time join, none of which this screen can know in advance of pressing it. Each test below
   * is otherwise UNCHANGED: same mocked server answers, same assertions about where they land.
   */
  /* Found in the browser journeys: Chrome gave the button no name, because its words sat inside a status element, so a person using a screen reader (and any test that looks for the button by its words) could not find it. */
  it('puts the button\'s words in the button itself, not in a status element inside it', async () => {
    renderInvite()
    const button = await screen.findByRole('button', { name: /Email me a sign-in link/i })
    expect(button.querySelector('[role="status"]')).toBeNull()
    expect(button.textContent).toBe('Email me a sign-in link')
  })

  it('carries straight on when this is the browser they joined on', async () => {
    ;(participantsApi.accept as any).mockResolvedValue({ resumed: true, groundId: 'g1', checkInId: 'ci9' })
    renderInvite()

    fireEvent.click(await screen.findByRole('button', { name: /Email me a sign-in link/i }))

    // THE POINT: click, get distracted, come back - and land back in the session.
    await waitFor(() => expect(navigated).toContain('/checkin/ci9'))
  })

  /* End-to-end check of 16 November, M-2: "Your report is ready" opened a new check-in for somebody already signed in. The link names the report. */
  it('goes to the report the mail named, not to a check-in, when this is the browser they joined on', async () => {
    ;(participantsApi.accept as any).mockResolvedValue({ resumed: true, groundId: 'g1', checkInId: 'ci9' })
    renderInvite('/join?token=tok&next=%2Fgrounds%2Fg1%2Fsession%2F2')

    fireEvent.click(await screen.findByRole('button', { name: /Email me a sign-in link/i }))

    await waitFor(() => expect(navigated).toContain('/grounds/g1/session/2'))
    expect(navigated.some(to => to.startsWith('/checkin/'))).toBe(false)
  })

  /* U.3: somebody still waiting for an admin, coming back on the same browser. */
  it('lands on "Almost in" when they are still waiting to be let in, never on the check-in', async () => {
    ;(participantsApi.accept as any).mockResolvedValue({ resumed: true, groundId: 'g1', checkInId: null, queuedForApproval: true })
    renderInvite()
    fireEvent.click(await screen.findByRole('button', { name: /Email me a sign-in link/i }))
    await waitFor(() => expect(navigated).toContain('/join/waiting'))
    expect(navigated.some(to => to.startsWith('/checkin/') || to.startsWith('/grounds/'))).toBe(false)
  })

  /* Group C third review: somebody a lead invited, waiting for an admin to let them into the organisation, does their own check-in meanwhile.
     They go to it, and read what opens once they are let in. */
  it('somebody waiting for an admin goes to their own check-in, and reads what opens once they are let in', async () => {
    const saying = 'An admin has not let you into this organisation yet, so the board and the reports open once they do. You can do your own check-in in the meantime.'
    told.length = 0
    ;(participantsApi.accept as any).mockResolvedValue({ resumed: true, groundId: 'g1', checkInId: 'ci9', saying })
    renderInvite()
    fireEvent.click(await screen.findByRole('button', { name: /Email me a sign-in link/i }))
    await waitFor(() => expect(navigated).toContain('/checkin/ci9'))
    expect(told).toEqual([saying])
    expect(navigated).not.toContain('/join/waiting')
  })

  it('emails a way in rather than signing in a different browser', async () => {
    ;(participantsApi.accept as any).mockResolvedValue({ emailed: true, email: 'abubakar@x.test' })
    renderInvite()

    fireEvent.click(await screen.findByRole('button', { name: /Email me a sign-in link/i }))

    expect(await screen.findByText(/Check your email/i)).toBeTruthy()
    expect(screen.getByText(/abubakar@x.test/)).toBeTruthy()
    // Nothing was minted here, so nothing to navigate into.
    expect(navigated).toHaveLength(0)
  })

  it('never tells someone their own link is invalid', async () => {
    ;(participantsApi.accept as any).mockResolvedValue({ emailed: true, email: 'abubakar@x.test' })
    renderInvite()
    fireEvent.click(await screen.findByRole('button', { name: /Email me a sign-in link/i }))
    await screen.findByText(/Check your email/i)

    // THE REGRESSION: "This invite link is invalid or has already been used."
    expect(screen.queryByText(/invalid/i)).toBeNull()
    expect(screen.queryByText(/already been used/i)).toBeNull()
  })

  it('still signs in a first-time joiner', async () => {
    ;(participantsApi.preview as any).mockResolvedValue({
      groundLabel: 'New hire', initiatorName: 'Hafsah', alreadyAccepted: false,
    })
    ;(participantsApi.accept as any).mockResolvedValue({
      user: { id: 'u1', email: 'abubakar@x.test' }, accessToken: 'jwt', groundId: 'g1', checkInId: 'ci1',
    })
    renderInvite()

    fireEvent.click(await screen.findByRole('button', { name: /Answer today’s check-in now/i }))

    await waitFor(() => expect(navigated).toContain('/checkin/ci1'))
  })
})
