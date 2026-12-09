import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fallbackGroundName, effectiveFallbackGroundName } from './EntryChatPage'

/* The setup chat closes once (night quality run 1): the card that asked "This session has reached a natural close..." under a reply
   that had already said goodbye is gone with every other card (Hafsah, 3 November evening), so the goodbye check it needed and its
   three tests are deleted; End session is in the header and the reply's own words close it. */
describe('the setup chat closes once', () => {
  it('has no natural-close card left to ask a second time', () => {
    const src = readFileSync(join(__dirname, 'EntryChatPage.tsx'), 'utf8')
    expect(src).not.toMatch(/>\s*This session has reached a natural close/)
  })
})

/*
 * Changed 2 December 2026 (Msingi round 3, M10): the name from what the lead described is the setup reading's now (api entry.service,
 * `name`), in her own words, so a list of words here no longer names it "Sales updates" or "Operations updates". Baraka's "the new
 * stock system, four depots" was named "Operations updates". What is left here is the fallback where the reading gave no name: the
 * situation's own label, then the organisation, and never her own sentence.
 */
describe('the name falls back only where the setup reading gave none', () => {
  const naomi = 'I run Ridge Bakery in Eldoret with seven staff: two bakers, three counter staff and two delivery riders. I want a weekly check-in to see what is going wrong with late orders and wasted bread, and who is carrying what.'

  it('is never a title a list of words made from what she described', () => {
    expect(effectiveFallbackGroundName('NEW_PROJECT', [], naomi, undefined)).toBe('Get a new project off to a good start')
    expect(effectiveFallbackGroundName(undefined, [], naomi, 'Ridge Bakery')).toBe('A check-in at Ridge Bakery')
  })

  it('never carries her own sentence', () => {
    const name = fallbackGroundName(undefined, 'Lakeshore Solar')
    expect(name).toBe('A check-in at Lakeshore Solar')
  })
})
