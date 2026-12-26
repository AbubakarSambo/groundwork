import { OpenRow, OpenRows } from '@/components/gw/ui/OpenRow'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { directionApi, type DirectionRead, type WhoMustAgree } from '@/api/direction'
import { groundsApi } from '@/api/grounds'
import { Page, PageTitle, Section, Note, EdgeList, EdgeRow, Tag, Button } from '@/components/gw/ui'
import { useAuthStore } from '@/stores/auth'
import { NotFoundPage } from '@/pages/notfound/NotFoundPage'

const EDGE = { rec: 'ready', att: 'look', con: 'concern' } as const
const fail = (e: any) => toast.error(e?.response?.data?.message ?? 'That did not save. Try again.')

/**
 * DIRECTION (Release 6; the Check-in Reports file's "Direction: the company" and "Direction: a team's brief, and recommitting"). Three
 * tabs: the company (now, what changed, what it means for each team, has the organisation realigned), a team (its brief, each person
 * recommits, the team's check-in questions now), and the loop (how it is checked every two weeks, and the revisions). Everybody in the
 * organisation reads it; an admin sets a new direction; each team's lead approves and writes the brief; each person recommits.
 */
export function DirectionPage() {
  const q = useQuery({ queryKey: ['direction'], queryFn: directionApi.read, retry: false })
  const [tab, setTab] = useState<string>('company')
  const [editing, setEditing] = useState(false)
  const org = (useAuthStore((s) => s.user) as any)?.organization?.name ?? ''
  const d = q.data?.direction
  if (q.isLoading) return <Page><PageTitle title="Direction" /><Note>Loading the direction.</Note></Page>
  /* Off for this organisation: the page is not there, and nothing says a switch exists (switches are Groundwork's own, 25 October). */
  if (!q.data?.on) return <NotFoundPage />
  /* A brief is written for a check-in, so only a check-in on the list has a tab of its own. */
  const teamTab = d?.teams.find((t) => !!t.groundId && t.groundId === tab)
  return (
    <Page>
      <PageTitle eyebrow={`${org ? `${org}, company` : 'Company'} direction${d?.setByYou ? ', set by you' : d?.setBy ? `, set by ${d.setBy}` : ''}`} title={teamTab ? `Direction for ${teamTab.title}` : 'Direction'} />
      {d && (
        <div className="views" role="tablist" aria-label="Direction">
          <a role="tab" href="#company" aria-selected={tab === 'company'} className={tab === 'company' ? 'on' : ''} onClick={(e) => { e.preventDefault(); setTab('company') }}>Company</a>
          {d.teams.filter((t) => t.groundId).map((t) => <a key={t.key} role="tab" href={`#${t.groundId}`} aria-selected={tab === t.groundId} className={tab === t.groundId ? 'on' : ''} onClick={(e) => { e.preventDefault(); setTab(t.groundId!) }}>{t.title}</a>)}
          <a role="tab" href="#loop" aria-selected={tab === 'loop'} className={tab === 'loop' ? 'on' : ''} onClick={(e) => { e.preventDefault(); setTab('loop') }}>Check it still works</a>
        </div>
      )}
      {!d && !editing && <Note>{q.data.mayChange ? 'There is no direction yet.' : 'Nobody has set the company’s direction yet.'}</Note>}
      {q.data.mayChange && !editing && <button type="button" className="gw-link t-small gw-start" onClick={() => setEditing(true)}>{d ? 'Set a new direction' : 'Set the direction'}</button>}
      {editing && <SetTheDirection current={q.data} onDone={() => setEditing(false)} />}
      {d && tab === 'company' && <TheCompany d={d} mayChange={!!q.data.mayChange} />}
      {d && teamTab && <TheTeam groundId={teamTab.groundId!} youLeadIt={!!teamTab.youLeadIt} />}
      {d && tab === 'loop' && <TheLoop d={d} />}
    </Page>
  )
}

