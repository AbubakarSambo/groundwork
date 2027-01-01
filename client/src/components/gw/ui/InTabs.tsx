import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { HowAHeadingIsSaid, SectionPlacement, type PlaceASection } from './Section'
import { GoToTab } from './go-to-tab'
import { RowsOpenInPlace } from './rows-open-in-place'

/** One tab, and the headings that belong under it. `count` puts a number on it: how many things are listed under the headings it matches. */
export interface ATab { key: string; name: string; count?: RegExp; named?: (headings: string[]) => string }
export interface HowAPageIsTabbed { tabs: ATab[]; /** The tab a heading belongs under; 'top' is always in view. */ placeOf: (heading: string) => string; /** Fewer parts than this are drawn one under the other. */ from: number; label: string; /** Parts that show only their name until it is tapped: setting something up is done once, and read one at a time. */ fold?: RegExp; say?: (heading: string) => string }
const FIRST = 3

type Part = { place: string; things: number; heading: string }
/** What counts as one thing in a part: a row, a line of a table, a card in a list. */
const THINGS = '.pb-kv-list, .gwui-panel-row, .ds-row, tbody tr, [role="listitem"]:not(.ds-row):not(.nl-this-week *), .ds-section-body > .ds-card'

/** The lists that show their first three, and the lines that show their first words, until "Show 4 more" is pressed (the-new-look.css). */
const LISTS = '.ds-rows, tbody, .pb-cards, .pb-cards3, .pb-cards4, .pb-rows, .gwui-ruled'
const ROWS = '.pb-target-row, .pb-kv-list, .pb-gap-row, .gwui-panel-row'
const LINES = '.nl-line, .pb-kv-list > .gwui-panel-text, .ds-table-stack tr:not(.nl-rec) > td:not(:has(a, button)), .pb-kv > span, .ds-when > span:last-child, .pb-cards3 > * > p, .pb-cards > * > p, .ds-section-body > .ds-card > p, .ds-section-body > .ds-grid > .ds-card > p'

/**
 * A PAGE, A TAB AT A TIME. The page's parts say their own names (`Section`), and each is put under its tab. Every part stays on the page; the ones not in the
 * open tab are put away by the stylesheet, so nothing is asked for twice. A heading no tab names goes under the last one, never nowhere.
 */
export function InTabs({ how, children }: { how: HowAPageIsTabbed; children: ReactNode }) {
  const { tabs: TABS, placeOf, from: TABS_FROM, label, say: sayHeading, fold } = how
  const [parts, setParts] = useState<Record<string, Part>>({})
  const [picked, setPicked] = useState<string | null>(null)
  const say = useCallback((id: string, part: Part | null) => setParts(was => {
    if (!part) { const { [id]: _, ...rest } = was; return rest }
    const old = was[id]
    return old && old.place === part.place && old.things === part.things ? was : { ...was, [id]: part }
  }), [])
  const all = Object.values(parts)
  const tabs = TABS.map(t => ({ ...t, parts: all.filter(p => p.place === t.key) })).filter(t => t.parts.length > 0)
  const inTabs = all.filter(p => p.place !== 'top').length >= TABS_FROM && tabs.length > 1
  const open: string | null = !inTabs ? null : picked && tabs.some(t => t.key === picked) ? picked : tabs[0].key
  const place: PlaceASection = useMemo(() => (heading: string, section: ReactElement) => <OnePart heading={heading} place={placeOf(heading)} fold={!!fold?.test(heading)} name={sayHeading?.(heading) ?? heading} open={open} said={tabs.find(t => t.key === open)?.name.toLowerCase() === (sayHeading?.(heading) ?? heading).toLowerCase()} say={say}>{section}</OnePart>, [open, say, placeOf, fold, sayHeading, tabs.map(t => t.name).join()])
  return (
    <RowsOpenInPlace.Provider value={true}>
      <div className={`nl-board-body${inTabs ? ' nl-in-tabs' : ''}`} data-open={open ?? 'all'}>
      {inTabs && (
        <div className="nl-board-tabs" role="group" aria-label={label}>
          {tabs.map(t => {
            const n = t.parts.reduce((a, p) => a + (t.count?.test(p.heading) ? p.things : 0), 0)
            return (
              <button key={t.key} type="button" aria-pressed={open === t.key} onClick={() => setPicked(t.key)}>
                <span>{t.named?.(t.parts.map(p => p.heading)) ?? t.name}{n > 0 && <span className="nl-count">{n}</span>}</span>
              </button>
            )
          })}
        </div>
      )}
        <GoToTab.Provider value={setPicked}><HowAHeadingIsSaid.Provider value={sayHeading ?? null}><SectionPlacement.Provider value={place}>{children}</SectionPlacement.Provider></HowAHeadingIsSaid.Provider></GoToTab.Provider>
      </div>
    </RowsOpenInPlace.Provider>
  )
}

function OnePart({ heading, said, name, fold, place, open, say, children }: { heading: string; /** The open tab already says this heading. */ said?: boolean; name: string; fold: boolean; place: string; open: string | null; say: (id: string, p: Part | null) => void; children: ReactElement }) {
  const id = useId()
  const ref = useRef<HTMLDivElement>(null)
  const [all, setAll] = useState(false)
  const [unfolded, setUnfolded] = useState(false)
  const [more, setMore] = useState(0)
  const [cut, setCut] = useState(false)
  /* Counted from what is drawn, after every draw: the parts write their own rows, so this is the one place that sees them all. */
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    say(id, { heading, place, things: el.querySelector('.nl-start-here, .nl-tip') ? 0 : el.querySelector('[data-things]') ? [...el.querySelectorAll('[data-things]')].reduce((a, x) => a + Number(x.getAttribute('data-things')), 0) : el.querySelectorAll(THINGS).length })
    const rows = [...new Set([...el.querySelectorAll(ROWS)].map((x) => x.parentElement!))].reduce((n, l) => n + Math.max(0, l.querySelectorAll(`:scope > :is(${ROWS})`).length - FIRST), 0)
    setMore(rows + [...el.querySelectorAll(LISTS)].reduce((n, l) => n + Math.max(0, l.children.length - FIRST), 0))
    /* Measured only while the part is on screen and folded: a hidden part has no height, and an open one has nothing cut. */
    if (el.offsetHeight && !all) setCut([...el.querySelectorAll(LINES)].some((x) => x.scrollHeight > x.clientHeight + 4 || getComputedStyle(x).display === 'none'))
  })
  useEffect(() => () => say(id, null), [id, say])
  return (
    <div ref={ref} className={`nl-part${all ? ' nl-all' : ''}`} data-place={place} data-said-by-the-tab={said || undefined} data-fold={fold ? (unfolded ? 'open' : 'shut') : undefined} data-last={/^(Every session|The whole board)$/.test(heading) || undefined} data-away={(open !== null && place !== 'top' && place !== open) || undefined}>
      {fold && <button type="button" className="nl-fold" aria-expanded={unfolded} onClick={() => setUnfolded(v => !v)}><b>{name}</b><svg className="nl-chev" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 6l6 6-6 6" /></svg></button>}
      {children}
      {(more > 0 || cut) && <button type="button" className="ds-btn ds-btn-link nl-more" onClick={() => setAll(v => !v)}>{all ? 'Show less' : more > 0 ? `Show ${more} more` : 'Read all of it'}</button>}
    </div>
  )
}
