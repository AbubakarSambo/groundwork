import { useQueryClient } from '@tanstack/react-query'
import type { Need } from '@/api/today'
import { isASalesKind } from '@/lib/a-sales-kind'

/**
 * TODAY'S SHARE OF A BOARD, FOR A SPEC (Msingi round 7, R7-4; reviewer finding 6).
 *
 * The board no longer builds "What needs you in this check-in" from its own rows: it draws the server's Today for its check-in
 * (lib/the-leads-share-of-today). A spec that serves a board fixture therefore serves Today too, and builds it with the server's own
 * code, never a copy: the board's rows as Today's rows (api grounds/what-a-board-puts-on-today.ts) and Today's one list, each thing
 * said once with the buttons of a repeat carried onto the row kept (api grounds/what-needs-you-said-once.ts). Both are pure, and are
 * loaded by path so the screens' typecheck does not walk into the server. A spec that needs the lead's daily summary on Today (the
 * risk store's risks, the waits) passes it as the server's summary (`outstanding`), and it is put together with the board's rows as
 * Today does. It is a fixture builder for specs, and nothing in the product reads it.
 */
const theServers = import.meta.glob(['../../../api/src/modules/grounds/what-a-board-puts-on-today.ts', '../../../api/src/modules/grounds/what-needs-you-said-once.ts'], { eager: true }) as Record<string, any>
const fromTheServer = (file: string) => Object.entries(theServers).find(([path]) => path.endsWith(`/${file}`))![1]
const { whatABoardPutsOnToday } = fromTheServer('what-a-board-puts-on-today.ts')
const { whatNeedsYouSaidOnce } = fromTheServer('what-needs-you-said-once.ts')

/** The lead's daily summary as the server's Today reads it (what-needs-you-said-once.ts, TheOutstanding). */
export interface TheSummaryForASpec {
  needsYou: string[]
  overdueOnYourTeam: string[]
  risks: string[]
  about: { needsYou: TheAbout[]; overdueOnYourTeam: TheAbout[]; risks: TheAbout[] }
}
interface TheAbout { kind: string; ids: string[]; groundId?: string; soon?: boolean }

export function todaysShareOfABoard(b: any, groundId: string, outstanding: TheSummaryForASpec | null = null): Need[] {
  const rows: Need[] = whatABoardPutsOnToday(b, { id: groundId, organizationId: 'o-1' }, isASalesKind(b?.kindOfWork))
  const today: Need[] = whatNeedsYouSaidOnce({ organizationId: 'o-1', first: [], needs: rows, outstanding, forTheLead: null })
  return today.filter((n) => n.groundId === groundId)
}

/** Today as GET /today serves it, holding these rows. */
export const todayHolding = (needs: Need[]) => ({ count: needs.length, line: null, comingUp: [], needs })

/**
 * THE HOOK, FOR A SPEC: `vi.mock('@/lib/the-leads-share-of-today', async () => (await import('@/test/todays-share-of-a-board')).theLeadsShareForASpec)`.
 * What the server would put on Today for the board the spec serves: the rows set in `aSpecsToday.share` where the spec sets them,
 * else those of the board the page has read (the board query in the cache), for whoever runs the check-in only.
 */
export const aSpecsToday: { share: Need[] | null } = { share: null }
export const theLeadsShareForASpec = {
  theShareOf: (needs: readonly Need[] | undefined, groundId: string | undefined) => (needs ?? []).filter((n) => !!groundId && n.groundId === groundId),
  useTheLeadsShareOfToday: (groundId: string | undefined, readerRunsIt: boolean): Need[] => {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const qc = useQueryClient()
    if (!readerRunsIt || !groundId) return []
    if (aSpecsToday.share) return aSpecsToday.share.map((n) => ({ ...n, groundId }))
    const board = qc.getQueriesData({ queryKey: ['board', groundId] }).map(([, d]) => d).find(Boolean)
    return board ? todaysShareOfABoard(board, groundId) : []
  },
}
