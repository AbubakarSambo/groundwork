import React, { createContext, useContext, useId } from 'react'
import { PartBoundary } from './PartBoundary'
import { useTheDesignSystem } from './the-design-system'
import './gw-ui.css'

/**
 * SECTION (prototype: section.sec, .sec-h, .note, app.css).
 *
 * A heading row: the heading at 21px bold ink, and an optional note on the right at 14.5px muted,
 * lined up on the text's baseline, wrapping below on a narrow screen; the content 14px below; an
 * optional 13.5px muted note at the end. Headings are never navy (design-audit.md item 5).
 *
 * `aria-labelledby` points the section at its own heading, so it is a named landmark
 * (`getByRole('region', { name: heading })`) without every caller writing an `aria-label` that
 * could drift from the heading text actually on screen.
 *
 * `action` is for a button (or two) beside the heading, on the right - "Who's in it", People and
 * setup (check-in-people-and-setup.txt): a secondary "Copy an invite link" and a primary
 * "Add people" sit beside that heading, not under it. Separate from `note`, which is a sentence,
 * not a control.
 *
 * `children` IS OPTIONAL (U.10 (b)): the board (BoardPage.tsx) draws a heading, then its content as
 * plain siblings built from `Card`/`Row` further down the same switchboard - rebuilding that content
 * into this component's own body is the next piece of that task, not this one. With no children,
 * only the heading row is drawn: no empty body div, so a heading-only call costs nothing beyond the
 * heading itself, same as the old `Sec size="board"` it replaces.
 */
export function Section({ heading, count, note, action, foot, children, id, headingRef }: {
  heading: string
  /** How many the section holds ("2 documents"), drawn beside the heading rather than at the far end of the row. */
  count?: string
  note?: string
  action?: React.ReactNode
  foot?: string
  children?: React.ReactNode
  /** So another part of the same page, or another page, can link straight to this section. */
  id?: string
  /**
   * So a caller can move keyboard focus to this section's own heading once it has scrolled there
   * - a `#your-data`-style arrival, where a click or a reload should land you reading the heading
   * that explains the section, not somewhere on the page with nothing said about where you are
   * (B-221). Carries `tabIndex={-1}` itself, since a heading a caller means to focus this way is
   * never also a stop on the page's own tab order.
   */
  headingRef?: React.Ref<HTMLHeadingElement>
}) {
  const headingId = useId()
  const place = useContext(SectionPlacement)
  const nested = useContext(InsideASection)
  /*
   * ON A REBUILT PAGE (rule 3): the title, its one line of explanation (`note`) under it, the content,
   * then the section's one action after the content, 16px apart (blocks.css). `foot`, a second line,
   * is kept after the action so nothing a caller wrote is lost, but a rebuilt section should not need it.
   */
  const ds = useTheDesignSystem()
  const plainly = useContext(HowAHeadingIsSaid)
  const title = (h: React.ReactElement) => count ? <div className="gwui-sec-title">{h}<span className="t-small mut">{count}</span></div> : h
  const section = ds ? (
    <InsideASection.Provider value={true}>
    <section id={id} className="ds-section" aria-labelledby={headingId}>
      <div className="ds-section-head">
        {title(<h2 id={headingId} ref={headingRef} tabIndex={headingRef ? -1 : undefined} className="ds-text-section">{plainly ? plainly(heading) : heading}</h2>)}
        {note && (plainly && note.length > 32 ? <details className="nl-i"><summary aria-label={`About ${plainly(heading)}`}>?</summary><p className="ds-text-secondary">{note}</p></details> : <p className="ds-text-secondary">{note}</p>)}
      </div>
      {children !== undefined && <div className="ds-section-body"><PartBoundary>{children}</PartBoundary></div>}
      {action && <div className="ds-section-action">{action}</div>}
      {foot && <p className="ds-text-secondary">{foot}</p>}
    </section>
    </InsideASection.Provider>
  ) : (
    <InsideASection.Provider value={true}>
    <section id={id} className="sec" aria-labelledby={headingId}>
      <div className="sec-h">
        {title(<h2 id={headingId} ref={headingRef} tabIndex={headingRef ? -1 : undefined} className="t-h2">{heading}</h2>)}
        {note && <span className="t-small mut">{note}</span>}
        {action && <span className="gw-sec-action">{action}</span>}
      </div>
      {children !== undefined && <div><PartBoundary>{children}</PartBoundary></div>}
      {foot && <p className="note">{foot}</p>}
    </section>
    </InsideASection.Provider>
  )
  return place && !nested ? <>{place(heading, section, { note: note ?? null })}</> : section
}

/**
 * WHERE A SECTION GOES (light prototype, s57 and s58). A page that lays its sections out in boxes
 * of folded lines (the sales board) provides this; every top-level `Section` inside it is then
 * handed to the page, by its heading, to be placed in the right box. The section itself, its
 * words and its buttons, are unchanged: only where it sits changes. A section inside another
 * section stays where it is. With no provider, nothing changes anywhere.
 */
export type PlaceASection = (heading: string, section: React.ReactElement, extra: { note: string | null; key?: string }) => React.ReactNode
export const SectionPlacement = createContext<null | PlaceASection>(null)
const InsideASection = createContext(false)
/** On a board, the headings and their notes are said in everyday words (pages/board/new/in-plain-words.ts). */
export const HowAHeadingIsSaid = createContext<null | ((heading: string) => string)>(null)

/**
 * The same placement, for a block that is not drawn as a `Section` (a panel of its own, such as
 * "What to work on next"). `as` is the name it is placed under; `factKey` names the record it is
 * about (a target's id), so the page can find that one's own fact. With no provider, it draws in place.
 */
export function Placed({ as, factKey, children }: { as: string; factKey?: string; children: React.ReactNode }) {
  const place = useContext(SectionPlacement)
  const nested = useContext(InsideASection)
  if (!place || nested) return <>{children}</>
  return <>{place(as, <InsideASection.Provider value={true}>{children}</InsideASection.Provider>, { note: null, key: factKey })}</>
}
