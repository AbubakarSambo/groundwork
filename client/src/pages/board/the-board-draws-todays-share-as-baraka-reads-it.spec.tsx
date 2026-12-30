import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BoardPage } from './BoardPage'
import { WhatNeedsYou } from './pictured/ThePicturedSalesBoard'
import { todayApi } from '@/api/today'
import { boardApi } from '@/api/board'
import { aSentenceAsARow } from '@/lib/a-sentence-as-a-row'

/**
 * WHAT NEEDS BARAKA IS ONE LIST (Msingi round 7, R7-4). His Today listed 14 things, his stock board 12 and not the same 12, his spend
 * board none, and Team boards 7: each page built its own list. Now every board draws Today's share for its own check-in, whole, in
 * Today's order and words, with the board's own buttons where a row came from the board's rows. The board's own rows (decisions,
 * lead actions, the target nobody owns) are not drawn a second time beside them. Read as Baraka reads each page: the stock board as
 * pictured, the same board on Team boards, and the spend board. A person who checks in is given none of it.
 */
let user = { id: 'u-baraka', firstName: 'Baraka', role: 'ADMIN' }
vi.mock('@/stores/auth', () => ({ useAuthStore: (sel: any) => sel({ user }) }))
vi.mock('@/api/board', () => ({ boardApi: { get: vi.fn() } }))
vi.mock('@/api/grounds', () => ({ groundsApi: { get: vi.fn().mockResolvedValue({ initiatorId: 'u-baraka', leadFirstName: 'Baraka', organizationId: 'o-msingi' }) } }))
vi.mock('@/api/today', () => ({ todayApi: { get: vi.fn() } }))
vi.mock('@/api/reports', () => ({ reportsApi: { sharing: vi.fn(async () => null), release: vi.fn(), hold: vi.fn() } }))
vi.mock('@/components/gw/HowThisHasMoved', () => ({ HowThisHasMoved: () => null }))
vi.mock('@/components/gw/ResolutionPanel', () => ({ ResolutionPanel: () => null }))
vi.mock('@/components/gw/WhatSuccessLooksLike', () => ({ WhatSuccessLooksLikeFor: () => null }))
vi.mock('@/components/gw/TheOtherBoardsYouAreIn', () => ({ TheOtherBoardsYouAreIn: () => null }))
vi.mock('@/components/gw/Suggestions', () => ({ SuggestionsForTheLead: () => null }))

const need = (key: string, groundId: string, title: string, detail: string | null, extra: object = {}) => ({
  key, kind: 'look', title, detail, action: { label: 'Open it', to: `/grounds/${groundId}` }, groundId, organizationId: 'o-msingi', ...extra,
})
const NAME_WHO = { label: 'Name who provides it', says: '', goesTo: 'context', choices: [] }
/* Baraka's Today as the server serves it (round-7 evidence, web/boards/today-web-1280.txt), cut to its two check-ins' shares. */
const TODAY = [
  need('outstanding-needs-you-0', 'g-spend', "The Week 2 depot spend sheet filed on November budget gives this week's total as KES 300,600, while its lines add up to KES 339,350, a difference of KES 38,750.", 'Today, Friday 13 November, is the latest useful day to act. It would cost KES 38,750. Fatuma is the one to act on it.', { aRisk: true }),
  need('outstanding-needs-you-1', 'g-stock', 'Cold room is reported to be running at 9 to 11 degrees with an old compressor and about 2.3m of dairy inside.', 'Today, Friday 13 November, is the latest useful day to act. It is yours to act on.', { aRisk: true }),
  need('board-decision-g-stock-0', 'g-stock', 'Tobi Adeyemi is waiting on the port for release of the Mombasa depot scanners from a standards check.', 'They cannot move until it comes.', { kind: 'decide' }),
  need('board-decision-g-stock-1', 'g-stock', 'Nobody holds an individual target or share of the 4 depots moving onto Ledgerline yet.', 'You need to assign each of the 4 depots to Kito Dube, Lerato Nkosi, Tobi Adeyemi, or Imani Hassan.', { kind: 'decide' }),
  need('board-action-g-stock-nobody-named-w-lerato', 'g-stock', 'You need to find out who can provide scanners for Mombasa depot that Lerato Nkosi is waiting for, because nobody has been named yet.', 'It was first said on 11 November. Nobody has said what has been tried. No time has been given for it.', { boardAction: NAME_WHO }),
  need('board-targets-nobody-owns-g-stock', 'g-stock', "One target has nobody's name on it (the target of 4), so everybody on this check-in can see it. Set whose it is to keep each person's number to them.", null),
  need('board-decision-g-spend-0', 'g-spend', 'Fatuma Bello has not said whether anything in the Week 1 depot spend of KES 286,950 is unusual.', 'Fatuma Bello should confirm whether any Week 1 depot expense is unusual.', { kind: 'decide' }),
  need('outstanding-needs-you-3', 'g-stock', 'Kisumu is reported to have gone live on 9 November 2026, yet the Kisumu report is still waiting for the stock count file.', 'The latest useful day to act is Monday 16 November. Lerato is the one to act on it.', { aRisk: true }),
]
/* Each as Today draws it, a long one as a title and a line under it (recording 21, F2.3). */
const rowsOf = (g: string) => TODAY.filter((n) => n.groundId === g).map((n) => aSentenceAsARow(n.title, n.detail))
const shareOf = (g: string) => rowsOf(g).map((n) => n.title)

