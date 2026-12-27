import { useWhereYouCameFrom } from '@/lib/where-you-came-from'
import { ShowAFew } from '@/components/gw/a-long-list-is-not-a-page'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { stockApi, type AStockItemsDetails, type StockBoard } from '@/api/suites'
import { useAuthStore } from '@/stores/auth'
import { Page, PageTitle, Section, Panel, Button, Note, Empty, FieldLabel, TextField, Skeleton, OpenRow, OpenRows } from '@/components/gw/ui'
import { SuiteOffMessage, theToneForARefusal } from '@/lib/suite-is-off'
import { useAskName } from '@/lib/ask-name'

/**
 * THE STOCK LIST (#/suite/stock; the 19 December demo run, issue 12). The office's supplies, such as paper, toner,
 * soap and mops, counted by how many there are and where each is kept. It was a corner of Equipment, where every
 * supply had "Who has it" and "How it is", and the Suites card spoke of laptops. Now it is a suite of its own,
 * opened and changed by the admins and its keeper, on the server.
 *
 * THE KEEPER CHOOSES WHAT EACH ITEM RECORDS. Its name always; then any of how many there are, what they are counted
 * in, where they are kept and when it is running low, and details of her own, such as the supplier. The table, the
 * change row and "Add an item" show only what she chose. She can also say it to Groundwork in her own words.
 *
 * Built from the shared parts EquipmentPage uses; nothing new. No screen in the prototype shows it, so its words
 * are plain and new: "Stock list", "What each item records", "Its name is always recorded.", "Add your own",
 * "Save what each item records", "What came in and went out", "Add an item", "No supplies are listed yet."
 */
const DID_NOT_GO = 'That did not go through, and nothing has changed. Try again.'
const ONLY_WHO_KEEPS_IT = 'Only an admin, somebody who leads a check-in here, or the person who keeps the stock list can open it.'

type Item = StockBoard['items'][number]
type Records = StockBoard['records']

/** A column's heading, in the table and on its field. */
const HEADING: Record<string, string> = { count: 'How many', unit: 'Counted in', place: 'Where it is kept', lowAt: 'Running low at' }
const headingOf = (r: Records[number]) => (r.own ? r.label : HEADING[r.id] ?? r.label)

/** What one item says under one of its records. */
function said(i: Item, r: Records[number]): string {
  if (r.own) return i.details?.[r.id] ?? ''
  if (r.id === 'count') return i.count === null ? '' : `${i.count}${i.low ? ', running low' : ''}`
  if (r.id === 'unit') return i.unit ?? ''
  if (r.id === 'place') return i.place ?? ''
  if (r.id === 'lowAt') return i.lowAt === null ? '' : String(i.lowAt)
  return ''
}

/** What is typed under each record, as the server takes it. A count is sent only when it changed, so a move is kept only for a real change. */
function asSent(typed: Record<string, string>, records: Records, item: Item | null): AStockItemsDetails {
  const out: AStockItemsDetails = {}
  const details: Record<string, string> = {}
  for (const r of records) {
    const v = (typed[r.id] ?? '').trim()
    if (r.own) details[r.id] = v
    else if (r.id === 'count') { if (v !== '' && (!item || Number(v) !== item.count)) out.count = Number(v) }
    else if (r.id === 'lowAt') out.lowAt = v === '' ? null : Number(v)
    else if (r.id === 'unit') out.unit = v || null
    else if (r.id === 'place') out.place = v || null
  }
  if (Object.keys(details).length) out.details = details
  return out
}

const typedFrom = (i: Item | null, records: Records): Record<string, string> => Object.fromEntries(records.map(r => [r.id, i ? (r.id === 'count' ? (i.count === null ? '' : String(i.count)) : r.own ? i.details?.[r.id] ?? '' : said(i, r)) : '']))
const isANumber = (r: Records[number]) => !r.own && (r.id === 'count' || r.id === 'lowAt')

