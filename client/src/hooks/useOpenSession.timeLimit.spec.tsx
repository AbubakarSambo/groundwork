import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, render, renderHook, screen, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import type { ReactNode } from 'react'
import { apiClient } from '@/api/client'
import { useOpenSession, OPEN_TIME_LIMIT_MS, THE_FIRST_QUESTION_DID_NOT_ARRIVE } from './useOpenSession'
import { GettingYourFirstQuestion } from '@/components/gw/ui/GettingYourFirstQuestion'

/*
 * SCREENSHOT AUDIT, GROUP A: Kevin Mutua's "App release" tab sat on "Getting your first question."
 * for ever because the open call had no time limit. A lost answer now ends, after the limit, in the
 * same failure the page already shows for a 503, with a working "Try again".
 */
vi.mock('@/api/client', () => ({ apiClient: { post: vi.fn() } }))

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  )
}

describe('an open whose answer never comes', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    ;(apiClient.post as any).mockReset()
    ;(apiClient.post as any).mockImplementation(() => new Promise(() => {}))
  })
  afterEach(() => vi.useRealTimers())

  it('is still waiting just before the limit, and is a failed open with Try again once it passes', async () => {
    const { result } = renderHook(() => useOpenSession('g1'), { wrapper })
    act(() => { result.current.open({ id: 'c1', sessionNumber: 1 }) })
    expect(result.current.opening).toBe(true)

    await act(async () => { await vi.advanceTimersByTimeAsync(OPEN_TIME_LIMIT_MS - 1000) })
    expect(result.current.opening).toBe(true)
    expect(result.current.openFailed).toBe(false)

    await act(async () => { await vi.advanceTimersByTimeAsync(1000) })
    expect(result.current.opening).toBe(false)
    expect(result.current.openFailed).toBe(true)
    expect(result.current.openError).toBe(THE_FIRST_QUESTION_DID_NOT_ARRIVE)

    const onRetry = vi.fn()
    render(<GettingYourFirstQuestion title="App release" failed={result.current.openFailed} error={result.current.openError} onRetry={onRetry} />)
    expect(screen.getByText('App release')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('names the check-in while it waits, and says once it is taking longer than usual', async () => {
    render(<GettingYourFirstQuestion title="App release" failed={false} error={null} onRetry={() => {}} />)
    expect(screen.getByText('App release')).toBeTruthy()
    expect(screen.getByText('Getting your first question.')).toBeTruthy()
    expect(screen.queryByText(/taking longer than usual/)).toBeNull()
    await act(async () => { await vi.advanceTimersByTimeAsync(45_000) })
    expect(screen.getByText(/This is taking longer than usual\./)).toBeTruthy()
  })
})
