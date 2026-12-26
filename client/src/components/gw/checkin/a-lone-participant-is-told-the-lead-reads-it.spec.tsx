import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { readFileSync } from 'fs'
import { join } from 'path'
import { TheEndCard } from './TheEndCard'

/**
 * A PERSON WHO IS THE ONLY ONE ANSWERING IS NOT TOLD THEIR WORDS STAY THEIRS ALONE (release check, 8 October 2026).
 *
 * On test bed copy a, Juma finished the first week of Amina's "Help my team understand". Amina runs it and never
 * answers (the anchor's lead is managing only), so `aTeamReportComes` was false, and Juma's end card said: "Nobody else
 * answers this check-in, so what you said today stays yours alone." Amina reads his words on the board and the report,
 * as his invitation had told him. The sentence now names who reads it whenever the reader is not the lead. Hafsah kept it on 15 November, cut to the one sentence.
 */
const base = { engine: null, nextOpens: null, finishing: false, onFinish: () => {}, onChange: () => {} }

/* Changed 13 December 2026 (channels month, run 12, R12-11; Hafsah's standards of 2 November 2026: "no privacy notes in messages or screens"): the end card no longer says who reads what, so the lone participant is not told the lead reads it either; the false
   "stays yours alone" stays gone. Who may read what is the server's rule and is unchanged. */
describe('the end card, where nobody else answers', () => {
  it('says nothing about who reads it, and never that it stays theirs alone', () => {
    render(<TheEndCard {...base} />)
    expect(screen.queryByText(/Nobody else reads your conversation|reads it too/)).toBeNull()
    expect(screen.queryByText(/stays yours alone/)).toBeNull()
  })

  it('the check-in page passes no sentence about who reads it', () => {
    const page = readFileSync(join(__dirname, '../../../pages/chat/ChatPage.tsx'), 'utf8')
    expect(page).not.toMatch(/whoCanReadWhatYouSay=/)
  })
})
