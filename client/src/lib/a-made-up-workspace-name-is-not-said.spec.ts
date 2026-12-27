import { describe, it, expect } from 'vitest'
import { askNameFor, aRealOrganisationName } from './ask-name'

/**
 * Release check, 9 October. A sign-up with a blank organisation name is named "Wanjiru Otieno's workspace", and the admin's card on
 * Today read "You never see anyone's questions to Ask Wanjiru Otieno's workspace" and "Get Wanjiru Otieno's workspace going". The
 * engine says "Ask Groundwork" until a real name is given; the screens now say the same.
 */
describe('a made-up workspace name is never said as the organisation', () => {
  /* Changed 19 December 2026 (demo run, issue 14; the server's askName since 270f96f76): in a sentence the assistant is "Ask" and the
     organisation's short name, and "your assistant" where there is no real name, so a made-up workspace name is never said in its name. */
  it('never says a made-up name in the assistant\'s name', () => {
    expect(askNameFor("Wanjiru Otieno's workspace")).toBe('your assistant')
    expect(askNameFor('Wanjiru Otieno’s workspace')).toBe('your assistant')
    expect(askNameFor('My workspace')).toBe('your assistant')
    expect(askNameFor('Msingi Foods')).toBe('Ask Msingi Foods')
    expect(askNameFor('Halden (demo)')).toBe('Ask Halden')
  })
  it('gives no organisation name for a made-up one', () => {
    expect(aRealOrganisationName("Wanjiru Otieno's workspace")).toBeNull()
    expect(aRealOrganisationName('Msingi Foods')).toBe('Msingi Foods')
  })
})
