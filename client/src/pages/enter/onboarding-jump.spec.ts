import { describe, it, expect } from 'vitest'
import { replyHasQuestion, onboardDisplayReply, ONBOARD_READY_CLOSER } from './EntryChatPage'

/**
 * Onboarding wrap-up jump tripwire.
 *
 * The /onboard endpoint computes `ready` from extracted fields in a separate AI
 * call from the one that writes `reply`, so it can return ready:true on a turn
 * whose reply STILL asks a question. When that happened the UI showed the
 * wrap-up card and hid the input, stranding a question the user could not
 * answer. onboardDisplayReply() is the client safety net: when ready fires on a
 * reply that still contains a question, it swaps in a clean no-question closer.
 *
 * If this guard is removed, a stranded question can reach the user again.
 */
describe('onboarding wrap-up jump safety net', () => {
  it('detects a question in the reply', () => {
    expect(replyHasQuestion('Who do you think should own this decision?')).toBe(true)
    expect(replyHasQuestion('Thanks, that is everything I need.')).toBe(false)
    expect(replyHasQuestion('')).toBe(false)
  })

  /* Changed 17 December 2026 (D-341W): the reply ends on the product's own last line when ready fires, so the stranded question goes and
     nothing is added after that line; the closer stands in only where nothing else is left. */
  it('takes out a stranded question when ready fires, and adds no second close (the tripwire)', () => {
    const questionReply = 'Got it. Who do you think should own this decision going forward?\n\nSend the invitations when you are ready.'
    expect(onboardDisplayReply(questionReply, true)).toBe('Got it.\n\nSend the invitations when you are ready.')
    expect(onboardDisplayReply('Who do you think should own this decision going forward?', true)).toBe(ONBOARD_READY_CLOSER)
  })

  it('keeps a clean closer verbatim when ready fires without a question', () => {
    const cleanCloser = 'Thanks. I have what I need. Next you will add the people involved, then end the check-in.'
    expect(onboardDisplayReply(cleanCloser, true)).toBe(cleanCloser)
  })

  it('never rewrites a mid-conversation question (not ready yet)', () => {
    // A legitimate question mid-onboarding must reach the user unchanged - the
    // input is still shown, so it is answerable and must not be suppressed.
    const midQuestion = 'And what is your own role in relation to them?'
    expect(onboardDisplayReply(midQuestion, false)).toBe(midQuestion)
  })
})
