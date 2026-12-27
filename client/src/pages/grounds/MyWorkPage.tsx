import { TheDirectMorning, isTheDirectMorningOn } from '@/lib/the-direct-morning'
import { ThatsNotRight } from '@/components/gw/ThatsNotRight'
import { useEffect, useState, type ReactNode } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { conversationApi } from '@/api/conversation'
import { reportsApi } from '@/api/reports'
import { InferenceReviewPanel } from '@/components/InferenceReviewPanel'
import { useSearchParams } from 'react-router-dom'
import { groundsApi, type MyWork, type ABehaviourRead } from '@/api/grounds'
import { TheCheckInYouJustFinished } from '@/components/gw/TheCheckInYouJustFinished'
import { TheReportYouSawAtTheEnd } from '@/components/gw/TheReportYouSawAtTheEnd'
import { ANumberAsARing, DoThisFirst, ThingsToDo, WhosePage, type AThingToDo } from '@/components/gw/ui/ThingsToDo'
import {
  Page, Section, Panel, Grid, EdgeList, EdgeRow, type EdgeKind, Table, Empty, Button, Callout, Tag, Text, 
  PartBoundary, Skeleton, Placed } from '@/components/gw/ui'

/**
 * MY WORK, AS THE B7 PICTURES DRAW IT (Release 1B, pull request 3 of 3; Hafsah's references-and-my-work.md of 17 October 2026,
 * "2. My work", the wording from docs/prototype/screens/B7-my-work/*.txt). Drawn only where the organisation's Release 1B switch
 * is on; off, My work is today's page exactly as it was.
 *
 * ONE TEMPLATE FOR EVERY SCENARIO. The sections and their order never change: the person's name and three numbers, the focus
 * this week, To do, What you achieved, How you're performing (the seven behaviours, always in the same order), Coaching, Your
 * check-ins and Your reports, and their items. Only the words and the data change, and both come from the server
 * (GET /grounds/:id/my-work), which sends each reader only what they may read: a person is only ever sent their own page, and
 * the lead's view of a person carries no reports of theirs, so nothing here hides anything.
 *
 * NOTHING FROM TODAY'S PAGE IS LOST. What today's My work holds, and what References and resources no longer draws (the targets
 * and the plan as agreed), is handed in by the calling page as `rest`, and each part is drawn where it belongs on the B7 page
 * (MyWorkPart), by the same code as before. Each person's card and what people are down as doing are the lead's, on People and
 * setup; a member's own page no longer repeats the whole team, which the board already shows (Hafsah, 24 November 2026).
 *
 * WHERE THE PICTURE AND THE PRODUCT DIFFER (listed for Hafsah in docs/pull-request.md): "To improve" and "Late" are said as
 * sentences rather than joined with a colon; the dot between the library footnote's two parts is a comma.
 */
type Served = Extract<MyWork, { on: true }>

/**
 * WHERE THE REST OF MY WORK GOES (the design system, journey 4, Hafsah, 23 November 2026). What My work held before B7 (the
 * reader's own deliveries, targets and the plan, what keeps coming up, what they are carrying forward, their sessions) is drawn
 * in the place on the B7 page it belongs to, not poured out under the deals. The calling page draws each part; `'all'` is the
 * whole of it, in its old order, for when the server says My work's switch is off. `self` is whether the page is the reader's
 * own: what is only theirs (their deliveries, their carrying forward, their sessions) is drawn only on their own page.
 */
export type MyWorkPart = 'achieved' | 'expected' | 'coaching' | 'report' | 'check-ins' | 'after-check-ins'
export type TheRestOfMyWork = (part: MyWorkPart | 'all', self: boolean) => ReactNode