function TheCompany({ d, mayChange }: { d: NonNullable<DirectionRead['direction']>; mayChange: boolean }) {
  const qc = useQueryClient()
  const [choosing, setChoosing] = useState(false)
  const approve = useMutation({ mutationFn: ({ key, means }: { key: string; means?: string }) => directionApi.approve(key, means), onSuccess: () => qc.invalidateQueries({ queryKey: ['direction'] }), onError: fail })
  /* Whoever is asked may write what it means for them in their own words before agreeing, as Today tells them (D-07-R10-04). */
  const [writing, setWriting] = useState<string | null>(null)
  const [means, setMeans] = useState('')
  return (
    <>
      <Section heading="Now">
        <TheDirectionNow now={d.now} />
      </Section>
      <Section heading="What changed" note={d.setOn}>
        {/* One element beside the number (fix plan, pattern 8): the label and the text were two grid cells, so the text fell into the number's 22px column, one word per line. */}
        <ol className="gw-numbered">{d.whatChanged.map((x) => <li key={x.n}><span><b>{x.label}</b> {x.says}</span></li>)}</ol>
      </Section>
      <Section heading="What it means for each team" note="Each one is agreed by the person named">
        {/* Asked of the person who set it until she says who must agree (D-07-05; Hafsah, 19 December: "whatever Thandiwe decides, ask her"). */}
        {d.whoMustAgreeAsks && !choosing && <p className="t-body">{d.whoMustAgreeAsks}</p>}
        {(choosing || d.whoMustAgreeAsks) && mayChange && <ChooseWhoMustAgree from={theListAsChosen(d.teams)} onDone={() => setChoosing(false)} save={(w) => directionApi.setWhoMustAgree(w)} />}
        {d.teams.length > 0 && (
          <EdgeList label="What it means for each team">
            {d.teams.map((t) => (
              <EdgeRow key={t.key} kind={t.approved ? 'decide' : 'look'} reason={null} title={t.title} detail={t.says}
                actions={<>{<Tag tone={t.approved ? 'proven' : 'attention'}>{t.tag}</Tag>}{t.youLeadIt && !t.approved && writing !== t.key && <><Button kind="secondary" size="small" onClick={() => approve.mutate({ key: t.key })} disabled={approve.isPending}>Agree to it</Button><button type="button" className="gw-link t-small" onClick={() => { setWriting(t.key); setMeans('') }}>Write it in your own words</button></>}</>} />
            ))}
          </EdgeList>
        )}
        {writing && (
          <form className="panel pad gw-col-10" aria-label="What it means for you" onSubmit={(e) => { e.preventDefault(); approve.mutate({ key: writing, means }, { onSuccess: () => setWriting(null) }) }}>
            <label className="t-small" htmlFor="direction-means">What the direction means for {d.teams.find((t) => t.key === writing)?.for === 'person' ? 'your work' : d.teams.find((t) => t.key === writing)?.title}, in your own words.</label>
            <textarea id="direction-means" className="input" rows={3} value={means} onChange={(e) => setMeans(e.target.value)} />
            <p className="gw-links"><button type="submit" className="btn pri sm" disabled={approve.isPending || !means.trim()}>Agree to it in these words</button><button type="button" className="gw-link" onClick={() => setWriting(null)}>Cancel</button></p>
          </form>
        )}
        {mayChange && !choosing && !d.whoMustAgreeAsks && <button type="button" className="gw-link t-small gw-start" onClick={() => setChoosing(true)}>Change who must agree</button>}
      </Section>
      <Section heading="Has the organisation actually realigned?" note={`Checked every two weeks. Next on ${d.nextCheckOn}`}>
        <p className="t-body">{d.realignedSays}</p>
        {d.realigned.length > 0 && <EdgeList label="Has the organisation realigned">{d.realigned.map((r) => <EdgeRow key={r.title + r.says} kind="look" reason={null} title={r.title} detail={r.says} />)}</EdgeList>}
      </Section>
    </>
  )
}

