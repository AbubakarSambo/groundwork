import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { EntryChatPage } from './EntryChatPage'
import { ThePicturedBoard } from '@/pages/board/pictured/ThePicturedBoard'
import { toast } from 'sonner'

/**
 * A CHECK-IN THAT WAITS FOR AN ADMIN SAYS SO, BEFORE, AFTER AND ON THE BOARD (20-day run, day 01, D-022, a release blocker).
 *
 * Chausiku, a member of Tausi Pottery, where new check-ins wait for an admin, set up "Kiln orders" for Amani. Before sending she read
 * "1 person gets an invitation now. Their first check-in opens as soon as you send this.", and after it the board said "One person
 * has been invited and nobody has checked in yet." The check-in was AWAITING_APPROVAL and Amani had been sent nothing. Each of the
 * three now reads the check-in's real state: the server's `checkInsWaitForAnAdmin` before, each person's `waitingBecause` after, and
 * the check-in's status on the board. Where nothing waits, every line is as it was.
 */
vi.mock('sonner', () => ({ toast: { info: vi.fn(), error: vi.fn(), warning: vi.fn(), success: vi.fn() } }))
vi.mock('@/api/entry', () => ({
  entryApi: {
    unfinished: vi.fn().mockResolvedValue(null),
    keepUnfinished: vi.fn().mockResolvedValue({ ok: true }),
    peopleOnLines: vi.fn(async (t: string) => (await import('./a-team-read-in-a-spec')).readLikeTheServer(t)),
    opener: vi.fn().mockResolvedValue({ reply: '' }), onboard: vi.fn(), classifyIntent: vi.fn(), chat: vi.fn(),
    report: vi.fn(() => new Promise(() => {})),
    patchDraft: vi.fn().mockResolvedValue({ ok: true }),
    commit: vi.fn(),
  },
}))
vi.mock('@/api/auth', () => ({ authApi: { entrySave: vi.fn(), colleagues: vi.fn().mockResolvedValue([]) } }))
vi.mock('@/api/billing', () => ({ billingApi: { checkCanCreateGround: vi.fn().mockResolvedValue({ allowed: true }) } }))
const who = vi.hoisted(() => ({ state: { user: {} as any, isAuthenticated: true } }))
vi.mock('@/stores/auth', () => {
  const useAuthStore: any = (sel: any) => sel(who.state)
  useAuthStore.getState = () => who.state
  return { useAuthStore }
})
vi.mock('@/api/grounds', () => ({ groundsApi: { get: vi.fn(), addTheirWhatsAppNumber: vi.fn() } }))
import { entryApi } from '@/api/entry'

function chausiku(waits: boolean) {
  who.state.user = { id: 'u-chausiku', email: 'chausiku@tausipottery.test', firstName: 'Chausiku', role: 'MEMBER', mayOpenCheckIns: true, checkInsWaitForAnAdmin: waits }
  localStorage.setItem('gw_entry_session', JSON.stringify({
    scenario: 'PULSE_CHECK', closed: false, onboardingStep: 3, history: [], groundName: 'Kiln orders',
    onboardingSelections: {
      mode: 'new', initial: 'I want to know what Amani has fired this week.', peopleNamed: ['Amani Mollel'],
      peopleEmails: { 'Amani Mollel': 'amani@tausipottery.test' },
    },
    onboardingHistory: [
      { role: 'assistant', content: 'Who is on the team?' },
      { role: 'user', content: 'Amani Mollel, amani@tausipottery.test.' },
    ],
  }))
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={['/start']}><EntryChatPage /></MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('a member sets up a check-in where new check-ins wait for an admin', () => {
  beforeEach(() => { localStorage.clear(); vi.clearAllMocks() })

  it('is told before sending that it waits for an admin, and after sending, never that anybody was invited', async () => {
    vi.mocked(entryApi.commit).mockResolvedValue({ groundId: 'g-kiln', contributors: [{ email: 'amani@tausipottery.test', waiting: true, waitingBecause: 'waiting_for_approval' }] } as any)
    chausiku(true)
    fireEvent.click(await screen.findByRole('button', { name: 'Finish setting up' }))
    expect(await screen.findByText('1 person is on it. An admin has to say yes before anybody is invited, and you are told when they do.')).toBeTruthy()
    expect(document.body.textContent).not.toMatch(/gets an invitation now|opens as soon as you send this/)
    fireEvent.click(screen.getByRole('button', { name: 'Send it to an admin to approve' }))
    await waitFor(() => expect(entryApi.commit).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(toast.info).toHaveBeenCalledWith('This check-in waits for an admin to say yes, so nobody has been invited yet. You are told when an admin says yes, and then the invitations go out.'))
    expect(vi.mocked(toast.info).mock.calls.flat().join(' ')).not.toMatch(/start date|invited on/)
  })

  it('where nothing waits, the panel says the invitation goes now, as before', async () => {
    vi.mocked(entryApi.commit).mockResolvedValue({ groundId: 'g-kiln', contributors: [{ email: 'amani@tausipottery.test' }] } as any)
    chausiku(false)
    fireEvent.click(await screen.findByRole('button', { name: 'Finish setting up' }))
    expect(await screen.findByText(/^1 person gets an invitation now\./)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Send 1 invitation' })).toBeTruthy()
    expect(document.body.textContent).not.toMatch(/An admin has to say yes/)
  })
})

describe('the board of a check-in that waits for an admin', () => {
  /* Changed: the board's sentence is the server's (notOpenYet, from whyItHasNotOpened, 7dfacb2da); the client no longer writes its own. */
  const board = (groundStatus: string) => ({
    groundStatus, notOpenYet: groundStatus === 'AWAITING_APPROVAL' ? 'Nobody has been invited yet, because an admin has not accepted this check-in.' : null, kindOfWork: 'Kiln orders', workRecords: [], objectives: [], myParticipantId: 'p-chausiku',
    participants: [{ id: 'p-chausiku', name: 'Chausiku' }, { id: 'p-amani', name: 'Amani Mollel' }],
    checkInGrid: { rows: [{ participantId: 'p-amani', name: 'Amani Mollel', cells: {} }], sessions: [] },
  }) as any
  const draw = (b: any) => render(
    <QueryClientProvider client={new QueryClient()}><MemoryRouter>
      <ThePicturedBoard {...({ b, groundId: 'g-kiln', order: ['firstSteps'], navigate: () => {} } as any)} />
    </MemoryRouter></QueryClientProvider>,
  )

  it('says it waits, and never that anybody has been invited', () => {
    draw(board('AWAITING_APPROVAL'))
    expect(screen.getAllByText('Nobody has been invited yet, because an admin has not accepted this check-in.').length).toBeGreaterThan(0)
    expect(document.body.textContent).not.toMatch(/has been invited and|1 invited/)
  })

  it('once an admin says yes, says who was invited, as before', () => {
    draw(board('AWAITING_PARTIES'))
    expect(screen.getByText('One person has been invited and nobody has checked in yet.')).toBeTruthy()
    expect(screen.queryByText(/waits for an admin/)).toBeNull()
  })
})