export function MyWorkPage({ groundId, rest, onAllYourReports, onEveryCheckIn, onWhoHasAnswered }: {
  groundId: string
  /** Today's My work, and the parts that moved here from References and resources, each drawn where it belongs. */
  rest?: TheRestOfMyWork
  /** Where "All your reports" goes: today's list of every session. */
  onAllYourReports?: () => void
  /** The lead's two ways into the whole check-in: every session, and who has answered. */
  onEveryCheckIn?: () => void
  onWhoHasAnswered?: () => void
}) {
  const [person, setPerson] = useState<string | null>(null)
  const { data, isLoading, error } = useQuery({
    queryKey: ['my-work', groundId, person],
    queryFn: () => groundsApi.myWork(groundId, person),
    enabled: !!groundId,
  })
  const leadLinks = (onEveryCheckIn || onWhoHasAnswered) && (
    <>
      {onEveryCheckIn && <Button kind="quiet" onClick={onEveryCheckIn}>Every check-in</Button>}
      {onWhoHasAnswered && <Button kind="quiet" onClick={onWhoHasAnswered}>Who has answered</Button>}
    </>
  )
  /* The rest of My work starts its own reads now, beside /my-work, not after it (page loads, 22 November 2026: a waterfall). It is
     mounted out of sight until the page above it is drawn, and read from the same cache when it is. */
  if (isLoading) return <><Skeleton what="Getting My work" shape="rows" /><div hidden><Placed as="Your files">{rest?.('all', true)}</Placed></div></>
  if (error || !data) return <Callout tone="warning">My work could not be read just now. Try again in a moment.</Callout>
  /* The server says the switch is off: today's page, as it was handed in. */
  if (!data.on) return <><Placed as="Your files">{rest?.('all', true)}</Placed>{leadLinks}</>
  /* The direct morning (lib/the-direct-morning.tsx): said once for the page and the rest of My work inside it. */
  return (
    <TheDirectMorning on={isTheDirectMorningOn(data)}>
      <PartBoundary><ThePage groundId={groundId} served={data} onPerson={setPerson} rest={rest} onAllYourReports={onAllYourReports} leadLinks={leadLinks || null} /></PartBoundary>
    </TheDirectMorning>
  )
}

const VERDICT_TONE: Record<ABehaviourRead['verdict'], 'proven' | 'attention' | 'plain'> = {
  Strength: 'proven',
  'Needs work': 'attention',
  'Not enough yet': 'plain',
}
const VERDICT_DOT: Record<ABehaviourRead['verdict'], EdgeKind | undefined> = {
  Strength: 'ready',
  'Needs work': 'look',
  'Not enough yet': undefined,
}

/**
 * MY WORK, IN THE B7 ORDER, FROM THE BUILDING BLOCKS (the twelve layout rules). The person's name is the page's title, their numbers
 * under it, then the focus, To do, What you achieved, How you're performing, Coaching, Your check-ins and Your reports side by side,
 * and the deals. What the B7 picture does not show but people use is drawn where it belongs (MyWorkPart).
 *
 * THE SEVEN CUTS (Hafsah, 24 November 2026: the page was 8,035 pixels against the picture's 2,882). Their record is not a section of
 * its own: what it holds about their work is a row each under What you achieved, and the coaching Groundwork gave them and what their
 * lead praised are under Coaching; how their check-ins went is already in How you're performing and the Your check-ins card. Their
 * own report is the Your reports card, as B7 draws it; the whole report opens on this page from its "Read", with its "Something here
 * isn't right", "Download your record" and "Share with everyone".
 */