/* The stock board as served to Baraka: its own rows hold the same things in the board's words, and a small thing under still open. */
const STOCK_BOARD = {
  groundId: 'g-stock', renders: true, mode: 'SHARED', family: 'DELIVERY', title: 'Depot move to Ledgerline', scenario: 'NEW_PROJECT',
  coverageVariant: 'text', lastChangedAt: '2026-11-12T00:31:00.000Z', sections: ['dependencies', 'decisions'],
  myParticipantId: 'p-baraka', canEditFrame: true, readOnlyNote: null,
  participants: [
    { id: 'p-baraka', name: 'Baraka Mutua', role: null, managingOnly: true, signedOffAt: null },
    { id: 'p-kito', name: 'Kito Dube', role: null, managingOnly: false, signedOffAt: null },
  ],
  dependencies: [],
  decisions: [
    { question: 'Tobi Adeyemi is waiting on the port for release of the Mombasa depot scanners from a standards check.', why: 'They cannot move until it comes.', owner: 'the port', source: 'blocker' },
    { question: 'Nobody holds an individual target or share of the 4 depots moving onto Ledgerline yet.', why: 'You need to assign each of the 4 depots to Kito Dube, Lerato Nkosi, Tobi Adeyemi, or Imani Hassan.', owner: 'You', source: 'still open' },
  ],
  leadActions: [{ id: 'nobody-named-w-lerato', says: 'You need to find out who can provide scanners for Mombasa depot that Lerato Nkosi is waiting for, because nobody has been named yet.', because: 'It was first said on 11 November.', action: NAME_WHO }],
  targetsNobodyOwns: "One target has nobody's name on it (the target of 4), so everybody on this check-in can see it. Set whose it is to keep each person's number to them.",
  stillOpen: [{ question: 'Kito Dube noted in the earlier check-in that the Nakuru receiving screen was slow in the morning rush.', why: 'Kito Dube needs to confirm next check-in whether the Nakuru receiving screen still slows down during the morning rush.' }],
  theMorning: { parts: [{ key: 'needsYou', lines: ['Tobi has been waiting on the port since Wednesday for release of the Mombasa depot scanners from a standards check.'], about: [{ ref: null }] }] },
}

/*
 * Each wait is for what the reader sees, however long the page takes under load, never for the default one second: findBy* gives up
 * after a second, and the board's three reads (the board, Today and the person) took longer than that on a busy machine.
 */
