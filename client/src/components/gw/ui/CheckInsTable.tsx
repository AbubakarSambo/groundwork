import React from 'react'
import { Link } from 'react-router-dom'
import { lettersOf } from './OpenRow'
import './gw-ui.css'

/**
 * CHECK-INS TABLE (prototype: check-ins.txt, C1, U.5 group 2) - "You run", "You're in", "Other
 * check-ins" and "Finished" on the check-ins list. A `Panel` with no inside padding, holding a
 * plain table: "Check-in" (the name, a link, with what it's about underneath), "What it's for",
 * "Needs you" (a `Tag`) and "Where it stands" (a link where the prototype gives one, with a second
 * quieter line underneath). The whole row opens the check-in; a phone stacks it into a card.
 */
export function CheckInsTable({ label, children }: { label: string; children: React.ReactNode }) {
  return <div role="list" aria-label={label} className="nl-ors">{children}</div>
}

/** What a check-in needs from the reader. Their own turn is a green dot, read out as "Your turn"; anything else is a word. */
export const WhatItNeeds = ({ text, children }: { text: string; children: React.ReactNode }) => (text === 'Your turn' ? <span className="nl-yours"><span className="gwui-sr-only">Your turn</span></span> : <>{children}</>)

export function CheckInRow({ to, name, about, forWhat, needs, stands, standsTo, also, onClick }: {
  to: string
  name: string
  about?: React.ReactNode
  forWhat: React.ReactNode
  needs?: React.ReactNode
  stands: React.ReactNode
  standsTo?: string
  also?: React.ReactNode
  onClick?: () => void
}) {
  return (
    <div role="listitem" className="nl-or nl-ci" onClick={onClick}>
      <span className="nl-tile" aria-hidden>{lettersOf(name)}</span>
      <div className="nl-or-main">
        <p className="nl-deal-top"><Link to={to} className="gwui-ci-table-name" onClick={e => e.stopPropagation()}>{name}</Link>{needs}</p>
        <p>{standsTo ? <Link to={standsTo} onClick={e => e.stopPropagation()}>{stands}</Link> : stands}{also && <>{typeof stands === 'string' && !/[.!?]$/.test(stands) ? '. ' : ' '}{also}</>}</p>
        <p className="nl-about">{about}{about && forWhat ? ' ' : null}{forWhat}</p>
      </div>
    </div>
  )
}
