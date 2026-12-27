import { describe, it, expect } from 'vitest'
import { theSentenceFor, theShapeOfIt } from './nine-columns-is-not-a-phone-screen'

/* D-335W, D-365W (day 02 retest 10): Achieng checked in twice on her own on Kitengela, and Who checked in told her "You are not on any of
   these check-ins.", because no session column holds a lead's own extra check-ins. How many times she checked in is said as what it is. */
describe('a lead whose own check-ins are not the team sessions', () => {
  const shape = theShapeOfIt({ '1': 'na' }, [1])
  it('reads how many times she checked in, said to her', () => {
    expect(theSentenceFor('Achieng Oduya', shape, true, 2)).toBe('You have checked in twice on your own.')
    expect(theSentenceFor('Achieng Oduya', shape, false, 1)).toBe('Achieng Oduya has checked in once on their own.')
  })
  it('still says she is on none of them where she has not checked in at all', () => {
    expect(theSentenceFor('Achieng Oduya', shape, true, 0)).toBe('You are not on any of these check-ins.')
  })
})