function TheTeam({ groundId, youLeadIt }: { groundId: string; youLeadIt: boolean }) {
  const b = useQuery({ queryKey: ['direction-brief', groundId], queryFn: () => directionApi.brief(groundId), retry: false })
  const [editing, setEditing] = useState(false)
  if (b.isError) return <Note>Only the people in this team can read its brief.</Note>
  if (!b.data) return null
  const x = b.data
  return (
    <>
      <Section heading={`${x.lead ? `${x.lead}’s brief` : 'The brief'}`} note="Before the team heard">
        <p className="t-body">{x.says}</p>
        {x.items.length > 0 ? <div className="panel"><EdgeList label="The brief">{x.items.map((i) => <EdgeRow key={i.verb + i.says} kind={EDGE[i.tone] as any} reason={null} title={i.verb} detail={i.says} />)}</EdgeList></div> : <Note>{youLeadIt ? 'Write what your team stops, continues, changes and starts.' : 'The lead has not written the brief yet.'}</Note>}
        {(x.unclear || x.approvedSays) && <p className="t-small mut">{[x.unclear ? `Unclear ownership. ${x.unclear}` : '', x.approvedSays ?? ''].filter(Boolean).join(' ')}</p>}
        {youLeadIt && !editing && <button type="button" className="gw-link t-small gw-start" onClick={() => setEditing(true)}>{x.items.length ? 'Change the brief' : 'Write the brief'}</button>}
        {youLeadIt && editing && <WriteTheBrief groundId={groundId} raw={x.raw ?? null} onDone={() => setEditing(false)} />}
      </Section>
      <YouRecommit groundId={groundId} />
      {x.questionsNow.length > 0 && (
        <Section heading="This team’s check-in questions now" note="They follow the direction">
          {x.questionsNow.map((q) => <p key={q} className="t-body">{q}</p>)}
        </Section>
      )}
    </>
  )
}

/** Each person recommits: their own goals in this team, each continued, changed or stopped. A goal stopped or changed is never counted as missed. */
function YouRecommit({ groundId }: { groundId: string }) {
  const qc = useQueryClient()
  const m = useQuery({ queryKey: ['direction-mine'], queryFn: directionApi.mine, retry: false })
  const [changing, setChanging] = useState<string | null>(null)
  const [words, setWords] = useState(''); const [number, setNumber] = useState('')
  const act = useMutation({
    mutationFn: (v: { objectiveId: string; outcome: 'continue' | 'change' | 'stop' }) => directionApi.recommit({ ...v, ...(v.outcome === 'change' ? { newName: words, newTarget: number ? Number(number) : null } : {}) }),
    onSuccess: (r) => { toast.success(r.says); setChanging(null); setWords(''); setNumber(''); qc.invalidateQueries({ queryKey: ['direction-mine'] }); qc.invalidateQueries({ queryKey: ['direction'] }) },
    onError: fail,
  })
  const goals = (m.data?.goals ?? []).filter((g) => g.groundId === groundId)
  if (!goals.length) return null
  return (
    <Section heading="Each person recommits" note="Your own goals here">
      <EdgeList label="Your goals">
        {goals.map((g) => (
          <EdgeRow key={g.id} kind={g.decided ? 'ready' : 'look'} reason={null} title={g.name}
            detail={g.decided ? `You ${g.decided === 'continued' ? 'continued it' : g.decided === 'modified' ? 'changed it' : 'stopped it'} under the new direction.` : 'Continue it, change it, or stop it. A goal you stop or change is not counted as missed.'}
            actions={!g.decided ? (changing === g.id
              ? <form className="gw-col-6" onSubmit={(e) => { e.preventDefault(); act.mutate({ objectiveId: g.id, outcome: 'change' }) }}>
                  <input className="input" aria-label="What it becomes" placeholder="What it becomes" value={words} onChange={(e) => setWords(e.target.value)} />
                  <input className="input" aria-label="Its number, if any" placeholder="Its number, if any" inputMode="numeric" value={number} onChange={(e) => setNumber(e.target.value)} />
                  <p className="gw-links"><button type="submit" className="btn pri sm" disabled={act.isPending}>Save</button><button type="button" className="gw-link" onClick={() => setChanging(null)}>Cancel</button></p>
                </form>
              : <p className="gw-links t-small"><button type="button" className="gw-link" onClick={() => act.mutate({ objectiveId: g.id, outcome: 'continue' })}>Continue</button><button type="button" className="gw-link" onClick={() => setChanging(g.id)}>Change</button><button type="button" className="gw-link" onClick={() => act.mutate({ objectiveId: g.id, outcome: 'stop' })}>Stop</button></p>) : undefined} />
        ))}
      </EdgeList>
    </Section>
  )
}

