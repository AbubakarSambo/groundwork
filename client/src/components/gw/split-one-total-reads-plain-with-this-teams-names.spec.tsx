import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { SplitOneTotalAcrossPeople } from './split-one-total-across-people'

vi.mock('@/api/board', () => ({ boardApi: { proposeObjectives: vi.fn() } }))

/* As Achieng reads it (20-day run day 02, D-193): plain words, and the example names her own team, never a target's headline. */
describe('Split one total across people, as the lead reads it', () => {
  it('says what to paste in plain words, with this team\'s names', () => {
    render(<QueryClientProvider client={new QueryClient()}><SplitOneTotalAcrossPeople groundId="g1" names={['Thabo Ndlovu', 'Musa Kiprono', 'Hamid Qureshi']} /></QueryClientProvider>)
    fireEvent.click(screen.getByText('Split one total across people'))
    expect(screen.getByText('Paste a list you already keep, from a spreadsheet or any system. Put the headings in the first row, then one row for each person, with their name first, then the number each person reached in the last period, then how long they have been doing the job. Nothing is saved here.')).toBeTruthy()
    expect((screen.getByRole('textbox', { name: 'Your list' }) as HTMLTextAreaElement).placeholder).toBe('Name, Last period, Time in the job\nThabo, 31, 4 years\nMusa, 14, 11 months')
  })
})
