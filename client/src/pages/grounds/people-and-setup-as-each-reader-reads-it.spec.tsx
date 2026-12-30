import { readFileSync } from 'fs'
import { join } from 'path'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { CheckInPeopleAndSetup } from './CheckInPeopleAndSetup'
import { YourPeopleAndSetup } from './YourPeopleAndSetup'
import { whatTheColoursMean } from './PeopleAndSetupAsPictured'
import { groundsApi } from '@/api/grounds'

/**
 * PEOPLE AND SETUP, AS EACH READER READS IT (Release 1B, pull request 1 of 3). The sales check-in of the B8 pictures,
 * "Sales team, Q4" at Baridi Appliances, rendered from what the server serves each reader:
 *  - Grace Achieng, who runs it, reads the whole page in the pictures' order, ending with "Decide how it ends";
 *  - Naomi, an admin who does not run it, reads the same page with "You can't end a check-in you don't run";
 *  - Mercy Wanjiru, a team member, reads only her short page;
 *  - with the organisation's switch off, the lead reads today's page exactly as before.
 */
vi.mock('@/api/grounds', async () => {
  const actual = await vi.importActual<typeof import('@/api/grounds')>('@/api/grounds')
  return {
    ...actual,
    groundsApi: {
      ...actual.groundsApi,
      peopleAndSetup: vi.fn(),
      whereEachPersonIsGettingStarted: vi.fn(),
      whereEachPersonIsOnWhatsApp: vi.fn(),
      setKindOfWork: vi.fn(),
      setReportSharesAt: vi.fn(),
      baselineHistory: vi.fn(async () => []),
      baselineEntries: vi.fn(async () => ({ entries: [], canShowMovement: false, frozenReason: '' })),
      baselineEntryCandidates: vi.fn(async () => ({ candidates: [] })),
    },
  }
})
vi.mock('@/api/billing', async () => {
  const actual = await vi.importActual<typeof import('@/api/billing')>('@/api/billing')
  return { ...actual, billingApi: { ...actual.billingApi, nextSeat: vi.fn(async () => ({ addsASeat: false })) } }
})

const person = (id: string, userId: string | null, firstName: string, lastName: string, extra: any = {}) => ({
  id, userId, email: `${firstName.toLowerCase()}@baridi.test`, partyType: id === 'p-grace' ? 'INITIATOR' : 'PARTICIPANT',
  invitedAt: '2026-10-10T08:00:00Z', inviteDeliveryStatus: 'DELIVERED', roleAsDescribed: null,
  user: userId ? { firstName, lastName } : null, ...extra,
})

function theSalesCheckIn(over: Record<string, any> = {}) {
  return {
    id: 'g-sales', label: 'Sales team, Q4', status: 'AWAITING_PARTIES', scenario: 'OKR_ALIGNMENT', kindOfWork: 'sales team',
    timelineDays: 18, cadence: 'DAILY', workingDays: [1, 2, 3, 4, 5], initiatorId: 'u-grace', createdAt: '2026-10-10T08:00:00Z',
    orgHasWhatsApp: true, overWhatsApp: null, chaseAfterDays: [1], tellTheLead: true, simplerWords: false, peopleWorkTogether: true,
    peersVisibleToEachOther: true, reportSharesAt: null, organization: { name: 'Baridi Appliances' }, release1bTabsOn: true,
    participants: [
      person('p-grace', 'u-grace', 'Grace', 'Achieng', { roleAsDescribed: 'Sales lead' }),
      person('p-kevin', 'u-kevin', 'Kevin', 'Otieno', { roleAsDescribed: 'Rep, Nairobi hardware shops' }),
      person('p-mercy', 'u-mercy', 'Mercy', 'Wanjiru', { roleAsDescribed: 'Rep, Kiambu and schools' }),
      person('p-joseph', 'u-joseph', 'Joseph', 'Mutua'),
      person('p-peter', null, 'Peter', 'Ouma', { nameGiven: 'Peter Ouma', roleAsDescribed: 'Agent, Thika', inviteDeliveryStatus: 'BOUNCED' }),
    ],
    ...over,
  }
}

const SERVED_TO_GRACE = {
  on: true, view: 'lead',
  howItRuns: '5 people answer every weekday, until 30 October, on WhatsApp or here.',
  problems: [
    { participantId: 'p-mercy', says: 'Mercy Wanjiru has no WhatsApp number, so Mercy answers here.', fix: 'add-a-number' },
    { participantId: 'p-joseph', says: "Nobody has described Joseph Mutua's role here, so Joseph gets the general questions.", fix: 'add-their-role' },
    { participantId: 'p-peter', says: "Peter Ouma can't start, because the invitation to Peter bounced.", fix: 'fix-the-address' },
  ],
  sessions: '5 of 15 check-ins done. Check-ins already done are never removed.',
  joinedWithTheLink: '3 people have answered with it.',
  kindOfWork: 'sales team', kindsOffered: ['sales team', 'sales org'],
  othersWithAccess: "The people above and the admins of Baridi Appliances can see it. So can a lead in the same department, once the team's report is shared.",
  runsIt: 'Grace Achieng', organisationName: 'Baridi Appliances',
  /* Where each role came from (D-328W): Kevin's job title is on record, and Grace wrote a note on Mercy, Peter and herself. */
  roleOnRecord: { 'p-grace': { jobTitle: null }, 'p-kevin': { jobTitle: 'Field sales, Nairobi' }, 'p-mercy': { jobTitle: null }, 'p-joseph': { jobTitle: null }, 'p-peter': { jobTitle: null } },
  /* 5 check-ins are done, so others have answered: the server says it is not a test any more (bug N6). */
  stillATest: false,
}
const SERVED_TO_NAOMI = {
  ...SERVED_TO_GRACE, view: 'admin',
  problems: SERVED_TO_GRACE.problems.map((p) => (p.fix === 'add-a-number' ? p : { ...p, fix: null })),
}

