import { useState, type ReactNode } from 'react'

/** The letters on a tile: "Sales team, Q4" is ST, "Wairimu Kamau" is WK. */
export const lettersOf = (name: string) => name.replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('')

/**
 * ONE THING IN A LIST: its letters, its name, one line, and what is worth seeing at the side. A tap opens the rest under it. The rest is always on the page
 * (put away by the-new-look.css), so nothing a row holds is asked for twice or can be lost.
 */
export function OpenRow({ id, name, round, number, sub, side, late, act, mark, letters: given, show, startsOpen = false, children }: {
  id?: string; name: ReactNode; /** A person is a circle; everything else is a tile. */ round?: boolean; /** Their phone number, on its own line straight under the name: the line after it is cut at two lines, this one never is. */ number?: string | null; sub?: ReactNode; side?: ReactNode; late?: boolean
  /** What can be pressed without opening it. */ act?: ReactNode; /** A step on a list: a tick when it is done, an empty ring until then. */ mark?: 'done' | 'todo'; /** Whose letters lead the row, where the name is a thing somebody said rather than a person. */ letters?: string; /** The inside is shown whatever the row says: a form in it is being filled in. */ show?: boolean; startsOpen?: boolean; children?: ReactNode
}) {
  const [open, setOpen] = useState(startsOpen)
  const letters = given ? lettersOf(given) : typeof name === 'string' ? lettersOf(name) : null
  /* A row with nothing inside is not a button: there is nothing to press. */
  const Head = (children ? 'button' : 'div') as 'button'
  return (
    <div id={id} role="listitem" className={`nl-or${open || show ? ' nl-open' : ''}`}>
      <Head {...(children ? { type: 'button' as const, 'aria-expanded': open, onClick: () => setOpen((v) => !v) } : {})} className="nl-or-head">
        {mark ? <span className={`nl-check${mark === 'done' ? ' on' : ''}`} aria-hidden>{mark === 'done' ? '✓' : ''}</span> : letters && <span className={round ? 'nl-initials' : 'nl-tile'} aria-hidden>{letters}</span>}
        <span className="nl-or-main"><b>{name}</b>{number && <small>{number}</small>}{sub && <span className={late ? 'nl-quiet' : undefined}>{sub}</span>}</span>
        {side && <span className="nl-or-side">{side}</span>}
        {children && <svg className="nl-chev" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 6l6 6-6 6" /></svg>}
      </Head>
      {act && <div className="nl-or-act">{act}</div>}
      {children && <div className="nl-or-body">{children}</div>}
    </div>
  )
}
export const OpenRows = ({ label, children }: { label: string; children: ReactNode }) => <div role="list" aria-label={label} className="nl-ors">{children}</div>
