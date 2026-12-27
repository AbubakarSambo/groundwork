import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { CheckInPeopleAndSetup } from './CheckInPeopleAndSetup'
import { groundsApi } from '@/api/grounds'

/**
 * A CHECK-IN ANSWERED IS THE ONE COUNT'S, ON PEOPLE (recording 15, F2.9). Patience, an admin, opened People on Federal requests after Tunde
 * answered "Done." in check-in 4. His row said "Tunde Adeyemi has not checked in for check-in 4 yet.", and its dots, read from each check-in's
 * own status, showed check-in 3 as done, which the clock closed on Thursday with nothing said, and "3 of 4 check-ins done". The row's
 * sentence and its dots read the one count the server serves: he answered 1 and 2, said nothing in 3, and started 4 and has not finished it.
 */
vi.mock('@/api/grounds', async () => {
  const actual = await vi.importActual<typeof import('@/api/grounds')>('@/api/grounds')
  return {
    ...actual,
    groundsApi: {
      ...actual.groundsApi,
      peopleAndSetup: vi.fn(), whereEachPersonIsGettingStarted: vi.fn(), whereEachPersonIsOnWhatsApp: vi.fn(),
      setKindOfWork: vi.fn(), setReportSharesAt: vi.fn(), baselineHistory: vi.fn(async () => []),
      baselineEntries: vi.fn(async () => ({ entries: [], canShowMovement: false, frozenReason: '' })), baselineEntryCandidates: vi.fn(async () => ({ candidates: [] })),
    },
  }
})
vi.mock('@/api/billing', async () => {
  const actual = await vi.importActual<typeof import('@/api/billing')>('@/api/billing')
  return { ...actual, billingApi: { ...actual.billingApi, nextSeat: vi.fn(async () => ({ addsASeat: false })) } }
})

const count = (answered: string[], started: string[] = []) => ({ onTheCheckIn: ['p-tunde'], answered, notYet: [], started, notJoined: [], declined: [], notLetIn: [] })
const person = (id: string, userId: string, firstName: string, lastName: string, partyType: string) => ({
  id, userId, email: `${firstName.toLowerCase()}@halden.test`, partyType, invitedAt: '2027-01-04T08:00:00Z', inviteDeliveryStatus: 'DELIVERED',
  roleAsDescribed: null, user: { firstName, lastName },
})
const checkIn = (n: number, status: string) => ({ id: `c-${n}`, participantId: 'p-tunde', sessionNumber: n, status, isSetup: false })
const FEDERAL = {
  id: 'g-fed', label: 'Federal requests', status: 'ACTIVE', scenario: 'OKR_ALIGNMENT', kindOfWork: "an office's open items", cadence: 'DAILY', workingDays: [1, 3, 5],
  initiatorId: 'u-fatima', createdAt: '2027-01-04T08:00:00Z', orgHasWhatsApp: true, release1bTabsOn: true, organization: { name: 'Halden Abuja' },
  participants: [person('p-fatima', 'u-fatima', 'Fatima', 'Bello', 'INITIATOR'), person('p-tunde', 'u-tunde', 'Tunde', 'Adeyemi', 'PARTICIPANT')],
  checkIns: [checkIn(1, 'COMPLETED'), checkIn(2, 'COMPLETED'), checkIn(3, 'COMPLETED'), checkIn(4, 'IN_PROGRESS')],
  theCount: { session: 4, bySession: { 1: count(['p-tunde']), 2: count(['p-tunde']), 3: count([]), 4: count([], ['p-tunde']) }, said: null },
}
const SERVED = {
  on: true, view: 'admin', howItRuns: '1 person answers every Monday, Wednesday and Friday, until Fatima ends it, on WhatsApp or here.', problems: [],
  sessions: null, kindOfWork: "an office's open items", kindsOffered: [], othersWithAccess: '', runsIt: 'Fatima Bello', organisationName: 'Halden Abuja',
  roleOnRecord: {}, stillATest: false,
}

