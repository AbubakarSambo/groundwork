import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import { theLeadsNote, theLeadsNoteParts } from './the-leads-note'
import { participantLabel } from './utils'

/* The lead's Sessions list (U.6 review): "Daniel - Daniel is expected to generate…" read as pieces
   joined with dashes, and "Resend invite" was offered for an invitation still waiting for its day. */
describe('the lead’s note about a person', () => {
  it('reads as sentences', () => {
    expect(theLeadsNote('Daniel - Daniel is expected to generate 20 leads a week')).toBe('Your note on Daniel says “Daniel is expected to generate 20 leads a week.”')
    /* Privacy sweep, 7 October: drawn as the heading "Your note on Daniel" with the note beneath it. */
    expect(theLeadsNoteParts('Daniel - Daniel is expected to generate 20 leads a week')).toEqual({ heading: 'Your note on Daniel', note: 'Daniel is expected to generate 20 leads a week.' })
    /* Changed (7 Oct, request 177 item 1): a note typed with no name in front read as a line about the person, as if she had said it. */
    expect(theLeadsNote('Runs the pipeline')).toBe('Your note says “Runs the pipeline.”')
    expect(theLeadsNote('')).toBeNull()
  })
  /* Request 36 (Hafsah, 27 September): no label is made from the lead's note at all, not even its
     first part. This used to expect "Daniel"; "Daniel - Your sales manager, who you said..." gave
     "Daniel - Your sales manager" on the board. The lead reads the note as theirs, beside the name. */
  it('and no name is made from it', () => {
    expect(participantLabel({ roleAsDescribed: 'Daniel - Daniel is expected to generate 20 leads a week' })).toBe('a colleague')
  })
})

/* Moved with the roster to People and setup's one list (page audit, 24 November 2026, row 8): the lead's note is on the row as her own.
   Round 4 review (20-day run): the checks on waitsForItsStart are gone with it; a row reads only invitedAt and the check-in's status. */
describe('the lead\'s note on People and setup', () => {
  it('is on the row as her own', () => {
    const page = readFileSync(join(__dirname, '..', 'pages', 'grounds', 'PeopleAndSetupAsPictured.tsx'), 'utf8')
    expect(page).toContain('theLeadsNote(p.roleAsDescribed)')
  })
})
