import { aSentenceAsARow } from '@/lib/a-sentence-as-a-row'
import { theMatterWithoutTheClient } from '@/lib/the-matter-without-the-client'
import type React from 'react'
import { Section, Panel, Tag, ProofMark, Table, Placed } from '@/components/gw/ui'
import type { TheCollectionsBoard as TheBoard, TheCollectionsTeamReport, TheCollectionsOwnReport } from '@/lib/collect-whats-owed'
import './pictured-board.css'
import { TheBar, THE_LEGEND } from './TheBar'
import { WhatIsClosing, YourTeamToday } from './TheMorningOnTheBoard'
import type { Need } from '@/api/today'

/**
 * THE COLLECTIONS BOARD, AS PICTURED (Release 2, pull request 2 of 3). The loans type is the kit's loans board
 * (docs/prototype/screens/B5-boards-every-check-in/loans-board.jpg); the fee notes and invoices type takes the same shape in the
 * organisation's own word for the bill. Everything here is what the server served this reader (`collections` on the board), already
 * walled at the server and already worded: this file only lays it out in the picture's order, and words nothing of its own.
 *
 * Order, as the picture draws it: the question and its answer beside What needs you; where they stand; every one, and what shows
 * it; the patterns; follow-up given; what the systems show; where this is heading (served to whoever runs the check-in only).
 */
const GROUP_TONE: Record<string, 'proven' | 'attention' | 'concern' | 'plain'> = {
  paid: 'proven', 'on-track': 'proven', 'behind-in-touch': 'attention', blocked: 'attention', 'not-heard': 'concern', 'on-event': 'plain', 'not-raised': 'plain',
}

/* The width of each column of the table (the loans' six, the bills' eight), so a date such as '15 September' keeps its word whole instead of breaking in the middle of it. */
const LOAN_WIDTHS = ['17%', '13%', '13%', '19%', '19%', '19%']
const FEE_NOTE_WIDTHS = ['13%', '8%', '9%', '8%', '13%', '17%', '16%', '16%']
/* By heading, since a column nobody gave anything for is left out; what is left shares the room, and "Where it stands" gets the most after the item. */
const OFFICE_ITEM_WIDTHS: Record<string, string> = { Item: '26%', Owner: '10%', From: '16%', Due: '12%', 'Where it stands': '26%', 'Raised by': '10%' }

/**
 * THE SHARE, LESS WHAT THIS BOARD ALREADY DRAWS IN A ROW OF ITS OWN (its bills to chase and lines to confirm, which are not on Today).
 * A row of the share is that row where every record it is about is one of the board's rows: a bill, which the board's row names
 * "bill-<id>", an office's item, named "item-<id>", or a line to confirm, by its id. By the record, never by the words.
 *
 * A RISK IS ABOUT ITS ITEM (the 19 December demo run, issue 3). The risk on the spare parts IDEC was drawn twice on the Federal requests
 * board, once as the item's own row and once from Today, because the item's row is "item-<id>" and the risk also names the waits it is
 * about. A risk row is the item's row: its first record is the item, and the rest are the waits that hold it up.
 */
export function theShareLessTheBoardsOwnRows(share: readonly Need[], refs: readonly string[]): Need[] {
  const drawn = new Set(refs)
  const isDrawn = (r: string) => drawn.has(r) || drawn.has(`bill-${r}`) || drawn.has(`item-${r}`)
  return share.filter((n) => !(n.about?.length && (n.aRisk ? isDrawn(n.about[0]) : n.about.every(isDrawn))))
}

type ARoute = { method: 'POST'; path: string; body: Record<string, unknown> }

