import { describe, it, expect } from 'vitest'
import { theRhythmInFull } from '@/lib/the-closing-after-your-first-check-in'

/* Reviewer, 14 October: People and setup read "Every day. 1 session in total." and "Runs for ? days." for a daily check-in with no end. */
/* 20-day run, D-066: who ends it is the server's sentence for the reader, never "until you end it" to somebody who does not run it. */
/* Changed for the round 4 review: theRhythmLine had only spec callers and is deleted; the pages say the rhythm with theRhythmInFull. */
describe('a check-in with no end, on People and setup', () => {
  it('reads like the setup to the lead: every day, until you end it', () => {
    expect(theRhythmInFull({ cadence: 'DAILY' }, { untilEnded: 'until you end it' })).toBe('Every day, until you end it.')
  })
  it('names who ends it to anybody who does not run it', () => {
    expect(theRhythmInFull({ cadence: 'DAILY' }, { untilEnded: 'until Achieng ends it' })).toBe('Every day, until Achieng ends it.')
  })
  it('a check-in with a length reads as before', () => {
    expect(theRhythmInFull({ cadence: 'WEEKLY' }, { untilEnded: null })).toBe('Every week.')
  })
})