function props(over: Record<string, any> = {}) {
  const m = () => ({ mutate: vi.fn(), isPending: false })
  return {
    ground: theSalesCheckIn(), user: { id: 'u-grace' }, id: 'g-sales', navigate: vi.fn(),
    isInitiator: true, isOrgAdmin: false, viewerIsAParty: true, mySessionsDone: 0, plannedSessions: 18,
    addingMany: false, addManyParticipants: vi.fn(),
    newParticipantEmail: '', setNewParticipantEmail: vi.fn(), newParticipantNote: '', setNewParticipantNote: vi.fn(),
    newParticipantDepartment: '', setNewParticipantDepartment: vi.fn(), addParticipantMut: m(),
    queuedToAdd: [], setQueuedToAdd: vi.fn(), inviteTheQueue: m(), lastInvitedEmail: null, whyItWaits: null, lastInviteWaits: false,
    billingStatus: null, onShareCode: vi.fn(), whoIsInThisParties: [], whoIsInThisLeadName: 'Grace Achieng',
    fixingEmailId: null, setFixingEmailId: vi.fn(), fixingEmailValue: '', setFixingEmailValue: vi.fn(), fixEmail: m(), resendInvite: m(), updateRole: m(),
    settingsChangeCount: 1,
    startsAtDraft: '', setStartsAtDraft: vi.fn(), startsAtOnRecord: '2026-10-12', createdAtOnRecord: '2026-10-10T08:00:00Z', canOfferStartDate: false,
    timelineDaysDraft: 18, setTimelineDaysDraft: vi.fn(), cadenceDraft: 'DAILY', setCadenceDraft: vi.fn(),
    workingDaysDraft: [1, 2, 3, 4, 5], setWorkingDaysDraft: vi.fn(), anchorDayDraft: null, setAnchorDayDraft: vi.fn(),
    theTimeframeChanged: false, saveSetup: m(), groundLabel: 'Sales team, Q4', setGroundLabel: vi.fn(), groundScenario: 'OKR_ALIGNMENT', setGroundScenario: vi.fn(),
    peersVisible: true, peersDefaultHidden: false, setPeerVisibility: m(), contactHidden: true, setContactVisibility: m(),
    numbersShared: true, setWhoSeesTargets: m(), whatsAppIsOn: true, setOverWhatsApp: m(), setSimplerWords: m(),
    expectsUnblocking: true, setExpectThemToUnblock: m(), setWorkTogether: m(), setChasing: m(),
    confirmDelete: false, setConfirmDelete: vi.fn(), deleteError: null, setDeleteError: vi.fn(), removeGround: m(),
    ...over,
  }
}

function renderPage(p: any) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={qc}><MemoryRouter><CheckInPeopleAndSetup {...p} /></MemoryRouter></QueryClientProvider>)
}

beforeEach(() => {
  vi.clearAllMocks()
  ;(groundsApi.whereEachPersonIsGettingStarted as any).mockResolvedValue({
    stages: ['Invited', 'Reached', 'Verified', 'First check-in', 'Coming back'],
    people: [
      { participantId: 'p-kevin', name: 'Kevin Otieno', team: null, reached: 5, says: 'Kevin checks in on their own, most recently on Friday.' },
      { participantId: 'p-mercy', name: 'Mercy Wanjiru', team: null, reached: 4, says: 'Mercy checked in once, on Monday, and has not come back since.' },
    ],
  })
  ;(groundsApi.whereEachPersonIsOnWhatsApp as any).mockResolvedValue([
    { participantId: 'p-grace', phone: '+254700000112', whatsapp: 'connected', says: '' },
    { participantId: 'p-kevin', phone: '+254700000410', whatsapp: 'connected', says: '' },
  ])
})