function ThePage({ groundId, served, onPerson, rest, onAllYourReports, leadLinks }: {
  groundId: string; served: Served; onPerson: (id: string) => void; rest?: TheRestOfMyWork; onAllYourReports?: () => void; leadLinks: ReactNode
}) {
  const self = served.view === 'self'
  const first = served.person.firstName
  const your = self ? 'Your' : `${first}’s`
  /* Judgements of a person are served unless the organisation keeps them off (api organisation/person-judgements.ts). */
  const judged = served.judgements !== false
  /* Each goes under its own tab (how-each-page-is-tabbed.ts); the two drawn inside another card stay in it. */
  const UNDER: Partial<Record<MyWorkPart, string>> = { achieved: 'What you achieved', expected: 'Targets', coaching: 'Coaching', 'after-check-ins': 'Your check-ins' }
  const part = (p: MyWorkPart) => {
    const drawn = rest?.(p, self) ?? null
    return drawn && UNDER[p] ? <Placed as={UNDER[p]!}>{drawn}</Placed> : drawn
  }
  return (
    <Page title={self ? 'My work' : served.heading}>
      {/* THE LEAD CHOOSES WHOSE PAGE. Only in her payload. */}
      {served.people && served.people.length > 0 && <WhosePage people={served.people} now={served.person.participantId} onPick={onPerson} />}
      {/* WHAT IS OPEN, AND HOW MANY CHECK-INS THEY ANSWERED: two lines, because a check-in answered is not work done (api my-work.ts). */}
      <div data-gw-my-work-top>
        <Text size="body" as="p">{served.open}</Text>
        {served.answered && <Text size="secondary" as="p">{served.answered}</Text>}
        {served.reported && <Text size="secondary" as="p">{served.reported}</Text>}
      </div>
      {/* WHERE TO START, then how it is going in rings (Hafsah, 24 December 2026: this page had a new look and its old shape). */}
      <Placed as="This week">
        <div className="nl-start-here">
          {self && firstThing(served) && <DoThisFirst thing={firstThing(served)!} action={<><Button kind="quiet" to={`/grounds/${groundId}`}>Done it? Say so in your check-in</Button>{own0(served) && <ThatsNotRight line={firstThing(served)!.text} />}</>} />}
          {served.numbers.length > 0 && (
            <div className="nl-rings" role="list" aria-label={`${your} numbers`}>
              {served.numbers.map((n, i) => <ANumberAsARing key={i} label={n.label} value={n.value} />)}
            </div>
          )}
        </div>
      </Placed>

      {/* WHAT IS WAITING, FIRST: the open blockers come before what is to do and what is done (Halima's sat at the bottom of the page). */}
      <PartBoundary><Blockers served={served} /></PartBoundary>
      <PartBoundary><ToDo served={served} first={first} self={self} /></PartBoundary>
      {/* THE FOCUS THIS WEEK, from the most important Needs work. Not served where judgements of a person are off. After what there is to do: it is advice. */}
      {judged && served.focus && (
        <Placed as="This week">
          <aside className="nl-tip" aria-label={`${your} focus this week`} data-gw-my-work-focus>
            <h3>One thing to get better at</h3>
            <p>{served.focus.line}</p>
            <small>{served.focus.why}</small>
          </aside>
        </Placed>
      )}
      <PartBoundary><Achieved served={served} heading={self ? 'What you achieved' : `What ${first} achieved`} /></PartBoundary>
      {part('achieved')}
      {part('expected')}
      <PartBoundary>
        {judged
          ? <Performing served={served} heading={self ? 'How you’re performing' : `How ${first} is performing`} />
          : <Section heading={self ? 'How you’re performing' : `How ${first} is performing`}><Text size="secondary" as="p">{served.performing.note}</Text></Section>}
      </PartBoundary>
      {(judged || served.coaching.better.length > 0) && <PartBoundary><Coaching served={served} /></PartBoundary>}
      {part('coaching')}

      {/* THE PERSON'S OWN REPORT, OPENED FROM "READ" (or a link that names it): the whole of it, and what they carry forward. */}
      {self && !served.reports.private && served.reports.items.length > 0 && (
        <TheReportYouOpened items={served.reports.items}>
          {(chosen) => <><PartBoundary><YourReport groundId={groundId} chosen={chosen} /></PartBoundary>{part('report')}</>}
        </TheReportYouOpened>
      )}

      {/* YOUR CHECK-INS AND YOUR REPORTS, side by side */}
      <Grid columns={2}>
        <PartBoundary><YourCheckInsPanel served={served} judged={judged} sessions={part('check-ins')} leadLinks={leadLinks} /></PartBoundary>
        <PartBoundary><YourReportsPanel served={served} self={self} onAllYourReports={onAllYourReports} /></PartBoundary>
      </Grid>
      {part('after-check-ins')}

      <PartBoundary><Items groundId={groundId} served={served} /></PartBoundary>
    </Page>
  )
}

