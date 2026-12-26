import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BoardPage } from './BoardPage'
import { boardApi } from '@/api/board'

/**
 * AN AGREEMENT'S BOARD IS NEVER THE GENERIC BOARD (day 01 retest 15, D-319A; Hafsah, 17 December 2026: "never give the generic board").
 * Kevin's "D1X Pest control offer" has no kind of work, because an agreement's board is drawn for what it is for, and it read "Choose the
 * kind of work" under the generic board. It is drawn as the agreement it is, for Kevin who runs it, for Halima the guest, and for an admin.
 */
let reader = { id: 'kevin', firstName: 'Kevin', role: 'MEMBER' }
vi.mock('@/stores/auth', () => ({ useAuthStore: (sel: any) => sel({ user: reader }) }))
vi.mock('@/api/board', () => ({ boardApi: { get: vi.fn() } }))
vi.mock('@/api/grounds', () => ({ groundsApi: { get: vi.fn().mockResolvedValue({ initiatorId: 'kevin', leadFirstName: 'Kevin' }) } }))
vi.mock('@/api/today', () => ({ todayApi: { get: vi.fn().mockResolvedValue({ count: 0, line: null, comingUp: [], needs: [] }) } }))
vi.mock('@/components/gw/HowThisHasMoved', () => ({ HowThisHasMoved: () => null }))
vi.mock('@/components/gw/ResolutionPanel', () => ({ ResolutionPanel: () => null }))
vi.mock('@/components/gw/WhatSuccessLooksLike', () => ({ WhatSuccessLooksLikeFor: () => null }))
vi.mock('@/components/gw/TheOtherBoardsYouAreIn', () => ({ TheOtherBoardsYouAreIn: () => null }))
vi.mock('@/components/gw/Suggestions', () => ({ SuggestionsForTheLead: () => null }))

const PEST_CONTROL = (runsIt: boolean) => ({
  groundId: 'pest', renders: true, mode: 'SHARED', family: 'AGREEMENT', title: 'D1X Pest control offer', sections: ['checkInGrid', 'divergence'],
  participants: [{ id: 'p-kevin', name: 'Kevin Mutua' }, { id: 'p-halima', name: 'Halima Yusuf' }],
  label: 'D1X Pest control offer', scenario: 'CONTRACT_REVIEW', groundStatus: 'ACTIVE', viewerRunsIt: runsIt, canEditFrame: runsIt,
  kindOfWork: null, kindsOffered: ['support desk'],
  checkInGrid: { rows: [], sessions: [] }, workRecords: [], objectives: [], lastChangedAt: '2027-01-11T08:28:30.000Z',
})

