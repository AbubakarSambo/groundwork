import { describe, it, expect } from 'vitest'
import { readFileSync, existsSync } from 'fs'
import { fileURLToPath } from 'url'
import path from 'path'

/**
 * NO LINE TELLS A PARTICIPANT THE LEAD HOLDS MORE (second review of round 8, 6 December 2026).
 *
 * G26's "visibly absent" put a sentence on a participant's Context page: "The lead may hold context for this check-in that is not
 * shown here. That is by design, and it never includes anything you have said." Hafsah's standards of 2 November, "no privacy notes
 * in messages or screens", are later than G26 and supersede it, so the sentence and its module are gone. Nothing about what the lead
 * may read changes: that is enforced in the backend, never by a line on a screen.
 */
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PARTY = readFileSync(path.join(__dirname, 'ContextPage.tsx'), 'utf8')
  .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/^\s*\/\/.*$/gm, '')

describe('the lead holds more, and no line on the page says so', () => {
  it('the Context page draws no such sentence, for anybody', () => {
    expect(PARTY).not.toMatch(/may hold context/i)
    expect(PARTY).not.toMatch(/by design/i)
    expect(PARTY).not.toMatch(/never includes anything you have said/i)
    expect(PARTY).not.toContain('LEAD_HOLDS_MORE')
  })

  it('and the sentence has no home left to come back from', () => {
    expect(existsSync(path.join(__dirname, 'the-lead-holds-more.ts'))).toBe(false)
  })
})
