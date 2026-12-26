import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { equipmentApi, type EquipmentBoard } from '@/api/suites'
import { useAuthStore } from '@/stores/auth'
import { Page, PageTitle, Section, Panel, Button, Note, Empty, FieldLabel, Select, TextField, Skeleton, OpenRow, OpenRows } from '@/components/gw/ui'
import { SuiteOffMessage, theToneForARefusal } from '@/lib/suite-is-off'

/**
 * EQUIPMENT (E10, #/suite/equipment, group 2 piece 4). ADMINS ONLY, on the server. The wording is
 * copied from docs/prototype/screens/E-suites/suite-equipment.txt: "See who has each laptop, phone
 * and demo freezer, and what needs fixing. People update it by telling Groundwork." (group 2's
 * second review, fault 3: "Laptops, phones and demo freezers. See who has what..." was still two
 * fragments stapled together with a full stop), "Item", "Who has it" and "How it is".
 *
 * FAULT 5 OF THE LIVE WALK (6 October): "People update it by telling Groundwork." is dropped from
 * the subtitle below. It was never true here - no assistant lane reads or writes equipment yet
 * (request 29, "telling Groundwork is the engine's and does not work yet", above) - and a screen
 * that promises a way in which does not exist is worse than a shorter, true one. Put back once
 * request 29 is answered.
 *
 * REBUILT FROM THE SHARED PARTS: `Page`/`PageTitle` (crumbs, subtitle), `Panel` with
 * `.gwui-record-table`, `Section` for "Add an item", `FieldLabel`/`Select`/`TextField` for every
 * field, `Button` for Change/Save/Cancel/Add it, and `Note`/`Empty` for loading, error and empty
 * states. No new parts were needed.
 *
 * LEFT OUT (item 28): "Book a repair", because nothing yet tells anybody about a repair, and a button
 * that seems to book one and does not would be worse than none; and "How people use it", because
 * telling Groundwork is the engine's and does not work yet (request 29).
 *
 * KEPT BY ITS KEEPER, AND NO SUPPLIES (the 19 December demo run, issues 12 and 14). The admins and the person named
 * as the one who looks after equipment open and change it, on the server. The office's supplies, counted by how many
 * and where they are kept, were a corner of this board and are now the stock list, a suite of its own (StockPage.tsx).
 *
 * WORDING NO SCREEN SHOWS (item 28): "Change", "Save", "Cancel", "Nobody", "Add an item", "Add it",
 * "No equipment is listed yet." and "The board did not load."
 */
const DID_NOT_GO = 'That did not go through, and nothing has changed. Try again.'
const ONLY_WHO_KEEPS_IT = 'Only an admin, or the person who looks after equipment, can open this board.'

export function EquipmentPage() {
  const user = useAuthStore(s => s.user)
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['suite-equipment'],
    queryFn: equipmentApi.get,
    enabled: !!user,
    retry: false,
  })
  const refused = (error as { response?: { status?: number; data?: { message?: string } } } | null)?.response

  return (
    <Page>
      <PageTitle
        crumbs={[{ label: 'Suites', to: '/settings/suites' }, { label: 'Equipment' }]}
        title="Equipment"
        subtitle="See who has each laptop, phone and other piece of equipment, and what needs fixing."
      />

      {isLoading && <Skeleton what="Getting this page" shape="rows" />}
      {isError && (
        refused?.status === 403 || refused?.status === 404 ? (
          <Note tone={theToneForARefusal(refused.data?.message ?? ONLY_WHO_KEEPS_IT)}><SuiteOffMessage message={refused.data?.message ?? ONLY_WHO_KEEPS_IT} role={user?.role} /></Note>
        ) : (
          <div>
            <Note tone="error">The board did not load.</Note>
            <Button kind="secondary" size="small" onClick={() => refetch()} disabled={isFetching}>Try again</Button>
          </div>
        )
      )}

      {data && (data.items ?? []).length === 0 && <Empty>No equipment is listed yet.</Empty>}
      {data && (data.items ?? []).length > 0 && (
        <OpenRows label="Equipment">{(data.items ?? []).map(i => <AnItem key={i.id} item={i} people={data.people ?? []} />)}</OpenRows>
      )}
      {data && <AddAnItem people={data.people} />}
    </Page>
  )
}

