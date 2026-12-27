import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { WhatToSettleTogether } from './what-to-settle-together'
import { thereIsANextCheckIn } from '@/lib/a-ground-that-has-ended'

/**
 * WHAT TO SETTLE TOGETHER SAYS WHERE IT GOES, AND ONLY TO A NEXT CHECK-IN THERE IS (20-day run, retest 8, R8-01 Office move quote).
 *
 * Kevin's one-time check-in with Faith of Tengeza Movers was finished by both of them, and its board still said "Bring this to your next
 * check-in." under What to settle together. There was no next check-in.
 */
const QUESTION = 'Will Kevin pay the 30% deposit by Friday 5 February to hold Saturday 13 February?'
const said = (nextCheckIn: boolean) => render(<WhatToSettleTogether question={QUESTION} nextCheckIn={nextCheckIn} />).container.textContent ?? ''

describe('What to settle together, on the R8-01 office move quote', () => {
  const finished = { status: 'ACTIVE', cadence: 'ONE_TIME', checkIns: [{ status: 'COMPLETED' }, { status: 'COMPLETED' }] }

  it('a one-time check-in both of them finished has no next check-in, and the note says so', () => {
    expect(thereIsANextCheckIn(finished)).toBe(false)
    const text = said(thereIsANextCheckIn(finished))
    expect(text).toContain(QUESTION)
    expect(text).toContain('This check-in has finished, so settle this between you directly.')
    expect(text).not.toContain('Bring this to your next check-in.')
  })

  it('while somebody has still to answer it, or on a check-in that repeats, the question goes to the next check-in', () => {
    expect(thereIsANextCheckIn({ ...finished, checkIns: [{ status: 'COMPLETED' }, { status: 'NOT_STARTED' }] })).toBe(true)
    expect(thereIsANextCheckIn({ status: 'ACTIVE', cadence: 'WEEKLY', checkIns: [{ status: 'COMPLETED' }] })).toBe(true)
    expect(said(true)).toContain('Bring this to your next check-in.')
  })

  it('a check-in that has ended has no next one, whatever its rhythm', () => {
    expect(thereIsANextCheckIn({ status: 'CLOSED', cadence: 'WEEKLY', checkIns: [] })).toBe(false)
  })
})
