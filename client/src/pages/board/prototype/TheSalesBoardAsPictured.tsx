import { theServersNow } from '@/lib/a-date-reads-the-same-everywhere'
import { TheGoal } from '../new/TheGoal'
import { TheWorkList } from '../new/TheWorkList'
import { saidPlainly } from '../new/in-plain-words'
import { theDayARowSays, notOpenedYet } from '@/components/gw/TheReportIsAListOfSessions'
/**
 * THE SALES BOARD AS PICTURED (Hafsah, 21 November 2026), ON THE DESIGN SYSTEM (journey 3, 23 November 2026).
 *
 * The prototype's sales board as whoever runs it reads it (docs/prototype/screens/B5-the-board/board-as-lead.txt): its sections in its
 * order and its words, with real data in its slots. On 21 November it was a one-to-one port of the prototype's markup; on 23 November it
 * was rebuilt from the shared building blocks (Section, Panel as the card, EdgeRow as the row, Table, Tag, Button, Empty), so it reads
 * with the same spacing, sizes and buttons as every rebuilt page. Only the deal grid's thirty days keep the prototype's own markup and
 * its stylesheet (the-prototype-boards.css, scoped to .gw-proto): no block draws that picture yet.
 *
 * The header, the tabs and "Last updated" are the board's frame (../TheBoardFrame.tsx), drawn by BoardPage round this.
 *
 * Every slot is filled from the board the server served this reader, after every privacy wall (board.service.ts). Nothing here decides
 * who may read what.
 */
import { useMemo, useState, type ReactNode } from 'react'
import { Section, Panel, EdgeList, EdgeRow, Button, Tag, Table, Empty, Placed } from '@/components/gw/ui'
import { useQuery } from '@tanstack/react-query'
import { checkInLinksApi } from '@/api/check-in-links'
import { reportsApi } from '@/api/reports'
import { WhatNeedsYou, TheTeamToday, Blockers, WhatKeepsComingUp, ReportedAgainstTheCriteria, WhoCheckedIn, firstName, calledOn, capital } from './the-board-sections'
import {
  dealsByGroup, WhereItIs, aShortDay, isoDay, useWhatNeedsYou, TheGoalAsItStands,
  theLastSessionThisWeek, weekNumberOf, ISSUE_STEPS, WhereThisIsHeading,
} from '../pictured/ThePicturedSalesBoard'
import './the-prototype-boards.css'

type Any = any

/** board-as-lead.txt, under the tab bar: one sentence, owned by the board's frame. */
export { THE_BOARD_ONLY_CHANGES } from '../TheBoardFrame'

const DAY = 86_400_000

/** The prototype's speech mark, for "Ask" in the header and the Ask bar at the foot. */
export function SpeechMark({ size }: { size: number }) {
  return (
    <svg className="ico-s" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
    </svg>
  )
}

/**
 * THE DEAL GROUPS, IN THE PROTOTYPE'S ORDER AND WORDS ("Likely by 30 September", "Possible", "Next quarter", "Cooling", "Cold"), each
 * with the prototype's short reason. The server decides which group each deal is in. A group the server adds that the prototype does
 * not draw (a sale said to be won with nothing shown yet) keeps the server's own heading and reason, after the prototype's.
 */
export function theGroupWords(group: string, ends: string | null): { heading: string; reason: string } | null {
  switch (group) {
    case 'likely': return { heading: ends ? `Likely by ${ends}` : 'Likely', reason: 'Every criterion proven or close, a date before the end, recent contact' }
    case 'possible': return { heading: 'Possible', reason: 'Moving, but missing a criterion or recent contact' }
    case 'next-quarter': return { heading: 'Next quarter', reason: ends ? `Real, but the buying date is after ${ends}` : 'Real, but the buying date is after the end' }
    case 'cooling': return { heading: 'Cooling', reason: 'Contact thinning and nothing booked' }
    case 'cold': return { heading: 'Cold', reason: 'The stall rule you set says drop it' }
    default: return null
  }
}
export const GROUP_ORDER = ['likely', 'possible', 'next-quarter', 'cooling', 'cold']

/** "30 September", as the prototype writes the end of the period. */
export function aLongDay(at: string | null | undefined): string | null {
  if (!at) return null
  const d = new Date(at)
  if (Number.isNaN(d.getTime())) return null
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' }).format(d)
}

