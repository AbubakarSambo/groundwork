import { describe, it, expect, vi } from 'vitest'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TheNewHireBoardAsPictured } from './TheNewHireBoardAsPictured'
import { aSpecsToday, todaysShareOfABoard } from '@/test/todays-share-of-a-board'
vi.mock('@/lib/the-leads-share-of-today', async () => (await import('@/test/todays-share-of-a-board')).theLeadsShareForASpec)
vi.mock('@/api/reports', () => ({ reportsApi: { sharing: vi.fn(async () => null), release: vi.fn(), hold: vi.fn() } }))

/**
 * R7-d: THE NEW-HIRE BOARD DRAWS "WHAT NEEDS YOU" AND "STILL OPEN" (known-issues ledger, round 7). With the design pass on, Amina's board
 * for Rukia's first ninety days drew neither. It now draws them from the same one list every other board reads: Today's share of this
 * check-in, then what is still open and does not need her.
 */
const B = {
  family: 'ONBOARDING',
  participants: [{ id: 'p-amina', name: 'Amina Wanjiru', partyType: 'INITIATOR' }, { id: 'p-rukia', name: 'Rukia Mwangi', partyType: 'PARTICIPANT' }],
  decisions: [{ question: 'Rukia Mwangi asked whether she can shadow the Westgate visits before running her own.', why: 'Only you can agree to it.', owner: 'You', source: 'decision' }],
  stillOpen: [{ question: 'Nobody has said yet who signs off the Westgate price list.', why: 'Rukia Mwangi can settle it with the shop.' }],
  howItIsGoing: { glance: { progress: { roundsDone: 1, roundsPlanned: 3 } } },
}
const text = () => (document.body.textContent ?? '').replace(/\s+/g, ' ')

describe('Amina reads her new hire’s board', () => {
  it('with what needs her, from Today’s one list, and what is still open', () => {
    aSpecsToday.share = todaysShareOfABoard(B, 'g-1')
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter>
          <TheNewHireBoardAsPictured b={B} groundId="g-1" onRecordTheDecision={() => undefined} renderActions={() => null} sessionRows={[]} />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    expect(text()).toContain('What needs you')
    for (const n of aSpecsToday.share) expect(text()).toContain(n.title)
    expect(aSpecsToday.share.length).toBeGreaterThan(0)
    expect(text()).toContain('Still open')
    expect(text()).toContain('Nobody has said yet who signs off the Westgate price list.')
  })
})