function AnItem({ item, people }: { item: EquipmentBoard['items'][number]; people: EquipmentBoard['people'] }) {
  const qc = useQueryClient()
  const [holder, setHolder] = useState(item.holderId ?? '')
  const [condition, setCondition] = useState(item.condition ?? '')
  const changed = (holder || null) !== (item.holderId ?? null) || condition.trim() !== (item.condition ?? '')
  const [problem, setProblem] = useState<string | null>(null)
  const save = useMutation({
    mutationFn: () => equipmentApi.change(item.id, { holderId: holder || null, condition: condition.trim() || null }),
    onSuccess: (b) => { setProblem(null); qc.setQueryData(['suite-equipment'], b) },
    onError: (e: any) => setProblem(e?.response?.data?.message || DID_NOT_GO),
  })
  const id = `equipment-${item.id}`
  /* Its name, who has it and how it is, on one line. A tap opens it to change either. */
  return (
    <OpenRow name={item.name} sub={[item.holder ? `${item.holder} has it` : 'Nobody has it', item.condition].filter(Boolean).join('. ')}>
      <FieldLabel htmlFor={`${id}-who`}>Who has it</FieldLabel>
      <Select id={`${id}-who`} aria-label={`Who has ${item.name}`} value={holder} onChange={e => setHolder(e.target.value)}>
        <option value="">Nobody</option>
        {people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
      </Select>
      <FieldLabel htmlFor={`${id}-how`}>How it is</FieldLabel>
      <TextField id={`${id}-how`} aria-label={`How ${item.name} is`} value={condition} maxLength={300} onChange={e => setCondition(e.target.value)} />
      {problem && <Note tone="error">{problem}</Note>}
      <span className="gwui-edge-acts"><Button kind="secondary" size="small" onClick={() => save.mutate()} disabled={save.isPending} aria-label={`Save ${item.name}`}>{save.isSuccess && !changed ? 'Saved' : 'Save'}</Button></span>
    </OpenRow>
  )
}

function AddAnItem({ people }: { people: EquipmentBoard['people'] }) {
  const qc = useQueryClient()
  const [name, setName] = useState('')
  const [holder, setHolder] = useState('')
  const [condition, setCondition] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const add = useMutation({
    mutationFn: () => equipmentApi.add({ name: name.trim(), holderId: holder || null, condition: condition.trim() || null }),
    onSuccess: (b) => { setProblem(null); setName(''); setHolder(''); setCondition(''); qc.setQueryData(['suite-equipment'], b) },
    onError: (e: any) => setProblem(e?.response?.data?.message || DID_NOT_GO),
  })
  return (
    <Section heading="Add an item">
      <Panel>
        <form className="gwui-suite-ask" onSubmit={e => { e.preventDefault(); if (name.trim()) add.mutate() }}>
          <div className="gwui-suite-q">
            <FieldLabel htmlFor="equipment-name">Item</FieldLabel>
            <TextField id="equipment-name" value={name} maxLength={120} onChange={e => setName(e.target.value)} />
          </div>
          <div className="gwui-suite-q">
            <FieldLabel htmlFor="equipment-who">Who has it</FieldLabel>
            <Select id="equipment-who" value={holder} onChange={e => setHolder(e.target.value)}>
              <option value="">Nobody</option>
              {people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          </div>
          <div className="gwui-suite-q">
            <FieldLabel htmlFor="equipment-how">How it is</FieldLabel>
            <TextField id="equipment-how" value={condition} maxLength={300} onChange={e => setCondition(e.target.value)} />
          </div>
          <div><Button type="submit" size="small" disabled={!name.trim() || add.isPending}>Add it</Button></div>
          {problem && <Note tone="error">{problem}</Note>}
        </form>
      </Panel>
    </Section>
  )
}