/**
 * THE THIRTY WEEKDAYS OF THE DEAL GRID: six weeks of Monday to Friday, this week the fifth, so the last week shows what is booked
 * ahead (the prototype's 24 Aug to 2 Oct around Wednesday 23 September). Each is an ISO day.
 */
export function theThirtyWeekdays(today: string): string[] {
  const monday = new Date(`${today}T12:00:00Z`)
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7) - 4 * 7)
  const out: string[] = []
  for (let w = 0; w < 6; w++) for (let d = 0; d < 5; d++) out.push(new Date(monday.getTime() + (w * 7 + d) * DAY).toISOString().slice(0, 10))
  return out
}

/** A weekend day counts on the Friday before it, so contact on a Saturday is never dropped from the grid. */
export function aWeekdayFor(day: string): string {
  const d = new Date(`${day.slice(0, 10)}T12:00:00Z`)
  const back = d.getUTCDay() === 6 ? 1 : d.getUTCDay() === 0 ? 2 : 0
  return new Date(d.getTime() - back * DAY).toISOString().slice(0, 10)
}

/** What each of a deal's thirty weekdays holds, from its own contact history, its booked next step and today. */
export type ADay = { fill: 'empty' | 'proof' | 'said' | 'booked' | 'ahead'; today: boolean }
export function theDays(r: Any, days: string[], today: string): ADay[] {
  const contact = new Map<string, 'proof' | 'said'>()
  for (const c of r.contactHistory ?? []) {
    const on = aWeekdayFor(String(c.on))
    if (/proof/i.test(c.how ?? '')) contact.set(on, 'proof')
    else if (!contact.has(on)) contact.set(on, 'said')
  }
  const booked = r.due ? aWeekdayFor(String(r.due)) : null
  return days.map((day) => ({
    fill: contact.get(day) ?? (day === booked && day >= today ? 'booked' : day > today ? 'ahead' : 'empty'),
    today: day === today,
  }))
}


/** The mark beside the stage: filled where a document, a photo or a payment shows it, ringed where it is somebody's word. */
export const aMarkFor = (r: Any) => (r.mark === 'proven' || r.paymentRecord || r.signedOrder ? 'mk rec' : 'mk said')

export interface TheSalesBoardAsPicturedProps {
  b: Any
  groundId: string
  /** The check-in itself (GET /grounds/:id), for its schedule. */
  ground: Any
  sessionRows: Any[]
  /** Who is reading: whoever runs it, an admin who only reads, or a person in it. */
  reader: 'lead' | 'reader' | 'participant'
  /** The engine's own buttons for one thing that needs the lead (the board page's ActionButtons). */
  renderActions: (action: Any) => ReactNode
  onRecordTheDecision: () => void
  navigate: (to: string) => void
}

