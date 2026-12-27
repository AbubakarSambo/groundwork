import { aSentenceAsARow } from '@/lib/a-sentence-as-a-row'
import { theMatterWithoutTheClient } from '@/lib/the-matter-without-the-client'
import type { ReactNode } from 'react'
import { Section, Panel, ProofMark, Table, Placed } from '@/components/gw/ui'
import type { TheMatterBoard as TheBoard } from '@/lib/collect-whats-owed'
import './pictured-board.css'
import { WhatIsClosing, YourTeamToday } from './TheMorningOnTheBoard'
import type { Need } from '@/api/today'
import { Button } from '@/components/gw/ui'
import { WhereThisIsHeading, StillOpen } from './ThePicturedSalesBoard'
import { ContradictionsSection } from '../TheSwitchboardsSections'

/**
 * THE MATTER BOARD, AS PICTURED (Release 2, pull request 3 of 3; the kit's matter board,
 * docs/prototype/screens/B5-boards-every-check-in/matter-board.jpg). Everything here is what the server served this reader (`matter`
 * on the board), already walled at the server and already worded: this file only lays it out in the picture's order, and words
 * nothing of its own.
 *
 * Order, as the picture draws it: what the check-in covers; where each matter stands, with one line for its fees, beside what you
 * need to decide (whoever runs it only); what changed this week and what it changed, each line marked by how it is known, with the
 * legend under it.
 */
export function TheMatterBoard({ board: m, b = null, share = [], renderActions, onRecordTheDecision }: {
  board: TheBoard
  /**
   * What needs whoever runs it in this check-in: Today's share for it (lib/the-leads-share-of-today; R7-4, reviewer finding 7), drawn
   * whole under "What you need to decide", each row with the board's buttons where it came from the board's rows. The board builds no
   * list of its own, so it and Today list the same things. Empty for anybody else.
   */
  share?: readonly Need[]
  /** The whole board as served: the lead's morning (`theMorning`) and where this is heading, both served to her alone. */
  b?: any
  /** The board's own action buttons for a decision (BoardPage's ActionButtons). */
  renderActions?: (action: any) => ReactNode
  onRecordTheDecision?: () => void
}) {
  return (
    <div className="pb" data-matter-board>
      <section aria-label={m.question}>
        <p className="pb-q">{m.question}</p>
        <p className="pb-answer">{m.intro}</p>
        {m.matters.length ? (
          <Placed as="Every matter"><Table
            caption="Where each matter stands, with one line for its fees"
            phone="stack"
            minWidth={640}
            columns={[
              { key: 'matter', header: 'Matter', rowHeader: true, width: '24%' },
              { key: 'stands', header: 'Where it stands', width: '38%' },
              { key: 'fees', header: 'Its fees' },
            ]}
            rows={m.matters.map((x) => ({
              matter: x.name,
              stands: x.stands,
              fees: <>{x.feeMark !== 'none' && <ProofMark mark={x.feeMark} />} {x.fees}</>,
            }))}
          /></Placed>
        ) : <p className="pb-answer">{m.mattersEmpty}</p>}
        <p className="pb-note">{m.feesNote}</p>
      </section>

      {m.decide && (
        <Section heading={m.decide.heading}>
          <Panel>
            {share.length ? share.map((n) => ({ ...n, ...aSentenceAsARow(n.title, n.detail) })).map((n) => (
              <div className="pb-kv-list" key={n.key}>
                <p className="pb-card-h">{n.title}</p>
                {n.detail && <p className="gwui-panel-text">{n.detail}</p>}
                {/* What she can do about it, as every board draws it (boards audit M4): the board's own buttons, or the way to where it is settled. */}
                {renderActions && <div className="pb-issue-acts">{n.boardAction ? renderActions(n.boardAction) : <Button kind="quiet" to={n.action.to}>{n.action.label}</Button>}</div>}
              </div>
            )) : (m.decide.empty ? <p className="gwui-panel-text">{m.decide.empty}</p> : null)}
          </Panel>
        </Section>
      )}

      {/* What is still open and the person handling it can settle, straight after what you need to decide, as every board draws it. */}
      {b && <StillOpen b={b} />}

      {/* What is due in the next seven days and who has it, and the team's check-ins with a nudge for each, from her morning (boards audit M1). */}
      <WhatIsClosing b={b} />
      <YourTeamToday b={b} />

      {/* Where one person's own record says two different things, as the server served it to this reader (it walls them). */}
      {!!b?.contradictions?.length && <ContradictionsSection rows={b.contradictions} />}

      <Section heading={m.changed.heading} foot={m.changed.note}>
        {m.changed.rows.length ? (
          <>
            <Table
              caption="What changed this week, one row for each line"
              phone="stack"
              minWidth={640}
              columns={[
                { key: 'who', header: 'Who and what about', rowHeader: true, width: '20%' },
                { key: 'said', header: 'What was said' },
                { key: 'known', header: 'How it is known', width: '24%' },
                ...(m.changed.rows.some((r) => r.itChanged) ? [{ key: 'changed', header: 'What it changed', width: '24%' }] : []),
              ]}
              rows={m.changed.rows.map((r) => ({
                who: theMatterWithoutTheClient(r.who, r.matter, false) ? `${r.who}, on ${theMatterWithoutTheClient(r.who, r.matter, false)}` : r.who,
                said: r.said,
                known: <><ProofMark mark={r.mark} /> {r.markSays}</>,
                changed: r.itChanged,
              }))}
            />
            <div className="pb-legend" role="list" aria-label="How each line is known">
              {m.changed.legend.map((l) => (
                <span role="listitem" key={l.mark}><ProofMark mark={l.mark} /> {l.says}</span>
              ))}
            </div>
          </>
        ) : <Panel><p className="gwui-panel-text">{m.changed.empty}</p></Panel>}
      </Section>

      {/* Where this is heading, as the prototype's matter board and the collections board have it (boards audit M5). */}
      {b?.whereThisIsHeading && <WhereThisIsHeading b={b} onRecordTheDecision={onRecordTheDecision ?? (() => undefined)} readOnly={!onRecordTheDecision} />}
    </div>
  )
}
