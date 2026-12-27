import { describe, it, expect, vi } from 'vitest'
import { render, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'

/**
 * "THIS ADDS A SEAT: +$5 A MONTH" BEFORE AN INVITATION GOES (fix list item 6), as Wairimu, who leads a check-in at Baridi,
 * reads it on the invite form: said when the next person goes past the plan's seats, and nothing otherwise.
 */
const m = vi.hoisted(() => ({ next: { addsASeat: true, says: 'This adds a seat: +$5 a month' } as any }))
vi.mock('@/api/billing', async () => {
  const actual = await vi.importActual<typeof import('@/api/billing')>('@/api/billing')
  return { ...actual, billingApi: { ...actual.billingApi, nextSeat: vi.fn().mockImplementation(async () => m.next) } }
})

import { ThisAddsASeat } from './this-adds-a-seat'

function show() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={qc}><MemoryRouter><ThisAddsASeat /></MemoryRouter></QueryClientProvider>)
}

describe('the price of the next seat, before an invitation', () => {
  it('past the plan\'s seats, Wairimu reads "This adds a seat: +$5 a month"', async () => {
    m.next = { addsASeat: true, says: 'This adds a seat: +$5 a month' }
    show()
    await waitFor(() => expect(document.body.textContent).toBe('This adds a seat: +$5 a month'))
  })

  it('with a seat to spare, nothing is said', async () => {
    m.next = { addsASeat: false, says: null }
    show()
    await new Promise((r) => setTimeout(r, 20))
    expect(document.body.textContent).toBe('')
  })
})

/* THE COST LINE (Hafsah, 21 November 2026): the server's one line, whatever it says, at every place somebody is added. */
describe('the cost line, as the server says it', () => {
  it('within the seats', async () => {
    m.next = { addsASeat: false, says: null, line: 'This is your 16th of 20 seats, so your bill doesn’t change.', needsAYes: false }
    show()
    await waitFor(() => expect(document.body.textContent).toBe('This is your 16th of 20 seats, so your bill doesn’t change.'))
  })
  /* WhatsApp is part of every plan's price (Hafsah, 10 December 2026), so the seat line is the only cost said. */
  it('a new seat, and nothing extra for WhatsApp', async () => {
    m.next = { addsASeat: true, says: 'This adds a seat: +$10 a month', line: 'This needs a new seat. It adds $10 a month from today.', needsAYes: true }
    show()
    await waitFor(() => expect(document.body.textContent).toBe('This needs a new seat. It adds $10 a month from today.'))
  })
  it('during the free trial, no price at all', async () => {
    m.next = { addsASeat: false, says: null, line: 'Nothing is charged during your free trial.', needsAYes: false }
    show()
    await waitFor(() => expect(document.body.textContent).toBe('Nothing is charged during your free trial.'))
    expect(document.body.textContent).not.toMatch(/\$/)
  })
})