function props() {
  const m = () => ({ mutate: vi.fn(), isPending: false })
  return {
    ground: FEDERAL, user: { id: 'u-patience' }, id: 'g-fed', navigate: vi.fn(), isInitiator: false, isOrgAdmin: true, viewerIsAParty: false, mySessionsDone: 0, plannedSessions: null,
    addingMany: false, addManyParticipants: vi.fn(), newParticipantEmail: '', setNewParticipantEmail: vi.fn(), newParticipantNote: '', setNewParticipantNote: vi.fn(),
    newParticipantDepartment: '', setNewParticipantDepartment: vi.fn(), addParticipantMut: m(), queuedToAdd: [], setQueuedToAdd: vi.fn(), inviteTheQueue: m(),
    lastInvitedEmail: null, whyItWaits: null, lastInviteWaits: false, billingStatus: null, onShareCode: vi.fn(),
    whoIsInThisParties: [{ id: 'p-tunde', done: false, started: true, isSelf: false, session: 4 }], whoIsInThisLeadName: 'Fatima Bello',
    fixingEmailId: null, setFixingEmailId: vi.fn(), fixingEmailValue: '', setFixingEmailValue: vi.fn(), fixEmail: m(), resendInvite: m(), updateRole: m(), settingsChangeCount: 0,
    startsAtDraft: '', setStartsAtDraft: vi.fn(), startsAtOnRecord: '2027-01-04', createdAtOnRecord: '2027-01-04T08:00:00Z', canOfferStartDate: false,
    timelineDaysDraft: null, setTimelineDaysDraft: vi.fn(), cadenceDraft: 'DAILY', setCadenceDraft: vi.fn(), workingDaysDraft: [1, 3, 5], setWorkingDaysDraft: vi.fn(),
    anchorDayDraft: null, setAnchorDayDraft: vi.fn(), theTimeframeChanged: false, saveSetup: m(), groundLabel: 'Federal requests', setGroundLabel: vi.fn(),
    groundScenario: 'OKR_ALIGNMENT', setGroundScenario: vi.fn(), peersVisible: true, peersDefaultHidden: false, setPeerVisibility: m(), contactHidden: true, setContactVisibility: m(),
    numbersShared: true, setWhoSeesTargets: m(), whatsAppIsOn: true, setOverWhatsApp: m(), setSimplerWords: m(), expectsUnblocking: true, setExpectThemToUnblock: m(),
    setWorkTogether: m(), setChasing: m(), confirmDelete: false, setConfirmDelete: vi.fn(), deleteError: null, setDeleteError: vi.fn(), removeGround: m(),
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  ;(groundsApi.peopleAndSetup as any).mockResolvedValue(SERVED)
  ;(groundsApi.whereEachPersonIsGettingStarted as any).mockResolvedValue({ stages: [], people: [] })
  ;(groundsApi.whereEachPersonIsOnWhatsApp as any).mockResolvedValue([])
})

describe("Patience reads Tunde's row on People after his \"Done.\" in check-in 4 (recording 15, F2.9)", () => {
  it('says he started check-in 4, and its dots are the count: 1 and 2 answered, 3 not, 4 started', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(<QueryClientProvider client={qc}><MemoryRouter><CheckInPeopleAndSetup {...(props() as any)} /></MemoryRouter></QueryClientProvider>)
    await screen.findByText('1 person answers every Monday, Wednesday and Friday, until Fatima ends it, on WhatsApp or here.')
    const row = within(document.getElementById('person-p-tunde')!)
    expect(row.getByText('Tunde Adeyemi has started check-in 4 and not finished yet.')).toBeTruthy()
    expect(row.queryByText(/has not checked in for check-in 4/)).toBeNull()
    /* Changed for recording 17, F1.4: the count is said in words on the row, beside the dots, not only to a screen reader. */
    expect(row.getByText('2 of 4 done')).toBeTruthy()
    expect(row.getAllByRole('button', { name: /^Check-in \d/, hidden: true }).map((b) => b.getAttribute('aria-label'))).toEqual([
      'Check-in 1: completed', 'Check-in 2: completed', 'Check-in 3: missed', 'Check-in 4: in progress',
    ])
  })
})
