import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Reports } from './ThePicturedSalesBoard'

/**
 * THE SUMMARY BOARD'S REPORTS CARD DATES A FINISHED CHECK-IN BY THE DAY IT FINISHED (20-day run, retest 20, D-08-R20-02). R9-08's check-in 1
 * opened on Saturday 16 January and its last answer came on Monday 18 January. The whole board's Reports and the Report tab read "Check-in 1,
 * 18 Jan" from the board's closedOn, while this card read "16 Jan" from the day it opened. Read as Amani, the admin who runs it, on 20 January.
 */
const b = {
  phaseSpine: { sessions: [{ n: 1, says: 'Check-in 1 finished on 18 January.', openedOn: '2027-01-16T05:30:00Z', closedOn: '2027-01-18T19:35:37Z', state: 'done' }] },
}
const rows = [{ sessionNumber: 1, opened: '2027-01-16T05:30:00Z', answered: 12, total: 13, shared: true }]

describe('the Reports card on the summary board, as Amani reads it', () => {
  it('says 18 Jan, the day check-in 1 finished, never 16 Jan', () => {
    const { container } = render(<MemoryRouter><Reports b={b} groundId="r9-08" sessionRows={rows} navigate={() => undefined} now={new Date('2027-01-20T09:00:00Z')} /></MemoryRouter>)
    const text = container.textContent ?? ''
    expect(text).toContain('18 Jan')
    expect(text).not.toContain('16 Jan')
    expect(text).toContain('12 of 13 checked in.')
  })
})