function WriteTheBrief({ groundId, raw, onDone }: { groundId: string; raw: any; onDone: () => void }) {
  const qc = useQueryClient()
  const people = useQuery({ queryKey: ['ground-people-for-brief', groundId], queryFn: () => groundsApi.get(groundId), retry: false })
  const [items, setItems] = useState<{ verb: string; what: string; whoParticipantId?: string | null }[]>(raw?.items?.length ? raw.items : [{ verb: 'Stop', what: '' }])
  const [unclear, setUnclear] = useState(raw?.unclear ?? '')
  const [asks, setAsks] = useState(raw?.questionsNow?.[0]?.asks ?? ''); const [replaces, setReplaces] = useState(raw?.questionsNow?.[0]?.replaces ?? '')
  const save = useMutation({
    mutationFn: () => directionApi.setBrief(groundId, { items: items.filter((i) => i.what.trim()), unclear, questionsNow: asks ? [{ asks, replaces }] : [] }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['direction-brief', groundId] }); qc.invalidateQueries({ queryKey: ['direction'] }); onDone() }, onError: fail,
  })
  const parts: { id: string; name: string }[] = ((people.data as any)?.participants ?? []).map((p: any) => ({ id: p.id, name: [p.user?.firstName, p.user?.lastName].filter(Boolean).join(' ') || p.nameGiven || p.email }))
  return (
    <form className="panel pad gw-col-10" aria-label="Write the brief" onSubmit={(e) => { e.preventDefault(); save.mutate() }}>
      {items.map((it, i) => (
        <div key={i} className="gw-brief-row">
          <select className="input" aria-label="What happens to it" value={it.verb} onChange={(e) => setItems((xs) => xs.map((x, j) => j === i ? { ...x, verb: e.target.value } : x))}>{['Stop', 'Continue', 'Continue, changed', 'Start', 'Reassign'].map((v) => <option key={v}>{v}</option>)}</select>
          <input className="input" aria-label="What" placeholder="What" value={it.what} onChange={(e) => setItems((xs) => xs.map((x, j) => j === i ? { ...x, what: e.target.value } : x))} />
          <select className="input" aria-label="Whose it is" value={it.whoParticipantId ?? ''} onChange={(e) => setItems((xs) => xs.map((x, j) => j === i ? { ...x, whoParticipantId: e.target.value || null } : x))}><option value="">Nobody in particular</option>{parts.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        </div>
      ))}
      <button type="button" className="gw-link t-small gw-start" onClick={() => setItems((xs) => [...xs, { verb: 'Continue', what: '' }])}>Add a line</button>
      <label className="gw-col-6 t-small"><span className="mut">What is unclear, if anything</span><input className="input" value={unclear} onChange={(e) => setUnclear(e.target.value)} /></label>
      <label className="gw-col-6 t-small"><span className="mut">The question the check-in asks now</span><input className="input" value={asks} onChange={(e) => setAsks(e.target.value)} /></label>
      <label className="gw-col-6 t-small"><span className="mut">The old question it replaces</span><input className="input" value={replaces} onChange={(e) => setReplaces(e.target.value)} /></label>
      <p className="gw-links"><button type="submit" className="btn pri sm" disabled={save.isPending}>Save the brief</button><button type="button" className="gw-link" onClick={onDone}>Cancel</button></p>
    </form>
  )
}

