import { useACheckInTakes } from '@/lib/how-long-setup-takes'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Need } from '@/api/today'
import { Button } from '@/components/gw/ui'
import { aSentenceAsARow } from '@/lib/a-sentence-as-a-row'
import { TheReasonYouMissed } from './TheReasonYouMissed'
import { arrangeWhatNeedsYou, FIRST, theNameIn, theSameDetail } from './arrange-what-needs-you'

/** Longer than this, a row shows its start and opens in place for the rest. */
const isLong = (title: string, detail?: string) => title.length > 72 || (detail?.length ?? 0) > 90

const Chevron = () => (
  <svg className="nl-chev" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 6l6 6-6 6" /></svg>
)

/** One thing that needs you. Every word is always on the page; a long one is cut short until it is opened. */
function NeedRow({ n, primary, hidden }: { n: Need; primary: boolean; hidden?: boolean }) {
  const { title, detail } = aSentenceAsARow(n.title, n.detail)
  const long = isLong(title, detail)
  const [open, setOpen] = useState(false)
  const act = <Button kind={primary ? 'primary' : 'quiet'} to={n.action.to}>{n.action.label}</Button>
  return (
    <div className={`ds-row ds-row-dotted${primary ? ' nl-first' : ''}${long ? ` nl-long${open ? ' nl-open' : ''}` : ''}`} role="listitem" hidden={hidden}>
      <i className={`ds-row-dot ${({ ready: 'rec', decide: 'act', look: 'att' } as const)[n.kind] ?? 'act'}`} aria-hidden />
      <div className="ds-row-main">
        <p className="ds-text-card">
          {long
            ? <button type="button" className="ds-row-link" aria-expanded={open} onClick={() => setOpen(v => !v)}>{title}</button>
            : <Link to={n.action.to} className="ds-row-link">{title}</Link>}
        </p>
        {detail && <div className="ds-text-secondary">{detail}</div>}
        {long && <div className="nl-row-act">{act}</div>}
        {n.missedReason && <div className="nl-reason"><TheReasonYouMissed checkInId={n.missedReason.checkInId} given={n.missedReason.given} /></div>}
      </div>
      {long ? <Chevron /> : <div className="ds-row-actions">{act}</div>}
    </div>
  )
}

/** Things that ask for the same press, under one line with how many there are. */
function Group({ tone, title, says, list }: { tone: 'act' | 'att'; title: string; says: string; list: Need[] }) {
  const [open, setOpen] = useState(false)
  const shared = theSameDetail(list)
  if (!list.length) return null
  return (
    <div className={`nl-group${open ? ' nl-open' : ''}`} role="listitem">
      <button type="button" className="nl-group-head" aria-expanded={open} onClick={() => setOpen(v => !v)}>
        <i className={`ds-row-dot ${tone}`} aria-hidden />
        <span className="nl-group-words"><span className="ds-text-card">{title}</span><span className="ds-text-secondary">{shared ?? says}</span></span>
        <span className="nl-count">{list.length}</span>
        <Chevron />
      </button>
      <ul hidden={!open}>
        {list.map(n => (
          <li key={n.key}>
            <span><span className="ds-text-body">{theNameIn(n.title)}</span>{n.detail && n.detail !== shared && <span className="ds-text-secondary">{n.detail}</span>}</span>
            <Button kind="quiet" to={n.action.to} aria-label={`${n.action.label}: ${theNameIn(n.title)}`}>{n.action.label}</Button>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function WhatNeedsYouList({ needs, unfinished }: { needs: Need[]; unfinished: ReactNode }) {
  const [all, setAll] = useState(false)
  const takes = useACheckInTakes()
  const { rows, start, startFirst, starts, endings, notStarted } = arrangeWhatNeedsYou(needs)
  const folds = needs.length > rows.length || rows.length > 6
  /* ONE NAVY BUTTON (Hafsah, 30 September): the first "Start it", unless a setup left unfinished comes before it. */
  const firstStart = start ?? rows.find(n => n.action.label === 'Start it')
  const startCard = start && <div className="ds-rows" role="list" aria-label="Your next check-in"><NeedRow n={start} primary={!unfinished} /></div>
  const hiddenRows = folds ? rows.length - FIRST : 0
  return (
    <>
      {startFirst && startCard}
      {(unfinished || rows.length > 0) && (
        <div className="ds-rows" role="list" aria-label="What needs you">
          {unfinished}
          {rows.map((n, i) => <NeedRow key={n.key} n={n} primary={!unfinished && n === firstStart} hidden={folds && !all && i >= FIRST} />)}
        </div>
      )}
      {hiddenRows > 0 && <Button kind="quiet" onClick={() => setAll(v => !v)}>{all ? 'Show fewer' : `Show the other ${hiddenRows}`}</Button>}
      {!startFirst && startCard}
      {starts.length + endings.length + notStarted.length > 0 && (
        <div className="ds-rows" role="list" aria-label="More that needs you">
          <Group tone="act" title="More check-ins to do" says={takes ? `${takes} each.` : 'They are open now.'} list={starts} />
          <Group tone="act" title="Decide how these check-ins end" says="Their last check-in is done." list={endings} />
          <Group tone="att" title="These haven’t got going" says="People were invited but have not started." list={notStarted} />
        </div>
      )}
    </>
  )
}
