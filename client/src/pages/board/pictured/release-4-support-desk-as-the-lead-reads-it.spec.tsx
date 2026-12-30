import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ThePicturedBoard } from './ThePicturedBoard'
import { TheBoardFrame } from '../TheBoardFrame'
import { RELEASE_4_ORDERS } from '../release-4-orders'
import board from '../../preview/__fixtures__/release-4-support-desk.json'
import { aSpecsToday, todaysShareOfABoard } from '@/test/todays-share-of-a-board'
/* The board draws Today's share for its check-in (R7-4): what the server puts on Today for the board this spec serves. */
vi.mock('@/lib/the-leads-share-of-today', async () => (await import('@/test/todays-share-of-a-board')).theLeadsShareForASpec)

/**
 * RELEASE 4, THE SUPPORT DESK (support.jpg), AS ITS LEAD READS IT, from Kijani Helpdesk (test), written by hand. The sections in the
 * picture's order, each target with the picture's colour for where it stands, a ceiling read as "of ≤", and no line joined with a colon.
 */
function draw() {
  aSpecsToday.share = todaysShareOfABoard(board, 'kijani-support-desk')
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        {/* Drawn in the board's own frame, as the page draws it: the frame is what says each heading in everyday words. */}
        <TheBoardFrame title="The board" tabs={[{ key: 'board', label: 'Board' }]}><ThePicturedBoard runsIt order={RELEASE_4_ORDERS['support desk']} b={board as any} groundId="kijani-support-desk"
          sessionRows={[]} renderActions={() => null} overTime={null} recommendations={[]} onAnswerRecommendation={() => undefined}
          recommendationBusy={false} onRecordTheDecision={() => undefined} navigate={() => undefined} /></TheBoardFrame>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('Release 4: the support desk, as its lead reads it', () => {
  it('draws the sections in support.jpg’s order', () => {
    draw()
    const heads = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    /* The team today before every ticket, on the first screen, as on Grace's board (boards audit R4-1, 30 October). */
    const want = ['Targets', 'Do these first', 'Your team', 'Tickets', 'How many tickets, and why', 'By queue', 'Who checked in', 'What’s stuck', 'What keeps coming up']
    expect(heads.filter((h) => want.includes(h ?? ''))).toEqual(want)
  })

  it('says where each target stands in the picture’s colours, with a limit said as a sentence, never a symbol', () => {
    const { container } = draw()
    expect(screen.getByText('7 so far. The limit is 5.')).toBeTruthy()
    expect(container.querySelector('.tag.rec')?.textContent).toBe('Met')
    expect(container.querySelector('.tag.con')?.textContent).toBe('Too many')
    expect(container.querySelector('.tag.att')?.textContent).toBe('Nearly there')
  })

  it('shows the helpdesk’s counts as tiles and the causes people gave, and joins nothing with a colon', () => {
    const { container } = draw()
    expect(container.querySelectorAll('.pb-volume-tile').length).toBe(5)
    expect(screen.getByText('Billing bug after a plan change')).toBeTruthy()
    const needs = screen.getByRole('heading', { name: 'Do these first' }).closest('section')!
    expect(needs.textContent).not.toMatch(/Tom: /)
  })
})
