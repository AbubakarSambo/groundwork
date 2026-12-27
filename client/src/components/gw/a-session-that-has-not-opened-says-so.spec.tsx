import { describe, it, expect, vi } from 'vitest'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { whatASessionRowSays, TheReportIsAListOfSessions, type SessionRow, type ASessionLine } from './TheReportIsAListOfSessions'

/*
 * D-149, D-157: before an admin accepted the check-in, the board's Reports row read "Check-in 1, 12 Jan" and "0 of 2 checked in", while
 * the board's own line for the session said it had not opened. The row reads the server's sentence, the one the session pill reads.
 */
const row: SessionRow = { sessionNumber: 1, myCheckInId: null, answered: 0, total: 2, closed: false, shared: false, waitingOn: [], opened: '2027-01-12T09:00:00Z', opensOn: null }
const NOT_ACCEPTED = { n: 1, state: 'current', says: 'Check-in 1 has not opened yet, because an admin has not accepted this check-in.', openedOn: null }

describe('a Reports row for a session that has not opened', () => {
  it('says what the server says, and no count of people nobody has asked yet', () => {
    const r = whatASessionRowSays(row, NOT_ACCEPTED)
    expect(`${r.title}. ${r.detail}`).toBe('Check-in 1. Check-in 1 has not opened yet, because an admin has not accepted this check-in.')
    expect(r.detail).not.toMatch(/checked in/)
  })

  it('keeps the day and the count once the session has opened', () => {
    const r = whatASessionRowSays({ ...row, answered: 1 }, { state: 'current', says: 'Check-in 1 opened on 12 January, and it is still open.', openedOn: '2027-01-12T09:00:00Z' })
    expect(r.detail).toBe('1 of 2 checked in')
    expect(r.title).toMatch(/^Check-in 1, 12 Jan/)
  })
})

/* The admin page's "Every check-in" list reads the same server line, so it and the board cannot disagree. */
function theAdminListReads(r: SessionRow, line: ASessionLine): string {
  const { container } = render(
    <MemoryRouter>
      <TheReportIsAListOfSessions rows={[r]} lines={[line]} boardRenders={false} onOpenBoard={vi.fn()} onOpenSession={vi.fn()} />
    </MemoryRouter>,
  )
  const rowText = Array.from(container.querySelectorAll('.nl-sessions .nl-or-main > b, .nl-sessions .nl-or-main > span')).map((s) => s.textContent).join(' | ')
  container.remove()
  return rowText
}

describe("the admin's Every check-in list for the same session", () => {
  it('says what the server says before an admin accepts it, with no day and no count', () => {
    expect(theAdminListReads(row, NOT_ACCEPTED)).toBe('Check-in 1 | Check-in 1 has not opened yet, because an admin has not accepted this check-in.')
  })

  it('keeps the day and the count once the session has opened', () => {
    expect(theAdminListReads({ ...row, answered: 1 }, { n: 1, state: 'current', says: 'Check-in 1 opened on 12 January, and it is still open.', openedOn: '2027-01-12T09:00:00Z' }))
      .toMatch(/^Check-in 1 \| Tue, 12 Jan.*\. 1 of 2 checked in\./)
  })
})

/* X2, D-02-R18-05: D2U2's Reports row read "Check-in 1, 16 Jan" beside the board's "Check-in 1 finished on 18 January". */
describe('a finished check-in\'s row says the day it finished, as the board does', () => {
  it('reads the round\'s close from the board\'s line', async () => {
    const { whatASessionRowSays } = await import('./TheReportIsAListOfSessions')
    const row: any = { sessionNumber: 1, opened: '2027-01-16T09:00:00Z', answered: 8, total: 8, closed: true, shared: false, waitingOn: [] }
    const said = whatASessionRowSays(row, { n: 1, says: 'Check-in 1 finished on 18 January.', openedOn: '2027-01-16', closedOn: '2027-01-18T10:00:00Z', state: 'done' })
    console.log(`THE LEAD READS: ${said.title}. ${said.detail}`)
    expect(said.title).toBe('Check-in 1, 18 Jan')
  })
})
