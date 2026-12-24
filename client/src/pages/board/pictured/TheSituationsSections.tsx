import { aFirstName } from '@/lib/a-first-name'
import { whenItWas } from '@/lib/a-date-reads-the-same-everywhere'
import { whoHasAnsweredOnTheBoard } from '@/lib/the-one-count'
import { Section, Panel, EdgeList, EdgeRow, Tag, ShowAll, Empty, useTheDesignSystem } from '@/components/gw/ui'

/**
 * RELEASE 8: THE SECTIONS A SITUATION'S BOARD DRAWS THAT NO KIT PICTURE DRAWS ON ITS OWN (api/src/modules/board/release-8-situations.ts).
 * Each draws only what the server already served this reader, under the heading and the reason the server sent, and nothing where it
 * sent nothing. The other sections of a situation's board (what was agreed at the start, each account side by side, what is known, the
 * change since last check-in, blockers, what keeps coming up) are the board's own, drawn as they are everywhere else.
 */
type Any = any

export type ASituationKey =
  | 'targets' | 'plan' | 'grid' | 'start' | 'accounts' | 'picture' | 'timeline' | 'themes' | 'oblig'
  | 'change' | 'blockers' | 'risks' | 'patterns' | 'lead' | 'grades'

/** Each situation section, as the pictured board's own section it is drawn by. */
export const SITUATION_TO_PICTURED: Record<ASituationKey, string> = {
  lead: 'needsYou', targets: 'headlineTargets', start: 'agreedAtTheStart', accounts: 'accounts', picture: 'knownBelievedUnknown',
  themes: 'situationThemes', oblig: 'obligations', timeline: 'situationTimeline', change: 'changeSinceLast', grid: 'everySale',
  plan: 'situationPlan', blockers: 'blockers', risks: 'risks', patterns: 'patterns', grades: 'whoCheckedIn',
}

/** The order a situation's board is drawn in: the situation's own sections, then where this is heading, Ask, and what Groundwork recommends. */
export function theSituationsOrder(situation: Any, runsIt: boolean): string[] {
  const own = ((situation?.sections ?? []) as Any[]).filter((s) => runsIt || s.key !== 'lead').map((s) => SITUATION_TO_PICTURED[s.key as ASituationKey]).filter(Boolean)
  /* No board Ask of its own (F5, stage 11): one Ask, from the header. */
  return ['situationNote', ...own, ...(runsIt ? ['heading', 'recommends'] : [])]
}

const headingOf = (b: Any, key: ASituationKey, fallback: string) =>
  ((b?.situation?.sections ?? []) as Any[]).find((s) => s.key === key)?.heading ?? fallback
const whyOf = (b: Any, key: ASituationKey) =>
  ((b?.situation?.sections ?? []) as Any[]).find((s) => s.key === key)?.why ?? undefined

const dayAndMonth = (iso: string) => {
  const d = new Date(`${iso}T12:00:00Z`)
  return Number.isNaN(d.getTime()) ? iso : whenItWas(d, 'dayAndMonthLong', 'UTC')
}

/** The one line above a situation's board: empty while nothing is clear, and what is still to come once something is. */
export function TheSituationsNote({ b }: { b: Any }) {
  const s = b?.situation
  /* On a rebuilt page (journey 3): an empty board says so in one line, with no box; "… appear here once a check-in gives them something
     to show" explains the screen (design guide, rule 6), so it is not drawn. */
  const ds = useTheDesignSystem()
  if (ds) return s?.empty ? <Empty>{s.empty}</Empty> : null
  const says = s?.empty ?? s?.stillToCome ?? null
  if (!says) return null
  return s.empty ? <Panel><p className="gwui-panel-text">{says}</p></Panel> : <p className="t-small">{says}</p>
}

export function WhatEachSidePromised({ b }: { b: Any }) {
  const sides: Any[] = b?.obligations ?? []
  if (!sides.length) return null
  return (
    <Section heading={headingOf(b, 'oblig', 'What each side promised')} note={whyOf(b, 'oblig')}>
      <div className="g2">
        {sides.map((side, i) => (
          <Panel key={side.participantId ?? `${side.who}-${i}`}>
            <h3 className="t-h3">{side.who}</h3>
            {(side.promised ?? []).map((p: string, j: number) => <p className="gwui-panel-text" key={`p${j}`}>{p}</p>)}
            {(side.othersWaitFor ?? []).map((p: string, j: number) => <p className="gwui-panel-text" key={`w${j}`}>{p}</p>)}
          </Panel>
        ))}
      </div>
    </Section>
  )
}

