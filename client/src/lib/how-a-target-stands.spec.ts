import { describe, it, expect } from 'vitest'
import { howATargetStands } from './how-a-target-stands'

/* D-247W: Achieng's fuel limit, "Keep each under 2,000 dollars a week", and Hamid's 40 containers, as every view says them. */
describe('how a target stands, one sentence for every view', () => {
  it('a limit reads as a limit', () => {
    expect(howATargetStands({ count: 0, target: 2000, direction: 'LIMIT' })).toBe('0 so far. The limit is 2,000.')
    expect(howATargetStands({ count: 0, target: 2, journey: { direction: 'down' } })).toBe('0 so far. The limit is 2.')
  })
  it('an aim reads as progress', () => {
    expect(howATargetStands({ count: 3, target: 40, direction: 'UP' })).toBe('3 of 40.')
  })
})

/* D-322W: "0 of 30" and "0 of 2000" for Wairimu's Busia limit and the team's fuel limit, with nothing reported. */
describe('with nothing reported yet', () => {
  it('a limit says its limit and that nothing has been reported', () => {
    expect(howATargetStands({ count: 0, target: 30, direction: 'LIMIT', said: [] })).toBe('At most 30. Nothing has been reported yet.')
    expect(howATargetStands({ count: 0, target: 2000, direction: 'LIMIT', said: [] })).toBe('At most 2,000. Nothing has been reported yet.')
  })
  it('an aim says its aim and that nothing has been reported', () => {
    expect(howATargetStands({ count: 0, target: 30, direction: 'UP', said: [] })).toBe('The aim is 30. Nothing has been reported yet.')
  })
  it('a reported 0 is said as 0', () => {
    expect(howATargetStands({ count: 0, target: 30, direction: 'LIMIT', said: [{}] })).toBe('0 so far. The limit is 30.')
  })
})

/* D-322W, day 02 retest 8: the board's own flag says nothing was reported, so its 0 is never "0 of 900". */
describe('the board flag for nothing reported', () => {
  it('reads nothing reported for an aim and a limit', () => {
    expect(howATargetStands({ count: 0, target: 900, reported: false })).toBe('The aim is 900. Nothing has been reported yet.')
    expect(howATargetStands({ count: 0, target: 20, direction: 'LIMIT', reported: false })).toBe('At most 20. Nothing has been reported yet.')
    expect(howATargetStands({ count: 0, target: 20, direction: 'LIMIT', reported: false }, (n) => `${n} dollars`)).toBe('At most 20 dollars. Nothing has been reported yet.')
    expect(howATargetStands({ count: 0, target: 900, reported: true })).toBe('0 of 900.')
  })
})

/* R7-03, retest 7: while what people said is still being read, no count is said. */
describe('a target whose figures are still being read', () => {
  it('says it is being read, never "Nothing has been reported" or "0 of 12"', () => {
    expect(howATargetStands({ count: 0, target: 12, reported: false, beingRead: true })).toBe('The aim is 12. What people said about it is still being read.')
    expect(howATargetStands({ count: 0, target: 20, direction: 'LIMIT', beingRead: true })).toBe('At most 20. What people said about it is still being read.')
  })
})

describe('a target with no aim and a count on record (fix plan 17, W5: D-02-R17-05)', () => {
  it('says the count the weekly report says, never that no number is set beside it', () => {
    expect(howATargetStands({ name: 'Yard insurance certificate renewed', target: null, count: 1 } as any)).toBe('It is at 1.')
    expect(howATargetStands({ name: 'Yard insurance certificate renewed', target: null, count: 0 } as any)).toBe('No number has been set.')
  })
})
