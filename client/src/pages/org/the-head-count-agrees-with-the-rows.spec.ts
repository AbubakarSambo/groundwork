import { describe, it, expect } from 'vitest'
import { howManyHere } from './EveryoneHere'

/** Run 9: People read "5 people" above six rows, and "4 people, up to 1" after the pause. */
describe('the head count on People agrees with the rows below it', () => {
  /* "Account" is a banned word (page audit, 24 November, row 15): somebody invited who has not joined yet is said so. */
  it('names somebody invited who has not joined yet, who holds no seat', () => {
    expect(howManyHere({ people: 5, seats: 5 }, 'STARTER', 10, [], [], [], [], null, ['Ruth']))
      .toBe('5 people, on the Starter plan, which is for up to 10. Each of them takes a seat. Ruth is invited and hasn’t joined yet.')
    expect(howManyHere({ people: 5, seats: 5 }, 'STARTER', 10, [], [], [], [], null, ['Neema Kamau', 'Neema Wanjiru']))
      .toBe('5 people, on the Starter plan, which is for up to 10. Each of them takes a seat. Neema Kamau and Neema Wanjiru are invited and haven’t joined yet.')
  })
  /* D-069 (20-day run): Kodi Labs' People read "10 people." over 11 of its own people and 2 guests: the seats, called people. It says
     both numbers, in the words Plan and billing says them (thePeopleHere). */
  it('says how many people are here and how many of them take a seat', () => {
    expect(howManyHere({ people: 13, seats: 10 }, 'GROWTH', 100, [], [], [], [], null, [], ['Imani', 'Zawadi', 'Daniel']))
      .toBe('13 people, on the Growth plan, which is for up to 100. 10 of them take a seat. Imani, Zawadi and Daniel are on your list and do not sign in. Groundwork reaches them by email or WhatsApp.')
    expect(howManyHere({ people: 1, seats: 1 }, null, null)).toBe('1 person. They take a seat.')
    /* Until the seats are read, nothing is said in their place. */
    expect(howManyHere(null, 'GROWTH', 100)).toBe('')
  })
  /* Updated 15 December 2026 (20-day run, group C review): People says the server's own sentence about the plan being full, the one
     Plan and billing says, and no longer a second sentence of its own. */
  it('says the same sentence as Plan and billing when there are more seats taken than the plan covers', () => {
    expect(howManyHere({ people: 4, seats: 4 }, null, 1, [], [], [], [], '3 people are waiting for a seat because your plan is full. Choose a plan so everyone keeps checking in.')).toBe('4 people, with no plan chosen yet, which covers up to 1. Each of them takes a seat. 3 people are waiting for a seat because your plan is full. Choose a plan so everyone keeps checking in.')
    expect(howManyHere({ people: 4, seats: 4 }, null, 1)).not.toContain('That is more seats than the plan covers.')
  })
  /* D-009: somebody on the roster who never signs in is a row, holds no seat, and is named so the count and the rows agree. */
  it('names somebody on the list who does not sign in', () => {
    expect(howManyHere({ people: 7, seats: 7 }, null, 10, [], [], [], [], null, [], ['Daniel']))
      .toBe('7 people, with no plan chosen yet, which covers up to 10. Each of them takes a seat. Daniel is on your list and does not sign in. Groundwork reaches them by email or WhatsApp.')
  })
  it('leaves the usual sentence alone', () => {
    expect(howManyHere({ people: 3, seats: 3 }, null, 5)).toBe('3 people, with no plan chosen yet, which covers up to 5. Each of them takes a seat.')
  })
})
