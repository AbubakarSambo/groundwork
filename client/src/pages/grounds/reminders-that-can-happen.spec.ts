import { describe, it, expect } from 'vitest'
import { chasingSentence } from './CheckInPeopleAndSetup'

/* D-312A: a two-day check-in read "3 days after it opens, then after 7 and 14 days". The server now keeps only the days inside the run. */
describe('the reminders, as People and setup says them', () => {
  it('says the one day a two-day check-in is reminded on', () => {
    expect(chasingSentence([1])).toBe('To anyone who has not answered, 1 day after it opens.')
  })
  it('says nobody is reminded when it ends before a reminder could go', () => {
    expect(chasingSentence([])).toBe('Nobody is reminded, because it ends before a reminder could go.')
  })
})
