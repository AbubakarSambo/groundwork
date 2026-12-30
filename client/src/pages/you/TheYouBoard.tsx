/**
 * YOU, ON THE DESIGN SYSTEM (page audit row 4, Hafsah, 24 November 2026: "Hide the empty parts. One commitments list, one reports list,
 * one coaching section.").
 *
 * The prototype's You board (C2-the-you-board) in its order: your board (where you stand, worth knowing now, what Groundwork noticed,
 * your goals, your to-dos, what you contributed, coaching), your turn, everything asked of you this week, what you said you'd do,
 * something that keeps coming up, your own reports, your work in each, and your data. Then the parts the prototype has no place for
 * (`more`: your leave, your requests, your CV and emergency contact).
 *
 * EACH PART IS DRAWN ONLY WHEN THE RECORD HAS SOMETHING FOR IT. A box holding one sentence that says there is nothing is never drawn
 * (rule 10). When nothing about your own work is on record at all, the page says so in one line.
 *
 * ONE OF EACH:
 *   - What you said you'd do is the one list of your commitments (`saidYoudDo`, the one reading My work shares). The count kept lately
 *     is its line; what the running record says shows each one (a document, or your word) is said on its row; the goals you changed
 *     come under it. "Your commitments" and "Your record so far" no longer repeat it.
 *   - Your own reports is the one list of your reports and reviews (YourPerformanceHistory).
 *   - Coaching is the one coaching section: this week's step and what has been followed over time.
 *
 * WHAT IS SHOWN IS THE SERVER'S (GET /you serves only the signed-in person their own board). The page adds nothing and hides nothing it
 * was given, other than saying nothing where there is nothing.
 */
import { ThingsToDo } from '@/components/gw/ui/ThingsToDo'
import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { whenItWas } from '@/lib/a-date-reads-the-same-everywhere'
import { useAskStore } from '@/stores/ask'
import { todayApi } from '@/api/today'
import type { YourBoard } from '@/api/you'
import { Section, Panel, Button, Empty, EdgeList, EdgeRow, PatternPanel } from '@/components/gw/ui'
import { Grid } from '@/components/gw/ui/Stat'
import { WhereYouStandFromSuggestions } from '@/components/gw/Suggestions'
import { YourPerformanceHistory } from './YourPerformanceHistory'

type ARecordRow = { id: string; shows: string }
type TheRunningRecord = { inShort: string; rows: ARecordRow[]; adapted: string[] }


/** True when nothing about this person's own work is on record: the page is then one line. */
export function nothingAboutYourOwnWork(b: YourBoard): boolean {
  return !(b.suggestionsAboutYou ?? []).length && !b.whereYouStand?.says && !(b.worthKnowing ?? []).length && !b.noticed?.says
    && !(b.goals ?? []).length && !(b.todos ?? []).length && !(b.contributed ?? []).length && !b.coaching?.says?.trim() && !b.coachingOverTime
    && !(b.turns ?? []).length && !(b.askedOfYou?.items ?? []).length && !(b.saidYoudDo ?? []).length && !b.keptLately?.says
    && !(b.patterns ?? []).filter((p) => p.yours !== false).length && !(b.ownReports ?? []).length && !(b.checkIns ?? []).length
}

const KEPT = /^(done|kept|proven|shown)/i
const ORDER = (n: string) => (n === 'Late' ? 0 : n === 'Open' ? 1 : KEPT.test(n) ? 3 : 2)

