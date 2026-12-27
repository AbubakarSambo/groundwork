import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { apiClient } from '@/api/client'
import { FieldRow, Stack, TextField, Button } from '@/components/gw/ui'

/**
 * YOUR ORGANISATION'S TIME ZONE (20-day run day 01, D-020). The setting was there (GET and PATCH /users/organization/time-zone, B-094)
 * with no screen, so Lerato could not say Tausi Pottery works on Nairobi time. An admin's row in Settings, under Organisation, beside
 * what you call a bill; the server keeps it to admins, understands a city as well as a zone, and writes the sentence shown.
 */
export interface TheTimeZone { timeZone: string | null; inUse: string | null; says: string }

export function TheOrganisationsTimeZone() {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['org-time-zone'], queryFn: async () => (await apiClient.get('/users/organization/time-zone')).data as TheTimeZone })
  const [editing, setEditing] = useState(false)
  const [zone, setZone] = useState('')
  const save = useMutation({
    mutationFn: async (z: string) => (await apiClient.patch('/users/organization/time-zone', { timeZone: z })).data as TheTimeZone,
    onSuccess: (r) => { qc.setQueryData(['org-time-zone'], r); setEditing(false); toast.success(r?.says ?? 'Saved.') },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'That didn’t save. Try again.'),
  })
  if (!q.data) return null
  return (
    <FieldRow
      label="Time zone"
      value={!editing ? (
        <span>
          {q.data.timeZone ?? q.data.inUse ?? 'Not set'}
          <span className="gwui-field-help">{q.data.says}</span>
        </span>
      ) : (
        <Stack gap={10}>
          <TextField value={zone} onChange={(e) => setZone(e.target.value)} placeholder="For example Nairobi, or Africa/Nairobi" aria-label="Time zone" />
          <div className="gwui-invite-actions">
            <Button kind="secondary" size="small" onClick={() => save.mutate(zone.trim())} disabled={!zone.trim() || save.isPending}>{save.isPending ? 'Saving…' : 'Save'}</Button>
            <Button kind="quiet" size="small" onClick={() => setEditing(false)}>Cancel</Button>
          </div>
        </Stack>
      )}
      action={!editing && <Button kind="quiet" size="small" onClick={() => { setZone(q.data!.timeZone ?? ''); setEditing(true) }}>Change</Button>}
    />
  )
}
