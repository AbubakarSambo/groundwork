import { it, expect } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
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

it('a deal still open reads what it is for, its country, its amount, its stage and its next step with the day', () => {
  const row = { id: 'r2', name: 'Savanna Trust', owner: 'Amina Diallo', stage: 'Quoted', group: 'possible', value: 'around $180,000', nextStep: 'Amina sends the new price, by Friday 15 October', fields: { Need: 'a savings groups study', Country: 'Uganda', Value: 'around $180,000' } }
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><TheWorkList section={{ stages: ['Quoted', 'Agreed', 'Won'], rows: [row] }} today="2026-10-14" me={null} groundId="g1" one="deal" many="deals" /></MemoryRouter></QueryClientProvider>)
  const reads = screen.getByRole('listitem').textContent
  for (const said of ['A savings groups study, Uganda', 'around $180,000', 'Quoted', 'Amina sends the new price, by Friday 15 October']) expect(reads).toContain(said)
})

it('a deal with a buying date reads the day once and never lists it to find out; with only a month, what is left to find out is the day', () => {
  const crit = (met: boolean, value: string | null) => [{ criterion: 'buying date', label: 'Buying date', met, says: null, value }]
  const rows = [
    { id: 'r3', name: 'Kilimo Fund', owner: 'Peter Danjuma', stage: 'Quoted', group: 'possible', buyingDate: '2027-01-29', fields: {}, criteria: crit(true, null) },
    { id: 'r4', name: 'Sunrise', owner: 'Peter Danjuma', stage: 'Quoted', group: 'possible', buyingDate: null, fields: { 'Could sign': 'February' }, criteria: crit(false, 'February') },
  ]
  const { container } = render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><TheWorkList section={{ stages: ['Quoted', 'Won'], rows }} today="2027-01-05" me={null} groundId="g1" one="deal" many="deals" /></MemoryRouter></QueryClientProvider>)
  const panel = () => [...container.querySelectorAll('.nl-crm-side dl > div')].map((d) => d.textContent)
  expect(panel()).toContain('Buying date29 Jan')
  expect(panel().join()).not.toContain('Still to find out')
  fireEvent.click(screen.getByRole('button', { name: /Sunrise/ }))
  expect(panel()).toContain('Could signFebruary')
  expect(panel()).toContain('Still to find outThe day it will be signed')
})
