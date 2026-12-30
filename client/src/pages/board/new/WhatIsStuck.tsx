import { useState } from 'react'
import { daysBetween } from './in-plain-words'

type Any = any
const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)

/** WHAT'S STUCK: the thing, who it waits on, and for how long. A tap opens what was tried, what it holds up and what would clear it. */
export function WhatIsStuck({ rows, me, today }: { rows: Any[]; me: string | null; today: string }) {
  return <div className="ds-rows" role="list" aria-label="What’s stuck">{rows.map((x) => <OneStuck key={x.id} x={x} mine={!!me && x.onParticipantId === me} today={today} />)}</div>
}

function OneStuck({ x, mine, today }: { x: Any; mine: boolean; today: string }) {
  const [open, setOpen] = useState(false)
  const on = mine ? 'you' : String(x.on ?? x.onLabel ?? x.says?.match(/waiting on (.+?) for /)?.[1] ?? '').replace(/[.!?]+$/, '') || null
  const since = x.raised?.firstRaisedAt ? daysBetween(String(x.raised.firstRaisedAt), today) : null
  /* "A specific area to focus on" means nothing without who is stuck on it, so their name is said under it (24 December). */
  const who = String(x.who ?? '').trim().split(/\s+/)[0] || null
  const clear = x.wouldClearIt ?? x.wouldClearItSays
  return (
    <div className={`ds-row ds-row-dotted nl-opens${open ? ' nl-open' : ''}`} role="listitem">
      <i className={`ds-row-dot ${mine || x.state === 'blocking' ? 'con' : 'att'}`} aria-hidden />
      <div className="ds-row-main">
        <p className="ds-text-card"><button type="button" className="ds-row-link" aria-expanded={open} onClick={() => setOpen((v) => !v)}>{cap(x.name ?? x.says ?? '')}</button></p>
        <p className={`ds-text-secondary nl-who${mine ? ' nl-late' : ''}`}>{[who && x.name && (who === 'You' ? 'You’re stuck' : `${who} is stuck`), on && (mine ? 'waiting on you' : `waiting on ${on}`), since != null && since > 0 && `${since} ${since === 1 ? 'day' : 'days'}`, x.state === 'blocking' && 'work has stopped'].filter(Boolean).join(', ').replace(/^./, (c) => c.toUpperCase())}</p>
        <div className="nl-whole nl-facts">
          {[x.name ? x.says : null, x.raised?.says && (/^\d|^Once/i.test(x.raised.says) ? `It came up ${x.raised.says.replace(/^./, (c: string) => c.toLowerCase())}` : x.raised.says), x.holdingUp, x.timeGiven && !/^No time has been given/.test(x.timeGiven) ? cap(x.timeGiven) : null, x.tried, x.proof?.says, clear].filter(Boolean).map((t: string) => <p key={t}>{t}</p>)}
        </div>
      </div>
      <svg className="nl-chev" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 6l6 6-6 6" /></svg>
    </div>
  )
}