export function StockPage() {
  const user = useAuthStore(s => s.user)
  const askName = useAskName()
  /* Back to Suites only for whoever has Suites in their menu (nav-items.tsx); a member who keeps the stock goes back to Today (recording 15, F3.4). */
  const mayOpenSuites = user?.role === 'ADMIN' || user?.role === 'LEAD'
  /* Back where she came from, where the link that opened it said (recording 21, F3.7A: from her Desk, the link said "Today"). */
  const back = useWhereYouCameFrom(mayOpenSuites ? { label: 'Suites', to: '/settings/suites' } : { label: 'Today', to: '/today' })
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['suite-stock'],
    queryFn: stockApi.get,
    enabled: !!user,
    retry: false,
  })
  const refused = (error as { response?: { status?: number; data?: { message?: string } } } | null)?.response
  const records = data?.records ?? []
  /* What is running low comes first, because it is what somebody has to buy. */
  const inOrder = [...(data?.items ?? [])].sort((a, b) => Number(b.low) - Number(a.low))
  const low = inOrder.filter(i => i.low).length

  return (
    <Page>
      <PageTitle
        crumbs={[back, { label: 'Stock list' }]}
        title="Stock list"
      />
      {/* On the page, never folded into a "?": it is how the list is kept (recording 15, F3.1). */}
      <p className="t-body gw-pt-sub">{`See how many of each supply there are and where each is kept. Tell ${askName} what comes in and goes out, on WhatsApp, by email or in the app.`}</p>

      {isLoading && <Skeleton what="Getting this page" shape="rows" />}
      {isError && (
        refused?.status === 403 || refused?.status === 404 ? (
          <Note tone={theToneForARefusal(refused.data?.message ?? ONLY_WHO_KEEPS_IT)}><SuiteOffMessage message={refused.data?.message ?? ONLY_WHO_KEEPS_IT} role={user?.role} /></Note>
        ) : (
          <div>
            <Note tone="error">The stock list did not load.</Note>
            <Button kind="secondary" size="small" onClick={() => refetch()} disabled={isFetching}>Try again</Button>
          </div>
        )
      )}

      {data && (data.items ?? []).length === 0 && <Empty>No supplies are listed yet.</Empty>}
      {data && (data.items ?? []).length > 0 && (
        <Section heading="What’s in stock" note={low === 0 ? undefined : low === 1 ? 'One thing is running low.' : `${low} things are running low.`}>
          <OpenRows label="The stock list">{inOrder.map(i => <AnItem key={i.id} item={i} records={records} mayChange={data.mayChange !== false} />)}</OpenRows>
        </Section>
      )}
      {data && (data.moves ?? []).length > 0 && (
        <Section heading="What came in and went out">
          <Panel>
            {/* The newest ten, and the rest behind "Show more", as a board's lists are (recording 21, F3.6A). */}
            <div className="gwui-panel-list" role="list">
              <ShowAFew rows={data.moves} few={10} what="lines">{m => <p key={m.id} role="listitem" className="gwui-panel-text">{m.said}</p>}</ShowAFew>
            </div>
          </Panel>
        </Section>
      )}
      {/* Changing it stays with its keeper and the admins; a lead of the office reads it (Hafsah, 26 December 2026). The server refuses the rest. */}
      {data && data.mayChange === false && <Note>You can read the stock list and what came in and went out. Only the person who keeps it, or an admin, can change it.</Note>}
      {data && data.mayChange !== false && <AddAnItem records={records} />}
      {data && data.mayChange !== false && <WhatEachItemRecords board={data} />}
    </Page>
  )
}

function AnItem({ item, records, mayChange }: { item: Item; records: Records; mayChange: boolean }) {
  const qc = useQueryClient()
  const [typed, setTyped] = useState(() => typedFrom(item, records))
  const [problem, setProblem] = useState<string | null>(null)
  const was = typedFrom(item, records)
  const changed = records.some(r => (typed[r.id] ?? '').trim() !== (was[r.id] ?? ''))
  const save = useMutation({
    mutationFn: () => stockApi.change(item.id, asSent(typed, records, item)),
    onSuccess: (b) => { setProblem(null); qc.setQueryData(['suite-stock'], b) },
    onError: (e: any) => setProblem(e?.response?.data?.message || DID_NOT_GO),
  })
  const id = `stock-${item.id}`
  const has = (r: string) => records.some(x => !x.own && x.id === r)
  const count = has('count') && item.count !== null ? [item.count.toLocaleString('en-GB'), has('unit') ? item.unit : null].filter(Boolean).join(' ') : null
  const rest = records.filter(r => r.own || r.id === 'place').map(r => said(item, r)).filter(Boolean)
  const sub = [item.low ? 'Running low' : null, ...rest].filter(Boolean).join('. ') || undefined
  /* Somebody who may only read it reads the row with nothing to open (Hafsah, 26 December 2026). */
  if (!mayChange) return <OpenRow name={item.name} late={item.low} side={count ?? undefined} sub={sub} />
  /* Its name, where it is and how many there are, on one line. A tap opens it to change any of them. */
  return (
    <OpenRow name={item.name} show={!!problem} late={item.low} side={count ?? undefined} sub={sub}>
      <form className="gwui-suite-ask" onSubmit={e => { e.preventDefault(); save.mutate() }}>
        {records.map((r, n) => (
          <div className="gwui-suite-q" key={r.id}>
            <FieldLabel htmlFor={`${id}-${n}`}>{headingOf(r)}</FieldLabel>
            <TextField id={`${id}-${n}`} aria-label={`${headingOf(r)}, ${item.name}`} type={isANumber(r) ? 'number' : 'text'} min={isANumber(r) ? 0 : undefined} maxLength={isANumber(r) ? undefined : 120} value={typed[r.id] ?? ''} onChange={e => setTyped({ ...typed, [r.id]: e.target.value })} />
          </div>
        ))}
        {problem && <Note tone="error">{problem}</Note>}
        <span className="gwui-edge-acts"><Button kind="secondary" size="small" type="submit" disabled={save.isPending} aria-label={`Save ${item.name}`}>{save.isSuccess && !changed ? 'Saved' : 'Save'}</Button></span>
      </form>
    </OpenRow>
  )
}

