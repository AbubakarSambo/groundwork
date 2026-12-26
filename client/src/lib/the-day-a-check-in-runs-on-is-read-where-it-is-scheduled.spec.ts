import { afterEach, describe, it, expect } from 'vitest'
import { howOftenTheTeamChecksIn, theRhythmInFull } from './the-closing-after-your-first-check-in'
import { setDisplayTimezone } from './a-date-reads-the-same-everywhere'

/* With no day picked and no start, the day was read from the moment the check-in was made, in UTC, while the server schedules it in the
   organisation's own zone (release test, 2 December 2026). Just after midnight on Wednesday in Lagos is 23:20 on Tuesday in UTC. */
const MADE = '2026-12-01T23:20:00.000Z'

describe('the day a check-in runs on, with no day picked', () => {
  afterEach(() => setDisplayTimezone('Africa/Lagos'))

  it('is the day it was made in the organisation’s zone, not in UTC', () => {
    setDisplayTimezone('Africa/Lagos')
    expect(howOftenTheTeamChecksIn({ cadence: 'WEEKLY', createdAt: MADE })).toBe('every Wednesday')
    expect(theRhythmInFull({ cadence: 'FORTNIGHTLY', createdAt: MADE })).toBe('Every other Wednesday.')
    setDisplayTimezone('Europe/London')
    expect(howOftenTheTeamChecksIn({ cadence: 'WEEKLY', createdAt: MADE })).toBe('every Tuesday')
  })
  it('is a chosen start’s own calendar day in any zone, and a picked day stands', () => {
    setDisplayTimezone('America/New_York')
    expect(howOftenTheTeamChecksIn({ cadence: 'WEEKLY', startsAt: '2026-12-03T00:00:00.000Z', createdAt: MADE })).toBe('every Thursday')
    expect(howOftenTheTeamChecksIn({ cadence: 'WEEKLY', cadenceAnchorDay: 5, createdAt: MADE })).toBe('every Friday')
  })
})
