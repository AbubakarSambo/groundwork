import { useLocation } from 'react-router-dom'

/**
 * WHERE YOU CAME FROM, FOR A PAGE'S BACK LINK (recording 21, F3.7A). Fatima opened the stock list from her Desk, and its back link said
 * "Today": the page guessed where she came from by her role. A link that opens a page gives it, as the link's state, the page it is on
 * (`cameFrom`); the page's back link reads it (`useWhereYouCameFrom`), and falls back to its own guess only when it was opened some other way,
 * such as from an address typed in.
 */
export interface APlace { label: string; to: string }

export const cameFrom = (label: string, to: string): { back: APlace } => ({ back: { label, to } })

export function useWhereYouCameFrom(otherwise: APlace): APlace {
  const back = (useLocation().state as { back?: Partial<APlace> } | null)?.back
  return back?.label && back.to ? { label: back.label, to: back.to } : otherwise
}
