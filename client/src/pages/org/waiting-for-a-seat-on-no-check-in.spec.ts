import { describe, it, expect } from 'vitest'
import { howManyHere } from './EveryoneHere'

/**
 * Release check, 9 October. Fieldnote Studio's trial ended with six people added after the release, and People read "7 seats are taken, on the
 * free plan, which is for up to 1. 6 more are on a check-in with no seat for them." None of them was on a check-in. Lakeview's kept
 * invitation read "Omondi is on a check-in with no seat for them." The server's sentence (request 197) is said instead.
 */
describe('People says who waits for a seat, and why, truly', () => {
  it('says the server\'s sentence when the plan is full, not "on a check-in"', () => {
    const said = howManyHere({ people: 7, seats: 7 }, null, 1, [], [], [], ['Ayo', 'Bisi', 'Ceci', 'Dayo', 'Efua', 'Femi'],
      '6 people are waiting for a seat because your plan is full. Choose a plan so everyone keeps checking in.')
    expect(said).toBe('7 people, with no plan chosen yet, which covers up to 1. Each of them takes a seat. 6 people are waiting for a seat because your plan is full. Choose a plan so everyone keeps checking in.')
    expect(said).not.toContain('on a check-in')
  })
  it('says a kept invitation waits for a seat, without a check-in it is not on', () => {
    expect(howManyHere({ people: 5, seats: 5 }, 'STARTER', 5, [], [], [], ['Omondi'])).toBe('5 people, on the Starter plan, which is for up to 5. Each of them takes a seat. Omondi is waiting for a seat on your plan.')
  })
  it('still names somebody added to a check-in with no seat', () => {
    expect(howManyHere({ people: 5, seats: 5 }, 'STARTER', 5, [], ['Juma'], [])).toBe('5 people, on the Starter plan, which is for up to 5. Each of them takes a seat. Juma is on a check-in with no seat for them.')
  })
})

describe('Plan and billing says the same sentence', () => {
  /* The page had its own fallback line beside the server's sentence; there is one sentence now, the server's (group C review, item 7). */
  it('reads overThePlanSays from GET /billing/status and has no sentence of its own', async () => {
    const { readFileSync } = await import('fs')
    const { resolve } = await import('path')
    const source = readFileSync(resolve(__dirname, '../billing/BillingPage.tsx'), 'utf8')
    expect(source).toContain('billingStatus?.overThePlanSays?.trim()')
    expect(source).not.toContain('than this plan covers.')
  })
})
