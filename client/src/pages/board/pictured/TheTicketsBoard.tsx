import { aFirstName } from '@/lib/a-first-name'
import { TheWorkList } from '../new/TheWorkList'
import { theServersNow } from '@/lib/a-date-reads-the-same-everywhere'
import { isoDay } from './ThePicturedSalesBoard'
import { Section } from '@/components/gw/ui'
import './pictured-board.css'

type Any = any
const firstName = (n: unknown) => aFirstName(n)

/**
 * THE TICKETS FAMILY (support.jpg, ops.jpg, eng.jpg): tickets, incidents and tasks are one shape, a piece of work that moves through
 * stages with a person on it. One board draws all three. The three kinds differ only in the words they use and in which details of a
 * record are shown as columns; every detail is a `fields` label on the record (the extraction in the-kind-of-work.ts gives them), and
 * a detail nobody has said reads "Not said yet". Nothing here is worked out or made up.
 *
 * A trader training programme (programme.jpg) is the same shape: a group of traders moves through its sessions with an officer on it,
 * its county under the officer's name and its size beside its name. Its figures, women and who attended, are said as "26 of 42" or a
 * percent, and each is drawn as a ringed bar, as said, never filled unless a document backs the line.
 */
export type ATicketKind = {
  heading: string
  /** One piece of work, singular and plural, as the people on this board say it. */
  one: string
  many: string
  /** The header of the person column, and the label of the place that sits under their name (a queue, a site). */
  who: string
  place: string
  /** The `fields` label of a size said beside the item's name, such as the people in a group. */
  size?: string
  /** The detail columns: a header, and the `fields` labels it shows. One label shows its value alone; several show each, named. */
  columns: { header: string; labels: string[]; asBar?: boolean }[]
  /** The figures an area card (a queue, a site, an area of work) shows from its own records, each a `fields` label. */
  area: { heading: string; labels: string[] }
  /** What the detail card of one selected record holds (eng.jpg: Change, Test, Deploy), each a `fields` label said word for word or "Not said yet". */
  card: string[]
}

export const TICKET_KINDS: Record<string, ATicketKind> = {
  'support desk': {
    heading: 'Every ticket, and what shows it', one: 'ticket', many: 'tickets', who: 'Agent', place: 'Queue',
    columns: [{ header: 'Cause', labels: ['Cause'] }, { header: 'Seen before', labels: ['Seen before'] }],
    area: { heading: 'By queue', labels: ['Within a day', 'Reopened', 'Passed to engineering'] },
    card: ['Queue', 'Cause', 'Seen before'],
  },
  'distribution operations': {
    heading: 'Every incident, and what shows it', one: 'incident', many: 'incidents', who: 'Owner', place: 'Site',
    columns: [{ header: 'Impact', labels: ['Impact'] }, { header: 'Cause', labels: ['Cause'] }, { header: 'Fix and prevention', labels: ['Fix', 'Prevention'] }],
    area: { heading: 'By site', labels: ['On time', 'Downtime'] },
    card: ['Impact', 'Cause', 'Fix', 'Prevention'],
  },
  'engineering release': {
    heading: 'Every task, and what shows it', one: 'task', many: 'tasks', who: 'Owner', place: 'Area',
    columns: [{ header: 'Done', labels: ['Done'], asBar: true }, { header: 'Change, test and deploy', labels: ['Change', 'Test', 'Deploy'] }],
    area: { heading: 'By area of work', labels: ['Blocked', 'Released'] },
    card: ['Change', 'Test', 'Deploy'],
  },
  'trader training programme': {
    heading: 'Every trader, and what shows it', one: 'group', many: 'groups', who: 'Officer', place: 'County', size: 'Group size',
    columns: [
      { header: 'Women', labels: ['Women'], asBar: true },
      { header: 'Who came', labels: ['Attended'], asBar: true },
      { header: 'Where people stopped', labels: ['Drop-off', 'Why missed'] },
    ],
    area: { heading: 'By county', labels: ['Reached', 'Women', 'Completed', 'Budget spent', 'Cost per trainee'] },
    card: ['Women', 'Attended', 'Why missed'],
  },
}

export const isATicketsKind = (k: unknown): k is string => typeof k === 'string' && k in TICKET_KINDS

/** The one table of a board's work: its Deal grid, where it holds rows. */
export const theTicketGrid = (b: Any): Any | null => (b.workRecords ?? []).find((x: Any) => x.section === 'Deal grid' && (x.rows ?? []).length) ?? null

const said = (r: Any, label: string): string => String(r.fields?.[label] ?? '').trim()


