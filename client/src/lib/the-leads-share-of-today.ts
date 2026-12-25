import { useQuery } from '@tanstack/react-query'
import { todayApi, type Need } from '@/api/today'

/**
 * WHAT NEEDS THE LEAD IN ONE CHECK-IN IS TODAY'S SHARE OF IT (Msingi round 7, R7-4).
 *
 * Baraka's Today listed 14 things (12 for the stock check-in, 2 for spend). The stock board's "What needs you" listed 12, not the
 * same 12; the spend board listed none; Team boards listed 7. Each built its own list from the board's rows by its own rules. The
 * server's Today is the one list (what-needs-you-said-once.ts on the server), so a check-in's board, the same board on Team boards
 * and Today read it, and the board reads the items for its own check-in, in Today's order and words. Nothing is built here.
 *
 * Only for whoever runs the check-in: the server gives a participant none of the lead's items, and a board read by anybody else
 * draws no list. The query is Today's own, so the page and the board are one read.
 */
export function theShareOf(needs: readonly Need[] | undefined, groundId: string | undefined): Need[] {
  return (needs ?? []).filter((n) => !!groundId && n.groundId === groundId)
}

export function useTheLeadsShareOfToday(groundId: string | undefined, readerRunsIt: boolean): Need[] {
  const { data } = useQuery({ queryKey: ['today'], queryFn: todayApi.get, staleTime: 30_000, enabled: readerRunsIt && !!groundId, retry: false })
  return readerRunsIt ? theShareOf(data?.needs, groundId) : []
}
