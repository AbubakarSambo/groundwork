import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StockPage } from './StockPage'
import { useAuthStore } from '@/stores/auth'
import type { StockBoard } from '@/api/suites'

/**
 * THE STOCK LIST (#/suite/stock), AS COMFORT, ITS KEEPER, SEES IT (the 19 December demo run, issue 12). Who is served what is tested on the
 * server (api/src/modules/suites/the-stock-list-as-each-reader-reads-it.case.spec.ts). Here: only what she chose each item records is shown,
 * her own detail included; a count goes only when it changed; and she chooses what each item records.
 */
vi.mock('@/api/suites', () => ({ stockApi: { get: vi.fn(), add: vi.fn(), change: vi.fn(), chooseRecords: vi.fn() } }))
import { stockApi } from '@/api/suites'

const CHOICES = [
  { id: 'count', label: 'How many there are' }, { id: 'unit', label: 'What they are counted in' },
  { id: 'place', label: 'Where they are kept' }, { id: 'lowAt', label: 'When it is running low' },
]
const BOARD: StockBoard = {
  items: [
    { id: 's-1', name: 'A4 printer paper', count: 13, unit: 'boxes', place: 'Store room', lowAt: null, low: false, details: { Supplier: 'Kano Stationers' } },
    { id: 's-2', name: 'Toner cartridges', count: 2, unit: null, place: 'Store room', lowAt: 2, low: true, details: {} },
  ],
  records: [{ id: 'count', label: 'How many there are', own: false }, { id: 'place', label: 'Where they are kept', own: false }, { id: 'Supplier', label: 'Supplier', own: true }],
  choices: CHOICES,
  moves: [{ id: 'm-1', said: 'Comfort Adaji took 2 boxes of A4 printer paper out to the front desk on Friday 18 December.', at: '2026-12-18T10:00:00Z' }],
}
const COMFORT = { id: 'u-c', firstName: 'Comfort', role: 'MEMBER', organizationName: 'Halden (demo)' }

function open(served: StockBoard | Error) {
  if (served instanceof Error) (stockApi.get as any).mockRejectedValue(served)
  else (stockApi.get as any).mockResolvedValue(served)
  useAuthStore.setState({ user: COMFORT, token: 't', isAuthenticated: true } as any)
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/suite/stock']}><StockPage /></MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => { vi.clearAllMocks() })

describe('Comfort, who keeps the stock list', () => {
  it('reads only what each item records, her supplier included, what is running low, and who moved what', async () => {
    open(BOARD)
    /* What is running low comes first, and each item says how many there are and where it is kept. */
    const list = await screen.findByLabelText('The stock list')
    const text = list.textContent ?? ''
    expect(text.indexOf('Toner cartridges')).toBeLessThan(text.indexOf('A4 printer paper'))
    expect(text).toContain('Running low. Store room')
    expect(text).toContain('Store room. Kano Stationers')
    /* A record she did not choose has no field. */
    expect(screen.getByLabelText('How many, A4 printer paper')).toHaveValue(13)
    expect(screen.queryByLabelText('Counted in, A4 printer paper')).toBeNull()
    expect(within(screen.getByRole('region', { name: 'What came in and went out' })).getByText(/took 2 boxes of A4 printer paper out/)).toBeInTheDocument()
    expect(screen.queryByText(/Who has it|laptop/i)).toBeNull()
  })

  /* Recording 18, F3: "Add it" was a grey pill beside pale blue "Add it to the list" and "Save what each item records". One button style. Its
     columns jumping sideways went with the table: each item is a row that opens. */
  it('draws every button that adds or saves in one style', async () => {
    open(BOARD)
    await screen.findByLabelText('The stock list')
    const kinds = ['Add it', 'Add it to the list', 'Save what each item records'].map((name) => screen.getByRole('button', { name }).className)
    expect(new Set(kinds).size).toBe(1)
  })

  /* Recording 15, F3.1 and F3.4: how to keep the list is said on the page, not folded into a "?", and Comfort, who has no Suites in her menu,
     goes back to Today. */
  it('says on the page how to tell what comes in and goes out, and takes her back where she can go', async () => {
    open(BOARD)
    await screen.findByLabelText('The stock list')
    expect(screen.getByText(/what comes in and goes out, on WhatsApp, by email or in the app\.$/)).toBeVisible()
    expect(document.querySelector('details.nl-i-title')).toBeNull()
    expect(screen.queryByRole('link', { name: 'Suites' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Today' }).getAttribute('href')).toBe('/today')
  })

  it('changes the supplier; the count is not sent, since it did not change', async () => {
    (stockApi.change as any).mockResolvedValue(BOARD)
    open(BOARD)
    fireEvent.change(await screen.findByLabelText('Supplier, Toner cartridges'), { target: { value: 'Abuja Office Supplies' } })
    fireEvent.submit(screen.getByLabelText('Supplier, Toner cartridges').closest('form')!)
    await waitFor(() => expect(stockApi.change).toHaveBeenCalledWith('s-2', { place: 'Store room', details: { Supplier: 'Abuja Office Supplies' } }))
  })

  it('chooses what each item records, adding one of her own', async () => {
    (stockApi.chooseRecords as any).mockResolvedValue(BOARD)
    open(BOARD)
    const form = within(await screen.findByRole('region', { name: 'What each item records' }))
    fireEvent.click(form.getByLabelText('When it is running low'))
    fireEvent.change(form.getByLabelText('Add your own, such as the supplier'), { target: { value: 'Colour' } })
    fireEvent.click(form.getByRole('button', { name: 'Add it to the list' }))
    fireEvent.click(form.getByRole('button', { name: 'Save what each item records' }))
    await waitFor(() => expect(stockApi.chooseRecords).toHaveBeenCalledWith(['count', 'place', 'Supplier', 'lowAt', 'Colour']))
  })

  it('while the suite is off, the server says so', async () => {
    open(Object.assign(new Error('404'), { response: { status: 404, data: { message: 'The stock list is not switched on.' } } }))
    expect(await screen.findByRole('alert')).toHaveTextContent('The stock list is not switched on.')
  })
})

/* Hafsah, 26 December 2026: Fatima leads the office's check-ins and is not an admin; she reads the list and its history, and changes nothing. */
describe('Fatima, who leads a check-in here', () => {
  it('reads the list and what came in and went out, with no way to change it', async () => {
    open({ ...BOARD, mayChange: false })
    /* Changed when the designer's rows replaced the table: she reads each item, what it records and what is running low, and opens nothing. */
    const text = (await screen.findByLabelText('The stock list')).textContent ?? ''
    expect(text).toContain('Running low. Store room')
    expect(text).toContain('Store room. Kano Stationers')
    expect(screen.queryByLabelText('Supplier, Toner cartridges')).toBeNull()
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(within(screen.getByRole('region', { name: 'What came in and went out' })).getByText(/took 2 boxes of A4 printer paper out/)).toBeInTheDocument()
    expect(screen.getByText('You can read the stock list and what came in and went out. Only the person who keeps it, or an admin, can change it.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Change|Add it|Save/ })).toBeNull()
  })
})
