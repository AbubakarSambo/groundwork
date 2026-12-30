import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import PROJECT from '@/pages/preview/__fixtures__/release-5-project.json'
import { ThePicturedBoard } from './ThePicturedBoard'
import { PROJECT_ORDER } from '../release-5-orders'
import { todayApi } from '@/api/today'

/**
 * A PROJECT BOARD'S "WHAT NEEDS YOU" IS THE LEAD'S ALONE (R7-4, reviewer finding 5). The pictured board drew the reader's share of Today
 * for anybody who was not a read-only admin, and BoardPage never told it otherwise, so Kito, who checks in on the project, read his own
 * Today rows there ("Your check-in for the market study"), and an admin who does not run it read hers. Now the share is drawn only for
 * the reader who runs the check-in and is not reading it as a person who checks in (`runsIt`). Read as each of the three readers.
 */
vi.mock('@/api/today', () => ({ todayApi: { get: vi.fn() } }))

const row = (key: string, title: string, detail: string | null) => ({ key, kind: 'look', title, detail, action: { label: 'Open it', to: '/grounds/mastercard-test' }, groundId: 'mastercard-test', organizationId: 'o-1' })
const LEADS_TODAY = [row('board-decision-mastercard-test-0', 'Decide whether the field team can start in Kisumu before the inception report is accepted.', 'Amina asked on Monday.')]
const KITOS_TODAY = [row('turn-mastercard-test', 'Your check-in for the market study', null)]

const draw = (p: { runsIt?: boolean; readOnly?: boolean }) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>
      <ThePicturedBoard order={PROJECT_ORDER} b={PROJECT as any} groundId="mastercard-test" {...p}
        sessionRows={[]} renderActions={() => null} overTime={null} recommendations={[]} onAnswerRecommendation={() => undefined}
        recommendationBusy={false} onRecordTheDecision={() => undefined} navigate={() => undefined} />
    </MemoryRouter>
  </QueryClientProvider>,
)

beforeEach(() => vi.clearAllMocks())

describe('a project board, as each reader reads "What needs you"', () => {
  it('Wanjiku, who runs it, reads her share of Today', async () => {
    ;(todayApi.get as any).mockResolvedValue({ count: 1, line: null, comingUp: [], needs: LEADS_TODAY })
    draw({ runsIt: true })
    expect(await screen.findByText('Decide whether the field team can start in Kisumu before the inception report is accepted.')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'What needs you in this check-in' })).toBeTruthy()
  })

  it('Kito, who checks in on it, reads no list there, and Today is not read for it', async () => {
    ;(todayApi.get as any).mockResolvedValue({ count: 1, line: null, comingUp: [], needs: KITOS_TODAY })
    draw({ runsIt: false })
    await new Promise((r) => setTimeout(r, 50))
    expect(screen.queryByText('Your check-in for the market study')).toBeNull()
    expect(screen.queryByRole('heading', { name: 'What needs you in this check-in' })).toBeNull()
    expect(todayApi.get).not.toHaveBeenCalled()
  })

  it('an admin who does not run it reads no list there either', async () => {
    ;(todayApi.get as any).mockResolvedValue({ count: 1, line: null, comingUp: [], needs: LEADS_TODAY })
    draw({ readOnly: true })
    await new Promise((r) => setTimeout(r, 50))
    expect(screen.queryByText(/Decide whether the field team/)).toBeNull()
    expect(screen.queryByRole('heading', { name: 'What needs you in this check-in' })).toBeNull()
    expect(todayApi.get).not.toHaveBeenCalled()
  })
})
