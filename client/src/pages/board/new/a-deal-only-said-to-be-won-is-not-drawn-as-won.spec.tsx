import { it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TheWorkList } from './TheWorkList'

/** A deal somebody says is won, with nothing to show it, says who said so, and its last step is not filled (25 December 2026). */
it('Roysambu Gym, which Kevin says is won, reads as his word', () => {
  const section = { stages: ['Quoted', 'Agreed', 'Won'], rows: [{ id: 'r1', name: 'Roysambu Gym', owner: 'Kevin Omondi', stage: 'Won', group: 'said-won', fields: {} }] }
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><TheWorkList section={section} today="2026-12-25" me={null} groundId="g1" one="deal" many="deals" /></MemoryRouter></QueryClientProvider>)
  const steps = screen.getByRole('img', { name: 'Kevin says it’s won. No proof yet.' })
  expect(steps.querySelectorAll('i')).toHaveLength(3)
  expect(steps.lastElementChild?.className).not.toMatch(/on|done|now/)
})
