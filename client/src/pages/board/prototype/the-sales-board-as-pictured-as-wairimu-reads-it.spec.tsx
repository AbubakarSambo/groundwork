/**
 * THE SALES BOARD, PORTED FROM THE PROTOTYPE'S MARKUP, AS WAIRIMU READS IT (Hafsah, 21 November 2026).
 *
 * The board the local copy served Wairimu, who runs Sales team, Q4, that evening, saved as it came (three deals, five people, five
 * sessions with Chidi ahead of the rest). With the design switch on she reads the prototype's sales board (board-as-lead.txt), in its
 * order and words, filled from her record. With it off, none of it is drawn.
 *
 * It checks what she reads, as text: the six things the coordinator found on 21 November (the session count, two reports on one day,
 * who is counted, the work tag, the missing parts, the flat deal grid) and the prototype's own sentences.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within, fireEvent } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BoardPage } from '../BoardPage'
import { boardApi } from '@/api/board'
import { groundsApi } from '@/api/grounds'
import { checkInLinksApi } from '@/api/check-in-links'
import board from '../__fixtures__/sales-team-q4-with-deals-as-wairimu.json'
import ground from '../__fixtures__/sales-team-q4-with-deals-ground-as-wairimu.json'

const who = vi.hoisted(() => ({ me: { id: '', firstName: 'Wairimu', role: 'LEAD' } as { id: string; firstName: string; role: string } }))
vi.mock('@/stores/auth', () => ({ useAuthStore: (sel: any) => sel({ user: who.me }) }))
vi.mock('@/api/board', () => ({ boardApi: { get: vi.fn() } }))
vi.mock('@/api/grounds', () => ({ groundsApi: { get: vi.fn() } }))
vi.mock('@/api/patterns', () => ({ patternsApi: { answer: vi.fn() } }))
vi.mock('@/api/today', () => ({ todayApi: { get: vi.fn().mockResolvedValue({ count: 0, line: null, comingUp: [], needs: [] }) } }))
vi.mock('@/api/check-in-links', () => ({ checkInLinksApi: { get: vi.fn().mockResolvedValue({ waitingOnOtherTeams: [] }) } }))
vi.mock('@/components/gw/HowThisHasMoved', () => ({ HowThisHasMoved: () => null }))
vi.mock('@/components/gw/ResolutionPanel', () => ({ ResolutionPanel: () => null }))
vi.mock('@/components/gw/WhatSuccessLooksLike', () => ({ WhatSuccessLooksLikeFor: () => null }))
vi.mock('@/components/gw/TheOtherBoardsYouAreIn', () => ({ TheOtherBoardsYouAreIn: () => null }))
vi.mock('@/components/gw/Suggestions', () => ({ SuggestionsForTheLead: () => null }))

function renderIt(designPass: boolean, served: any = board) {
  localStorage.clear()
  if (designPass) localStorage.setItem('gw-design-pass', 'on')
  who.me = { id: (ground as any).initiatorId, firstName: 'Wairimu', role: 'LEAD' }
  ;(groundsApi.get as any).mockResolvedValue(ground)
  ;(boardApi.get as any).mockResolvedValue(served)
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[`/grounds/${(board as any).groundId}/board`]}>
        <Routes><Route path="/grounds/:id/board" element={<BoardPage />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const at = (text: string, words: string) => {
  const i = text.indexOf(words)
  expect(i, `"${words}" is on the board`).toBeGreaterThanOrEqual(0)
  return i
}

/** The board's headings, as they stand on it. */
const headings = (container: HTMLElement) => [...container.querySelectorAll('.nl-board-body h2, .nl-board-body summary .ds-text-section')].map((h) => h.textContent ?? '')

/** The text of one section, from its heading to the next heading of the same level. */
function section(container: HTMLElement, heading: string): HTMLElement {
  const h = [...container.querySelectorAll('h2')].find((x) => x.textContent === heading)
  expect(h, `"${heading}" is a heading`).toBeTruthy()
  return h!.closest('section') as HTMLElement
}

