import { describe, it, expect } from 'vitest'
import { aLineWithTheirCompany } from './EntryChatPage'

/* D-258A, retest 6: the set-up panel read "Lindiwe Zulu, lindiwe@grindrod-guest.test", with no company, while People and setup read
   "Lindiwe Zulu (Grindrod Rail)". */
describe('a guest on the set-up panel', () => {
  const heard = { 'Lindiwe Zulu': 'Grindrod Rail' }
  it('is shown with her name and her company', () => {
    expect(aLineWithTheirCompany('Lindiwe Zulu, lindiwe@grindrod-guest.test', heard)).toBe('Lindiwe Zulu (Grindrod Rail), lindiwe@grindrod-guest.test')
  })
  it('says the company once, and leaves everybody else as they were', () => {
    expect(aLineWithTheirCompany('Lindiwe Zulu (Grindrod Rail), lindiwe@grindrod-guest.test', heard)).toBe('Lindiwe Zulu (Grindrod Rail), lindiwe@grindrod-guest.test')
    expect(aLineWithTheirCompany('Sophie Clarke, sophie@baraka.test', heard)).toBe('Sophie Clarke, sophie@baraka.test')
  })
})
