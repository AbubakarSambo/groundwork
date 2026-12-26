import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { apiClient } from '@/api/client'
import { useAuthStore } from '@/stores/auth'
import { Section, RowList, Row, Select, TextField, Button, FieldLabel } from '@/components/gw/ui'

/**
 * WHO LOOKS AFTER WHAT (polish round 1, 26 October 2026). Wanjiru could not make Njeri the finance person: the duties had an endpoint
 * (GET and PUT /suites/duties) and no screen, so spending approved by her had nobody to check it and mark it paid. An admin names who
 * looks after finance, HR, and who is the chief executive, here. The server refuses anybody else and anybody not in the organisation.
 */
type AStandIn = { forUserId: string; standInUserId: string; from: string; until: string; said: string }
type TheDuties = { organisation: { key: string; ask: string; holder: { id: string; name: string } | null }[]; people: { id: string; name: string }[]; said: string[]; standIns?: AStandIn[] }

export function WhoLooksAfterWhat() {
  const qc = useQueryClient()
  const isAdmin = useAuthStore((s) => s.user?.role === 'ADMIN')
  const q = useQuery({ enabled: isAdmin, queryKey: ['suite-duties'], queryFn: async () => (await apiClient.get('/suites/duties', { skipForbiddenToast: true } as any)).data as TheDuties, retry: false })
  const set = useMutation({
    mutationFn: async (v: { key: string; id: string | null }) => (await apiClient.put('/suites/duties', { [v.key]: v.id })).data as TheDuties,
    onSuccess: (d) => { qc.setQueryData(['suite-duties'], d); toast.success('Saved.') },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'That didn’t save. Try again.'),
  })
  /*
   * SOMEBODY APPROVES IN ANOTHER PERSON'S PLACE, FOR A FEW DAYS (Hafsah, 14 December 2026). The admin names who will be away, who approves
   * in their place and the first and last day; the server keeps it (PUT /suites/duties/stand-in), tells both people, and it ends by itself.
   */
  const [standIn, setStandIn] = useState({ forUserId: '', standInUserId: '', from: '', until: '' })
  const named = useMutation({
    mutationFn: async (v: { forUserId: string; standInUserId: string | null; from?: string; until?: string }) => (await apiClient.put('/suites/duties/stand-in', v)).data,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['suite-duties'] }); setStandIn({ forUserId: '', standInUserId: '', from: '', until: '' }); toast.success('Saved. Both of them have been told.') },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'That didn’t save. Try again.'),
  })
  if (!isAdmin || !q.data) return null
  const ready = standIn.forUserId && standIn.standInUserId && standIn.from && standIn.until
  return (
    <>
    <Section heading="Who looks after what" note="Spending, leave and hours go to these people once they are approved.">
      <RowList label="Who looks after what">
        {q.data.organisation.map((d) => (
          <Row key={d.key} columns="minmax(0, 1fr) minmax(0, var(--ds-picker))">
            <label htmlFor={`duty-${d.key}`}>{d.ask}</label>
            <Select id={`duty-${d.key}`} value={d.holder?.id ?? ''} disabled={set.isPending} onChange={(e) => set.mutate({ key: d.key, id: e.target.value || null })}>
              <option value="">Nobody yet</option>
              {q.data!.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          </Row>
        ))}
      </RowList>
    </Section>
    <Section heading="Who approves while somebody is away" note="On the days you choose, the requests that would go to the person who is away go to the person you name, and only those. After the last day they go back by themselves.">
      {!!q.data.standIns?.length && (
        <RowList label="Who approves while somebody is away">
          {q.data.standIns.map((x) => (
            <Row key={`${x.forUserId}-${x.from}`} columns="minmax(0, 1fr) auto">
              <span>{x.said}</span>
              <Button kind="quiet" size="small" disabled={named.isPending} onClick={() => named.mutate({ forUserId: x.forUserId, standInUserId: null })}>End it now</Button>
            </Row>
          ))}
        </RowList>
      )}
      <RowList label="Name somebody to approve in another person’s place">
        <Row columns="minmax(0, 1fr) minmax(0, var(--ds-picker))">
          <FieldLabel htmlFor="stand-in-away">Who will be away?</FieldLabel>
          <Select id="stand-in-away" value={standIn.forUserId} onChange={(e) => setStandIn({ ...standIn, forUserId: e.target.value })}>
            <option value="">Choose somebody</option>
            {q.data.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
        </Row>
        <Row columns="minmax(0, 1fr) minmax(0, var(--ds-picker))">
          <FieldLabel htmlFor="stand-in-who">Who approves in their place?</FieldLabel>
          <Select id="stand-in-who" value={standIn.standInUserId} onChange={(e) => setStandIn({ ...standIn, standInUserId: e.target.value })}>
            <option value="">Choose somebody</option>
            {q.data.people.filter((p) => p.id !== standIn.forUserId).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
        </Row>
        <Row columns="minmax(0, 1fr) minmax(0, var(--ds-picker))">
          <FieldLabel htmlFor="stand-in-from">First day</FieldLabel>
          <TextField id="stand-in-from" type="date" value={standIn.from} onChange={(e) => setStandIn({ ...standIn, from: e.target.value })} />
        </Row>
        <Row columns="minmax(0, 1fr) minmax(0, var(--ds-picker))">
          <FieldLabel htmlFor="stand-in-until">Last day</FieldLabel>
          <TextField id="stand-in-until" type="date" value={standIn.until} onChange={(e) => setStandIn({ ...standIn, until: e.target.value })} />
        </Row>
      </RowList>
      <Button disabled={!ready || named.isPending} onClick={() => named.mutate(standIn)}>Save</Button>
    </Section>
    </>
  )
}
