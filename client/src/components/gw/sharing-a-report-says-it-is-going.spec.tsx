import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

/** SHARING CAN TAKE MINUTES (25 December 2026): the page says it is going, for the one who pressed and for one who comes back, and says so when it failed. */
vi.mock('@/api/reports', () => ({ reportsApi: { share: vi.fn() } }))
import { reportsApi } from '@/api/reports'
import { SharingNow, useHowTheSharingIsGoing } from './HowTheSharingIsGoing'

function Page({ pressed }: { pressed: boolean }) { return <SharingNow {...useHowTheSharingIsGoing({ groundId: 'g1', sessionNumber: 2, pressed })} /> }
const open = (state: string, says: string | null, pressed = false) => {
  (reportsApi.share as any).mockResolvedValue({ state, says })
  return render(<QueryClientProvider client={new QueryClient()}><Page pressed={pressed} /></QueryClientProvider>)
}
beforeEach(() => { vi.clearAllMocks() })

describe('sharing a report', () => {
  it('says it is going the moment it is pressed', () => {
    open('NOT_SHARED', null, true)
    expect(screen.getByRole('status').textContent).toBe('Sharing this report now. It is usually done in a few minutes. You can leave this page and it will still be shared.')
  })
  it('says the same to somebody who left and came back', async () => {
    open('SHARING', null)
    expect(await screen.findByText('Sharing this report now.')).toBeTruthy()
  })
  it('says it failed, in the server’s own words', async () => {
    open('FAILED', 'Nobody has it yet. Try again.')
    expect((await screen.findByRole('alert')).textContent).toBe('This report wasn’t shared. Nobody has it yet. Try again.')
  })
  it('says nothing when it is not being shared', async () => {
    const { container } = open('NOT_SHARED', null)
    await vi.waitFor(() => expect(reportsApi.share).toHaveBeenCalled())
    expect(container.textContent).toBe('')
  })
})
