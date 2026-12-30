import { describe, it, expect } from 'vitest'
import { yourSessionsSentence } from './CheckInPeopleAndSetup'

/**
 * Screens item c: the set-up conversation is not a session, so day one reads "0 of 4", not "1 of 4". The count itself is the server's
 * now (api grounds/the-sessions-done.spec.ts proves the set-up row and a corrected session are never counted twice); the screen only
 * says the number it is given, and never more than were planned.
 */
describe("the lead's own sessions, as said", () => {
  it('on day one, with only the set-up done, are none', () => {
    /* Changed for D-335W/D-365W (retest 10): the reader's own check-ins are said on their own, never against the team's sessions. */
    expect(yourSessionsSentence(0, 4)).toBe('You have not checked in yet.')
  })
  it('say one real session once, and never more than were planned', () => {
    expect(yourSessionsSentence(1, 4)).toBe('You have checked in once so far.')
    expect(yourSessionsSentence(2, 11)).toBe('You have checked in 2 times so far.')
  })
})
