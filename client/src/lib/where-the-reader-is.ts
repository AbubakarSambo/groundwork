import { useInRouterContext, useLocation } from 'react-router-dom'

/** The address being read. A part drawn with no router around it (the crash card, a part on its own) has none, and must still be drawn. */
export function useWhereTheReaderIs(): { pathname: string; search: string } {
  const inARouter = useInRouterContext()
  /* A part is inside a router for its whole life or never, so this never changes between two draws of it. */
  // eslint-disable-next-line react-hooks/rules-of-hooks
  return inARouter ? useLocation() : { pathname: '', search: '' }
}