export function TheRisks({ b }: { b: Any }) {
  const risks: Any[] = b?.risks ?? []
  if (!risks.length) return null
  return (
    <Section heading={headingOf(b, 'risks', 'Risks')} note={whyOf(b, 'risks')}>
      <EdgeList label="Risks">
        {risks.map((r) => <EdgeRow key={r.id} kind="concern" title={r.says} detail={r.because} />)}
      </EdgeList>
    </Section>
  )
}

export function WhatHappenedDayByDay({ b }: { b: Any }) {
  const events: Any[] = b?.timeline ?? []
  if (!events.length) return null
  return (
    <Section heading={headingOf(b, 'timeline', 'What happened, day by day')} note={whyOf(b, 'timeline')}>
      <EdgeList label="What happened, day by day">
        {events.map((e, i) => <EdgeRow key={`${e.on}-${i}`} kind="look" reason={null} title={dayAndMonth(e.on)} detail={e.says} />)}
      </EdgeList>
    </Section>
  )
}

export function WhatKeepsBeingRaised({ b }: { b: Any }) {
  const room = b?.whatTheRoomIsAbout
  const aims: string[] = ((room?.aims ?? []) as Any[]).map((a) => String(a?.aim ?? a?.text ?? '').trim()).filter(Boolean)
  const things: string[] = ((room?.things ?? []) as Any[]).map((t) => String(t?.name ?? '').trim()).filter(Boolean)
  const apart: Any[] = (b?.divergence?.items ?? []).filter((d: Any) => String(d?.topic ?? d?.summary ?? '').trim())
  if (!aims.length && !things.length && !apart.length) return null
  return (
    <Section heading={headingOf(b, 'themes', 'What keeps being raised')} note={whyOf(b, 'themes')}>
      <EdgeList label="What keeps being raised">
        {aims.map((a, i) => <EdgeRow key={`a${i}`} kind="look" reason={null} title={a} />)}
        {apart.map((d, i) => <EdgeRow key={`d${i}`} kind="decide" reason="People see this differently." title={String(d.topic ?? d.summary)} detail={d.centralQuestion ?? undefined} />)}
        {things.length > 0 && <EdgeRow kind="look" reason={null} title={`People named ${things.length === 1 ? things[0] : `${things.slice(0, -1).join(', ')} and ${things[things.length - 1]}`}.`} />}
      </EdgeList>
    </Section>
  )
}

const PLAN_TAG: Record<string, string> = { done: 'Done.', 'not done': 'Not done.', dropped: 'Dropped.', open: '' }

export function TheSituationsWorkPlan({ b }: { b: Any }) {
  const rows: Any[] = b?.workPlan ?? []
  if (!rows.length) return null
  return (
    <Section heading={headingOf(b, 'plan', 'Work plan')} note={whyOf(b, 'plan')}>
      <EdgeList label="Work plan">
        {rows.map((r) => <EdgeRow key={r.id} kind={r.state === 'not done' ? 'concern' : r.state === 'done' ? 'ready' : 'look'} reason={PLAN_TAG[r.state] || null} title={r.who ?? 'Someone'} detail={r.says} />)}
      </EdgeList>
    </Section>
  )
}

/* ------------------------------------------------------------------ where people differ, and what nobody knows yet */
/*
 * The situation boards' "What each person said" and "What is known, what is believed, and what nobody knows yet" (release-8-situations
 * accounts and picture), in one place, so the sales board's first screen draws the same sections (F5 part 3).
 */