describe('the sales board ported from the prototype, as Wairimu reads it', { timeout: 60000 }, () => {
  beforeEach(() => vi.clearAllMocks())

  it('with the switch off, none of the port is drawn', async () => {
    const { container } = renderIt(false)
    await screen.findByRole('heading', { name: 'Your team' }, { timeout: 30000 })
    expect(container.querySelector('.gw-proto')).toBeNull()
    /* What only the board with the switch off has: the port keeps each person's record on their own page. */
    expect(await screen.findByRole('heading', { name: 'Each person, in detail' })).toBeTruthy()
  })

  it('with it on, she reads board-as-lead.txt\'s parts in its order, in its words', async () => {
    const { container } = renderIt(true)
    await screen.findByRole('heading', { name: 'Your team' }, { timeout: 30000 })
    expect(screen.queryByRole('heading', { name: 'Each person, in detail' })).toBeNull()
    /* The day-by-day grid is now a list of deals, with the days in the open deal. */
    expect(screen.getByRole('list', { name: 'Deals' })).toBeTruthy()
    const text = container.textContent ?? ''
    /* The header, from the one clock, in the board's frame that every board shares (journey 3): the same word, "Check-in", as every
       other board and page says it (design guide, section 3: the same word for the same thing everywhere). */
    expect(text).toContain('Every Friday. Check-in 2 of 12. Runs until 28 January.')
    /* "Last updated on …" alone (journey 3): the sentence after it explains how the board works (design guide, rule 6; issue 40). */
    expect(text).not.toContain('The board only changes when something new comes in')
    /* "Who checked in" is not a part of its own any more: each person's last ten check-ins are under their name in Your team. */
    const order = ['40 new shops a week by 28 January', 'Do these first', 'Deals', 'Your team', 'What’s stuck',
      'How far the work has got', 'Over time', 'Reports', 'Still to sort out', 'What should you do next?']
    /* "Help nobody mentioned" with nothing found is not drawn (journey 3, rule 10: an empty section is one line and an action, or nothing). */
    expect(text).not.toContain('Help nobody mentioned')
    /* The same for "What keeps coming up" while nothing has come up three check-ins running (this fixture has no pattern). */
    expect(screen.queryByRole('heading', { name: 'What keeps coming up' })).toBeNull()
    expect(headings(container).filter((h) => order.includes(h))).toEqual(order)
    expect(text).toContain('Every check-in')
    /* Nothing linked to another check-in: the part is not drawn, and never says nothing is waiting while people wait on other teams under
       Blockers (release test, 21 November 2026, bug 30). It is drawn, after "Help nobody mentioned", when a link holds something (below). */
    expect(text).not.toContain('Waiting on other teams')
    expect(text).not.toContain('Nothing in this check-in is waiting on another team.')
    /* No word "ground" anywhere she reads (bug 41). */
    expect(text).not.toMatch(/\bground\b/i)
    /* One Ask, in the header (the approved journey, stage 11, F5): the board has no ask bar of its own (journey 3, 23 November). */
    expect(container.querySelector('.askdock')).toBeNull()
    expect(screen.getByRole('button', { name: 'Ask' })).toBeTruthy()
    expect(text).toContain('There are no chances of closing here yet. They need a quarter of this team’s own results.')
    /* Notes that explain the screen are gone, as on every board since 15 November (the-board-said-directly-as-grace-and-kevin-read-it). */
    expect(text).not.toContain('These are about the work. Open anyone to see what they said and what the proof shows.')
  })

  it('what a link to another check-in holds is drawn under Waiting on other teams, after Reports', async () => {
    ;(checkInLinksApi.get as any).mockResolvedValue({ waitingOnOtherTeams: [{ id: 'w1', team: 'Operations', what: 'the delivery slots for Kilimani', asked: '2026-11-20T09:00:00.000Z', open: null }] })
    const { container } = renderIt(true)
    await screen.findByText('Waiting on other teams', undefined, { timeout: 30000 })
    const text = container.textContent ?? ''
    expect(at(text, 'Reports')).toBeLessThan(at(text, 'Waiting on other teams'))
    expect(text).toContain('Operations: the delivery slots for Kilimani')
    ;(checkInLinksApi.get as any).mockResolvedValue({ waitingOnOtherTeams: [] })
  })

  /* Busara demo, B2.4: the only deal was lost, and the board said "No deals yet" with the reason in a closed fold. */
  it('a lost deal is on the board with its reason, and with no other deal it never says there are no deals yet', async () => {
    const lost = [{ name: 'Afya Demo Fund', ownerParticipantId: null, owner: 'Neema', on: '2026-11-14', reason: 'They chose a cheaper team', reasonFrom: null, lesson: null }]
    const served = { ...(board as any), workRecords: (board as any).workRecords.map((s: any) => (s.section === 'Deal grid' ? { ...s, rows: [], lost } : s)) }
    const { container } = renderIt(true, served)
    const heading = await screen.findByRole('heading', { name: 'Lost deals, and why' }, { timeout: 30000 })
    expect(heading.closest('details')).toBeNull()
    expect(container.textContent).toContain('They chose a cheaper team')
    expect(container.textContent).toContain('No deal is open now.')
    expect(container.textContent).not.toContain('No deals yet')
  })

  /* Busara demo, B3.4: "90 days left" was counted to the end of the check-in, and the target was due in 37. */
  it('the days left are to the target\'s own day where it has one', async () => {
    const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10)
    const served = { ...(board as any), objectives: (board as any).objectives.map((o: any) => ({ ...o, dueDay: day(37) })), phaseSpine: { ...(board as any).phaseSpine, endsAt: `${day(90)}T12:00:00Z` } }
    const { container } = renderIt(true, served)
    await screen.findByRole('heading', { name: 'Your team' }, { timeout: 30000 })
    expect(container.querySelector('.nl-left')?.textContent).toMatch(/^3[678] days left$/)
  })

  it('the deals can be read by where they stand, a deal only said to be won apart, and each one says why it is in its group', async () => {
    const { container } = renderIt(true)
    await screen.findByRole('heading', { name: 'Your team' }, { timeout: 30000 })
    const deals = section(container, 'Deals')
    const rows = () => within(within(deals).getByRole('list', { name: 'Deals' })).getAllByRole('listitem')
    const names = () => rows().map((r) => r.querySelector('b')?.textContent)
    /* The open deal first, then the ones somebody says are won. */
    expect(names()).toEqual(['Quickmart', 'Naivas', 'Kilele'])
    const stand = within(within(deals).getByRole('group', { name: 'Show deals' }))
    expect(stand.getAllByRole('button').map((x) => x.textContent)).toEqual(['All 3', 'In progress 1', 'Won, needs proof 2'])
    fireEvent.click(stand.getByRole('button', { name: 'Won, needs proof 2' }))
    expect(names()).toEqual(['Naivas', 'Kilele'])
    fireEvent.click(stand.getByRole('button', { name: 'All 3' }))
    /* Each deal opens with why it is in its group, its proof, and thirty weekdays, one dot each. */
    for (const name of ['Quickmart', 'Naivas', 'Kilele']) {
      fireEvent.click(within(rows().find((r) => r.textContent?.includes(name))!).getByRole('button'))
      const open = within(deals).getByRole('complementary')
      expect(open.textContent).toContain(name)
      expect(open.textContent).toContain('None yet. It’s Chidi’s word.')
      expect(within(open).getByRole('img', { name: /it was spoken about/ }).querySelectorAll('i')).toHaveLength(30)
      expect(within(open).getByText('Why it’s in this group').closest('details')?.querySelector('p')?.textContent).toMatch(/criteria/)
    }
  })

  /* The record's own words for these two are "Said to be won, not shown yet": words alone are not Won (release test, 22 November 2026). */
  it('a deal only said to be won is never given the stage Won, on its row or in its detail', async () => {
    const { container } = renderIt(true)
    await screen.findByRole('heading', { name: 'Deals' }, { timeout: 30000 })
    const deals = section(container, 'Deals')
    const naivas = within(within(deals).getByRole('list', { name: 'Deals' })).getAllByRole('listitem').find((r) => r.textContent?.includes('Naivas'))!
    expect(within(naivas).queryByRole('img', { name: 'Won, step 6 of 6' })).toBeNull()
    fireEvent.click(within(naivas).getByRole('button'))
    expect(within(deals).getByRole('complementary').textContent).not.toContain('Won, step 6 of 6')
  })

  it('the team names each person once with their check-ins under their name, never the lead, and each tag is about the work', async () => {
    const { container } = renderIt(true)
    await screen.findByRole('heading', { name: 'Your team' }, { timeout: 30000 })
    const rows = within(within(section(container, 'Your team')).getByRole('list', { name: 'Your team' })).getAllByRole('listitem')
    const team = rows.map((r) => within(r).getAllByRole('link')[0].textContent)
    expect([...team].sort()).toEqual(['Amani', 'Chidi', 'Juma', 'Neema', 'Zawadi'])
    /* "Who checked in" is folded into each person's own row: how many of the last check-ins they did. */
    expect(screen.queryByRole('heading', { name: 'Who checked in' })).toBeNull()
    for (const r of rows) expect(within(r).getByRole('img', { name: /^Checked in \d of the last 5$/ })).toBeTruthy()
    /* The day somebody was last in is said beside their name, and never as the tag about their work. */
    for (const r of rows) for (const t of r.querySelectorAll('.tag')) expect(t.textContent).not.toMatch(/Last in \d/)
  })

  /* Changed 22 November 2026: each row counted the team itself, taking the lead out, and read "2 of 3" where the check-ins page read
     "4 of 5" (release test, bug 42). Each row now reads the count the server serves for its session, as every other page does. */
  it('every report row reads the served count for its session, and two sessions on one day are told apart', async () => {
    const { container } = renderIt(true)
    await screen.findByRole('heading', { name: 'Your team' }, { timeout: 30000 })
    const reports = section(container, 'Reports').textContent ?? ''
    const served = (n: number) => (board as any).theCount.bySession[String(n)]
    for (const n of [3, 4]) expect(reports).toContain(`${served(n).answered.length} of ${served(n).onTheCheckIn.length} checked in.`)
    /* One way to every check-in, "Every check-in", the section's action (journey 3: "All N sessions" beside it went to the same place). */
    expect(reports).toContain('Every check-in')
    expect(reports).toMatch(/check-in 4/)
    expect(reports).toMatch(/check-in 3/)
    expect(reports).not.toContain('check-ins')
  })
})
