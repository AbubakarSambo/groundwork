import { describe, it, expect, beforeEach } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import { theSetupKey, clearEntryHandover, keepTheSetup, adoptTheKeptSetupKey } from './entry-handover'
import { clearEntrySession } from '@/pages/enter/EntryChatPage'

/* ONE KEY PER SETUP (U.6 review): the same while a setup is saved and retried, a new one for the next. */
describe('the setup key', () => {
  beforeEach(() => localStorage.clear())
  it('is the same when the same save is retried', () => {
    expect(theSetupKey()).toBe(theSetupKey())
  })
  /* Changed for D-154 (20-day run): the key used to go when the check-in existed, so a second save of the same setup from a copy still
     open took a new key and made a second check-in. It now stays until a new setup starts. */
  it('stays once the check-in exists, so a repeat save of the same setup is the same save', () => {
    const first = theSetupKey()
    clearEntryHandover()
    expect(theSetupKey()).toBe(first)
  })
  it('is new when a new setup starts', () => {
    const first = theSetupKey()
    clearEntrySession()
    expect(theSetupKey()).not.toBe(first)
  })
  it('travels with the kept setup, so a copy opened on another device saves under the same key', () => {
    const first = theSetupKey()
    keepTheSetup({ history: [] })
    const kept = JSON.parse(localStorage.getItem('gw_entry_session') ?? '{}')
    expect(kept.setupKey).toBe(first)
    localStorage.clear()
    adoptTheKeptSetupKey(kept.setupKey)
    expect(theSetupKey()).toBe(first)
  })
  it('goes with the save', () => {
    const src = readFileSync(join(__dirname, '..', 'enter', 'EntryChatPage.tsx'), 'utf8')
    /* The save now takes the team box (d46100679), so the payload builder has a parameter; the key still goes first. */
    expect(src).toMatch(/function buildCommitPayload\([^)]*\) \{\n    return \{\n[^\n]*\n        setupKey: theSetupKey\(\),/)
  })
})
