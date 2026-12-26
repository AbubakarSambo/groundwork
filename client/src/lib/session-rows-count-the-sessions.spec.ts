import { describe, it, expect } from 'vitest'
import { buildSessionRows } from './session-rows'

/* D-335W and D-313A (day 01 retest 14, day 02 retest 7). */
const row = (sessionNumber: number, extra: Record<string, unknown> = {}) => ({ id: `c${sessionNumber}${JSON.stringify(extra)}`, participantId: 'p-achieng', sessionNumber, status: 'COMPLETED', completedAt: `2026-01-0${sessionNumber}T09:00:00Z`, availableFrom: `2026-01-0${sessionNumber}T06:00:00Z`, ...extra })
const ground = (checkIns: any[], report: any = { releasedAt: null }) => ({ participants: [{ id: 'p-achieng', userId: 'u-achieng' }], checkIns, report })

describe('the Reports list counts the sessions the way every page does', () => {
  it('a lead\'s own extra check-in is not "Check-in 3"', () => {
    const rows = buildSessionRows(ground([row(1), row(2), row(3, { optional: true })]), 'u-achieng', () => '')
    expect(rows.map((r) => r.sessionNumber)).toEqual([2, 1])
  })
  it('a session whose day is past never says it opens on that day', () => {
    const rows = buildSessionRows(ground([{ ...row(5), status: 'COMPLETED', completedAt: null, closedReason: 'auto_closed', turns: [] }]), 'u-achieng', () => '')
    expect(rows[0].opensOn).toBeNull()
    expect(rows[0].opened).toBe('2026-01-05T06:00:00.000Z')
  })
  it('says whether there is a team report to share', () => {
    expect(buildSessionRows(ground([row(1)], null), 'u-achieng', () => '')[0].written).toBe(false)
    expect(buildSessionRows(ground([row(1)]), 'u-achieng', () => '')[0].written).toBe(true)
  })
  /* D-313A, retest 16: Water points check-in 6 was answered after the report was last written, and offered "Share it". */
  it('a check-in answered after the report was written has no report of its own to share yet', () => {
    const rows = buildSessionRows(ground([row(1), row(2)], { releasedAt: null, builtAt: '2026-01-01T10:00:00Z' }), 'u-achieng', () => '')
    expect(rows.find((r) => r.sessionNumber === 2)!.written).toBe(false)
    expect(rows.find((r) => r.sessionNumber === 1)!.written).toBe(true)
  })
})

/* Retest 19, D-08-R17-02 (R9-08): Neema and Rehema answered their rows for 28 January early, on 17 January; the server serves each row with
   the team's check-in it is in, and the Reports list read the stored numbers: "Check-in 2 opens on 28 January. Ready to read." beside the
   header's "Check-in 1 of 13". */
describe('the Reports list numbers the rounds as the team does', () => {
  it('rows answered early are listed under the team\'s check-in 1, never as check-in 2 or 3', () => {
    const rows = buildSessionRows({
      participants: [{ id: 'p-neema', userId: 'u-neema' }, { id: 'p-rehema', userId: 'u-rehema' }],
      checkIns: [
        { id: 'n1', participantId: 'p-neema', sessionNumber: 1, inTheTeams: 1, status: 'COMPLETED', completedAt: '2027-01-17T08:50:00Z', availableFrom: '2027-01-21T05:00:00Z' },
        { id: 'n2', participantId: 'p-neema', sessionNumber: 2, inTheTeams: 1, status: 'COMPLETED', completedAt: '2027-01-17T09:00:00Z', availableFrom: '2027-01-28T05:00:00Z' },
        { id: 'r3', participantId: 'p-rehema', sessionNumber: 3, inTheTeams: 1, status: 'COMPLETED', completedAt: '2027-01-17T14:17:00Z', availableFrom: '2027-01-28T05:00:00Z' },
        { id: 'n3', participantId: 'p-neema', sessionNumber: 3, inTheTeams: 3, status: 'NOT_STARTED', completedAt: null, availableFrom: '2027-02-04T05:00:00Z' },
      ],
      report: { releasedAt: '2027-01-18T10:00:00Z', releasedSessions: [1] },
    } as any, 'u-neema', () => '')
    expect(rows.map((r) => r.sessionNumber)).toEqual([1])
    expect(rows[0].shared).toBe(true)
  })
})