async function theBoardAs(who: { id: string; firstName: string; role: string }, runsIt: boolean) {
  reader = who
  ;(boardApi.get as any).mockResolvedValue(PEST_CONTROL(runsIt))
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/grounds/pest/board']}>
        <Routes><Route path="/grounds/:id/board" element={<BoardPage />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  await screen.findAllByText('D1X Pest control offer')
  return (document.body.textContent ?? '').replace(/\s+/g, ' ')
}

describe('D1X Pest control offer, an agreement with no kind of work', () => {
  beforeEach(() => { document.body.innerHTML = '' })
  for (const [as, who, runsIt] of [
    ['Kevin, who runs it', { id: 'kevin', firstName: 'Kevin', role: 'MEMBER' }, true],
    ['Halima, the guest', { id: 'halima', firstName: 'Halima', role: 'MEMBER' }, false],
    ['an admin', { id: 'baraka', firstName: 'Baraka', role: 'ADMIN' }, false],
  ] as const) {
    it(`as ${as}: never offers to choose a kind of work, and never says the check-in keeps no items`, async () => {
      const t = await theBoardAs(who, runsIt)
      expect(t).not.toMatch(/Choose the kind of work|keeps no items|kind of work/i)
    })
  }
})

/* D-319A, the rest: before any report, a fresh agreement shows its two sides, each saying it has not set out its terms yet. */
describe('D1X Pest control offer before anybody has answered', () => {
  beforeEach(() => { document.body.innerHTML = '' })
  const TWO_SIDES = { sides: [
    { name: 'Kodi Labs', yours: true, people: ['Kevin Mutua'], reading: [] },
    { name: 'Safi Cleaners', yours: false, people: ['Halima Yusuf'], reading: [] },
  ], differences: ['No difference between the two readings has been found so far.'] }
  for (const situations of [false, true]) {
    it(`as Kevin, ${situations ? 'with' : 'without'} the situations' own sections: the two sides, each named, each yet to set out its terms`, async () => {
      reader = { id: 'kevin', firstName: 'Kevin', role: 'MEMBER' }
      ;(boardApi.get as any).mockResolvedValue({ ...PEST_CONTROL(true), twoSides: TWO_SIDES, ...(situations ? { releaseEight: true, releaseEightSituations: true, situation: { scenario: 'CONTRACT_REVIEW', situation: 'Check an agreement before signing', group: 'Something is starting', sections: [], stillToCome: null } } : {}) })
      const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
      render(<QueryClientProvider client={qc}><MemoryRouter initialEntries={['/grounds/pest/board']}><Routes><Route path="/grounds/:id/board" element={<BoardPage />} /></Routes></MemoryRouter></QueryClientProvider>)
      await screen.findAllByText('D1X Pest control offer')
      const t = (document.body.textContent ?? '').replace(/\s+/g, ' ')
      expect(t).toContain('The two sides')
      expect(t).toContain('Halima Yusuf is on this side.')
      expect(t.match(/This side has not said how it reads the terms yet\./g)).toHaveLength(2)
    })
  }

  /* D-320A and D-01-R1-02 (retest 1): Halima has answered all four questions and her answers are still being read. Her side says she has
     answered, never that her side has not said how it reads the terms; Kevin's side, with nothing yet, still says that. */
  it('as Kevin, while Halima’s answers are read: her side says she has answered, and only his side says it has not said yet', async () => {
    reader = { id: 'kevin', firstName: 'Kevin', role: 'MEMBER' }
    const beingRead = 'Halima Yusuf has answered, and Groundwork is reading the answers now. They will show here when it has.'
    ;(boardApi.get as any).mockResolvedValue({ ...PEST_CONTROL(true), twoSides: { ...TWO_SIDES, sides: [{ ...TWO_SIDES.sides[0], beingRead: null }, { ...TWO_SIDES.sides[1], beingRead }] } })
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(<QueryClientProvider client={qc}><MemoryRouter initialEntries={['/grounds/pest/board']}><Routes><Route path="/grounds/:id/board" element={<BoardPage />} /></Routes></MemoryRouter></QueryClientProvider>)
    await screen.findAllByText('D1X Pest control offer')
    const t = (document.body.textContent ?? '').replace(/\s+/g, ' ')
    expect(t).toContain(beingRead)
    expect(t.match(/This side has not said how it reads the terms yet\./g)).toHaveLength(1)
  })
})


/* The same for the other boards drawn for what they are for: a new hire's and an evaluation's, as whoever runs it, a participant and an admin. */
describe('a new hire\'s and an evaluation\'s boards, with no kind of work', () => {
  beforeEach(() => { document.body.innerHTML = '' })
  for (const [scenario, family] of [['NEW_HIRE', 'ONBOARDING'], ['PIP', 'EVALUATION']] as const) {
    for (const [as, who, runsIt] of [
      ['the lead', { id: 'kevin', firstName: 'Kevin', role: 'MEMBER' }, true],
      ['the person in it', { id: 'halima', firstName: 'Halima', role: 'MEMBER' }, false],
      ['an admin', { id: 'baraka', firstName: 'Baraka', role: 'ADMIN' }, false],
    ] as const) {
      it(`${scenario}, as ${as}: never a kind of work to choose, never "keeps no items"`, async () => {
        reader = who
        ;(boardApi.get as any).mockResolvedValue({ ...PEST_CONTROL(runsIt), title: 'Imani Hassan, first ninety days', label: 'Imani Hassan, first ninety days', scenario, family })
        const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
        render(<QueryClientProvider client={qc}><MemoryRouter initialEntries={['/grounds/pest/board']}><Routes><Route path="/grounds/:id/board" element={<BoardPage />} /></Routes></MemoryRouter></QueryClientProvider>)
        await screen.findAllByText('Imani Hassan, first ninety days')
        expect((document.body.textContent ?? '')).not.toMatch(/Choose the kind of work|keeps no items|kind of work/i)
      })
    }
  }
})