const UNTIL_IT_SHOWS = { timeout: 15_000 }
vi.setConfig({ testTimeout: 20_000 })
const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } })
function theCheckInsBoard(path = '/grounds/g-stock/board', node = <BoardPage />) {
  return render(
    <QueryClientProvider client={client()}>
      <MemoryRouter initialEntries={[path]}>
        <Routes><Route path="/grounds/:id/board" element={node} /><Route path="/boards" element={node} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}
const theList = async () => {
  const heading = await screen.findByRole('heading', { name: 'What needs you in this check-in' }, UNTIL_IT_SHOWS)
  const section = (heading.closest('section') ?? heading.parentElement!.parentElement!) as HTMLElement
  return Object.assign(within(section), { text: () => section.textContent ?? '' })
}

beforeEach(() => {
  vi.clearAllMocks()
  user = { id: 'u-baraka', firstName: 'Baraka', role: 'ADMIN' }
  ;(todayApi.get as any).mockResolvedValue({ count: TODAY.length, line: null, comingUp: [], needs: TODAY })
  ;(boardApi.get as any).mockResolvedValue(STOCK_BOARD)
})

describe('the stock board, on Team boards, draws Today’s share for it, item for item', () => {
  it('as Team boards draws it: the six stock items, in Today’s order, and nothing the board built itself', async () => {
    theCheckInsBoard('/boards', <BoardPage groundId="g-stock" />)
    const list = await theList()
    await list.findByText(shareOf('g-stock')[0], {}, UNTIL_IT_SHOWS)
    const text = list.text()
    const at = shareOf('g-stock').map((t) => text.indexOf(t))
    expect(at.every((i) => i >= 0)).toBe(true)
    /* The rest of a long one is under its title, so nothing of it is lost. */
    for (const n of rowsOf('g-stock')) if (n.detail) expect(text).toContain(n.detail)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
    expect(screen.queryByText(/Tobi has been waiting on the port since Wednesday/)).toBeNull()
    expect(text).not.toMatch(/receiving screen|KES 38,750|Week 1 depot spend/)
    expect(list.getByRole('link', { name: 'Name who provides it' })).toBeTruthy()
  })
})

describe('the pictured board draws the same share', () => {
  const renderPictured = (b: any, groundId: string, readOnly = false) => render(
    <QueryClientProvider client={client()}><MemoryRouter>
      <WhatNeedsYou b={b} groundId={groundId} deals={null} sessionRows={[]} readOnly={readOnly} renderActions={(a: any) => <button>{a?.label}</button>} />
    </MemoryRouter></QueryClientProvider>,
  )

  it('the stock board lists exactly Today’s six stock items, and the small thing only under Still open', async () => {
    renderPictured(STOCK_BOARD, 'g-stock')
    const list = await theList()
    await list.findByText(shareOf('g-stock')[0], {}, UNTIL_IT_SHOWS)
    const rows = shareOf('g-stock').map((t) => list.getByText(t))
    expect(rows.length).toBe(6)
    expect(list.queryByText(/receiving screen/)).toBeNull()
    expect(screen.getByRole('heading', { name: 'Still open' })).toBeTruthy()
    expect(screen.getByText('Kito Dube noted in the earlier check-in that the Nakuru receiving screen was slow in the morning rush.')).toBeTruthy()
    expect(screen.queryByText(/Tobi has been waiting on the port since Wednesday/)).toBeNull()
    expect(screen.getAllByText("One target has nobody's name on it (the target of 4), so everybody on this check-in can see it.").length).toBe(1)
    expect(screen.getAllByText("Set whose it is to keep each person's number to them.").length).toBe(1)
  })

  it('the spend board, which listed nothing, lists the forklift first and Fatuma’s week 1 item', async () => {
    renderPictured({ decisions: [], leadActions: [] }, 'g-spend')
    const list = await theList()
    await list.findByText(shareOf('g-spend')[0], {}, UNTIL_IT_SHOWS)
    const text = document.body.textContent ?? ''
    expect(shareOf('g-spend').length).toBe(2)
    expect(text.indexOf('a difference of KES 38,750')).toBeLessThan(text.indexOf('Week 1 depot spend'))
    expect(text).toContain('Fatuma is the one to act on it.')
  })

  it('a person who checks in reads no list, even where Today served one', async () => {
    renderPictured(STOCK_BOARD, 'g-stock', true)
    await new Promise((r) => setTimeout(r, 0))
    expect(screen.queryByRole('heading', { name: 'What needs you in this check-in' })).toBeNull()
    expect(todayApi.get).not.toHaveBeenCalled()
  })
})

describe('a person who checks in, on the check-in’s board', () => {
  it('reads no "What needs you in this check-in" and Today is not read for it', async () => {
    user = { id: 'u-kito', firstName: 'Kito', role: 'MEMBER' }
    ;(boardApi.get as any).mockResolvedValue({ ...STOCK_BOARD, myParticipantId: 'p-kito', canEditFrame: false, decisions: [], leadActions: [], targetsNobodyOwns: null })
    theCheckInsBoard()
    expect(await screen.findByText('Depot move to Ledgerline', {}, UNTIL_IT_SHOWS)).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'What needs you in this check-in' })).toBeNull()
    expect(todayApi.get).not.toHaveBeenCalled()
  })
})