/** A figure as a share of a whole, only where the person gave it as "26 of 42" or as a percent ("60% done", "88%"); otherwise none, and nothing is drawn. */
export const shareOf = (v: string): { n: number; of: number } | null => {
  const f = v.match(/(\d[\d,]*)\s+of\s+(\d[\d,]*)/)
  if (f) { const n = Number(f[1].replace(/,/g, '')), of = Number(f[2].replace(/,/g, '')); return of > 0 && n <= of ? { n, of } : null }
  const m = v.match(/(\d+(?:\.\d+)?)\s*%/)
  return m ? { n: Math.min(100, Number(m[1])), of: 100 } : null
}




/**
 * EVERY TICKET, INCIDENT OR TASK, AND WHAT SHOWS IT: one open table, a row for each record on the board. Above it, the count as one
 * bar (filled for what a document backs, ringed for what somebody said) and one chip for each stage somebody said.
 */
export function EveryTicketAndWhatShowsIt({ section, kindOfWork, groundId, me, mineFirst }: { mineFirst?: boolean; section: Any; kindOfWork: string; groundId: string; me: string | null }) {
  const t = TICKET_KINDS[kindOfWork]
  const rows: Any[] = (section.rows ?? []).filter((r: Any) => r.kind !== 'county')
  if (!t || !rows.length) return null
  return (
    <Section heading={t.heading}>
      <TheWorkList section={{ ...section, rows: rows.map((r: Any) => ({ ...r, stage: String(r.stage ?? '').trim() || String(r.fields?.['Where it stands'] ?? '').trim() || null })) }} today={isoDay(theServersNow())} me={me} mineFirst={mineFirst} groundId={groundId} one={t.one} many={t.many} wants={t.card} />
    </Section>
  )
}

/**
 * EACH QUEUE, SITE OR AREA OF WORK, AS ONE CARD (support.jpg "By queue", ops.jpg "By site", eng.jpg "By area of work"). The count of
 * records in it is the board's own (`byArea`); every other figure is what the people on its records said, each as said, and one nobody
 * has said reads "Not said yet". A figure given as a percent is also a ringed bar. Names are the people whose records are in it.
 */
export function EachAreaOfTheWork({ b }: { b: Any }) {
  const a = b.byArea
  const t = TICKET_KINDS[b.kindOfWork]
  const grid = theTicketGrid(b)
  if (!t || !grid || !a || a.state !== 'filled' || !(a.areas ?? []).length) return null
  const byId = new Map<string, Any>((grid.rows ?? []).map((r: Any) => [r.id, r]))
  const heading = a.heading === 'By area' && b.kindOfWork === 'engineering release' ? t.area.heading : (a.heading ?? t.area.heading)
  return (
    <Section heading={heading}>
      <div className="ds-rows" role="list" aria-label={heading}>
        {a.areas.map((x: Any) => {
          const rs: Any[] = (x.recordIds ?? []).map((id: string) => byId.get(id)).filter(Boolean)
          const who = [...new Set(rs.map((r) => firstName(r.owner)).filter(Boolean))]
          /* Only what somebody has said: an area with no figures says how it is going, not that nothing was said three times. */
          const figures = t.area.labels.map((l) => ({ l, v: [...new Set(rs.map((r) => said(r, l)).filter(Boolean))].join('; ') })).filter((f) => f.v)
          return (
            <div className="ds-row" role="listitem" key={x.area}>
              <div className="ds-row-main">
                <p className="ds-text-card">{x.area}</p>
                {x.says && <p className="ds-text-secondary">{x.says}</p>}
                {figures.length > 0 && <p className="ds-text-secondary">{figures.map((f) => `${f.l} ${f.v}`).join(', ')}</p>}
                {who.length > 0 && !who.every((w) => String(x.says ?? '').includes(w)) && <p className="ds-text-secondary">{who.join(', ')}</p>}
              </div>
              {Number(x.records) > 0 && <span className="nl-amount">{`${Number(x.records).toLocaleString('en-GB')} ${x.records === 1 ? t.one : t.many}`}</span>}
            </div>
          )
        })}
      </div>
    </Section>
  )
}

/**
 * INCIDENTS BY SITE AND TYPE (ops.jpg): one count for each incident on record that says its site and its type, in the last eight
 * weeks of what was said. Drawn only where some incident says both; otherwise nothing, and the board says no more than the record does.
 */
export function theIncidentsBySiteAndType(b: Any, now: Date): Any[] {
  const grid = theTicketGrid(b)
  if (!grid) return []
  const since = now.getTime() - 56 * 86400000
  return (grid.rows ?? [])
    .filter((r: Any) => r.kind === 'incident' && said(r, 'Site') && said(r, 'Type') && (!r.lastSaidOn || Date.parse(`${r.lastSaidOn}T12:00:00Z`) >= since))
    .map((r: Any) => ({ id: r.id, fields: { site: said(r, 'Site'), type: said(r, 'Type'), count: 1 } }))
}
