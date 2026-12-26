import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AnAdminDecidesWhetherItStarts } from './an-admin-decides-whether-it-starts'
import { whereThisPersonIs } from '@/components/gw/WhosInItRoster'

vi.mock('@/api/grounds', () => ({ groundsApi: { approve: vi.fn(), declineGround: vi.fn() } }))

/**
 * ONE INVITATION STATE, READ BY THE APPROVAL BOX AND BY EACH ROW (20-day run, day 01, D-075).
 *
 * Wanjiru opened Kevin's "Nimbus Hosting agreement" to approve it and read "Nobody has been invited to it yet." while Peter's row said
 * "Invited". Peter's row read "Invited" because the check-in starts later, though no invitation had gone out. The row now reads only
 * `invitedAt`, which the server sets only when an invitation goes out, and the check-in's status. The box's sentence is its own: nothing
 * goes out before an admin approves, so it is true while the box shows (round 4 review).
 */
const peter = (invitedAt: string | null) => ({ id: 'p-peter', partyType: 'PARTICIPANT', userId: null, email: 'peter@nimbushosting.test', nameGiven: 'Peter Otieno', invitedAt, notJoinedYet: true, startsAt: new Date(Date.now() + 3 * 86_400_000).toISOString() })
const ground = { id: 'nimbus', status: 'AWAITING_APPROVAL', createdAt: '2027-01-11T08:28:00.000Z', startsAt: new Date(Date.now() + 3 * 86_400_000).toISOString() }
const rowFor = (p: any) => whereThisPersonIs(p, {
  ground, isInitiator: false, isOrgAdmin: true, isNotCounted: (x: any) => x.partyType === 'INITIATOR',
  fixingEmailId: null, setFixingEmailId: () => {}, fixingEmailValue: '', setFixingEmailValue: () => {},
  fixEmail: { mutate: () => {}, isPending: false }, resendInvite: { mutate: () => {}, isPending: false },
})
const box = () => render(
  <QueryClientProvider client={new QueryClient()}><MemoryRouter>
    <AnAdminDecidesWhetherItStarts groundId="nimbus" setUpBy="Kevin Mutua" />
  </MemoryRouter></QueryClientProvider>,
)

describe('Wanjiru, an admin, before she approves Kevin\'s check-in', () => {
  it('reads that nobody has been invited, in the box and on Peter\'s row', () => {
    box()
    expect(screen.getByText('Kevin Mutua set it up. Nobody has been invited to it yet. Nothing goes out until you say so.')).toBeTruthy()
    const row = rowFor(peter(null))
    /* Changed 17 December 2026 (D-337W, retest 10): one status, "Not invited yet", never beside "Not joined yet". */
    expect([row.when, row.statusText]).toEqual(['', 'Not invited yet'])
    expect(`${row.when} ${row.statusText}`).not.toMatch(/\bInvited\b/)
  })
})

describe('once an invitation has gone out', () => {
  it('the row says so', () => {
    expect(rowFor(peter('2027-01-11T08:30:29.757Z')).when).toBe('Invited 11 January')
  })
})

/* Round 4 review: "Resend invite" was offered for anyone who had not joined, so Kevin could send an invitation Wanjiru had not approved. */
describe('Kevin, who runs it, on Peter\'s row', () => {
  const asKevin = (p: any) => whereThisPersonIs(p, {
    ground, isInitiator: true, isOrgAdmin: false, isNotCounted: (x: any) => x.partyType === 'INITIATOR',
    fixingEmailId: null, setFixingEmailId: () => {}, fixingEmailValue: '', setFixingEmailValue: () => {},
    fixEmail: { mutate: () => {}, isPending: false }, resendInvite: { mutate: () => {}, isPending: false },
  })
  it('reads that the invitation has not gone out, with nothing to send, while the server holds it', () => {
    const row = asKevin(peter(null))
    expect(row.help?.text).toBe('Their invitation has not gone out yet.')
    expect(row.help?.action).toBeUndefined()
  })
  it('is offered "Resend invite" once it has gone out', () => {
    const row = asKevin(peter('2027-01-11T08:30:29.757Z'))
    expect(row.help?.text).toBe('They have not joined yet.')
    render(<MemoryRouter>{row.help?.action}</MemoryRouter>)
    expect(screen.getByRole('button', { name: 'Resend invite' })).toBeTruthy()
  })
})
