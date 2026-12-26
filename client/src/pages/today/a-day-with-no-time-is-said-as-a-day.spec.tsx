import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { whenItComes } from './when-it-comes'
import { ComingUp } from '@/components/gw/ui'

/* Screenshot audit, 17 December: four check-ins ending on 15 January each read "Tomorrow, 3am", because a date with no time is stored as midnight UTC. */
describe('a day with no time on Coming up', () => {
  const now = new Date(2027, 0, 14, 10)
  it('is said as the day alone', () => {
    expect(whenItComes('2027-01-15T00:00:00.000Z', now, true)).toBe('Tomorrow')
    expect(whenItComes('2027-01-14T00:00:00.000Z', now, true)).toBe('Today')
  })
  it('says a shared day once, above the rows on it', () => {
    render(<MemoryRouter><ComingUp items={[
      { when: 'Tomorrow', what: 'The “D1X” check-in ends.', to: '/a' },
      { when: 'Tomorrow', what: 'The “D1Y” check-in ends.', to: '/b' },
    ]} /></MemoryRouter>)
    expect(screen.getAllByText('Tomorrow')).toHaveLength(1)
    expect(screen.getByText('The “D1Y” check-in ends.')).toBeTruthy()
  })
})
