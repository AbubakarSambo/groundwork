import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { CheckInPeopleAndSetup } from './CheckInPeopleAndSetup'
import { fireEvent } from '@testing-library/react'
import { groundsApi } from '@/api/grounds'

/** D-271W: a check-in set up for Thabo to run waits for his yes, and he can give it on the web, through the same confirmLead. */
function ground(over: Record<string, any> = {}) {
  return {
    id: 'g1', label: "Tendai's check-in", status: 'ACTIVE', scenario: 'SALES', timelineDays: 90, cadence: 'WEEKLY',
    initiatorId: 'u-tendai',
    participants: [
      { id: 'p-tendai', userId: 'u-tendai', email: 'tendai@x.test', partyType: 'INITIATOR', user: { firstName: 'Tendai', lastName: 'Moyo' } },
    ],
    ...over,
  }
}

function baseProps(over: Record<string, any> = {}) {
  return {
    ground: ground(), user: { id: 'u-naomi' }, id: 'g1', navigate: vi.fn(),
    isInitiator: false, isOrgAdmin: true, viewerIsAParty: false,
    mySessionsDone: 0, plannedSessions: 12,
    addingMany: false, addManyParticipants: vi.fn(),
    newParticipantEmail: '', setNewParticipantEmail: vi.fn(),
    newParticipantNote: '', setNewParticipantNote: vi.fn(),
    newParticipantDepartment: '', setNewParticipantDepartment: vi.fn(),
    addParticipantMut: { mutate: vi.fn(), isPending: false },
    queuedToAdd: [], setQueuedToAdd: vi.fn(),
    inviteTheQueue: { mutate: vi.fn(), isPending: false },
    lastInvitedEmail: null, whyItWaits: null, lastInviteWaits: false,
    billingStatus: null, onShareCode: vi.fn(),
    fixingEmailId: null, setFixingEmailId: vi.fn(),
    fixingEmailValue: '', setFixingEmailValue: vi.fn(),
    fixEmail: { mutate: vi.fn(), isPending: false },
    resendInvite: { mutate: vi.fn(), isPending: false },
    updateRole: { mutate: vi.fn(), isPending: false },
    settingsChangeCount: 0,
    startsAtDraft: '', setStartsAtDraft: vi.fn(),
    startsAtOnRecord: '', canOfferStartDate: false,
    timelineDaysDraft: 90, setTimelineDaysDraft: vi.fn(),
    cadenceDraft: 'WEEKLY', setCadenceDraft: vi.fn(),
    workingDaysDraft: [1, 2, 3, 4, 5], setWorkingDaysDraft: vi.fn(),
    theTimeframeChanged: false, saveSetup: { mutate: vi.fn(), isPending: false },
    groundLabel: "Tendai's check-in", setGroundLabel: vi.fn(),
    groundScenario: 'SALES', setGroundScenario: vi.fn(),
    peersVisible: false, peersDefaultHidden: false, setPeerVisibility: { mutate: vi.fn(), isPending: false },
    contactHidden: false, setContactVisibility: { mutate: vi.fn(), isPending: false },
    numbersShared: false, setWhoSeesTargets: { mutate: vi.fn(), isPending: false },
    whatsAppIsOn: false, setOverWhatsApp: { mutate: vi.fn(), isPending: false },
    setSimplerWords: { mutate: vi.fn(), isPending: false },
    expectsUnblocking: false, setExpectThemToUnblock: { mutate: vi.fn(), isPending: false },
    setWorkTogether: { mutate: vi.fn(), isPending: false },
    setChasing: { mutate: vi.fn(), isPending: false },
    confirmDelete: false, setConfirmDelete: vi.fn(),
    deleteError: null, setDeleteError: vi.fn(),
    removeGround: { mutate: vi.fn(), isPending: false },
    ...over,
  }
}

function renderWith(over: Record<string, any> = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const props = baseProps(over)
  render(
    <QueryClientProvider client={qc}>
      <CheckInPeopleAndSetup {...(props as any)} />
    </QueryClientProvider>,
  )
  return props
}

beforeEach(() => vi.restoreAllMocks())

const waiting = () => ground({ status: 'AWAITING_LEAD', initiatorId: 'u-thabo', label: 'D2X Durban dispatch' })