function SetTheDirection({ current, onDone }: { current: DirectionRead; onDone: () => void }) {
  const qc = useQueryClient()
  const [now, setNow] = useState<Record<string, string>>({}); const [changed, setChanged] = useState<Record<string, string>>({})
  const [who, setWho] = useState<WhoMustAgree>({})
  const anybody = !!(who.teams?.length || who.groundIds?.length || who.userIds?.length)
  const save = useMutation({
    mutationFn: () => directionApi.setNew({ now, whatChanged: changed, ...(anybody ? { whoMustAgree: who } : {}) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['direction'] }); toast.success(anybody ? 'The direction is set. Everyone you chose is asked to agree to what it means for them.' : 'The direction is set. Say who must agree to it, and they will be asked.'); onDone() }, onError: fail,
  })
  const NOW: [string, string][] = [['achieve', 'What we’re trying to achieve'], ['why', 'Why it matters'], ['believe', 'What we think is true'], ['learned', 'What we’ve learned so far'], ['mattersMost', 'What matters most right now'], ['whoOwns', 'Who owns what']]
  const CH: [string, string][] = [['assumed', 'What we assumed'], ['showedNotTrue', 'What showed it wasn’t true'], ['learned', 'What we learned'], ['decided', 'What we decided'], ['newDirection', 'The new direction']]
  return (
    <form className="panel pad gw-col-10" aria-label="Set the direction" onSubmit={(e) => { e.preventDefault(); save.mutate() }}>
      <h2 className="t-h3">Now</h2>
      {NOW.map(([k, l]) => <label key={k} className="gw-col-6 t-small"><span className="mut">{l}</span><input className="input" value={now[k] ?? ''} onChange={(e) => setNow((x) => ({ ...x, [k]: e.target.value }))} /></label>)}
      <h2 className="t-h3">What changed</h2>
      {CH.map(([k, l]) => <label key={k} className="gw-col-6 t-small"><span className="mut">{l}</span><input className="input" value={changed[k] ?? ''} onChange={(e) => setChanged((x) => ({ ...x, [k]: e.target.value }))} /></label>)}
      <h2 className="t-h3">Who needs to agree to it?</h2>
      <WhoCouldAgreeList value={who} onChange={setWho} />
      <p className="gw-links"><button type="submit" className="btn pri sm" disabled={save.isPending}>{current.direction ? 'Set the new direction' : 'Set the direction'}</button><button type="button" className="gw-link" onClick={onDone}>Cancel</button></p>
    </form>
  )
}

/** The teams with whoever heads each, the check-ins with their leads, and the people, to tick. One list, read by the page, Today and Ask. */
function WhoCouldAgreeList({ value, onChange }: { value: WhoMustAgree; onChange: (w: WhoMustAgree) => void }) {
  const q = useQuery({ queryKey: ['direction-who-could-agree'], queryFn: directionApi.whoCouldAgree, retry: false })
  const toggle = (k: keyof WhoMustAgree, id: string) => onChange({ ...value, [k]: (value[k] ?? []).includes(id) ? (value[k] ?? []).filter((x) => x !== id) : [...(value[k] ?? []), id] })
  if (!q.data) return <Note>Loading who could agree.</Note>
  /* The box beside its name, at every width (D-07-R10-03). */
  const box = (k: keyof WhoMustAgree, id: string, label: string, disabled = false) => (
    <label key={`${k}-${id}`} className="gw-tick t-small"><input type="checkbox" className="gw-check" checked={(value[k] ?? []).includes(id)} disabled={disabled} onChange={() => toggle(k, id)} /><span>{label}</span></label>
  )
  return (
    <>
      {q.data.teams.length > 0 && <><p className="t-small">The head of each team you tick.</p>{q.data.teams.map((t) => box('teams', t.team, t.headName ? `${t.team}, headed by ${t.headName}` : `${t.team}. Nobody heads it yet, so it cannot be ticked.`, !t.headUserId))}</>}
      {q.data.checkIns.length > 0 && <><p className="t-small">The lead of each check-in you tick.</p>{q.data.checkIns.map((g) => box('groundIds', g.groundId, g.leadName ? `${g.label}, led by ${g.leadName}` : g.label, !g.leadUserId))}</>}
      {q.data.people.length > 0 && <><p className="t-small">People you name.</p>{q.data.people.map((p) => box('userIds', p.userId, p.name))}</>}
    </>
  )
}

