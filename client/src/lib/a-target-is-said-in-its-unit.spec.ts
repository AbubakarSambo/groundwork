import { describe, expect, it } from 'vitest'
import { howATargetStands } from './how-a-target-stands'

/* D-372W: the whole board read "At most 3. 5 so far." where the short board said "At most 3 hours. 5 hours so far.". One rule, with the unit. */
describe('D-372W: every view says a target in its unit', () => {
  it('a limit in hours', () => {
    expect(howATargetStands({ target: 3, count: 5, direction: 'LIMIT', unit: 'hours' })).toBe('5 hours so far. The limit is 3 hours.')
  })
  it('a share', () => {
    expect(howATargetStands({ target: 90, count: 91, unit: '%' })).toBe('91% now. The target is 90%.')
  })
  it('no unit, the number alone', () => {
    expect(howATargetStands({ target: 40, count: 3 })).toBe('3 of 40.')
  })
})