export function TheYouBoard({ b, more, yourData }: { b: YourBoard; more: ReactNode; yourData: ReactNode }) {
  const checkIns = b.checkIns ?? []
  const goals = b.goals ?? []
  const todos = b.todos ?? []
  const said = b.saidYoudDo ?? []
  const contributed = b.contributed ?? []
  const worth = b.worthKnowing ?? []
  const asked = b.askedOfYou?.items ?? []
  const patterns = (b.patterns ?? []).filter((p) => p.yours !== false)
  const turns = b.turns ?? []
  const record = (b as YourBoard & { runningRecord?: TheRunningRecord }).runningRecord ?? null
  const shows = new Map((record?.rows ?? []).map((r) => [r.id, r.shows]))
  const coaching = b.coaching?.says?.trim() ? b.coaching : null
  const showAsk = useAskStore((st) => st.show)
  /* The next check-in, when nothing is open for you now: Today's "coming up", the same read Today shows. */
  const { data: today } = useQuery({ queryKey: ['today'], queryFn: todayApi.get, staleTime: 30_000, retry: false })
  const next = (today as { comingUp?: { at?: string; what?: string; to?: string }[] } | undefined)?.comingUp?.[0] ?? null
  const nextDay = whenItWas(next?.at, 'weekdayAndDay')

  const panels: ReactNode[] = [
    b.whereYouStand?.says && (
      <Panel key="stand" as="section" heading="Where you stand">
        <p className="ds-text-body">{b.whereYouStand.says}</p>
        {b.whereYouStand.whatWouldChangeIt && <p className="ds-text-secondary">{`What would change this: ${b.whereYouStand.whatWouldChangeIt}`}</p>}
        {b.whereYouStand.decision && <p className="ds-text-secondary">{b.whereYouStand.decision}</p>}
      </Panel>
    ),
    worth.length > 0 && (
      <Panel key="worth" as="section" heading="Worth knowing now">
        {worth.map((w) => <p key={w} className="ds-text-body">{w}</p>)}
      </Panel>
    ),
    b.noticed?.says && (
      <Panel key="noticed" as="section" heading="Something Groundwork noticed about your work">
        <p className="ds-text-body">{b.noticed.says}</p>
      </Panel>
    ),
    goals.length > 0 && (
      <Panel key="goals" as="section" heading="Your goals">
        <ul className="ds-list ds-list-bullets">{goals.map((g) => <li key={g.id} className="ds-text-body">{g.says}</li>)}</ul>
      </Panel>
    ),
    todos.length > 0 && (
      <Panel key="todos" as="section" heading="Your to-dos">
        <ul className="ds-list ds-list-bullets">{todos.map((t) => <li key={t.id} className="ds-text-body">{t.text}</li>)}</ul>
        <Button kind="quiet" onClick={showAsk}>Add a to-do</Button>
      </Panel>
    ),
    contributed.length > 0 && (
      <Panel key="contributed" as="section" heading="What you contributed">
        <ul className="ds-list ds-list-bullets">{contributed.map((c) => <li key={c} className="ds-text-body">{c}</li>)}</ul>
      </Panel>
    ),
  ].filter(Boolean)
  const suggestions = b.suggestionsAboutYou ?? []

  if (nothingAboutYourOwnWork(b)) {
    return (
      <>
        <Empty>Nothing needs you about your own work yet.</Empty>
        {yourData}
        {more}
      </>
    )
  }

  return (
    /* One readable column: a row's action sits beside its words, not across a 1150px page (screenshot audit, group C). */
    <div className="ds-page-body ds-measure">
      {(suggestions.length > 0 || panels.length > 0) && (
        <Section heading="Your board">
          <WhereYouStandFromSuggestions items={suggestions} />
          {/* Two columns only when there are two or more cards: one card alone takes the width, never half of it beside nothing. */}
          {panels.length > 1 ? <Grid columns={2}>{panels}</Grid> : panels}
        </Section>
      )}

      {(coaching || b.coachingOverTime) && (
        <Section heading="Coaching">
          {coaching && <p className="ds-text-body"><b>{coaching.says}</b></p>}
          {coaching?.checkIn && <p className="ds-text-meta">{`This came from your last ${coaching.checkIn} check-in.`}</p>}
          {b.coachingOverTime && <p className="ds-text-body">{b.coachingOverTime}</p>}
        </Section>
      )}

      {turns.length > 0 ? (
        /* One row per check-in waiting for you, named by the check-in, every "Start it" the same weight: none is more urgent than another. */
        <Section heading="Check-ins waiting for you">
          <EdgeList label="Check-ins waiting for you">
            {turns.map((t) => (
              <EdgeRow
                key={t.key}
                title={t.checkIn ?? t.title}
                detail={[t.first ? 'This is your first check-in here.' : null, t.detail].filter(Boolean).join(' ') || undefined}
                actions={<Button kind="secondary" to={t.action.to}>{t.action.label}</Button>}
              />
            ))}
          </EdgeList>
        </Section>
      ) : next && nextDay && (
        /* What is coming up says what it is, with its day: a check-in opening, or a check-in ending. Halima's once-only check-in had no
           session left and read "Your next check-in opens on Friday 15 January", the day it ends (D-303A). The link shows the check-in,
           so it says that, and does not offer to open something that may already be finished. */
        <EdgeList label="Coming up">
          <EdgeRow title={`${String(next.what ?? '').replace(/\.$/, '')} on ${nextDay}.`} actions={next.to ? <Button kind="quiet" to={next.to}>See the check-in</Button> : undefined} />
        </EdgeList>
      )}

      {asked.length > 0 && (
        <Section heading="Everything asked of you this week" foot={asked.length > 3 ? b.askedOfYou?.says : undefined}>
          <ThingsToDo groups={[{ name: 'Someone is waiting for you', tone: 'waiting', things: asked.map((a) => ({ id: a.id, text: a.what, who: a.who, when: [a.who ? `${a.who} asked on ${whenItWas(a.asked, 'dayAndMonthLong')}` : `Asked on ${whenItWas(a.asked, 'dayAndMonthLong')}`, a.checkIn].join(', '), inside: a.standing ? <p>{a.standing}</p> : undefined })) }]} />
        </Section>
      )}

      {(said.length > 0 || b.keptLately?.says) && (
        <Section heading="What you said you’d do" note={b.keptLately?.says ?? record?.inShort ?? undefined}>
          {/* One group for each state the server gives, late ones first, in its own words. */}
          <ThingsToDo groups={[...new Set(said.map((s) => (/due on/.test(s.when ?? '') && !KEPT.test(s.stateSays) ? 'Late' : s.stateSays)))]
            .sort((a, c) => ORDER(a) - ORDER(c))
            .map((name) => ({ name: name === 'Open' ? 'Next' : name, tone: name === 'Late' ? 'late' as const : KEPT.test(name) ? 'done' as const : undefined,
              things: said.filter((s) => (/due on/.test(s.when ?? '') && !KEPT.test(s.stateSays) ? 'Late' : s.stateSays) === name).map((s) => ({ id: s.id, text: s.text, done: KEPT.test(s.stateSays), when: [s.when ? `${s.when.charAt(0).toUpperCase()}${s.when.slice(1).replace(/^t was due on /, 't was due on ').replace(/\.+$/, '')}`.replace(/^It was due on /, 'Due ') : null, s.checkIn].filter(Boolean).join(', '), inside: shows.get(s.id) ? <p>{shows.get(s.id)}</p> : undefined })) }))} />
          {(record?.adapted ?? []).map((a) => <p key={a} className="ds-text-secondary">{a}</p>)}
        </Section>
      )}

      {patterns.length > 0 && (
        <Section heading="Something that keeps coming up" note="About your part in the work">
          {patterns.map((p) => <PatternPanel key={p.id} pattern={p} invalidateKey={['you']} />)}
        </Section>
      )}

      <YourPerformanceHistory b={b} />

      {checkIns.length > 0 && (
        <Section heading="Your work in each">
          <EdgeList label="Your work in each">
            {/* Every check-in is kept; the name itself opens it, so no row carries a button of its own. */}
            {checkIns.map((c) => <EdgeRow key={c.id} title={c.label} detail={c.line} to={c.to} />)}
          </EdgeList>
        </Section>
      )}

      {yourData}
      {more}
    </div>
  )
}