function AddAnItem({ records }: { records: Records }) {
  const qc = useQueryClient()
  const [name, setName] = useState('')
  const [typed, setTyped] = useState<Record<string, string>>({})
  const [problem, setProblem] = useState<string | null>(null)
  const add = useMutation({
    mutationFn: () => stockApi.add({ name: name.trim(), ...asSent(typed, records, null) }),
    onSuccess: (b) => { setProblem(null); setName(''); setTyped({}); qc.setQueryData(['suite-stock'], b) },
    onError: (e: any) => setProblem(e?.response?.data?.message || DID_NOT_GO),
  })
  return (
    <Section heading="Add an item">
      <Panel>
        <form className="gwui-suite-ask" onSubmit={e => { e.preventDefault(); if (name.trim()) add.mutate() }}>
          <div className="gwui-suite-q">
            <FieldLabel htmlFor="stock-name">Item</FieldLabel>
            <TextField id="stock-name" value={name} maxLength={120} onChange={e => setName(e.target.value)} />
          </div>
          {records.map((r, n) => (
            <div className="gwui-suite-q" key={r.id}>
              <FieldLabel htmlFor={`stock-new-${n}`}>{headingOf(r)}</FieldLabel>
              <TextField id={`stock-new-${n}`} type={isANumber(r) ? 'number' : 'text'} min={isANumber(r) ? 0 : undefined} maxLength={isANumber(r) ? undefined : 120} value={typed[r.id] ?? ''} onChange={e => setTyped({ ...typed, [r.id]: e.target.value })} />
            </div>
          ))}
          <div><Button kind="secondary" type="submit" size="small" disabled={!name.trim() || add.isPending}>Add it</Button></div>
          {problem && <Note tone="error">{problem}</Note>}
        </form>
      </Panel>
    </Section>
  )
}

/** The keeper's choice of what each item records: the four, ticked or not, and details of her own. */
function WhatEachItemRecords({ board }: { board: StockBoard }) {
  const qc = useQueryClient()
  const [chosen, setChosen] = useState<string[]>(() => board.records.map(r => r.id))
  const [another, setAnother] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const own = chosen.filter(c => !board.choices.some(k => k.id === c))
  const save = useMutation({
    mutationFn: () => stockApi.chooseRecords(chosen),
    onSuccess: (b) => { setProblem(null); setSaved(true); qc.setQueryData(['suite-stock'], b) },
    onError: (e: any) => setProblem(e?.response?.data?.message || DID_NOT_GO),
  })
  const toggle = (id: string, on: boolean) => { setSaved(false); setChosen(on ? [...chosen.filter(c => c !== id), id] : chosen.filter(c => c !== id)) }
  return (
    <Section heading="What each item records">
      <Panel>
        <form className="gwui-suite-ask" onSubmit={e => { e.preventDefault(); save.mutate() }}>
          <p>Its name is always recorded. Choose what else each item records.</p>
          {board.choices.map(c => (
            <div className="gwui-suite-q" key={c.id}>
              <label className="gwui-check-row"><input type="checkbox" checked={chosen.includes(c.id)} onChange={e => toggle(c.id, e.target.checked)} /> {c.label}</label>
            </div>
          ))}
          {own.map(o => (
            <div className="gwui-suite-q" key={o}>
              <label className="gwui-check-row"><input type="checkbox" checked onChange={() => toggle(o, false)} /> {o}</label>
            </div>
          ))}
          <div className="gwui-suite-q">
            <FieldLabel htmlFor="stock-own">Add your own, such as the supplier</FieldLabel>
            <TextField id="stock-own" value={another} maxLength={60} onChange={e => setAnother(e.target.value)} />
            <Button kind="secondary" size="small" type="button" disabled={!another.trim()} onClick={() => { toggle(another.trim(), true); setAnother('') }}>Add it to the list</Button>
          </div>
          <div><Button kind="secondary" type="submit" size="small" disabled={!chosen.length || save.isPending}>Save what each item records</Button></div>
          {saved && <Note tone="green">Saved. Each item now records what you chose.</Note>}
          {problem && <Note tone="error">{problem}</Note>}
        </form>
      </Panel>
    </Section>
  )
}