describe('Grace, who runs the sales check-in, reads the whole page in the pictures\' order', () => {
  it('reads each section, the sentence at the top, each setup problem with its fix, and the ending', async () => {
    ;(groundsApi.peopleAndSetup as any).mockResolvedValue(SERVED_TO_GRACE)
    renderPage(props({ ground: theSalesCheckIn({ settingsChanges: [{ changedAt: '2026-10-14T09:00:00Z', by: 'you', weeks: { from: 2, to: 3 }, cadence: null }] }) }))
    await screen.findByText('5 people answer every weekday, until 30 October, on WhatsApp or here.')
    const headings = screen.getAllByRole('heading').map((h) => h.textContent)
    /* The prototype's order (page audit, 24 November 2026, row 2): who is in it, how it runs, who sees what, then what it is and the ending. */
    const order = ['Who’s in it', 'How it runs', 'Who sees what', 'What it is', 'Recent changes', 'Ending it']
    expect(order.map((h) => headings.indexOf(h)).every((i, n, all) => i >= 0 && (n === 0 || i > all[n - 1]))).toBe(true)
    expect(screen.getByText("Peter Ouma can't start, because the invitation to Peter bounced.")).toBeTruthy()
    expect(screen.getByText('Mercy Wanjiru has no WhatsApp number, so Mercy answers here.')).toBeTruthy()
    /* The missing roles are one line for the whole list, not a banner each (page audit, 24 November 2026, row 2). */
    expect(screen.getByText('One person has no role described yet.')).toBeTruthy()
    expect(screen.queryByText(/Nobody has described Joseph Mutua's role here/)).toBeNull()
    /* Under how it runs, on Peter's own row, and in his row's "···". */
    expect(screen.getAllByRole('button', { name: 'Fix the address', hidden: true }).length).toBeGreaterThanOrEqual(2)
    expect(screen.getAllByRole('button', { name: 'Add a number' }).length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: 'Add their role' })).toBeTruthy()
    /* No sentence explains the page (page audit, 24 November 2026, row 2). */
    expect(screen.queryByText('The scenario and kind of work decide the board, the reports, and what each check-in asks about.')).toBeNull()
    expect(screen.queryByText(/Getting started goes from Invited/)).toBeNull()
    /* Says what Peter needs, read from the same reason his row reads (Hafsah, 30 October 2026:
       plain language for an impatient first-time lead; "1 needs something" said nothing). Grace is accounted for by name, since she
       runs it and is not one of the 3. */
    expect(screen.getByText('5 people. 3 are checking in. You run it, so you are counted in a check-in only when you check in to it yourself. 1 did not get the invitation, because the email bounced.')).toBeTruthy()
    expect(screen.getByText('5 of 15 check-ins done. Check-ins already done are never removed.')).toBeTruthy()
    /* Each setting is one line with "Change" (the prototype's How it runs). */
    expect(screen.getByText('To anyone who has not answered, 1 day after it opens. Never more than one a day. You are told who never started.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Change, Reminders' })).toBeTruthy()
    expect(screen.queryByRole('combobox', { name: 'Remind people after' })).toBeNull()
    /* Each person's status said once: where they are in getting started, as served. */
    expect(screen.getByText('Kevin checks in on their own, most recently on Friday.')).toBeTruthy()
    expect(screen.getByText('Mercy checked in once, on Monday, and has not come back since.')).toBeTruthy()
    /* The whole number, as the standards say (always shown under People): only whoever runs it and an admin are served it (whereEachPersonIsOnWhatsApp),
       so a part-hidden number hid nothing from anybody and only kept the lead from reading it (the 21 December demo run, F2.9). */
    expect(screen.getByText(/Their phone number is \+254 700 000 410\./)).toBeTruthy()
    expect(screen.queryByText(/\d·· ··· \d/)).toBeNull()
    expect(screen.getByText('You changed how long it runs from 2 weeks to 3 weeks on 14 October.')).toBeTruthy()
    /* 22 November 2026, bug N6: this used to read "Nobody else has answered yet" beside "5 of 15 check-ins done", because the page
       counted only this session. The server's answer says others have answered, so Grace reads the true sentence and the delete that
       keeps the record. */
    expect(screen.queryByText(/Nobody else has answered yet/)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Delete this test' })).toBeNull()
    expect(screen.getByText('Ending it stops new check-ins. Everything stays as it is, and each person keeps their own history. This can’t be undone.')).toBeTruthy()
    expect(screen.getByText("People have already answered this check-in, so what they said is kept. You can still delete the check-in, and it will be gone from everyone's lists.")).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Delete this check-in' })).toBeTruthy()
    expect(screen.getByText('Decide how it ends')).toBeTruthy()
    expect(screen.queryByText("You can't end a check-in you don't run. Ask us and we'll end it, usually the same day.")).toBeNull()
    /* Her note is on Kevin's row, and his role field opens from the row's "···". */
    expect(screen.getByText('Your note says “Rep, Nairobi hardware shops.”')).toBeTruthy()
    expect(screen.queryByLabelText('Their role here, for Kevin Otieno')).toBeNull()
    fireEvent.click(within(document.getElementById('person-p-kevin')!).getByRole('button', { name: 'Change their role here', hidden: true }))
    expect((screen.getByLabelText('Their role here, for Kevin Otieno') as HTMLInputElement).value).toBe('Rep, Nairobi hardware shops')
  })

  it('a change waits for "Save changes", and is written through the route that already writes it', async () => {
    ;(groundsApi.peopleAndSetup as any).mockResolvedValue(SERVED_TO_GRACE)
    const p = props()
    renderPage(p)
    await screen.findByText('5 people answer every weekday, until 30 October, on WhatsApp or here.')
    expect(screen.queryByText('You have changes. They apply from the next check-in. Check-ins already done keep their dates.')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Change, Targets' }))
    fireEvent.change(screen.getByLabelText('Targets'), { target: { value: 'own' } })
    expect(p.setWhoSeesTargets.mutate).not.toHaveBeenCalled()
    expect(screen.getByText('You have changes. They apply from the next check-in. Check-ins already done keep their dates.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(p.setWhoSeesTargets.mutate).toHaveBeenCalledWith(false)
    expect(p.saveSetup.mutate).not.toHaveBeenCalled()
    expect(p.setChasing.mutate).not.toHaveBeenCalled()
  })

  it('opening the page writes nothing at all', async () => {
    ;(groundsApi.peopleAndSetup as any).mockResolvedValue(SERVED_TO_GRACE)
    const p = props()
    renderPage(p)
    await screen.findByText('5 people answer every weekday, until 30 October, on WhatsApp or here.')
    for (const k of ['saveSetup', 'setChasing', 'setOverWhatsApp', 'setSimplerWords', 'setExpectThemToUnblock', 'setPeerVisibility', 'setContactVisibility', 'setWorkTogether', 'setWhoSeesTargets', 'updateRole']) {
      expect((p as any)[k].mutate).not.toHaveBeenCalled()
    }
    expect(groundsApi.setKindOfWork).not.toHaveBeenCalled()
    expect(groundsApi.setReportSharesAt).not.toHaveBeenCalled()
  })

  it('the join link panel is the product\'s own link, said as what it does', async () => {
    ;(groundsApi.peopleAndSetup as any).mockResolvedValue(SERVED_TO_GRACE)
    renderPage(props({ ground: theSalesCheckIn({ joinToken: 'tok123' }) }))
    await screen.findByText('5 people answer every weekday, until 30 October, on WhatsApp or here.')
    fireEvent.click(screen.getByRole('button', { name: 'Join link and QR code' }))
    const panel = screen.getByLabelText('Join link and QR code')
    expect(within(panel).getByText('Anyone with this link can answer Sales team, Q4')).toBeTruthy()
    expect((within(panel).getByLabelText('Join link') as HTMLInputElement).value).toMatch(/\/answer\?t=tok123$/)
    expect(within(panel).getByText('The check-in ends. After that, the link says the check-in has finished.')).toBeTruthy()
    expect(within(panel).getByText('3 people have answered with it.')).toBeTruthy()
  })
})

describe('Naomi, an admin who does not run it, reads the whole page with no ending', () => {
  it('reads "You can\'t end a check-in you don\'t run", never the lead\'s words about a person, and no setting she may not change', async () => {
    ;(groundsApi.peopleAndSetup as any).mockResolvedValue(SERVED_TO_NAOMI)
    const ground = theSalesCheckIn({ mayChangeSetup: false, participants: theSalesCheckIn().participants.map((p: any) => ({ ...p, roleAsDescribed: null })) })
    renderPage(props({ ground, user: { id: 'u-naomi' }, isInitiator: false, isOrgAdmin: true, viewerIsAParty: false }))
    await screen.findByText('5 people answer every weekday, until 30 October, on WhatsApp or here.')
    expect(screen.getByText("You can't end a check-in you don't run. Ask us and we'll end it, usually the same day. Grace Achieng runs it, so ending it ends something they are running.")).toBeTruthy()
    expect(screen.getByText('Ask us to end this check-in')).toBeTruthy()
    expect(screen.queryByText('Decide how it ends')).toBeNull()
    expect(screen.queryByText('Delete this test')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Fix the address' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Add their role' })).toBeNull()
    /* Changed 22 December (the 21 December demo run, F2.9): the lead's note is hers, so an admin reads nothing of it, not even that there is one. */
    expect(screen.queryByText('Their role has been described here.')).toBeNull()
    /* A job title on record is said as their job title, and Joseph, with neither, is never said to have a described role (D-328W). */
    expect(screen.getByText('Their job title is Field sales, Nairobi.')).toBeTruthy()
    expect(screen.queryByText(/Rep, Nairobi hardware shops/)).toBeNull()
    expect(screen.queryByLabelText('Targets')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Change, Targets' })).toBeNull()
    expect(screen.getByText('Each person sees their own share and the team’s total.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Add people' })).toBeNull()
  })
})

describe('Mercy, a team member, reads only her short page', () => {
  it('one sentence, her role, her status, her sessions, who runs it, and who sees what', async () => {
    ;(groundsApi.peopleAndSetup as any).mockResolvedValue({
      on: true, view: 'member', howItRuns: '5 people answer every weekday, until 30 October, on WhatsApp or here.',
      yourRole: 'Rep, Kiambu and schools', status: 'AWAITING_PARTIES', yourSessionsDone: 5, sessionsPlanned: 15, runsIt: 'Grace Achieng',
      whoSeesWhat: "Grace knows who is here. You see the team's report once it's shared, with names.",
    })
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const { container } = render(<QueryClientProvider client={qc}><YourPeopleAndSetup groundId="g-sales" /></QueryClientProvider>)
    await screen.findByText('5 people answer every weekday, until 30 October, on WhatsApp or here.')
    expect(container.textContent).toBe(
      '5 people answer every weekday, until 30 October, on WhatsApp or here.'
      + 'Your roleRep, Kiambu and schools'
      + 'Your statusThis check-in is open, and waiting on people to check in.'
      + 'Your check-insYou have completed 5 check-ins, out of 15.'
      + 'Runs itGrace Achieng'
      + "Grace knows who is here. You see the team's report once it's shared, with names.",
    )
  })

  it('with the switch off the server serves { on: false } and the short page draws nothing', async () => {
    ;(groundsApi.peopleAndSetup as any).mockResolvedValue({ on: false })
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const { container } = render(<QueryClientProvider client={qc}><YourPeopleAndSetup groundId="g-sales" /></QueryClientProvider>)
    await waitFor(() => expect(groundsApi.peopleAndSetup).toHaveBeenCalled())
    expect(container.textContent).toBe('')
  })
})

/**
 * WITH THE DIRECT MORNING ON (Hafsah, 20 October 2026; `directMorningOn` on the check-in, GET /grounds/:id): Grace's page drops the
 * line explaining what the scenario and kind of work decide, and the line explaining what the report shows. Every setting, problem
 * and fix is the same; who sees what is the same setting either way.
 */
describe('Grace’s People and setup, with the direct morning on', () => {
  it('no explanation of Groundwork, and every section, problem and setting as before', async () => {
    ;(groundsApi.peopleAndSetup as any).mockResolvedValue({ ...SERVED_TO_GRACE, directMorning: true })
    renderPage(props({ ground: { ...theSalesCheckIn(), directMorningOn: true } }))
    await screen.findByText('5 people answer every weekday, until 30 October, on WhatsApp or here.')
    expect(screen.queryByText('The scenario and kind of work decide the board, the reports, and what each check-in asks about.')).toBeNull()
    expect(document.body.textContent).not.toMatch(/the report shows where (the team|you) agree/)
    expect(screen.getByText("Peter Ouma can't start, because the invitation to Peter bounced.")).toBeTruthy()
    expect(screen.getByText('5 of 15 check-ins done. Check-ins already done are never removed.')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Who sees what' })).toBeTruthy()
  })
  /* Changed (page audit, 24 November 2026, row 2): no sentence explains the page any more, with the direct morning on or off. */
  it('off, the page carries no explanation either', async () => {
    ;(groundsApi.peopleAndSetup as any).mockResolvedValue(SERVED_TO_GRACE)
    renderPage(props({ ground: { ...theSalesCheckIn(), directMorningOn: false } }))
    await screen.findByText('5 people answer every weekday, until 30 October, on WhatsApp or here.')
    expect(screen.queryByText('The scenario and kind of work decide the board, the reports, and what each check-in asks about.')).toBeNull()
    expect(document.body.textContent).not.toMatch(/the report shows where (the team|you) agree/)
  })
})

/**
 * WHO MAY SEE WHOM, ON THE PAGE IN USE. Moved here (7 November 2026) from the specs of two components batch 1 stopped drawing,
 * WhoIsInThis.tsx and RolesInThisCheckIn.tsx, when both were deleted. Every privacy rule those specs held is checked again here,
 * rendered as each reader of the page that now draws the roster: Grace, who runs it; Naomi, an admin who does not; and a team
 * member, who reads only her own short page.
 */
describe('who may see whom, as each reader reads the roster', () => {
  const NOTES = ['Sales lead', 'Rep, Nairobi hardware shops', 'Rep, Kiambu and schools', 'Agent, Thika']

  it('Naomi, an admin who does not run it, reads no note the lead wrote about anybody, even with the notes still on the row', async () => {
    /* The server strips the notes for her (theLeadsWordsAbout, grounds.service.ts); this proves the page would not show them either. */
    ;(groundsApi.peopleAndSetup as any).mockResolvedValue(SERVED_TO_NAOMI)
    renderPage(props({ ground: theSalesCheckIn({ mayChangeSetup: false }), user: { id: 'u-naomi' }, isInitiator: false, isOrgAdmin: true, viewerIsAParty: false }))
    await screen.findByText('5 people answer every weekday, until 30 October, on WhatsApp or here.')
    const text = document.body.textContent ?? ''
    const values = Array.from(document.querySelectorAll('input, textarea')).map((el) => (el as HTMLInputElement).value)
    for (const note of NOTES) {
      expect(text).not.toContain(note)
      expect(values).not.toContain(note)
    }
    expect(screen.queryByLabelText('Their role here, for Kevin Otieno')).toBeNull()
    expect(screen.queryByText('Their role has been described here.')).toBeNull()
  })

  it('a team member reads her own short page, which names the lead and carries nobody else, on a check-in that hides people from each other', async () => {
    ;(groundsApi.peopleAndSetup as any).mockResolvedValue({
      on: true, view: 'member', howItRuns: '3 people answer every week, until 30 November, here.',
      yourRole: 'Field officer', status: 'AWAITING_PARTIES', yourSessionsDone: 1, sessionsPlanned: 6, runsIt: 'Rukia Otieno',
      whoSeesWhat: "Rukia knows who is here. You see the team's report once it's shared, without names.",
    })
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const { container } = render(<QueryClientProvider client={qc}><YourPeopleAndSetup groundId="g-hidden" /></QueryClientProvider>)
    await screen.findByText("Rukia knows who is here. You see the team's report once it's shared, without names.")
    expect(container.textContent).not.toMatch(/Your lead/)
    expect(container.textContent).toBe(
      '3 people answer every week, until 30 November, here.'
      + 'Your roleField officer'
      + 'Your statusThis check-in is open, and waiting on people to check in.'
      + 'Your check-insYou have completed 1 check-in, out of 6.'
      + 'Runs itRukia Otieno'
      + "Rukia knows who is here. You see the team's report once it's shared, without names.",
    )
  })

  it('the roster says who has checked in, and never a word of what anybody said, to Grace or to Naomi', async () => {
    const ground = theSalesCheckIn({
      checkIns: [{ id: 'c-kevin', participantId: 'p-kevin', sessionNumber: 1, status: 'COMPLETED', summary: 'I closed the Kilele deal on Monday', messages: [{ content: 'Kilele paid in full' }] }],
    })
    const parties = [{ id: 'p-kevin', done: true, isSelf: false }, { id: 'p-mercy', done: false, isSelf: false }]
    for (const reader of [
      { served: SERVED_TO_GRACE, over: {} },
      { served: SERVED_TO_NAOMI, over: { user: { id: 'u-naomi' }, isInitiator: false, isOrgAdmin: true, viewerIsAParty: false } },
    ]) {
      ;(groundsApi.peopleAndSetup as any).mockResolvedValue(reader.served)
      const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
      const { unmount } = render(<QueryClientProvider client={qc}><MemoryRouter><CheckInPeopleAndSetup {...props({ ground, whoIsInThisParties: parties, ...reader.over }) as any} /></MemoryRouter></QueryClientProvider>)
      await screen.findByText('5 people answer every weekday, until 30 October, on WhatsApp or here.')
      const text = document.body.textContent ?? ''
      expect(text).toContain('Kevin Otieno has checked in for this check-in.')
      expect(text).toContain('Mercy Wanjiru has not checked in for this check-in yet.')
      /* Recording 15, F2.9: the coloured check-in numbers have their key. Changed for recording 16, F1.4: one colour on a row is said in
         words, "They finished check-in 1.", not as a colour to decode. */
      expect(text).toContain('They finished check-in 1.')
      expect(text).not.toContain('Green is a check-in they finished.')
      expect(text).not.toMatch(/Kilele/)
      unmount()
    }
  })

  it('nobody is said to be late before the session opens', async () => {
    ;(groundsApi.peopleAndSetup as any).mockResolvedValue(SERVED_TO_GRACE)
    renderPage(props({ whoIsInThisParties: [{ id: 'p-kevin', done: false, isSelf: false }, { id: 'p-grace', done: false, isSelf: true }], whoIsInThisNotOpenYet: true }))
    await screen.findByText('5 people answer every weekday, until 30 October, on WhatsApp or here.')
    expect(document.body.textContent).not.toMatch(/checked in for this check-in|late/i)
  })

  /* Issue 65 (7 November 2026): Grace runs a check-in that hides people from each other, and was never told so. Changed (page audit,
     24 November 2026, row 2): the explaining note under the list went with every other explaining sentence; the setting itself says it,
     on the "Each other’s check-ins" line, to whoever runs it. */
  it('Grace, who runs a check-in that hides people from each other, reads it on the line for that setting', async () => {
    ;(groundsApi.peopleAndSetup as any).mockResolvedValue(SERVED_TO_GRACE)
    renderPage(props({ whoIsInThisPeersHidden: true, peersVisible: false }))
    await screen.findByText('5 people answer every weekday, until 30 October, on WhatsApp or here.')
    expect(screen.getByText('Seen once the team’s report is shared, without names.')).toBeTruthy()
  })

  it('Naomi, on a check-in that hides people from each other, reads the same line, never the sentence meant for a team member', async () => {
    ;(groundsApi.peopleAndSetup as any).mockResolvedValue(SERVED_TO_NAOMI)
    renderPage(props({ ground: theSalesCheckIn({ mayChangeSetup: false }), user: { id: 'u-naomi' }, isInitiator: false, isOrgAdmin: true, viewerIsAParty: false, whoIsInThisPeersHidden: true, peersVisible: false }))
    await screen.findByText('5 people answer every weekday, until 30 October, on WhatsApp or here.')
    expect(screen.getByText('Seen once the team’s report is shared, without names.')).toBeTruthy()
    expect(document.body.textContent).not.toMatch(/knows who is here|Your lead|will not see the others/)
  })

  /* D-10-01 (20-day run, retest 1): "R10 Studio break-in" is private, and People and setup said each other's check-ins are "Seen once the team’s
     report is shared, with names". The line reads the one stored mode, the same one the people in it are told, to Grace and to Naomi. */
  it('on a private check-in, Grace and Naomi read that only the person who runs it reads the answers, and nothing about a shared report', async () => {
    ;(groundsApi.peopleAndSetup as any).mockResolvedValue(SERVED_TO_GRACE)
    renderPage(props({ ground: theSalesCheckIn({ mode: 'PRIVATE' }) }))
    await screen.findByText('5 people answer every weekday, until 30 October, on WhatsApp or here.')
    expect(screen.getByText('Private. Only you read each person’s answers. The others in this check-in never read each other’s answers.')).toBeTruthy()
    expect(document.body.textContent).not.toMatch(/Seen once the team’s report is shared/)
  })

  it('on a private check-in, Naomi, who does not run it, reads who does', async () => {
    ;(groundsApi.peopleAndSetup as any).mockResolvedValue(SERVED_TO_NAOMI)
    renderPage(props({ ground: theSalesCheckIn({ mode: 'PRIVATE', mayChangeSetup: false }), user: { id: 'u-naomi' }, isInitiator: false, isOrgAdmin: true, viewerIsAParty: false }))
    await screen.findByText('5 people answer every weekday, until 30 October, on WhatsApp or here.')
    expect(screen.getByText('Private. Only the person who runs it reads each person’s answers. The others in this check-in never read each other’s answers.')).toBeTruthy()
    expect(document.body.textContent).not.toMatch(/Seen once the team’s report is shared/)
  })

  it('an address the server did not send her is not on the page, and somebody with no name and no address is "Somebody invited by email"', async () => {
    ;(groundsApi.peopleAndSetup as any).mockResolvedValue(SERVED_TO_NAOMI)
    const hidden = theSalesCheckIn({
      mayChangeSetup: false,
      participants: [
        ...theSalesCheckIn().participants.map((p: any) => ({ ...p, email: null, roleAsDescribed: null })),
        person('p-zawadi', null, '', '', { email: null, nameGiven: null, inviteDeliveryStatus: 'PENDING' }),
      ],
    })
    renderPage(props({ ground: hidden, user: { id: 'u-naomi' }, isInitiator: false, isOrgAdmin: true, viewerIsAParty: false }))
    await screen.findByText('5 people answer every weekday, until 30 October, on WhatsApp or here.')
    expect(screen.getAllByText('Somebody invited by email').length).toBeGreaterThan(0)
    expect(document.body.textContent).not.toMatch(/@baridi\.test|A colleague|Zawadi/)
  })
})

/**
 * THE PERMISSION STAYS IN THE SERVICE (W13-5; moved from who-is-in-this.spec.tsx, 7 November 2026). The server decides who may
 * see whom and filters the payload; the pages draw what they are given. If a page grew its own peer rule, the rule would exist in
 * two places and they would disagree.
 */
describe('who may be seen is decided by the server, not by the page', () => {
  const raw = (rel: string) => readFileSync(join(__dirname, rel), 'utf8')
  const code = (rel: string) => raw(rel).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')

  it('the roster on People and setup draws every person it is served, with no peer rule of its own', () => {
    const page = raw('./PeopleAndSetupAsPictured.tsx')
    const roster = page.slice(page.indexOf('const inOrder = '), page.indexOf('{/* HOW IT RUNS: one line per setting'))
      .replace(/\/\*[\s\S]*?\*\//g, '')
    expect(roster.length).toBeGreaterThan(0)
    expect(roster).not.toMatch(/peersVisible|restrictExternalVisibility|hidePeers|participants\.filter\(/)
    expect(roster).toContain('[...participants].sort(')
    expect(code('./PeopleAndSetupAsPictured.tsx')).toContain('const participants: any[] = g?.participants ?? []')
  })

  it('a team member\'s page draws what the service serves her, rather than a roster built from a role', () => {
    expect(code('./GroundParticipantPage.tsx')).toContain("{tab === 'settings' && <YourPeopleAndSetup groundId={id ?? ''} />}")
    expect(code('./YourPeopleAndSetup.tsx')).toContain('groundsApi.peopleAndSetup(groundId)')
  })

  it('and that page has no peer rule of its own, so the rule exists in one place', () => {
    expect(code('./YourPeopleAndSetup.tsx')).not.toMatch(/peersVisible|participants|restrictExternalVisibility|hidePeers/)
  })

  /* Changed 7 November 2026 (issue 65): the party sentence this qualification kept from a lead is gone; the one sentence left, "People on
     this check-in answer without seeing each other. You can see who is here.", is written for whoever runs it, so the lead reads it too. */
  it('the page that runs the check-in tells its lead and its admins that people answer without seeing each other', () => {
    expect(code('./GroundAdminPage.tsx'))
      .toMatch(/whoIsInThisPeersHidden = \(ground as any\)\.peersVisibleEffective === false\n/)
  })

  it('and a team member\'s page still gets the rule unqualified', () => {
    expect(code('./GroundParticipantPage.tsx')).not.toMatch(/peersVisibleEffective === false &&/)
  })

  it('"not open yet" is read off the same two values the composer reads', () => {
    expect(code('./GroundAdminPage.tsx')).toMatch(/const whoIsInThisNotOpenYet = !myOpenCheckInId && !!myNextOpensAt/)
  })
})

describe('the kind of work is the one the board draws (release test, 21 November 2026, bug 18)', () => {
  it('Grace reads the kind the page is served, even where the check-in she opened carries none', async () => {
    ;(groundsApi.peopleAndSetup as any).mockResolvedValue(SERVED_TO_GRACE)
    renderPage(props({ ground: theSalesCheckIn({ kindOfWork: null }) }))
    await screen.findByText('5 people answer every weekday, until 30 October, on WhatsApp or here.')
    expect(await screen.findByText('One sales team and its deals')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Change, Kind of work' }))
    const field = await screen.findByRole('combobox', { name: 'Kind of work' }) as HTMLSelectElement
    await waitFor(() => expect(field.value).toBe('sales team'))
    expect(field.selectedOptions[0].textContent).not.toBe('Not known yet')
  })
})

/* D-337W and D-351W, day 02 retest 9: on Joburg, waiting for Thabo, each card said two statuses, a line holding only ".", and Thabo
   read "Set up for them to run." about himself. */
describe('a check-in waiting for Thabo, who will run it', () => {
  const joburg = () => theSalesCheckIn({
    status: 'AWAITING_LEAD', initiatorId: 'u-thabo',
    participants: [
      person('p-grace', 'u-thabo', 'Thabo', 'Ndlovu'),
      person('p-sophie', null, 'Sophie', 'Clarke', { nameGiven: 'Sophie Clarke', invitedAt: null }),
    ],
  })
  for (const [as, userId, isInitiator, isOrgAdmin] of [['Thabo', 'u-thabo', true, false], ['Baraka, the admin', 'u-baraka', false, true]] as const) {
    it(`as ${as}: one status per card, no line holding only ".", and never "Set up for them to run"`, async () => {
      ;(groundsApi.peopleAndSetup as any).mockResolvedValue(isInitiator ? SERVED_TO_GRACE : SERVED_TO_NAOMI)
      renderPage(props({ ground: joburg(), user: { id: userId }, isInitiator, isOrgAdmin, viewerIsAParty: isInitiator }))
      await screen.findByText('5 people answer every weekday, until 30 October, on WhatsApp or here.')
      const lines = Array.from(document.querySelectorAll('#person-p-grace p, #person-p-grace span, #person-p-sophie p, #person-p-sophie span')).map((e) => (e.textContent ?? '').trim())
      expect(lines).not.toContain('.')
      expect(document.body.textContent).not.toContain('Set up for them to run')
      expect(document.body.textContent).toContain(isInitiator ? 'You have to confirm it before anybody else is invited.' : 'Has to confirm it.')
      expect(within(document.querySelector('#person-p-sophie') as HTMLElement).queryAllByText(/Not invited yet|Not joined yet/).length).toBe(0)
    })
  }
})

/* D-324A, day 01 retest 16: D1W Fire extinguisher servicing, an agreement, said "Groundwork is choosing the kind that fits this
   check-in." for hours over a kind that never comes: an agreement's board is its own, and the record holds no kind by design. */
describe('an agreement on People and setup', () => {
  for (const [as, served, isInitiator, isOrgAdmin] of [['Kevin, who runs it', SERVED_TO_GRACE, true, false], ['an admin', SERVED_TO_NAOMI, false, true]] as const) {
    it(`as ${as}: says its board is the agreement's own, never that a kind is being chosen`, async () => {
      ;(groundsApi.peopleAndSetup as any).mockResolvedValue({ ...served, kindOfWork: null, itsOwnBoard: 'Its board is drawn for an agreement, so it has no kind of work to choose.' })
      renderPage(props({ ground: theSalesCheckIn({ scenario: 'CONTRACT_REVIEW', kindOfWork: null }), isInitiator, isOrgAdmin }))
      expect(await screen.findByText('Its board is drawn for an agreement, so it has no kind of work to choose.')).toBeTruthy()
      expect(document.body.textContent).not.toMatch(/Groundwork is choosing the kind|Choose the kind of work/)
    })
  }
})

/* Recording 15, F1.2: on the check-in's People tab, Abubakar's email was shown twice (under his name and again on the next line), each
   person had an unlabelled "···" box, and the tab's first part was called "People" inside a tab called People. */
import { howThisPageIsTabbed } from '@/components/gw/ui/how-each-page-is-tabbed'
describe('the check-in\'s People tab, as Grace who runs it reads each person', () => {
  it('says each person\'s email once, and their menu says what it is', async () => {
    ;(groundsApi.peopleAndSetup as any).mockResolvedValue(SERVED_TO_GRACE)
    renderPage(props({ ground: theSalesCheckIn() }))
    await screen.findByText('5 people answer every weekday, until 30 October, on WhatsApp or here.')
    for (const [id, email, name] of [['p-joseph', 'joseph@baridi.test', 'Joseph Mutua'], ['p-kevin', 'kevin@baridi.test', 'Kevin Otieno']]) {
      const row = document.querySelector(`#person-${id}`) as HTMLElement
      console.log(`GRACE READS ON ${name.toUpperCase()}'S ROW\n${Array.from(row.querySelectorAll('b, .nl-or-main > span, p, summary')).map((e) => e.textContent?.trim()).filter(Boolean).join('\n')}`)
      expect(within(row).getAllByText(email)).toHaveLength(1)
      expect(within(row).getByText('More options', { selector: 'summary' }).getAttribute('aria-label')).toBe(`More options for ${name}`)
    }
  })

  it('names its first part "Who’s in it", never "People" again', () => {
    expect(howThisPageIsTabbed('/grounds/g-sales', 'people')!.tabs.map((t) => t.name)).toEqual(['Who’s in it', 'Settings', 'Pause or end'])
  })

  /* Recording 16, F1.4: the heading said "Who's in it" with a straight apostrophe, so it never matched the tab's "Who’s in it", and the tab
     did not hide it: the same words sat right under the tab. The section's heading is now the tab's own words, so the tab hides it. */
  it('its first part is headed in the tab\'s own words, so the open tab hides the heading it already says', async () => {
    ;(groundsApi.peopleAndSetup as any).mockResolvedValue(SERVED_TO_GRACE)
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(<QueryClientProvider client={qc}><MemoryRouter><CheckInPeopleAndSetup {...props() as any} /></MemoryRouter></QueryClientProvider>)
    const heading = await screen.findByRole('heading', { name: 'Who’s in it' })
    const how = howThisPageIsTabbed('/grounds/g-sales', 'people')!
    expect(how.placeOf(heading.textContent!)).toBe('Who’s in it')
    expect(how.tabs.find((t) => t.key === how.placeOf(heading.textContent!))!.name).toBe(heading.textContent)
  })
})

describe('the key to the numbered check-ins (recording 15, F2.9)', () => {
  /* Changed for recording 16, F1.4: the key reads how each check-in stands for them, as its tag is coloured, not the session's own status. */
  it('says what each colour on the row means, in one sentence', () => {
    expect(whatTheColoursMean([{ n: 1, stands: 'answered' }, { n: 2, stands: 'answered' }, { n: 3, stands: 'started' }, { n: 4, stands: 'not started' }])).toBe('Green is a check-in they finished, orange is one open now and grey is one that has not started.')
    expect(whatTheColoursMean([{ n: 1, stands: 'answered' }, { n: 2, stands: 'started' }])).toBe('Green is a check-in they finished and orange is one open now.')
  })

  /*
   * Recording 18, F2.9: Patience read Tunde's missed check-in 3 drawn grey, which the key said meant "has not started"; his header dots were
   * blue, not green; and his open check-in 4 was grey in the header and orange in the row. One state, one colour, everywhere, and missed is
   * its own state in the key. Rendered for an admin who does not run it, from the one count as the server serves it.
   */
  it('a missed check-in is its own colour and in the key, and the header dots are the row\'s colours', async () => {
    ;(groundsApi.peopleAndSetup as any).mockResolvedValue(SERVED_TO_NAOMI)
    const count = (answered: string[], started: string[], notYet: string[]) => ({ onTheCheckIn: ['p-kevin'], answered, started, notYet, notJoined: [], declined: [], notLetIn: [] })
    const ground = theSalesCheckIn({
      checkIns: [1, 2, 3, 4].map((n) => ({ id: `c-kevin-${n}`, participantId: 'p-kevin', sessionNumber: n, status: n < 4 ? 'COMPLETED' : 'IN_PROGRESS' })),
      theCount: { session: 4, bySession: { 1: { sessionNumber: 1, ...count(['p-kevin'], [], []) }, 2: { sessionNumber: 2, ...count(['p-kevin'], [], []) }, 3: { sessionNumber: 3, ...count([], [], []) }, 4: { sessionNumber: 4, ...count([], ['p-kevin'], ['p-kevin']) } }, said: null },
    })
    renderPage(props({ ground, user: { id: 'u-naomi' }, isInitiator: false, isOrgAdmin: true, viewerIsAParty: false }))
    const row = await waitFor(() => { const r = document.getElementById('person-p-kevin'); if (!r) throw new Error('no row'); return r })
    const tags = [1, 2, 3, 4].map((n) => within(row).getByRole('button', { name: new RegExp(`^Check-in ${n}: `) }))
    expect(tags.map((t) => t.getAttribute('aria-label'))).toEqual(['Check-in 1: completed', 'Check-in 2: completed', 'Check-in 3: missed', 'Check-in 4: in progress'])
    expect(tags.map((t) => t.className.split(' ')[1])).toEqual(['rec', 'rec', 'con', 'att'])
    expect(Array.from(row.querySelectorAll('.nl-ten i')).map((i) => i.className)).toEqual(['rec', 'rec', 'con', 'att'])
    expect(row.textContent).toContain('2 of 4 done')
    expect(row.textContent).toContain('Green is a check-in they finished, orange is one open now and red is one that closed without their answer.')
    expect(whatTheColoursMean([{ n: 3, stands: 'missed' }])).toBe('Check-in 3 closed without an answer from them.')
  })

  /* Recording 21, F1.4: Tunde's row read "0 of 1 done" beside "Not invited yet" and "Check-in 1 has not started". No count before one starts. */
  it('counts nothing done until a check-in has started for them', async () => {
    ;(groundsApi.peopleAndSetup as any).mockResolvedValue(SERVED_TO_NAOMI)
    const ground = theSalesCheckIn({
      checkIns: [{ id: 'c-kevin-1', participantId: 'p-kevin', sessionNumber: 1, status: 'NOT_STARTED' }],
      theCount: { session: 1, bySession: { 1: { sessionNumber: 1, onTheCheckIn: ['p-kevin'], answered: [], started: [], notYet: ['p-kevin'], notJoined: [], declined: [], notLetIn: [] } }, said: null },
    })
    renderPage(props({ ground, user: { id: 'u-naomi' }, isInitiator: false, isOrgAdmin: true, viewerIsAParty: false }))
    const row = await waitFor(() => { const r = document.getElementById('person-p-kevin'); if (!r) throw new Error('no row'); return r })
    expect(row.textContent).not.toContain('0 of 1 done')
    expect(row.textContent).toContain('Not started')
  })

  /* Recording 16, F1.4: Ngozi's row read a lone grey "1" with "Grey is one that has not started" beside it. */
  it('with only one colour on the row, says what is true of those check-ins, with no colour to decode', () => {
    expect(whatTheColoursMean([{ n: 1, stands: 'not started' }])).toBe('Check-in 1 has not started.')
    expect(whatTheColoursMean([{ n: 1, stands: 'answered' }, { n: 2, stands: 'answered' }])).toBe('They finished check-ins 1 and 2.')
    expect(whatTheColoursMean([{ n: 3, stands: 'started' }])).toBe('Check-in 3 is open now.')
  })
})
