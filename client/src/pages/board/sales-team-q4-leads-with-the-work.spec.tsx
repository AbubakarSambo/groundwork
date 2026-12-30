/**
 * SALES TEAM, Q4, AS HAFSAH READ IT (21 November 2026): "the sales board is more focused on showing the check-in status than
 * anything useful". The two boards here are the ones the live copy served that afternoon, to Wairimu (who runs it) and Grace (an
 * admin who reads it), saved as they came (__fixtures__/sales-team-q4-as-*.json).
 *
 * With the design pass off, nothing moves. With it on, the board leads with the work, as the prototype's board does
 * (B5-the-board/board-as-lead.txt), and the check-in status sits together where the prototype keeps it: how far the check-in has
 * got, then "Who checked in", "Over time" and "Reports". Each person's record follows the work instead of coming before it.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BoardPage } from './BoardPage'
import { boardApi } from '@/api/board'
import asWairimu from './__fixtures__/sales-team-q4-as-wairimu.json'
import asGrace from './__fixtures__/sales-team-q4-as-grace.json'
import asWairimuWithItsKind from './__fixtures__/sales-team-q4-as-wairimu-with-its-kind.json'
import groundAsWairimu from './__fixtures__/sales-team-q4-ground-as-wairimu.json'
import groundAsGrace from './__fixtures__/sales-team-q4-ground-as-grace.json'
import groundWithItsKind from './__fixtures__/sales-team-q4-ground-as-wairimu-with-its-kind.json'
import { groundsApi } from '@/api/grounds'
/* The board draws Today's share for its check-in (R7-4): what the server puts on Today for the board this spec serves. */
vi.mock('@/lib/the-leads-share-of-today', async () => (await import('@/test/todays-share-of-a-board')).theLeadsShareForASpec)

const who = vi.hoisted(() => ({ me: { id: 'u-wairimu', firstName: 'Wairimu', role: 'LEAD' } as { id: string; firstName: string; role: string } }))
vi.mock('@/stores/auth', () => ({ useAuthStore: (sel: any) => sel({ user: who.me }) }))
vi.mock('@/api/board', () => ({ boardApi: { get: vi.fn() } }))
vi.mock('@/api/grounds', () => ({ groundsApi: { get: vi.fn() } }))
vi.mock('@/api/patterns', () => ({ patternsApi: { answer: vi.fn() } }))
vi.mock('@/api/today', () => ({ todayApi: { get: vi.fn().mockResolvedValue({ count: 0, line: null, comingUp: [], needs: [] }) } }))
vi.mock('@/components/gw/HowThisHasMoved', () => ({ HowThisHasMoved: () => null }))
vi.mock('@/components/gw/ResolutionPanel', () => ({ ResolutionPanel: () => null }))
vi.mock('@/components/gw/WhatSuccessLooksLike', () => ({ WhatSuccessLooksLikeFor: () => null }))
vi.mock('@/components/gw/TheOtherBoardsYouAreIn', () => ({ TheOtherBoardsYouAreIn: () => null }))
vi.mock('@/components/gw/Suggestions', () => ({ SuggestionsForTheLead: () => null }))

const GLANCE = '2 of the 12 check-ins are done.'