/** The list as it is kept, as the choices it was made from, so changing it starts from what is there (D-07-R10-03). */
export function theListAsChosen(teams: NonNullable<DirectionRead['direction']>['teams']): WhoMustAgree {
  const pick = (f: string, of: (t: (typeof teams)[number]) => string | null) => teams.filter((t) => t.for === f).map(of).filter((x): x is string => !!x)
  const chosen: WhoMustAgree = { teams: pick('team', (t) => t.key.replace(/^team:/, '')), groundIds: pick('checkIn', (t) => t.groundId), userIds: pick('person', (t) => t.key.replace(/^person:/, '')) }
  return Object.fromEntries(Object.entries(chosen).filter(([, ids]) => ids?.length)) as WhoMustAgree
}

/** What she kept, said back from the list as stored, with what changed for each person as the server says it (D-07-R10-03). */
export function whatWasKept(page: DirectionRead): string {
  const n = page.direction?.teams.length ?? 0
  const kept = !n ? 'Kept. Nobody is asked to agree to the direction now.' : `Kept. ${n === 1 ? 'One person is' : `${n} people are`} asked to agree to what the direction means for them, on their Today page.`
  return [kept, ...(page.changed ?? [])].join(' ')
}

function ChooseWhoMustAgree({ save, onDone, from }: { save: (w: WhoMustAgree) => Promise<DirectionRead>; onDone: () => void; from: WhoMustAgree }) {
  const qc = useQueryClient()
  const [who, setWho] = useState<WhoMustAgree>(from)
  const keep = useMutation({ mutationFn: () => save(who), onSuccess: (page) => { qc.invalidateQueries({ queryKey: ['direction'] }); toast.success(whatWasKept(page)); onDone() }, onError: fail })
  return (
    <form className="panel pad gw-col-10" aria-label="Who must agree" onSubmit={(e) => { e.preventDefault(); keep.mutate() }}>
      <WhoCouldAgreeList value={who} onChange={setWho} />
      <p className="gw-links"><button type="submit" className="btn pri sm" disabled={keep.isPending}>Keep who must agree</button><button type="button" className="gw-link" onClick={onDone}>Cancel</button></p>
    </form>
  )
}

function TheLoop({ d }: { d: NonNullable<DirectionRead['direction']> }) {
  return (
    <>
      <Section heading="Is it still working?" note="Every two weeks">
        <p className="t-body">Every two weeks Groundwork checks whether the organisation has realigned: whether each team has agreed what the direction means for them, whether work still serves the old priority, and whether any goal still on the board no longer makes sense. The next check is on {d.nextCheckOn}. When the direction changes, each lead writes their team’s brief first, then each person recommits, and nobody is judged against the old plan.</p>
      </Section>
      <Section heading="Revisions">
        <EdgeList label="Revisions">
          <EdgeRow kind="decide" reason={null} title={`Version ${d.version}, set on ${d.setOn}`} detail="The direction now." />
          {d.revisions.map((r) => <EdgeRow key={r.version} kind="look" reason={null} title={`Version ${r.version}, set on ${r.setOn}`} detail={r.says || 'An earlier direction.'} />)}
        </EdgeList>
      </Section>
    </>
  )
}

/** The direction in one sentence, said big, with why under it. The rest is there to tap. */
function TheDirectionNow({ now }: { now: { title: string; says: string }[] }) {
  const [aim, why, ...rest] = now
  if (!aim) return null
  return (
    <>
      <div className="nl-aim"><small>{aim.title}</small><p>{aim.says}</p>{why && <><small>{why.title}</small><span>{why.says}</span></>}</div>
      {rest.length > 0 && <OpenRows label="More about the direction">{rest.map((x) => <OpenRow key={x.title} name={<>{x.title}</>}><p>{x.says}</p></OpenRow>)}</OpenRows>}
    </>
  )
}