describe('Thabo, named to run a check-in Baraka set up', () => {
  it('reads that it waits for him, and confirms it on the web through confirmLead', async () => {
    const confirm = vi.spyOn(groundsApi, 'confirmLead').mockResolvedValue({ groundId: 'g1', checkInId: null })
    renderWith({ ground: waiting(), user: { id: 'u-thabo' }, isInitiator: true, isOrgAdmin: false })
    expect(await screen.findByText('This check-in was set up for you to run. Read who is in it and how it runs below. Nobody in it is invited until you confirm it.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm it' }))
    await vi.waitFor(() => expect(confirm).toHaveBeenCalledWith('g1'))
  })

  it('is offered to nobody else, and not once it is confirmed', async () => {
    renderWith({ ground: waiting(), user: { id: 'u-baraka' }, isInitiator: false, isOrgAdmin: true })
    await screen.findByText('How it runs')
    expect(screen.queryByRole('button', { name: 'Confirm it' })).toBeNull()
  })

  it('says to the admin that nobody is invited until it is confirmed, and calls nobody "checking in" (D-337W)', async () => {
    renderWith({ ground: waiting(), user: { id: 'u-baraka' }, isInitiator: false, isOrgAdmin: true })
    await screen.findByText('How it runs')
    const text = document.body.textContent ?? ''
    expect(text).toContain('Nobody has been invited yet, because')
    expect(text).not.toMatch(/is checking in|Checking in\./)
  })
})

/* D-320W: the set-up's questions waited unconfirmed and were shown nowhere, so none was ever asked. */
describe('the questions waiting for whoever runs it', () => {
  it('are shown word for word before he confirms, and each can be kept or left out', async () => {
    vi.spyOn(groundsApi, 'questionsForPeople').mockResolvedValue([
      { id: 'q1', participantId: 'p-s', who: 'Sophie', exactQuestion: 'How long did each truck wait at the gate?', says: 'Your assistant will ask Sophie "How long did each truck wait at the gate?"', status: 'waiting', note: null },
      { id: 'q2', participantId: 'p-k', who: 'Kelechi', exactQuestion: 'Done?', says: 'Your assistant will ask Kelechi "Done?"', status: 'confirmed', note: null },
    ] as any)
    const keep = vi.spyOn(groundsApi, 'keepAQuestion').mockResolvedValue({ say: 'I have confirmed it.' } as any)
    renderWith({ ground: waiting(), user: { id: 'u-thabo' }, isInitiator: true, isOrgAdmin: false })
    expect(await screen.findByText('Your assistant will ask Sophie "How long did each truck wait at the gate?"')).toBeTruthy()
    expect(screen.getByText('These questions are not asked until you keep them. Your assistant asks each one you keep word for word.')).toBeTruthy()
    /* A kept question stays on the page, said as kept, never gone as if it had been dropped (D-320W, retest 6). */
    expect(screen.getByText('Your assistant will ask Kelechi "Done?"')).toBeTruthy()
    expect(screen.getByText('You kept these questions. Your assistant asks each one word for word.')).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Keep it' }).length).toBe(1)
    fireEvent.click(screen.getByRole('button', { name: 'Keep it' }))
    await vi.waitFor(() => expect(keep).toHaveBeenCalledWith('g1', 'q1'))
  })
})

/* D-258A: People and setup showed "Pieter Venter" without the company the board shows. */
describe('a guest from another company', () => {
  it('is shown with their company, as the board shows them', async () => {
    const withAGuest = ground({ participants: [
      { id: 'p-tendai', userId: 'u-tendai', email: 'tendai@x.test', partyType: 'INITIATOR', user: { firstName: 'Tendai', lastName: 'Moyo' } },
      { id: 'p-pieter', userId: null, email: 'pieter@tpt.test', partyType: 'PARTICIPANT', nameGiven: 'Pieter Venter', organisationGiven: 'Transnet Port Terminals', user: null },
    ] })
    renderWith({ ground: withAGuest, user: { id: 'u-tendai' }, isInitiator: true, isOrgAdmin: false })
    expect(await screen.findByText('Pieter Venter (Transnet Port Terminals)')).toBeTruthy()
  })
})