function renderAs(reader: 'wairimu' | 'grace' | 'wairimu-sales', designPass: boolean, served?: unknown) {
  localStorage.clear()
  if (designPass) localStorage.setItem('gw-design-pass', 'on')
  /* The ground and the board each reader was served; the lead is whoever the ground names as running it. */
  const ground: any = reader === 'wairimu' ? groundAsWairimu : reader === 'grace' ? groundAsGrace : groundWithItsKind
  who.me = reader !== 'grace' ? { id: ground.initiatorId, firstName: 'Wairimu', role: 'LEAD' } : { id: 'u-grace', firstName: 'Grace', role: 'ADMIN' }
  ;(groundsApi.get as any).mockResolvedValue(ground)
  ;(boardApi.get as any).mockResolvedValue(served ? served : reader === 'wairimu' ? asWairimu : reader === 'grace' ? asGrace : asWairimuWithItsKind)
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/grounds/f114832a/board']}>
        <Routes><Route path="/grounds/:id/board" element={<BoardPage />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

/** What the reader reads, each heading marked, so a part's heading is never mistaken for its tab or for a sentence that names it. */
const read = (container: HTMLElement) => {
  const copy = container.cloneNode(true) as HTMLElement
  copy.querySelectorAll('h1, h2').forEach((h) => { h.textContent = `[${h.textContent}]` })
  return copy.textContent ?? ''
}

/** Where a sentence first appears in what the reader reads, so two can be put in order. */
const at = (text: string, words: string) => {
  const i = text.indexOf(words)
  expect(i, `"${words}" is on the board`).toBeGreaterThanOrEqual(0)
  return i
}

describe('Sales team, Q4, as each reader reads it', { timeout: 60000 }, () => {
  beforeEach(() => vi.clearAllMocks())

  it('with the design pass off, Wairimu reads it exactly as before: the check-in status first', async () => {
    const { container } = renderAs('wairimu', false)
    await screen.findByText('Your team', undefined, { timeout: 30000 })
    const text = read(container)
    expect(at(text, '[Each person, in detail]')).toBeLessThan(at(text, '[Your team]'))
    expect(at(text, GLANCE)).toBeLessThan(at(text, '[Your team]'))
  })

  it('with it on, Wairimu reads the work first, and the check-in status together, above "Who checked in"', async () => {
    const { container } = renderAs('wairimu', true)
    await screen.findByText('Your team', undefined, { timeout: 30000 })
    const text = read(container)
    expect(at(text, 'What to settle together')).toBeLessThan(at(text, '[What the team is aiming for]'))
    expect(at(text, '[What the team is aiming for]')).toBeLessThan(at(text, '[Do these first]'))
    expect(at(text, '[Do these first]')).toBeLessThan(at(text, '[Your team]'))
    expect(at(text, '[Your team]')).toBeLessThan(at(text, '[What’s stuck]'))
    expect(text.split('[What the team is aiming for]').length - 1).toBe(1)
    expect(at(text, '[What’s stuck]')).toBeLessThan(at(text, GLANCE))
    /* Each person's record, Praise and Start a plan are on their own page with the switch on (TheirPartOfYourTeam). */
    expect(text).not.toContain('Each person, in detail')
    expect(at(text, GLANCE)).toBeLessThan(at(text, '[Who checked in]'))
    expect(at(text, '[Who checked in]')).toBeLessThan(at(text, '[Reports]'))
    expect(at(text, '[Reports]')).toBeLessThan(at(text, '[What should you do next?]'))
    expect(text.split(GLANCE).length - 1).toBe(1)
  })

  it('with it on, Grace reads the team before the status, and "Not shared yet." once on each report, the note saying who shares it', async () => {
    const { container } = renderAs('grace', true)
    await screen.findByText('Your team', undefined, { timeout: 30000 })
    const text = read(container)
    expect(at(text, '[Your team]')).toBeLessThan(at(text, GLANCE))
    expect(at(text, GLANCE)).toBeLessThan(at(text, '[Who checked in]'))
    expect(text).toContain('Each check-in has a team report, once Wairimu shares it.')
    expect(text).not.toContain('Not shared yet. Wairimu shares it.')
    expect(screen.getAllByText('Not shared yet.').length).toBeGreaterThan(0)
    expect(text).not.toContain('Each person, in detail')
  })

  it('with it off, Grace still reads who shares each report on its row', async () => {
    const { container } = renderAs('grace', false)
    await screen.findByText('Your team', undefined, { timeout: 30000 })
    expect(container.textContent).toContain('Not shared yet. Wairimu shares it.')
  })
  /* The same check-in with its kind of work stored as "sales team" (the copy made on 21 November): the sales board, as pictured. */
  it('the sales board, switch off: "Where this is heading" before "Reports", as before', async () => {
    const { container } = renderAs('wairimu-sales', false)
    await screen.findByText('Your team', undefined, { timeout: 30000 })
    const text = read(container)
    expect(at(text, '[What should you do next?]')).toBeLessThan(at(text, '[Reports]'))
    expect(at(text, '[Your team]')).toBeLessThan(at(text, '[Each person, in detail]'))
  })

  it('the sales board, switch on: board-as-lead.txt\'s order, and what it has no place for after "Where this is heading"', async () => {
    const { container } = renderAs('wairimu-sales', true)
    await screen.findByRole('heading', { name: 'Your team' }, { timeout: 30000 })
    const text = read(container)
    expect(at(text, '[Do these first]')).toBeLessThan(at(text, '[Your team]'))
    expect(at(text, '[Your team]')).toBeLessThan(at(text, '[Reports]'))
    /* "Who checked in" is not a part of its own here any more: each person's own check-ins are under their name in Your team. */
    expect(text).not.toContain('Who checked in')
    const team = within(screen.getByRole('list', { name: 'Your team' })).getAllByRole('listitem')
    expect(team).toHaveLength(5)
    for (const r of team) expect(within(r).getByRole('img', { name: /^Checked in \d of the last 3$/ })).toBeTruthy()
    /* The board ported from the prototype (prototype/TheSalesBoardAsPictured.tsx) draws "Open issues" only with an issue in it, as the
       prototype does; this check-in has none, so it reads Reports, then Where this is heading. */
    expect(at(text, '[Reports]')).toBeLessThan(at(text, '[What should you do next?]'))
    /* Changed 23 November (journey 3): "What keeps coming up" with nothing in it is not drawn (rule 10), and the note that explains
       Your team is gone, as on every board since 15 November (rule 6). */
    expect(text).not.toContain('Nothing has come up in three check-ins in a row yet.')
    expect(text).not.toContain('These are about the work. Open anyone to see what they said and what the proof shows.')
    expect(text).not.toContain('Each person, in detail')
  })

  /* Busara recording, 28 December: Neema gave the reason, and the board still told Neema that every lost deal needs one. */
  it('a lost deal that has its reason is not told that it needs one', async () => {
    const board: any = structuredClone(asWairimuWithItsKind)
    const lost = { ownerParticipantId: null, owner: 'Neema', on: '2027-10-14', reasonFrom: 'You said it.', says: '' }
    board.workRecords[0].lost = [
      { ...lost, id: 'a', name: 'Afya Demo Fund', reason: 'They chose a cheaper team.', lesson: null },
      { ...lost, id: 'b', name: 'Kisima Bank', reason: null, reasonFrom: 'No reason given.', lesson: 'Every lost deal needs a reason.' },
    ]
    renderAs('wairimu-sales', true, board)
    const row = async (name: string) => within((await screen.findByText(name, {}, { timeout: 8000 })).closest('tr')!)
    expect((await row('Afya Demo Fund')).queryByText(/needs a reason/)).toBeNull()
    expect((await row('Kisima Bank')).getByText(/needs a reason/)).toBeTruthy()
  })
});