function YourCheckInsPanel({ served, judged, sessions, leadLinks }: { served: Served; judged: boolean; sessions: ReactNode; leadLinks: ReactNode }) {
  const c = served.checkIns
  return (
    <Placed as={c.heading}><Panel heading={c.heading}>
      {/* None due yet is said, never "Done 0 of 0" above the check-ins listed under it (D-325W). */}
      {/* The server says when none is due (my-work.ts emptySays); the page never says it over check-ins listed under it (D-325W, retest 10). */}
      {c.emptySays ? <Text size="secondary" as="p">{c.emptySays}</Text> : !c.due ? null : (
        <Table
          caption={c.heading}
          hideHeader
          onPanel={false}
          minWidth={0}
          columns={[{ key: 'what', header: 'What', rowHeader: true }, { key: 'count', header: 'How many', numeric: true }]}
          rows={[
            { what: 'Done', count: `${c.done} of ${c.due}` },
            /* Specific only out of the check-ins whose read is in, and nothing while none is (D-302A). */
            ...(judged ? [{ what: 'On time', count: `${c.onTime} of ${c.done}` }, ...((c.specificOf ?? 0) > 0 ? [{ what: 'Specific', count: `${c.specific} of ${c.specificOf}` }] : [])] : []),
          ]}
        />
      )}
      {sessions}
      {leadLinks && <div className="ds-row-actions">{leadLinks}</div>}
    </Panel></Placed>
  )
}

function YourReportsPanel({ served, self, onAllYourReports }: { served: Served; self: boolean; onAllYourReports?: () => void }) {
  const r = served.reports
  /* Somebody else's own reports are theirs: nothing is drawn for them, and nothing says why. */
  if (r.private) return null
  return (
    <Placed as={r.heading}><Panel heading={r.heading}>
      {r.items.length === 0 ? (
        <Text size="secondary" as="p">{r.emptySays}</Text>
      ) : (
        <>
          <EdgeList label={r.heading}>
            {/* The latest, as B7 draws it; "All your reports" lists every one. */}
            {r.items.slice(0, 1).map((x) => (
              <EdgeRow
                key={x.checkInId}
                reason={null}
                title={x.when}
                detail={x.line}
                actions={self ? <ReadThisOne checkInId={x.checkInId} /> : <Button kind="quiet" to={`/checkin/${x.checkInId}/report`}>Read</Button>}
              />
            ))}
          </EdgeList>
          {onAllYourReports && <div><Button kind="quiet" onClick={onAllYourReports}>All your reports</Button></div>}
        </>
      )}
    </Panel></Placed>
  )
}

/** What is first is the reader's own promise, not somebody's wait, so they may say it is wrong. */
const own0 = (served: Served) => served.toDo.othersNeed.length === 0

/** Somebody waiting comes first, then what is late, then whatever is next. */
function firstThing(served: Served): AThingToDo | null {
  const { othersNeed, own } = served.toDo
  const t = othersNeed[0] ?? own.find((x) => x.late && !x.done) ?? own.find((x) => !x.done)
  return t ? { id: t.id, text: t.text, when: t.when, late: 'late' in t ? !!t.late : false } : null
}

