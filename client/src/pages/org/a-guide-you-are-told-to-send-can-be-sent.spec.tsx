import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { readFileSync } from 'fs'
import { join } from 'path'
import { LeadsGuidePage } from './LeadsGuidePage'

/**
 * A GUIDE YOU ARE TOLD TO SEND CAN BE SENT.
 *
 * The page said "Send this link to your team" and offered nothing to send it with, and it was linked
 * from exactly one admin-only screen - so the leads it was written for, who are not admins, could not
 * find it before their first check-in. The instruction now has a control. The check-in screen linked to it for a while; since
 * 2 December 2026 it is sent from People, as the prototype draws it (see the second test).
 */
const strip = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^\s*\/\/.*$/gm, '')
const ADMIN = strip(readFileSync(join(__dirname, '..', 'grounds', 'GroundAdminPage.tsx'), 'utf8'))
const MEMBERS = strip(readFileSync(join(__dirname, 'OrgMembersPage.tsx'), 'utf8'))

describe('the lead guide', () => {
  const original = navigator.clipboard
  afterEach(() => { Object.defineProperty(navigator, 'clipboard', { value: original, configurable: true }) })

  it('copies its own address when told to', async () => {
    const writeText = vi.fn(async () => undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    render(<MemoryRouter><LeadsGuidePage /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: 'Copy the link' }))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(window.location.href))
    expect(await screen.findByRole('button', { name: 'Copied ✓' })).toBeTruthy()
  })

  /*
   * CHANGED 2 DECEMBER 2026 (round 3 whole suite). This pinned a "Read how to run one" link on the lead's Check-in tab while nobody had
   * finished a session. Hafsah's batch 2, group 5 (items 3b, 42 and 53, landed with the Batch S screens, ef9a3d9de) made the Check-in tab
   * the conversation alone, and named that link among what went (the-check-in-tab-is-the-conversation.spec.tsx, which replaced
   * GroundAdminPage.theGuideLinkIsItsOwnLine). The prototype matches: the lead's check-in screens carry no guide link, the guide is sent from
   * People ("Send your team the guide", people.txt), and its address opens for any lead who is signed in (App.tsx). So this now checks
   * the screen as it is: People sends it, as a link and as a button, and the Check-in tab does not draw it.
   */
  it('is sent from People, as the prototype draws it, and the check-in tab is the conversation alone', () => {
    expect(MEMBERS).toContain("navigate('/org/guide')")
    expect(MEMBERS).toMatch(/<Link className="gwui-plain-link" to="\/org\/guide">Send the guide<\/Link>/)
    expect(ADMIN).not.toContain('/org/guide')
  })
})
