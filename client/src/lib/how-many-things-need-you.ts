import { useQuery } from '@tanstack/react-query'
import { todayApi } from '@/api/today'
import { useAnUnfinishedSetup } from '@/pages/auth/entry-handover'

/**
 * HOW MANY THINGS NEED YOU, COUNTED ONCE (20-day run, day 01, D-029).
 *
 * Lerato's side menu said "Today 2" while Today said "3 things, most important first": Today counts a setup she left unfinished as
 * the first thing that needs her, and the side menu counted only the server's list. Both now read this one count: the server's count of
 * its list, and the unfinished setup when there is one, exactly the rows Today draws.
 */
export function howManyThingsNeedYou(today: { count?: number; needs?: readonly unknown[] } | null | undefined, unfinished: unknown): number {
  return (today?.count ?? today?.needs?.length ?? 0) + (unfinished ? 1 : 0)
}

/** The same count, read where the page is not Today (the side menu). The same reads as Today, so nothing more is asked. */
export function useHowManyThingsNeedYou(enabled: boolean): number {
  const { data } = useQuery({ queryKey: ['today'], queryFn: todayApi.get, staleTime: 30_000, enabled, retry: false })
  const unfinished = useAnUnfinishedSetup()
  return howManyThingsNeedYou(data, unfinished)
}