/** What there is to do, in the groups a person sorts it into: who is waiting, what is late, what is next, what is done. */
function ToDo({ served, first, self }: { served: Served; first: string; self: boolean }) {
  const { othersNeed: all, own: allOwn, emptySays } = served.toDo
  /* What is said big at the top is not said again in the list. */
  const top = self ? firstThing(served)?.id : undefined
  const othersNeed = all.filter((t) => t.id !== top), own = allOwn.filter((t) => t.id !== top)
  const line = (t: (typeof own)[number]): AThingToDo => ({ id: t.id, text: t.text, when: t.when?.replace(/^It was due on /, 'Due ').replace(/\.$/, ''), late: !!t.late, done: !!t.done, inside: <>{t.whose && <p>{t.whose}</p>}<ThatsNotRight line={t.text} /></> })
  return (
    <Section heading="To do">
      {othersNeed.length + own.length === 0 ? (top ? null : <Text size="secondary" as="p">{emptySays}</Text>) : (
        <ThingsToDo open={all.length + allOwn.filter((t) => !t.done).length} groups={[
          { name: self ? 'Someone is waiting for you' : `Someone is waiting for ${first}`, tone: 'waiting', things: othersNeed.map((t) => ({ id: t.id, text: t.text, when: <span data-gw-asked-of={t.id}>{t.when}</span> })) },
          { name: 'Late', tone: 'late', things: own.filter((t) => t.late && !t.done).map(line) },
          { name: 'Next', things: own.filter((t) => !t.late && !t.done).map(line) },
          { name: 'Done', tone: 'done', things: own.filter((t) => t.done).map(line) },
        ]} />
      )}
    </Section>
  )
}

/**
 * WHAT THEY ACHIEVED, AND WHAT THEIR RECORD HOLDS ABOUT THEIR WORK. Each part of the record the server sends (what they said and
 * what shows it, promises, figures that changed, where the time went, blockers, and their other check-ins) is a row here, with its
 * evidence. How their check-ins went is not repeated: How you're performing and the Your check-ins card say it.
 */
function Achieved({ served, heading }: { served: Served; heading: string }) {
  const a = served.achieved
  const parts = (served.record?.parts ?? []).filter((p) => p.key !== 'check-ins' && p.key !== 'blockers')
  const across = served.record?.acrossYourCheckIns
  const lines = (l: string[]) => l.map((x) => <Text key={x} size="secondary" as="p">{x}</Text>)
  return (
    <Section heading={heading} note={a.note || undefined}>
      {a.items.length + parts.length === 0 && !across?.lines.length ? <Text size="secondary" as="p">{a.emptySays}</Text> : (
        <EdgeList label={heading}>
          {a.items.map((x, i) => (
            <EdgeRow key={i} kind="ready" reason={null} title={x.text} detail={x.proof} actions={<ThatsNotRight line={x.text} />} />
          ))}
          {parts.map((p) => (
            <EdgeRow
              key={p.heading}
              reason={null}
              title={p.heading}
              detail={<>
                <Text size="body" as="p">{p.says}</Text>
                {p.toChange && <Text size="body" as="p"><b>{p.toChange}</b></Text>}
                {lines(p.evidence)}
              </>}
            />
          ))}
          {across && across.lines.length > 0 && <EdgeRow reason={null} title={across.heading} detail={lines(across.lines)} />}
        </EdgeList>
      )}
    </Section>
  )
}

/** The blockers they raised, each as a short record from the person's record: what it waits on, the day, open or cleared, and what they said. */
function Blockers({ served }: { served: Served }) {
  const b = (served.record?.parts ?? []).find((p) => p.key === 'blockers')
  if (!b) return null
  return (
    <Section heading={b.heading} note={b.says}>
      <EdgeList label={b.heading}>
        {b.evidence.map((line) => <EdgeRow key={line} reason={null} title={line} />)}
      </EdgeList>
    </Section>
  )
}

const basedOn = (s: string) => `Based on ${s.replace(/^Your\b/, 'your')}.`

/**
 * THE SEVEN BEHAVIOURS, IN THE LIBRARY'S ORDER. Behaviours the record cannot read yet say the same sentence each; they are drawn as
 * one row that names them all, rather than six rows saying the same thing (page-look audit, 23 November 2026).
 */
