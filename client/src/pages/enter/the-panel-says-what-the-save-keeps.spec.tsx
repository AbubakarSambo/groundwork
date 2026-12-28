import { describe, it, expect, afterEach } from 'vitest'
import { render, cleanup } from '@testing-library/react'
import { FillsInAsYouTalk, type WhatSetupKnows } from './FillsInAsYouTalk'

/*
 * THE SET-UP PANEL SAYS WHAT THE SAVE KEEPS (recording 24, F5). The DIL lead agreed "every weekday, Monday to Friday" and the panel said
 * "Every week", then "Every day"; signed out, it counted "the Federal liaison officer" and "Tunde" as two people. The panel now draws the
 * setup reading the save uses: its rhythm and its days, and its people, a role and the person holding it being one.
 */
afterEach(cleanup)
const base: WhatSetupKnows = {
  name: 'Federal liaison daily', situation: 'Keep track of work', cadence: 'DAILY', cadenceChosen: true, workingDays: [1, 2, 3, 4, 5], startsOn: '', endsOn: '', mentioned: [], added: [],
}

describe('as the lead reads the panel beside the conversation', () => {
  it('every weekday reads as every weekday, Monday to Friday, never every week or every day', () => {
    const { container } = render(<FillsInAsYouTalk {...base} />)
    const text = container.textContent ?? ''
    expect(text).toMatch(/Every weekday, Monday to Friday/)
    expect(text).not.toMatch(/Every week\b(?!day)|Every day/)
  })

  it('signed out, the one person the reading heard is said once', () => {
    const { container } = render(<FillsInAsYouTalk {...base} mentioned={['Tunde']} />)
    expect(container.textContent).toContain('You mentioned Tunde.')
    expect(container.textContent).not.toMatch(/liaison officer and Tunde/)
  })
})