const firstNameOf = (n: string | null | undefined) => aFirstName(n) || ''
const wordsOf = (text: string) => String(text ?? '').replace(/^[^"“]*?said,\s*/i, '').replace(/^["“]|["”]$/g, '').trim()

export function whoAnsweredThisRound(b: Any): { answered: Set<string>; open: number | null } {
  /* Read from the one count (lib/the-one-count.ts), the same that says "3 of 6 have checked in" (fix plan 16 November, group 5). */
  const { answered, session } = whoHasAnsweredOnTheBoard(b)
  return { answered, open: session }
}

/** "What each person said", side by side: each person's own view, in their own words, as they gave it. */
export function EachAccountSideBySide({ b }: { b: Any }) {
  const { answered } = whoAnsweredThisRound(b)
  /* Those who have answered first, as pictured. */
  const people: Any[] = (b.participants ?? []).filter((x: Any) => !x.managingOnly).sort((a: Any, c: Any) => Number(!answered.has(a.id)) - Number(!answered.has(c.id)))
  const linesOf = (pid: string): Any[] => ((b.whoOwnsWhat ?? []).find((w: Any) => w.participantId === pid)?.items ?? [])
  if (people.length < 2) return null
  return (
    <Section heading="What each person said">
      <div className="pb-cards3">
        {people.map((x) => {
          /* Their view: what they said they want, which the board sends with no kind or as an intent, in their own words. */
          const view = linesOf(x.id).filter((i) => (i.type == null || i.type === 'INTENT' || i.type === 'SUCCESS_DEFINITION') && i.mark !== 'proven' && /said,/.test(i.text ?? '')).map((i) => wordsOf(i.text)).join(' ')
          const isIn = answered.has(x.id)
          return (
            <Panel key={x.id}>
              <div className="pb-card-top">
                <b>{x.id === b.myParticipantId ? 'You' : firstNameOf(x.name)}{x.role ? `, ${String(x.role).toLowerCase()}` : ''}</b>
                <Tag tone={isIn ? 'proven' : 'attention'}>{isIn ? 'In' : 'Waiting'}</Tag>
              </div>
              {isIn
                ? (view ? <p className="pb-read" style={{ marginTop: 10 }}>{`“${view}”`}</p> : <p className="gwui-panel-text">Answered, and has not given a view of their own yet.</p>)
                : <p className="gwui-panel-text" style={{ marginTop: 10 }}>Hasn’t answered yet.</p>}
            </Panel>
          )
        })}
      </div>
    </Section>
  )
}

/** "What’s known, believed and unknown": what a document shows, what somebody said, and what is still to find out. */
export function KnownBelievedUnknown({ b, unknown }: { b: Any; unknown: string[] }) {
  const all: Any[] = (b.whoOwnsWhat ?? []).flatMap((w: Any) => (w.items ?? []).map((i: Any) => ({ ...i, who: w.name })))
  /* Known is what proof backs: a document behind the line, or a claim the record settles anywhere (the server's `settled`, read from
     the one pattern layer). Everything else is somebody's word, said as that, never judged here as unbacked (fix plan, group 4). */
  const backed = (i: Any) => i.mark === 'proven' || i.settled === true
  const known = all.filter((i) => backed(i) && i.type !== 'INTENT' && /said,/.test(i.text ?? '')).map((i) => wordsOf(i.text))
  const believed = all.filter((i) => !backed(i) && /said,/.test(i.text ?? '') && (i.type === 'WORRY' || i.type === 'TENSION' || i.type === 'PROGRESS')).map((i) => `${wordsOf(i.text)} (${i.who === 'You' ? 'you said it' : `${firstNameOf(i.who)} said it`})`)
  if (!known.length && !believed.length && !unknown.length) return null
  return (
    <Section heading="What’s known, believed and unknown">
      <div className="pb-cards3">
        {/* A column with nothing in it is not drawn, and a long one shows its first five lines, then "Show all N": the rest is one tap away (Hafsah, 15 November). */}
        {[['Known', known, 'pb-k-known'], ['Believed', believed, 'pb-k-believed'], ['Unknown', unknown, 'pb-k-unknown']].filter(([, l]) => (l as string[]).length).map(([h, l, cls]) => (
          <div key={h as string} className="pb-kbu">
            <b className={cls as string}>{h as string}</b>
            <ShowAll items={l as string[]} first={5} render={(t) => <p key={t}>{t}</p>} />
          </div>
        ))}
      </div>
    </Section>
  )
}

/*
 * "For Wairimu to decide once Omar’s account is in." The decision board's own line (answered-once.txt), its own section after what is
 * known, believed and unknown. It was the end of that section, so every board that drew the section said it, and a sales board with no
 * decision on record read "For you to decide once Juma and Neema’s answer is in." (release test, 22 November 2026, bug 5). Only the
 * board that draws the decision draws this.
 */
export function ForYouToDecide({ b, leadFirstName }: { b: Any; leadFirstName: string | null }) {
  const { answered } = whoAnsweredThisRound(b)
  const people: Any[] = (b.participants ?? []).filter((x: Any) => !x.managingOnly)
  const waitingFor = people.filter((x) => !answered.has(x.id)).map((x) => firstNameOf(x.name))
  return (
    <div className="pb-decides">
      <b>{`For ${b.canEditFrame ? 'you' : leadFirstName ?? 'the person who runs it'} to decide${waitingFor.length ? ` once ${waitingFor.join(' and ')}’s answer is in` : ''}.`}</b>
    </div>
  )
}