function Performing({ served, heading }: { served: Served; heading: string }) {
  const p = served.performing
  const rows: { key: string; names: string[]; b: ABehaviourRead }[] = []
  for (const b of p.behaviours) {
    const same = b.verdict === 'Not enough yet' && !b.means && !b.toImprove
      ? rows.find((r) => r.b.verdict === b.verdict && !r.b.means && !r.b.toImprove && r.b.happened === b.happened)
      : undefined
    if (same) same.names.push(b.name)
    else rows.push({ key: b.key, names: [b.name], b })
  }
  /* "Keeping promises, planning ahead and helping your team": one sentence, so only its first word has a capital. */
  const lower = (n: string) => n.charAt(0).toLowerCase() + n.slice(1)
  const together = (names: string[]) => names.length > 1
    ? `${[names[0], ...names.slice(1, -1).map(lower)].join(', ')} and ${lower(names[names.length - 1])}`
    : names[0]
  return (
    <Section heading={heading} note={p.note || undefined} foot={p.libraryNote || undefined}>
      <EdgeList label={heading}>
        {rows.map(({ key, names, b }) => (
          <div key={key} data-gw-behaviour={b.key}>
            <EdgeRow
              kind={VERDICT_DOT[b.verdict]}
              reason={null}
              title={together(names)}
              detail={<>
                <Tag tone={VERDICT_TONE[b.verdict]}>{b.verdict}</Tag>
                <Text size="body" as="p">{b.happened}</Text>
                {b.means && <Text size="body" as="p"><b>{b.means}</b></Text>}
                {b.toImprove && <><Text size="secondary" as="p"><b>How to improve</b></Text><Text size="body" as="p">{b.toImprove}</Text></>}
                {b.basedOn && <Text size="meta" as="p">{basedOn(b.basedOn)}</Text>}
              </>}
            />
          </div>
        ))}
      </EdgeList>
    </Section>
  )
}

function Coaching({ served }: { served: Served }) {
  /* The coaching Groundwork gave them, and whether it worked, sits with the lead's; what their lead praised sits with Keep doing. */
  const c = {
    ...served.coaching,
    better: [...served.coaching.better, ...(served.record?.coaching ?? []).map((g) => ({ text: g.said, from: g.since }))],
    keep: [...served.coaching.keep, ...(served.record?.fromYourLead?.lines ?? [])],
  }
  const judged = served.judgements !== false
  return (
    <Section heading="Coaching">
      <Grid columns={2}>
        <Panel heading="Things to do better">
          {c.better.length === 0 ? <Text size="secondary" as="p">{c.betterEmpty}</Text> : c.better.map((l, i) => (
            <div key={i}>
              <Text size="body" as="p">{l.text}</Text>
              <Text size="meta" as="p">{l.from}</Text>
            </div>
          ))}
        </Panel>
        {judged && (
          <Panel heading="Keep doing">
            {c.keep.length === 0 ? <Text size="secondary" as="p">{c.keepEmpty}</Text> : c.keep.map((k) => <Text key={k} size="body" as="p">{k}</Text>)}
          </Panel>
        )}
      </Grid>
    </Section>
  )
}

function Items({ groundId, served }: { groundId: string; served: Served }) {
  const it = served.items
  if (!it.heading) return null
  return (
    <Section heading={it.heading} note={it.note || undefined} action={<Button kind="quiet" to={`/grounds/${groundId}/board`}>See all</Button>}>
      {it.rows.length === 0 ? <Empty>{it.emptySays}</Empty> : (
        <Table
          caption={it.heading}
          hideHeader
          onPanel={false}
          phone="stack"
          columns={[
            { key: 'name', header: 'Name', rowHeader: true },
            { key: 'stage', header: 'Stage' },
            { key: 'next', header: 'Next step' },
            { key: 'proof', header: 'Proof' },
          ]}
          rows={it.rows.slice(0, 5).map((r) => ({
            name: r.name,
            stage: r.stage ?? 'No stage yet',
            next: r.nextBooked ? r.next : { tag: r.next, tone: 'attention' as const },
            proof: r.proven ? { tag: r.proof, tone: 'proven' as const } : r.proof,
          }))}
        />
      )}
    </Section>
  )
}

type AReportItem = { checkInId: string; when: string }

/**
 * THE REPORT THE ADDRESS NAMES (`report`, from "Read" on the Your reports card or a link to it), drawn whole, with a way to close
 * it. Nothing is drawn until one is opened: the card says the latest in a line (Hafsah, 24 November 2026). A link naming a report
 * that is no longer on the card opens the latest.
 */