export function TheSalesBoardAsPictured(p: TheSalesBoardAsPicturedProps) {
  const { b, groundId } = p
  /* Now by the product's clock, never the browser's: the week number and "this week" are the server's (D-338A, 20-day run). */
  const now = useMemo(() => theServersNow(), [])
  const today = isoDay(now)
  const lead = p.reader === 'lead'
  const deals = (b.workRecords ?? []).find((s: Any) => s.section === 'Deal grid') ?? null
  const dealRows: Any[] = (deals?.rows ?? []).filter((r: Any) => r.kind === 'deal')
  const groups = dealsByGroup(deals)
  const needs = useWhatNeedsYou({ b, groundId, deals, sessionRows: p.sessionRows, readOnly: !lead })


  /* ---------------------------------------------------------------- the question, the answer and the gap */
  const aim = (b.objectives ?? []).find((o: Any) => !o.ownerParticipantId && o.target != null) ?? null
  const gap = b.toCloseTheGap ?? null

  /* ---------------------------------------------------------------- the deals, in their groups */
  const byId = new Map(dealRows.map((r) => [r.id, r]))
  const servedGroups: Any[] = deals?.groups ?? []
  const groupOrder = [...GROUP_ORDER.filter((g) => servedGroups.some((x) => x.group === g) || (groups[g] ?? []).length), ...servedGroups.map((x) => x.group).filter((g: string) => !GROUP_ORDER.includes(g))]
  const rowsOf = (g: string): Any[] => {
    const ids: string[] = servedGroups.find((x) => x.group === g)?.rowIds ?? (groups[g] ?? []).map((r) => r.id)
    return ids.map((id) => byId.get(id)).filter(Boolean)
  }
  const inOrder = groupOrder.flatMap(rowsOf)

  const sameDayAs = (a: string, d: Date) => isoDay(new Date(a)) === isoDay(d)
  /* A finished session is dated by the day it finished (theDayARowSays, the board's closedOn), as every other Reports list dates it (D-08-R20-02). */
  const dayOf = (r: Any): string | null => theDayARowSays(r, (b.phaseSpine?.sessions ?? []).find((s: Any) => s.n === r.sessionNumber))
  const reportTitle = (r: Any) => {
    const on = dayOf(r)
    if (!on) return `Check-in ${r.sessionNumber}`
    const day = aShortDay(on)
    const when = sameDayAs(on, now) ? `Today, ${day}` : sameDayAs(on, new Date(now.getTime() - DAY)) ? `Yesterday, ${day}` : day
    /* Two sessions on one day are told apart by their number (the coordinator's check of 21 November: two "Yesterday, 20 Nov" rows). */
    const twin = p.sessionRows.some((x) => x !== r && dayOf(x) && isoDay(new Date(dayOf(x)!)) === isoDay(new Date(on)))
    return twin ? `${when}, check-in ${r.sessionNumber}` : when
  }
  const movedOn = (r: Any): string => {
    const said = r.opened ? (b.whatMovedEachDay ?? {})[isoDay(new Date(r.opened))] : null
    return said ? ` ${said}` : ''
  }
  const written = theLastSessionThisWeek(b, now)
  const week = weekNumberOf(now)
  const [firstReport, secondReport] = p.sessionRows

  /* ---------------------------------------------------------------- the other teams, from the links the board already reads */
  const { data: links } = useQuery({ queryKey: ['check-in-links', groundId], queryFn: () => checkInLinksApi.get(groundId), staleTime: 30_000, retry: false })
  const waiting: Any[] = (links as Any)?.waitingOnOtherTeams ?? []
  const elsewhere = new Set(waiting.map((w) => w.id))
  const blockers: Any[] = (b.blockers ?? []).filter((x: Any) => x.state !== 'cleared' && !elsewhere.has(x.id))

  /* ---------------------------------------------------------------- over time, from the record */
  const workPlan: Any[] = b.workPlan ?? []
  const coaching: Any[] = (b.coaching?.eachPerson ?? []).filter((c: Any) => (c.probe ?? []).length || (c.encourage ?? []).length)
  const commitments: Any[] = (b.obligations ?? []).filter((o: Any) => (o.promised ?? []).length)
  const risks: Any[] = b.risks ?? []
  const lost: Any[] = Array.isArray(deals?.lost) ? deals.lost : []
  /* What changed at the end of each session, the same rounds the Report tab reads. */
  const { data: rounds } = useQuery({ queryKey: ['report-rounds', groundId], queryFn: () => reportsApi.rounds(groundId), enabled: !!groundId, retry: false })
  const moved: Any[] = rounds?.moved ?? []

  /* Deals somebody says are won, with nothing to show it yet: the one thing a sales lead can turn into a real sale today. */
  const saidWon: Any[] = groups['said-won'] ?? []
  const whoSaid = [...new Set(saidWon.map((r) => firstName(r.owner)).filter(Boolean))]
  /* Somebody on the team reads what they can do about their own. */
  const mineToProve = b.canEditFrame === false ? saidWon.filter((r) => r.ownerParticipantId && r.ownerParticipantId === b.myParticipantId) : []
  const unproven = mineToProve.length ? `You said ${mineToProve.length === 1 ? `${capital(mineToProve[0].name)} is won` : `${mineToProve.length} deals are won`}. Add a photo of the order or the payment.` : b.canEditFrame === false ? null : saidWon.length ? `${whoSaid.length === 1 ? `${whoSaid[0]} says` : 'The team says'} ${saidWon.length === 1 ? `${capital(saidWon[0].name)} is won` : `${saidWon.length} deals are won`}. Ask for proof.` : null

  /* A figure against its whole, as a share of 100 SVG units (the design system's bar). */
  const nameIn = (pid: string | null | undefined, who: string | null | undefined) => (pid && pid === b.myParticipantId ? 'You' : firstName(who))
  const helpLines: string[] = (() => {
    const h = b.helpNobodyMentioned
    return Array.isArray(h?.rows) ? h.rows.map((r: Any) => r.says ?? r.text ?? String(r)) : Array.isArray(h?.lines) ? h.lines : h?.says ? [h.says] : []
  })()

  /*
   * JOURNEY 3, ON THE DESIGN SYSTEM (Hafsah, 23 November 2026). The prototype's sections, in its order and its words, each drawn from the
   * shared blocks: a section is its title, one line, the content and at most one action; a card holds one thing; a row's actions are
   * links on its right; an empty part is one line or nothing. The header, the tabs and "Last updated" are the board's frame
   * (TheBoardFrame.tsx). Only the deal grid keeps the prototype's own markup, the thirty days being a picture no block draws.
   */
  return (
    <>
      {(b.headline || aim) && (
        <TheGoal b={b} aim={aim} today={today} quiet={(groups.cooling ?? []).length + (groups.cold ?? []).length} unproven={unproven} legend={aim?.fromTheDeals ? [
          { n: aim.fromTheDeals.proven ?? 0, says: 'paid', tone: 'good' }, { n: aim.fromTheDeals.shown ?? 0, says: 'on a signed order', tone: 'soon' },
          { n: Math.max(0, (aim.fromTheDeals.sold ?? 0) - (aim.fromTheDeals.proven ?? 0) - (aim.fromTheDeals.shown ?? 0)), says: 'still need proof', tone: 'warn' },
        ] : undefined}>
          {b.headline?.answer && <p>{saidPlainly(b.headline.answer)}</p>}
          <TheGoalAsItStands b={b} aim={aim} cls={{ label: 'ds-text-secondary', goal: 'ds-text-body', said: 'ds-text-body' }} />
          {gap?.says && <p>{saidPlainly(gap.says)}</p>}
          {gap?.heading && gap.deals.length > 0 && (
            <div>
              <p><b>{gap.heading}</b></p>
              <ul className="ds-list ds-text-body">{gap.deals.map((d: Any) => <li key={d.id}>{[d.name, d.owner && firstName(d.owner)].filter(Boolean).join(', ')}</li>)}</ul>
            </div>
          )}
          <p>There are no chances of closing here yet. They need a quarter of this team’s own results.</p>
        </TheGoal>
      )}
      {(aim?.assumes ?? []).length > 0 && (
        <Placed as="What this target assumes"><Panel as="section" id="assumes" heading={`What the target of ${Number(aim.target).toLocaleString('en-GB')} assumes`}>
          <ul className="ds-list ds-text-body">
            {aim.assumes.map((a: string) => <li key={a}>{a}</li>)}
          </ul>
          <p className="ds-text-secondary">If one of these stops being true, the target needs a second look.</p>
        </Panel></Placed>
      )}
      <WhatNeedsYou b={b} needs={needs} lead={lead} renderActions={p.renderActions} />
      {deals && (
        <Section heading="Every deal, day by day">
          {inOrder.length === 0 ? <Empty>No deals yet. They show up here as people name them in their check-ins.</Empty>
            : <TheWorkList section={{ ...deals, rows: inOrder }} today={today} me={b.myParticipantId ?? null} mineFirst={b.canEditFrame === false} groundId={groundId} one="deal" many="deals" onTellTheCheckIn={() => p.navigate(`/grounds/${groundId}`)} />}
        </Section>
      )}
      <TheTeamToday b={b} groundId={groundId} lead={lead} records={dealRows} today={today} />
      <Blockers b={b} blockers={blockers} records={dealRows} />
      <WhatKeepsComingUp b={b} />
      <ReportedAgainstTheCriteria b={b} />
      {/* Already under each name in Your team. */}
      {!(b.eachPersonToday ?? []).length && <WhoCheckedIn b={b} />}
      {(moved.length > 0 || workPlan.length > 0 || coaching.length > 0 || commitments.length > 0 || risks.length > 0 || lost.length > 0) && (
        <Placed as="Over time"><details className="ds-fold">
          <summary><span className="ds-text-section">Over time</span><span className="ds-btn ds-btn-link">Show</span></summary>
          <div className="ds-fold-body">
            {moved.length > 0 && (
              <Section heading="What changed" note="Work, response, adaptation, result: week by week.">
                <div role="list" aria-label="What changed">
                  {moved.map((m) => (
                    <div key={`${m.sessionNumber}-${m.takenAt}`} className="ds-when" role="listitem">
                      <span className="ds-text-secondary"><b>{m.sessionNumber != null ? `Session ${m.sessionNumber}` : aShortDay(m.takenAt)}</b></span>
                      <span className="ds-text-body">{m.says}</span>
                    </div>
                  ))}
                </div>
              </Section>
            )}
            {workPlan.length > 0 && (
              <Section heading="Work plan, against what happened" note="Where it moved, and whether it was re-agreed.">
                <Table caption="Work plan, against what happened" onPanel={false} phone="stack"
                  columns={[{ key: 'says', header: 'What', rowHeader: true }, { key: 'who', header: 'Who', width: '20%' }, { key: 'when', header: 'When', width: '20%' }]}
                  rows={workPlan.map((w) => ({ says: w.says, who: nameIn(w.participantId, w.who), when: w.when ?? '' }))} />
              </Section>
            )}
            {coaching.length > 0 && (
              <Section heading="Coaching, and whether it changed anything" note="Judged by what changed in the weeks after.">
                <div className="ds-grid ds-grid-3">
                  {coaching.map((c) => (
                    <Panel as="section" key={c.participantId} heading={calledOn(b)(c.participantId, c.who)}>
                      {[...(c.probe ?? []), ...(c.encourage ?? [])].map((l: string) => <p key={l} className="ds-text-secondary">{l}</p>)}
                    </Panel>
                  ))}
                </div>
              </Section>
            )}
            {commitments.length > 0 && (
              <Section heading="Commitments" note="What each person agreed, how it’s going, and what they said they’ll do next.">
                <Table caption="Commitments" onPanel={false} phone="stack"
                  columns={[{ key: 'who', header: 'Who', rowHeader: true, width: '15%' }, { key: 'promised', header: 'What they agreed' }, { key: 'waits', header: 'Who waits for it' }]}
                  rows={commitments.map((o) => ({ who: nameIn(o.participantId, o.who), promised: o.promised.join(' '), waits: (o.othersWaitFor ?? []).join(' ') }))} />
              </Section>
            )}
            {risks.length > 0 && (
              <Section heading="Risks" note="What could stop the goal, with what the proof shows.">
                <div className="ds-grid ds-grid-3">
                  {risks.map((x) => (
                    <Panel key={x.id}>
                      <p className="ds-text-body">{x.says}</p>
                      {x.because && <p className="ds-text-secondary">{x.because}</p>}
                    </Panel>
                  ))}
                </div>
              </Section>
            )}
            {lost.length > 0 && (
              <Section heading="Lost deals, and why" note="A reason with no source stays unverified.">
                <Table caption="Lost deals, and why" onPanel={false} phone="stack"
                  columns={[
                    { key: 'name', header: 'Deal', rowHeader: true }, { key: 'who', header: 'Who' }, { key: 'on', header: 'When' },
                    { key: 'reason', header: 'Why' }, { key: 'from', header: 'Where the reason comes from' }, { key: 'lesson', header: 'The lesson' },
                  ]}
                  rows={lost.map((l) => ({
                    name: l.name, who: nameIn(l.ownerParticipantId, l.owner), on: aShortDay(`${l.on}T12:00:00Z`),
                    reason: l.reason ?? 'Unknown', from: l.reasonFrom ?? 'No reason given', lesson: l.lesson ?? 'Every lost deal needs a reason',
                  }))} />
              </Section>
            )}
          </div>
        </details></Placed>
      )}
      {firstReport && (
        <Section heading="Reports" note="Every check-in has two: each person’s own, and the team’s once you share it." action={<Button kind="quiet" to={`/grounds/${groundId}?tab=report`}>Every check-in</Button>}>
          <EdgeList label="Reports">
            {[firstReport, 'this-week', secondReport].filter(Boolean).map((r: Any) => {
              /* Before the first check-in opens there is no week under way, and a check-in not opened says only that (D-244W). */
              const notOpened = r === 'this-week' ? null : notOpenedYet((b.phaseSpine?.sessions ?? []).find((s: Any) => s.n === r.sessionNumber))
              if (r === 'this-week' && notOpenedYet((b.phaseSpine?.sessions ?? []).find((s: Any) => s.n === firstReport.sessionNumber))) return null
              if (notOpened) return <EdgeRow key={r.sessionNumber} title={`Check-in ${r.sessionNumber}`} detail={notOpened} />
              if (r === 'this-week') return (
                <EdgeRow key="week" title="This week" detail={`Week ${week} so far.${written ? ` Written ${written}.` : ''}`}
                  actions={<Button kind="quiet" to={`/grounds/${groundId}/report/week`}>Preview</Button>} />
              )
              /* The one count, as served for this session (session-rows.ts, howManyCheckedIn), never counted here. */
              return (
                <EdgeRow key={r.sessionNumber} title={reportTitle(r)} detail={`${r.answered} of ${r.total} checked in.${movedOn(r)}`}
                  actions={<>
                    <Tag tone={r.shared ? 'proven' : 'attention'}>{r.shared ? 'Shared' : 'Not shared'}</Tag>
                    {r.shared
                      ? <Button kind="quiet" to={`/grounds/${groundId}/session/${r.sessionNumber}`}>Open</Button>
                      : <Button kind="quiet" to={`/grounds/${groundId}?tab=report`}>{lead ? 'Share it' : 'Open'}</Button>}
                  </>} />
              )
            })}
          </EdgeList>
        </Section>
      )}
      {helpLines.length > 0 && (
        <Section heading="Help nobody mentioned" note="You see the help, not who said it.">
          {helpLines.map((l) => <p key={l} className="ds-text-body">{l}</p>)}
        </Section>
      )}
      {/* Only what the links between check-ins hold. Waiting on somebody outside them (Amani on Baraka in Operations) is under Blockers, so
          the empty part is not drawn: "Nothing is waiting on another team" was untrue beside it (release test, 21 November 2026, bug 30). */}
      {waiting.length > 0 && (
        <Section heading="Waiting on other teams" note="These show on their boards too.">
          <EdgeList label="Waiting on other teams">
            {waiting.map((w) => (
              <EdgeRow key={w.id} kind="look" title={w.team ? `${w.team}: ${w.what}` : w.what} detail={`Asked ${aShortDay(w.asked)}.${w.says ? ` ${w.says}` : ''}`}
                actions={w.open ? <Button kind="quiet" to={w.open.to}>{`Open in ${w.open.label}`}</Button> : <Button kind="quiet" to={`/grounds/${groundId}/trace`}>See where it started</Button>} />
            ))}
          </EdgeList>
        </Section>
      )}
      {(b.openIssues?.issues ?? []).length > 0 && (
        <Section heading="Open issues">
          <div className="ds-grid ds-grid-2">
            {b.openIssues.issues.map((i: Any) => {
              const at = Math.max(0, ISSUE_STEPS.indexOf(i.step))
              return (
                <Panel as="section" key={i.id} heading={i.title}>
                  <WhereItIs at={at} />
                  {i.next && <p className="ds-text-secondary"><b>{`Next: ${i.next}`}</b></p>}
                  {i.conversation ? (
                    <>
                      <p className="ds-text-body"><b>{i.conversation.heading}</b></p>
                      <p className="ds-text-secondary">{i.conversation.says}</p>
                      <p className="ds-text-secondary"><b>A way to start:</b> {i.conversation.wayToStart}</p>
                    </>
                  ) : i.says && <p className="ds-text-secondary">{i.says}</p>}
                  {lead && (i.action || i.quiet) && <div className="ds-actions">{i.action && p.renderActions(i.action)}{i.quiet && <TheQuietOne quiet={i.quiet} />}</div>}
                </Panel>
              )
            })}
          </div>
        </Section>
      )}
      <WhereThisIsHeading b={b} onRecordTheDecision={p.onRecordTheDecision} readOnly={!lead} />
    </>
  )
}

/** "Not now": the engine's own sentence for what staying open means, said where the button was. */
function TheQuietOne({ quiet }: { quiet: { label: string; says: string } }) {
  const [said, setSaid] = useState(false)
  return said ? <p className="ds-text-secondary">{quiet.says}</p> : <Button kind="quiet" onClick={() => setSaid(true)}>{quiet.label}</Button>
}
