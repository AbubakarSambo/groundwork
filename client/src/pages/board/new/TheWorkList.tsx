import { useState, type ReactNode } from 'react'
import { Button } from '@/components/gw/ui'
import { useIsAPhone } from '@/lib/a-phone-is-not-a-narrow-desktop'
import { theDays, theThirtyWeekdays } from '../prototype/TheSalesBoardAsPictured'
import { aShortDay } from '../pictured/ThePicturedSalesBoard'
import { firstName } from '../prototype/the-board-sections'
import { CORRECT_IT_HERE } from '../pictured/TheBar'
import { daysBetween, howLongAgo } from './in-plain-words'

type Any = any
type Tone = 'good' | 'soon' | 'now' | 'warn' | 'bad' | 'later'
/** Where a deal stands, in the words a sales person uses. The server decides which group a deal is in. */
const WHERE: Record<string, { name: string; tone: Tone }> = {
  won: { name: 'Won', tone: 'good' }, 'said-won': { name: 'Won, needs proof', tone: 'warn' }, likely: { name: 'Nearly there', tone: 'soon' }, possible: { name: 'In progress', tone: 'now' },
  'next-quarter': { name: 'Later', tone: 'later' }, cooling: { name: 'Going quiet', tone: 'warn' }, cold: { name: 'No reply', tone: 'bad' },
}
const ORDER = ['likely', 'possible', 'cooling', 'cold', 'said-won', 'next-quarter', 'won']
const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)
/** "#4812, Double charge after a plan change" is a number and a name: the name leads. */
const nameAndNumber = (n: string): [string, string | null] => { const m = /^(#\S+?),\s*(.+)$/.exec(n); return m ? [cap(m[2]), m[1]] : [cap(n), null] }
const Chev = () => <svg className="nl-chev" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 6l6 6-6 6" /></svg>
/** What a deal is for and the country it is in, as said: "A savings groups study, Uganda". */
const whatItIsFor = (r: Any): string => { const need = String(r.fields?.Need ?? '').trim(), country = String(r.fields?.Country ?? '').trim(); return cap([need, need.toLowerCase().includes(country.toLowerCase()) ? '' : country].filter(Boolean).join(', ')) }
const QUIET_AFTER = 7, YOURS = ' yours'
/** Somebody said it is won, and nothing on record shows it: no payment, no signed order, no document. It is never drawn as finished. */
const onlySaidWon = (r: Any) => r.group === 'said-won' || (r.group !== 'won' && /^(won|paid|closed)$/i.test(String(r.stage ?? '')) && r.mark !== 'proven' && !r.paymentRecord && !r.signedOrder)
const whoSaysWon = (r: Any) => `${firstName(r.owner ?? r.saidBy) || 'Somebody'} says it’s won. No proof yet.`

/**
 * THE WORK, THE WAY A CRM SHOWS IT: every deal, ticket, task or incident is one line with its stage, who has it, how long since anybody spoke
 * about it, and what happens next. One tap opens everything on record about it. It draws only what the server sent for the board's own
 * grid (`workRecords`, "Deal grid"); the stages, the groups and the criteria are the server's.
 */
export function TheWorkList({ section, today, me, groundId, one, many, more, wants = [], mineFirst = false, onTellTheCheckIn }: {
  section: Any; today: string; me: string | null; groundId: string; one: string; many: string
  /** What a kind of work says about a record besides its fields, such as a bar of what is done. */
  more?: (r: Any) => ReactNode
  /** What a record of this kind is meant to say, so what nobody has said yet can be named. */
  wants?: string[]
  /** For somebody on the team: what they have to do comes before everybody else’s. */
  mineFirst?: boolean
  onTellTheCheckIn?: () => void
}) {
  const phone = useIsAPhone()
  const rows: Any[] = (section?.rows ?? []).filter((r: Any) => r.name)
  const stages: string[] = section?.stages ?? []
  const byGroup = rows.some((r) => r.group && WHERE[r.group])
  const keyOf = (r: Any): string => (byGroup ? r.group ?? 'possible' : r.stage ?? 'Not started')
  const nameOf = (k: string) => WHERE[k]?.name ?? section?.groups?.find((g: Any) => g.group === k)?.heading ?? k
  const toneOf = (r: Any): Tone => (byGroup ? WHERE[keyOf(r)]?.tone ?? 'now' : r.mark === 'proven' ? 'good' : 'now')
  const present = [...new Set(rows.map(keyOf))]
  const keys = byGroup ? [...ORDER.filter((k) => present.includes(k)), ...present.filter((k) => !ORDER.includes(k))] : [...stages.filter((k) => present.includes(k)), ...present.filter((k) => !stages.includes(k))]
  /* Somebody on the team lands on their own work. Everybody’s is one tap away. */
  const yours = mineFirst && me ? rows.filter((r) => r.ownerParticipantId === me).length : 0
  const someYours = yours > 0 && yours < rows.length
  const [only, setOnly] = useState<string | null>(someYours ? YOURS : null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [all, setAll] = useState(false)
  const inOrder = keys.flatMap((k) => rows.filter((r) => keyOf(r) === k).sort((a, c) => String(a.lastSaidOn ?? '').localeCompare(String(c.lastSaidOn ?? ''))))
  if (mineFirst && me) inOrder.sort((a, c) => Number(c.ownerParticipantId === me) - Number(a.ownerParticipantId === me))
  const chosen = only === YOURS ? inOrder.filter((r) => r.ownerParticipantId === me) : only ? inOrder.filter((r) => keyOf(r) === only) : inOrder
  const shown = all ? chosen : chosen.slice(0, phone ? 5 : 8)
  const open = rows.find((r) => r.id === openId) ?? (phone ? null : shown[0] ?? null)
  if (!rows.length) return null
  return (
    <div className="nl-crm">
      {keys.length > 1 && (
        <div className="nl-stages" role="group" aria-label={`Show ${many}`}>
          {someYours && <button type="button" aria-pressed={only === YOURS} onClick={() => setOnly(YOURS)}>Yours <b>{yours}</b></button>}
          <button type="button" aria-pressed={!only} onClick={() => setOnly(null)}>All <b>{rows.length}</b></button>
          {keys.map((k) => <button key={k} type="button" aria-pressed={only === k} onClick={() => setOnly(only === k ? null : k)}>{nameOf(k)} <b>{rows.filter((r) => keyOf(r) === k).length}</b></button>)}
        </div>
      )}
      <div className="nl-crm-two">
        <div className="nl-crm-list" role="list" aria-label={cap(many)}>
          {shown.map((r) => {
            const at = r.stage ? stages.indexOf(r.stage) : -1
            /* Where the server says since when the customer has not answered, the days are counted from that. Otherwise they are days since the team last said anything, and say so. */
            const noReply = r.notAnsweringSince ? daysBetween(String(r.notAnsweringSince).slice(0, 10), today) : null
            const quiet = noReply ?? (r.lastSaidOn ? daysBetween(String(r.lastSaidOn), today) : null)
            const saidOnly = onlySaidWon(r)
            const done = keyOf(r) === 'won'
            const next = r.nextStep ?? r.next ?? r.fields?.['Next step'] ?? null
            const isOpen = open?.id === r.id
            return (
              <div key={r.id} role="listitem" className={`nl-deal nl-${toneOf(r)}${isOpen ? ' nl-open' : ''}`}>
                <button type="button" className="nl-deal-row" aria-expanded={isOpen} onClick={() => setOpenId(isOpen && phone ? '' : r.id)}>
                  <span className="nl-tile" aria-hidden>{nameAndNumber(r.name)[0].replace(/[^A-Za-z0-9 ]/g, '').split(' ').filter(Boolean).slice(0, 2).map((w: string) => w[0]?.toUpperCase()).join('')}</span>
                  <span className="nl-deal-main">
                    <span className="nl-deal-top"><b>{nameAndNumber(r.name)[0]}</b>{(r.valueLine ?? r.value) && <span className="nl-amount">{r.valueLine ?? r.value}</span>}</span>
                    {whatItIsFor(r) && <span className="nl-deal-next">{whatItIsFor(r)}</span>}
                    <span className="nl-deal-next">{done ? (r.paymentRecord ? 'Paid' : r.signedOrder ? 'Signed order' : 'Won') : saidOnly ? whoSaysWon(r) : next ?? (at >= 0 && at === stages.length - 1 && !byGroup ? 'Finished' : 'No next step yet')}</span>
                    <span className="nl-deal-foot">
                      {/* How far along it is: one piece for each stage, filled up to the one it is at. */}
                      {at >= 0 && <span className="nl-along" role="img" aria-label={saidOnly ? whoSaysWon(r) : `${r.stage}, step ${at + 1} of ${stages.length}`}>{stages.map((s, i) => <i key={s} className={(saidOnly ? i < at : i <= at) ? 'on' : ''} />)}</span>}
                      <span>{[nameAndNumber(r.name)[1], saidOnly || (byGroup && done) ? null : r.stage, r.owner ? (me && r.ownerParticipantId === me ? 'You' : firstName(r.owner)) : 'Nobody has it'].filter(Boolean).join(', ')}</span>
                      {quiet != null && !done && <span className={quiet > QUIET_AFTER ? 'nl-quiet' : ''}>{noReply != null && noReply > 0 ? `No reply for ${noReply} ${noReply === 1 ? 'day' : 'days'}` : quiet > QUIET_AFTER ? `No update for ${quiet} days` : `${one === 'deal' || one === 'sale' ? 'Spoke' : 'Updated'} ${howLongAgo(today, String(r.lastSaidOn))}`}</span>}
                    </span>
                  </span>
                  <Chev />
                </button>
                {phone && isOpen && <OneThing r={r} section={section} stages={stages} today={today} more={more} wants={wants} groundId={groundId} onTell={onTellTheCheckIn} />}
              </div>
            )
          })}
          {chosen.length > shown.length && <button type="button" className="ds-btn ds-btn-link nl-more" onClick={() => setAll(true)}>Show {chosen.length - shown.length} more {chosen.length - shown.length === 1 ? one : many}</button>}
        </div>
        {!phone && open && <aside className="nl-crm-side" aria-label={open.name}><h3>{nameAndNumber(open.name)[0]}</h3><OneThing r={open} section={section} stages={stages} today={today} more={more} wants={wants} groundId={groundId} onTell={onTellTheCheckIn} /></aside>}
      </div>
    </div>
  )
}

/** Everything on record about one of them: where it is, what was said, what is known, what is still to find out, and its history. */
function OneThing({ r, section, stages, today, more, wants, groundId, onTell }: { wants: string[]; r: Any; section: Any; stages: string[]; today: string; more?: (r: Any) => ReactNode; groundId: string; onTell?: () => void }) {
  const at = r.stage ? stages.indexOf(r.stage) : -1
  const facts = Object.entries(r.fields ?? {}).filter(([k, v]) => String(v ?? '').trim() && k !== 'Next step') as [string, string][]
  const missing: Any[] = (r.criteria ?? []).filter((c: Any) => !c.met), known: Any[] = (r.criteria ?? []).filter((c: Any) => c.met)
  const toFind = [...missing.map((c) => (c.criterion === 'buying date' && c.value ? 'The day it will be signed' : c.label.replace(/ the customer stated$/, ''))), ...wants.filter((w) => !String(r.fields?.[w] ?? '').trim())]
  const words = r.theirRead?.words ?? r.said ?? null
  const who = firstName(r.theirRead?.who ?? r.saidBy ?? r.owner)
  const reason = r.groupSays ?? section?.groups?.find((g: Any) => (g.rowIds ?? []).includes(r.id))?.reason ?? null
  const history: Any[] = r.contactHistory ?? []
  const days = theThirtyWeekdays(today), strip = theDays(r, days, today)
  const proof: string[] = (r.evidence ?? []).map((e: Any) => e.title ?? e.name ?? e.says ?? e.what).filter(Boolean)
  const said = (c: Any) => (/proof/i.test(c.how ?? '') ? 'With proof' : 'Came up in a check-in')
  return (
    <div className="nl-one">
      {words && <p className="nl-quote">“{cap(String(words).replace(/[.\s]+$/, ''))}.”<span>{who}{r.lastSaidOn ? `, ${aShortDay(`${r.lastSaidOn}T12:00:00Z`)}` : ''}</span></p>}
      {more?.(r)}
      <dl>
        {at >= 0 && <div><dt>Stage</dt><dd>{onlySaidWon(r) ? whoSaysWon(r) : `${r.stage}, step ${at + 1} of ${stages.length}`}</dd></div>}
        {(r.waitingOnTheCustomer ?? []).map((w: Any) => <div key={w.id}><dt>Waiting</dt><dd>{w.says}</dd></div>)}
        {facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{cap(v)}</dd></div>)}
        {r.due && <div><dt>Due</dt><dd>{aShortDay(`${String(r.due).slice(0, 10)}T12:00:00Z`)}</dd></div>}
        {r.buyingDate && <div><dt>Buying date</dt><dd>{aShortDay(`${r.buyingDate}T12:00:00Z`)}</dd></div>}
        {known.filter((c) => c.criterion !== 'buying date' && !facts.some(([k, v]) => k === c.label || String(v).toLowerCase() === String(c.value ?? '').toLowerCase())).map((c) => <div key={c.criterion}><dt>{c.label}</dt><dd>{c.value ?? 'Yes'}</dd></div>)}
        <div><dt>Proof</dt><dd>{proof.length ? proof.join(', ') : r.paymentRecord ? 'A payment' : r.signedOrder ? 'A signed order' : r.mark === 'proven' || r.proofOnAnotherLine ? 'A document backs it' : `None yet. It’s ${who === 'You' ? 'your' : who ? `${who}’s` : 'somebody’s'} word.`}</dd></div>
        {toFind.length > 0 && <div><dt>Still to find out</dt><dd>{toFind.join(', ')}</dd></div>}
      </dl>
      {history.length > 0 && <div className="nl-weeks">
        <p>Last six weeks</p>
        <span role="img" aria-label={`${history.length} ${history.length === 1 ? 'day' : 'days'} it was spoken about`}>{strip.map((d, i) => <i key={days[i]} className={`${d.fill}${d.today ? ' today' : ''}`} />)}</span>
        <small><span>{aShortDay(`${days[0]}T12:00:00Z`)}</span><span>{aShortDay(`${days[29]}T12:00:00Z`)}</span></small>
        <small>A filled dot is a day it was spoken about{strip.some((d) => d.fill === 'proof') ? ', green with proof' : ''}{strip.some((d) => d.fill === 'booked') ? ', blue is booked' : ''}.</small>
      </div>}
      {history.length > 0 && <details className="nl-why"><summary>History</summary>{history.map((c) => <p key={c.on}>{aShortDay(`${c.on}T12:00:00Z`)}. {said(c)}.</p>)}</details>}
      {reason && <details className="nl-why"><summary>Why it’s in this group</summary><p>{reason}</p></details>}
      <p className="nl-small nl-fix">{CORRECT_IT_HERE.replace(/^Something here wrong\?\s*/, '')}</p>
      <div className="nl-one-act">{onTell ? <Button kind="quiet" onClick={onTell}>Something wrong? Tell the check-in</Button> : <Button kind="quiet" to={`/grounds/${groundId}`}>Something wrong? Tell the check-in</Button>}</div>
    </div>
  )
}
