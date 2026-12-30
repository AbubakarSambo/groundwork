import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import { withTheCards } from './with-the-cards'

/**
 * WHAT A DOCUMENT SUGGESTS IS SHOWN IN THE CHECK-IN, ALWAYS (26 October 2026; recording 11, F1.10). The card was shown only by the page that
 * uploaded the file, from its own wait for the reading, so a reload lost it. It is served with the conversation from the reading on record,
 * and drawn after the turn the server names, on every load.
 */
const chat = readFileSync(join(__dirname, 'ChatPage.tsx'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const ASSESSMENT = { suggests: ['The memo for the National Sugar Development Council (Amendment) Bill 2026 is due by 8 January.'], willDo: ['Keep it with your check-in.'] }
const turns: Parameters<typeof withTheCards>[0] = [
  { id: 't1', role: 'PERSON', content: 'Here is the list of the bills we follow, with the stage each one is at.' },
  { id: 't2', role: 'AI', content: 'I have your list of National Assembly bills followed as at 4 January 2027. Is that right?' },
  { id: 't3', role: 'PERSON', content: 'Yes.' },
]
describe('the document card is served with the conversation', () => {
  it('a reload draws the card after the file\'s own reply, from the transcript alone', () => {
    const shown = withTheCards(turns, [{ docId: 'd1', docName: 'bills-we-follow.pdf', assessment: ASSESSMENT, afterTurnId: 't2' }])
    expect(shown.map((m) => m.id)).toEqual(['t1', 't2', 'doc-assess-d1', 't3'])
    expect(shown[2].docAssessment).toEqual({ docId: 'd1', docName: 'bills-we-follow.pdf', assessment: ASSESSMENT })
  })
  it('a card whose turn is not on screen yet goes at the end, and one already shown is not drawn twice', () => {
    const once = withTheCards(turns, [{ docId: 'd1', docName: 'bills-we-follow.pdf', assessment: ASSESSMENT, afterTurnId: 'not-yet' }])
    expect(once[once.length - 1].id).toBe('doc-assess-d1')
    expect(withTheCards(once, [{ docId: 'd1', docName: 'bills-we-follow.pdf', assessment: ASSESSMENT, afterTurnId: 't2' }])).toHaveLength(4)
  })
  it('every read of the transcript draws its cards, and the page keeps no wait of its own on the document list', () => {
    /* Changed for recording 17: the upload's own wait is gone, so two reads draw the cards (the load and the one wait). */
    expect(chat.match(/withTheCards\(/g)?.length).toBeGreaterThanOrEqual(2)
    expect(chat).toContain('t.documentCards')
    expect(chat).not.toContain('documentsApi.list(')
  })
  /* Recording 17, F1.9 and F1.10: opened again after the file's reply and before its card, the page read the reply, stopped and never drew
     the card. The one wait goes on while the server says the file is still being answered, after a load as after an upload. */
  it('the one wait reads the conversation again while the server says a file is still being answered', () => {
    expect(chat).toContain('setCardsStillComing(!!t.cardsStillComing)')
    expect(chat).toContain('setCardsStillComing(!!t?.cardsStillComing)')
    expect(chat).toMatch(/const replyStillComing = [^\n]*cardsStillComing\)/)
    expect(chat).not.toContain('for (let i = 0; i < 100')
  })
  it('and the card itself is still drawn for a message that carries it', () => {
    expect(chat).toContain('m.docAssessment ? (')
    expect(chat).toContain('<AssessmentCard')
  })
})