function TheReportYouOpened({ items, children }: { items: AReportItem[]; children: (chosen: AReportItem) => ReactNode }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const asked = searchParams.get('report')
  const chosen = asked ? items.find((r) => r.checkInId === asked) ?? items[0] : null
  useEffect(() => {
    if (chosen) document.getElementById('your-report')?.scrollIntoView?.({ block: 'start' })
  }, [chosen?.checkInId])
  if (!chosen) return null
  const close = () => {
    const next = new URLSearchParams(searchParams)
    next.delete('report')
    setSearchParams(next, { replace: true })
  }
  return (
    <div id="your-report">
      {children(chosen)}
      <div className="ds-row-actions"><Button kind="quiet" onClick={close}>Close the report</Button></div>
    </div>
  )
}

/**
 * ONE OF YOUR OWN REPORTS, DRAWN ON MY WORK (Hafsah, 4 November, issue 55). The same report the old report page drew
 * (TheCheckInYouJustFinished, as pictured), so nothing in it is lost; only the page around it is gone.
 */
function YourReport({ groundId, chosen }: { groundId: string; chosen: AReportItem }) {
  const { data: ground } = useQuery({ queryKey: ['ground', groundId], queryFn: () => groundsApi.get(groundId), enabled: !!groundId, retry: false })
  /* The on-time credit, served to the person whose report it is (api engagement/who-answers-and-when.ts). */
  const { data: session } = useQuery({ queryKey: ['session-report', chosen.checkInId], queryFn: () => conversationApi.sessionReport(chosen.checkInId), enabled: !!chosen.checkInId, retry: false })
  /* The claims read from what they said rather than quoted, each correctable: walled to this reader at the read. */
  const { data: groundReport } = useQuery({ queryKey: ['report', groundId], queryFn: () => reportsApi.get(groundId), enabled: !!groundId && !!(ground as any)?.report, retry: false })
  const download = useMutation({
    mutationFn: () => conversationApi.download(chosen.checkInId),
    onSuccess: () => toast.success('Your record is downloading.'),
    onError: () => toast.error('Could not download that record. Try again.'),
  })
  const row = (((ground as any)?.checkIns ?? []) as any[]).find((c) => c.id === chosen.checkInId)
  if (!row?.sessionNumber) return null
  const inferences = (groundReport as any)?.inferences
  return (
    <Section heading="Your report" note={chosen.when}>
      {session?.onTime && <Text size="secondary" as="p">{session.onTime}</Text>}
      {/* Where the session's own report stands, in the server's sentence, when there is none to draw (where-a-sessions-report-stands.ts). */}
      {session && !session.report && session.state && session.state !== 'ready' && session.says && <p className="ds-text-secondary" role="status">{session.says}</p>}
      {/* A session answered before signing in kept the report it ended on; that one is drawn, the same as the end showed it. */}
      {session?.report
        ? <TheReportYouSawAtTheEnd report={session.report} />
        : <TheCheckInYouJustFinished checkInId={chosen.checkInId} groundId={groundId} sessionNumber={row.sessionNumber} light pictured />}
      {Array.isArray(inferences) && inferences.length > 0 && <InferenceReviewPanel groundId={groundId} inferences={inferences} />}
      <div>
        <Button kind="quiet" disabled={download.isPending} onClick={() => download.mutate()} aria-label={`Download your check-in ${row.sessionNumber} record`}>
          {download.isPending ? 'Downloading…' : 'Download your record'}
        </Button>
      </div>
    </Section>
  )
}

/** "Read" opens that session's report on this page, rather than on a page of its own. */
function ReadThisOne({ checkInId }: { checkInId: string }) {
  const [searchParams, setSearchParams] = useSearchParams()
  return (
    <Button
      kind="quiet"
      onClick={() => {
        const next = new URLSearchParams(searchParams)
        next.set('report', checkInId)
        setSearchParams(next, { replace: true })
      }}
    >
      Read
    </Button>
  )
}
