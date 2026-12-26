import { aFirstName } from '@/lib/a-first-name'
import { OpenRow, OpenRows } from '@/components/gw/ui/OpenRow'
import { Link } from 'react-router-dom'
import { howLongAgo } from './in-plain-words'

type Any = any
const firstName = (n: string | null | undefined) => aFirstName(n) || 'Somebody'
/** Something somebody raised in their own words, with no stage and nothing filed on it: read as who said what, never as an "incident" with a title cut out of a sentence. */
export const onlySaid = (rows: Any[]) => rows.length > 0 && rows.every((r) => r.said && !r.stage && !(r.evidence ?? []).length && !r.next)

export function WhatPeopleRaised({ rows, me, today, groundId }: { rows: Any[]; me: string | null; today: string; groundId: string }) {
  return (
    <OpenRows label="What people raised">
      {rows.map((r) => {
        const mine = !!me && (r.saidByParticipantId ?? r.ownerParticipantId) === me
        const who = mine ? 'You' : firstName(r.owner ?? r.saidBy)
        const facts = Object.entries(r.fields ?? {}).filter(([, v]) => String(v ?? '').trim()) as [string, string][]
        return (
          <OpenRow key={r.id} round letters={mine ? 'You' : r.owner ?? who} name={who} side={r.lastSaidOn ? howLongAgo(today, String(r.lastSaidOn)) : null} sub={`“${String(r.said).replace(/^[“"]|[”"]$/g, '')}”`}>
            {facts.map(([k, v]) => <p key={k}><b>{k}:</b> {v}</p>)}
            <p>{r.nextSays ?? 'Nobody has said what happens next.'}</p>
            <Link className="gwui-plain-link" to={`/grounds/${groundId}`}>Something wrong? Tell the check-in</Link>
          </OpenRow>
        )
      })}
    </OpenRows>
  )
}
