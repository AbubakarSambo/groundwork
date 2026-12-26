import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Section } from '@/components/gw/ui'
import { TheBoardFrame } from './TheBoardFrame'

/*
 * Recording 19, F1.3: the check-in page drew two rows of tabs, Board, My work, Files and People, then Needs you, Work, People and More, with
 * People twice. The check-in's own tabs are the one row (checkInHeaderTabs); the board's parts are drawn one under the other, as in
 * board-as-lead.txt, every one of them in view.
 */
describe('a board, as whoever opens it reads it', () => {
  it('has one row of tabs, and every part of the board is in view', () => {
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
    expect(screen.queryByRole('group', { name: 'Parts of this board' })).toBeNull()
    for (const said of ['Nothing needs you on the items right now.', 'There are no items yet.', 'Ngozi has not checked in yet.', 'Nothing is stuck.', 'More is here.']) {
      expect(screen.getByText(said).closest('[data-away]')).toBeNull()
    }
  })
})