export function TheCollectionsBoard({ board: c, b = null, share = [], onRecordTheDecision, onAnswer, answering }: { board: TheBoard; /** The whole board as served, for the lead's morning (`theMorning`), served to her alone. */ b?: unknown; /** Today's share for this check-in, for whoever runs it (R7-4, reviewer finding 7); empty for anybody else. */ share?: readonly Need[]; onRecordTheDecision?: () => void; onAnswer?: (route: ARoute) => void; answering?: boolean }) {
  const loans = c.type === 'loans'
  const office = c.type === 'office items'
  /* What else needs her here, from Today's share: everything on it but the bills and lines this panel already draws as its own rows (boards audit C1). */
  /* Each drawn as Today draws it, a long one split into a title and a line under it (recording 21, F2.3: a risk of four sentences stood whole in bold). */
  const fromToday = theShareLessTheBoardsOwnRows(share, [...(c.needsYou.refs ?? []), ...(c.needsYou.toConfirm ?? []).map((q) => q.id)]).map((n) => ({ ...n, ...aSentenceAsARow(n.title, n.detail) }))
  /* The check-in's targets this reader is served, where one has a figure (no other part draws it) or its owner has not joined to see it, in the
     board's own words (D-11-R29-01: Johan's 50 suppliers and that Lerato and Johan had not joined were only on the whole board). */
  const targets = (((b as any)?.objectives ?? []) as any[]).filter((o) => typeof o.target === 'number' || o.notSeenYet)
  return (
    <div className="pb" data-collections-board={c.type}>
      <section className="pb-head" aria-label={c.question}>
        <div>
          <p className="pb-q">{c.question}</p>
          <p className="pb-answer">{c.answer}</p>
          {c.bar && <TheBar of={100} shown={c.bar.proven} said={c.bar.said} label={`${c.bar.proven}% ${office ? 'done' : 'paid'} with proof, and ${c.bar.said}% on somebody’s word only.`} />}
          {!!c.bar?.said && <p className="pb-note">{THE_LEGEND}</p>}
          <p className="pb-note">{c.answerFrom}</p>
        </div>
        {/* An office's "What needs you" is served to whoever runs it only: served empty with no sentence, it is not drawn. */}
        {(c.needsYou.rows.length > 0 || !!c.needsYou.empty || fromToday.length > 0 || (c.needsYou.toConfirm ?? []).length > 0 || targets.length > 0) && <Placed as="What needs you"><Panel heading={c.needsYou.heading}>
          {c.needsYou.rows.length ? c.needsYou.rows.map((r) => (
            <div className="pb-kv-list" key={r.title}>
              <p className="pb-card-h">{r.title}</p>
              <p className="gwui-panel-text">{r.says}</p>
            </div>
          )) : (c.needsYou.empty && !fromToday.length && !targets.length ? <p className="gwui-panel-text">{c.needsYou.empty}</p> : null)}
          {targets.map((o) => (
            <div className="pb-kv-list" key={o.id}>
              <p className="pb-card-h">{o.name}</p>
              <p className="gwui-panel-text">{[o.dueSays, o.notSeenYet].filter(Boolean).join(' ')}</p>
            </div>
          ))}
          {fromToday.map((n) => (
            <div className="pb-kv-list" key={n.key}>
              <p className="pb-card-h">{n.title}</p>
              {n.detail && <p className="gwui-panel-text">{n.detail}</p>}
            </div>
          ))}
          {(c.needsYou.toConfirm ?? []).map((q) => (
            <div className="pb-kv-list" key={q.id} data-to-confirm={q.id}>
              <p className="pb-card-h">{q.title}</p>
              <p className="gwui-panel-text">{q.says}</p>
              {onAnswer && (
                <div className="pb-choices">
                  {q.choices.map((ch) => (
                    <button
                      key={ch.label}
                      type="button"
                      className={`btn ${/^No\b/.test(ch.label) ? 'quiet' : 'sec'}`}
                      disabled={answering}
                      onClick={() => onAnswer(ch.route)}
                    >
                      {ch.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </Panel></Placed>}
      </section>

      {/* Who to chase, and the team's check-ins with a nudge for each, from her morning, served to her alone (boards audit C1). */}
      <WhatIsClosing b={b} />
      <YourTeamToday b={b} />

      <Section heading={c.stand.heading} note={c.stand.total}>
        <div className="pb-cards4">
          {c.stand.groups.map((g) => (
            <Panel key={g.group}>
              <div className="pb-card-top">
                <b>{g.label}</b>
                <Tag tone={g.count ? GROUP_TONE[g.group] : 'plain'}>{g.count}</Tag>
              </div>
              <p className="gwui-panel-text pb-sub">{g.says}</p>
            </Panel>
          ))}
        </div>
      </Section>

      {/* A part with nothing in it and nothing to say is not drawn: a board with no items is served none (withNothingOfWhatItDoesNotHold). */}
      {(c.every.rows.length > 0 || !!c.every.empty) && <Section heading={c.every.heading} note={c.every.note} foot={c.every.foot ?? undefined}>
        {c.every.rows.length ? (
          <Table
            caption={c.every.heading}
            phone="stack"
            minWidth={loans || office ? 720 : 960}
            columns={c.every.columns.map((h, i) => ({ key: `c${i}`, header: h, rowHeader: i === 0, width: office ? OFFICE_ITEM_WIDTHS[h] : (loans ? LOAN_WIDTHS : FEE_NOTE_WIDTHS)[i] }))}
            rows={c.every.rows.map((r) => {
              const officeCells: Record<string, React.ReactNode> = {
                Item: (
                  <>
                    <b>{r.who}</b>
                    {r.amount && <div className="pb-sub">{r.amount}</div>}
                    {/* Each detail as a label over its value, so "How" and "written comments" never read as one clipped phrase. */}
                    {(r.details ?? []).map((d) => <div className="pb-item-detail" key={d.label}><span className="pb-item-detail-label">{d.label}</span><span>{d.value}</span></div>)}
                  </>
                ),
                Owner: r.followsUp,
                From: r.from,
                Due: r.fallsDue,
                'Where it stands': (
                  <>
                    {r.payment.mark !== 'none' && <ProofMark mark={r.payment.mark} />} {r.payment.says}
                    {r.proof.map((p) => <div className="pb-sub pb-proof-line" key={p}>{p}</div>)}
                  </>
                ),
                'Raised by': r.raisedBy,
              }
              const cells: React.ReactNode[] = office
                ? c.every.columns.map((h) => officeCells[h])
                : loans
                ? [
                  <><b>{r.who}</b>{r.amount && <div className="pb-sub">{r.amount}</div>}</>,
                  r.business,
                  r.sales,
                  <>{r.repayment && <Tag tone={r.repayment.tone}>{r.repayment.says}</Tag>}<div className="pb-sub">{r.payment.says}</div></>,
                  r.inTheWay,
                  r.next,
                ]
                : [
                  <><b>{r.who}</b>{theMatterWithoutTheClient(r.who, r.matter) && <div className="pb-sub">{theMatterWithoutTheClient(r.who, r.matter)}</div>}</>,
                  r.number ?? 'Not raised yet',
                  r.amount ?? 'Not said yet',
                  r.followsUp,
                  r.fallsDue,
                  <>
                    {r.payment.mark !== 'none' && <ProofMark mark={r.payment.mark} />} {r.payment.says}
                    {r.proof.map((p) => <div className="pb-sub" key={p}>{p}</div>)}
                  </>,
                  r.inTheWay,
                  r.next,
                ]
              return Object.fromEntries(cells.map((v, i) => [`c${i}`, v]))
            })}
          />
        ) : <Panel><p className="gwui-panel-text">{c.every.empty}</p></Panel>}
      </Section>}

      {(c.patterns.rows.length > 0 || !!c.patterns.empty) && <Section heading={c.patterns.heading} note={c.patterns.note} foot={c.patterns.foot ?? undefined}>
        <Panel>
          {c.patterns.rows.length ? c.patterns.rows.map((p) => (
            <div className="pb-card-top" key={p.title}>
              <div><p className="pb-card-h">{p.title}</p><p className="gwui-panel-text">{p.says}</p></div>
              <Tag tone="action">{p.tag}</Tag>
            </div>
          )) : <p className="gwui-panel-text">{c.patterns.empty}</p>}
        </Panel>
      </Section>}

      {c.followUp && (
        <Section heading={c.followUp.heading}>
          <Panel>
            {c.followUp.rows.length ? c.followUp.rows.map((f) => (
              <div className="pb-kv" key={f.what}><b>{f.what}</b><span>{`${f.howMany}. ${f.whatFollowed}`}</span></div>
            )) : <p className="gwui-panel-text">{c.followUp!.empty}</p>}
          </Panel>
        </Section>
      )}

      {c.systems && (
        <Section heading={c.systems.heading}>
          <Panel><p className="gwui-panel-text">{c.systems.says}</p></Panel>
        </Section>
      )}

      {c.heading && (
        <Section heading={c.heading.heading}>
          <div className="pb-heading">
            <div>
              <h3 className="pb-small-h">Your choices</h3>
              {c.heading.outcomes.length ? c.heading.outcomes.map((o) => (
                <div className="pb-outcome" key={o.says}>{o.says}<span className="pb-outcome-sub">{o.more}</span></div>
              )) : <p className="gwui-panel-text">{c.heading.outcomesSays}</p>}
            </div>
            <div>
              <h3 className="pb-small-h">Why</h3>
              {c.heading.signals.length ? c.heading.signals.map((s) => (
                <div className="pb-signal" key={s.says} style={{ gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 12, alignItems: 'start' }}>
                  <span><b>{s.says}</b><span className="pb-sub">{` ${s.from}.`}</span></span>
                  <Tag tone={s.tone === 'concern' ? 'concern' : 'attention'}>{s.tone === 'concern' ? 'Concern' : 'Watch'}</Tag>
                </div>
              )) : <p className="gwui-panel-text">{c.heading.signalsSays}</p>}
              <Panel heading="What you still need to find out"><p className="gwui-panel-text">{c.heading.whatWouldSettleIt}</p></Panel>
              <div className="pb-decides">
                <b>{c.heading.whoDecides}</b>
                {onRecordTheDecision && <button type="button" className="btn sec" onClick={onRecordTheDecision}>Record the decision</button>}
              </div>
            </div>
          </div>
        </Section>
      )}
    </div>
  )
}

/** The team's report on the bills, in the full shape, as the server words it (to whoever runs the check-in). */
export function TheCollectionsTeamReportSections({ r }: { r: TheCollectionsTeamReport }) {
  return (
    <div className="pb" data-collections-report="team">
      {/* The page's own title is the report's title (ThePicturedTeamReport). */}
      <Section heading="In short">
        <div className="pb-in-short">{r.inShort.map((x) => <p className="pb-read" key={x}>{x}</p>)}</div>
      </Section>
      <Section heading="What moved"><Panel>{r.whatMoved.map((x) => <p className="gwui-panel-text" key={x}>{x}</p>)}</Panel></Section>
      <Section heading="What each person said">
        <Panel>
          {r.eachPerson.map((p) => (
            <div className="pb-kv" key={p.who}><b><ProofMark mark={p.mark} /> {p.who}</b><span>{p.says}</span></div>
          ))}
        </Panel>
      </Section>
      <Section heading="Where people see it differently"><Panel>{r.seeItDifferently.map((x) => <p className="gwui-panel-text" key={x}>{x}</p>)}</Panel></Section>
      <Section heading="What this report can’t tell you"><Panel>{r.cantTell.map((x) => <p className="gwui-panel-text" key={x}>{x}</p>)}</Panel></Section>
      <Section heading="What I don’t know yet">
        <Panel>{r.dontKnowYet.length ? r.dontKnowYet.map((x) => <p className="gwui-panel-text" key={x}>{x}</p>) : <p className="gwui-panel-text">Nothing is missing.</p>}</Panel>
      </Section>
    </div>
  )
}

/** Each person's own report on their own bills, as the server words it. */
export function TheCollectionsOwnReportSections({ r }: { r: TheCollectionsOwnReport }) {
  return (
    <div className="pb" data-collections-report="own">
      <Section heading={r.title}>
        <Panel heading="In short">{r.inShort.map((x) => <p className="gwui-panel-text" key={x}>{x}</p>)}</Panel>
      </Section>
      <Section heading="What moved"><Panel>{r.whatMoved.map((x) => <p className="gwui-panel-text" key={x}>{x}</p>)}</Panel></Section>
      {r.forYouToDo.length > 0 && <Section heading="For you to do"><Panel>{r.forYouToDo.map((x) => <p className="gwui-panel-text" key={x}>{x}</p>)}</Panel></Section>}
      {r.dontKnowYet.length > 0 && <Section heading="What I don’t know yet"><Panel>{r.dontKnowYet.map((x) => <p className="gwui-panel-text" key={x}>{x}</p>)}</Panel></Section>}
    </div>
  )
}
