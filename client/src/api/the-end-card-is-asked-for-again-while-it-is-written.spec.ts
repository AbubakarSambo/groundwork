import { describe, it, expect, vi } from 'vitest'

const get = vi.fn()
vi.mock('@/api/client', () => ({ apiClient: { get: (...a: unknown[]) => (get as any)(...a) } }))
vi.mock('./client', () => ({ apiClient: { get: (...a: unknown[]) => (get as any)(...a) } }))
import { conversationApi } from './conversation'

/* D-306A (20-day run, day 01, Halima): the server's wait ran out while her card was still being written, and the page said "I could not
   load what I wrote down". The page now asks again while the server says the card is still being written. */
describe('the end card is asked for again while it is being written', () => {
  it('waits through "still being written" and returns the card', async () => {
    const card = { inYourRecord: [{ says: 'We can start on Saturday 6 February.', how: 'You said this.', mark: 'said' }] }
    get.mockResolvedValueOnce({ data: { endCard: null, beingWritten: true } }).mockResolvedValueOnce({ data: { endCard: card } })
    expect(await conversationApi.endCard('ci1')).toEqual(card)
    expect(get).toHaveBeenCalledTimes(2)
  })
  it('is null when no card stands and none is coming', async () => {
    get.mockReset().mockResolvedValueOnce({ data: { endCard: null } })
    expect(await conversationApi.endCard('ci1')).toBeNull()
  })
  it('stops asking once the page that asked has gone (D-333W)', async () => {
    get.mockReset().mockResolvedValue({ data: { endCard: null, beingWritten: true } })
    let asks = 0
    expect(await conversationApi.endCard('ci1', () => ++asks <= 2)).toBeNull()
    expect(get).toHaveBeenCalledTimes(2)
  })
})
