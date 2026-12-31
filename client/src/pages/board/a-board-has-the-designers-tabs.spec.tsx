import { describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Section } from '@/components/gw/ui'
import { TheBoardFrame } from './TheBoardFrame'
import { TheNeeds } from './pictured/ThePicturedSalesBoard'
import { WhatIsStuck } from './new/WhatIsStuck'

/*
 * Changed 27 December (the final release, bab8219c4): the designer's second row of tabs is back, as Hafsah asked. Recording 19, F1.3 had drawn
 * a board's parts one under the other, and this test pinned that (it was "a board has one row of tabs"). A board with four parts or more is
 * read a tab at a time, Needs you, Work, People, Stuck and More (the-parts-of-a-board.ts), and every part is on one of them, never nowhere.
 */
describe('a board, as whoever opens it reads it', () => {
  it('has the designer\'s tabs under the check-in\'s own, and every part of the board is on one of them', () => {
    render(
      <MemoryRouter>
        <TheBoardFrame title="National Assembly" tabs={[{ key: 'board', label: 'Board', to: '/grounds/g/board' }, { key: 'people', label: 'People and setup', to: '/grounds/g?tab=settings' }]}>
          <Section heading="What needs you"><p>Nothing needs you on the items right now.</p></Section>
          <Section heading="Every item"><p>There are no items yet.</p></Section>
          <Section heading="The team today"><p>Ngozi has not checked in yet.</p></Section>
          <Section heading="Blockers"><p>Nothing is stuck.</p></Section>
          <Section heading="Something else"><p>More is here.</p></Section>
        </TheBoardFrame>
      </MemoryRouter>,
    )
    const parts = screen.getByRole('group', { name: 'Parts of this board' })
    for (const name of ['Needs you', 'Work', 'People', 'Stuck', 'More']) expect(within(parts).getByText(name, { exact: false })).toBeTruthy()
    expect(screen.getByText('Nothing needs you on the items right now.').closest('[data-away]')).toBeNull()
    for (const said of ['There are no items yet.', 'Ngozi has not checked in yet.', 'Nothing is stuck.', 'More is here.']) expect(screen.getByText(said)).toBeTruthy()
  })

  it('puts on a tab the number of things its list has: nothing needs her is no number, and Stuck counts only what is stuck', () => {
    const b = { theMorning: { parts: [{ key: 'needsYou', heading: 'What needs you today', lines: [], none: 'Nothing needs you today.' }] }, stillOpen: [{ question: 'The questionnaire is under way.' }, { question: 'The tablets are on order.' }] }
    render(
      <MemoryRouter>
        <TheBoardFrame title="Savings study" tabs={[]}>
          <TheNeeds b={b} needs={[]} lead renderActions={() => null} />
          <Section heading="Every item"><p>There are no items yet.</p></Section>
          <Section heading="The team today"><p>Ngozi has not checked in yet.</p></Section>
          <Section heading="Blockers"><WhatIsStuck me={null} today="2027-01-05" rows={[{ id: 'a', name: 'Travel money' }, { id: 'b', name: 'The tablets' }]} /></Section>
        </TheBoardFrame>
      </MemoryRouter>,
    )
    const parts = screen.getByRole('group', { name: 'Parts of this board' })
    expect(screen.getByText('Nothing needs you today.')).toBeTruthy()
    expect(within(parts).getAllByRole('button').map((x) => x.textContent)).toEqual(['Needs you', 'Work', 'People', 'Stuck2'])
  })
})
