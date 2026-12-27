import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { apiClient } from '@/api/client'
import { Section, Stack, TextField, Button, Toggle } from '@/components/gw/ui'

/**
 * SOMEBODY SENIOR WHO NEVER SIGNS IN (20-day run day 01, D-019). Lerato's chair, Margaret, will never sign up, and People had no way to add
 * her: the one path that does (POST /executives) had no screen. This is that path's form, on People, for an admin. Margaret is added with
 * her email address and her WhatsApp number, introduced on both, and known when she writes from either. The server's own sentence says
 * what happened, so what this says is what was done. Approving the introductions is the admin's press of the button; nothing else is
 * approved here.
 *
 * D-025: what the admin calls them ("board member") is said in their introduction, and their year-end report is prepared only when the admin
 * ticks it. Grace, added here, was given two standing jobs and an introduction about "government engagements" that nobody asked for.
 */
export function SomebodyWhoDoesNotSignIn() {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [first, setFirst] = useState('')
  const [last, setLast] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [role, setRole] = useState('')
  const [yearEnd, setYearEnd] = useState(false)
  const [said, setSaid] = useState<string | null>(null)
  const add = useMutation({
    mutationFn: async () => (await apiClient.post('/executives', {
      firstName: first.trim(), lastName: last.trim(), email: email.trim(), whatsappNumber: phone.trim() || undefined,
      ...(role.trim() ? { role: role.trim() } : {}), ...(yearEnd ? { yearEndWork: true } : {}), permissions: { messaging: true },
    })).data as { said: string },
    onSuccess: (r) => {
      setSaid(r.said); setFirst(''); setLast(''); setEmail(''); setPhone(''); setRole(''); setYearEnd(false); setOpen(false)
      qc.invalidateQueries({ queryKey: ['org-members'] })
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'That didn’t save. Try again.'),
  })
  const ready = first.trim() && last.trim() && email.trim()
  return (
    <Section heading="Somebody who does not sign in" note="Add somebody senior, like your chair, who will never sign in. Groundwork introduces them by email and on WhatsApp, and knows them when they write.">
      {said && <p role="status">{said}</p>}
      {!open ? (
        <div><Button kind="secondary" size="small" onClick={() => { setSaid(null); setOpen(true) }}>Add somebody who does not sign in</Button></div>
      ) : (
        <Stack gap={10}>
          <TextField value={first} onChange={(e) => setFirst(e.target.value)} aria-label="First name" placeholder="First name" />
          <TextField value={last} onChange={(e) => setLast(e.target.value)} aria-label="Last name" placeholder="Last name" />
          <TextField value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email address" placeholder="Email address" type="email" />
          <TextField value={phone} onChange={(e) => setPhone(e.target.value)} aria-label="WhatsApp number" placeholder="WhatsApp number, for example +254722500150" />
          <TextField value={role} onChange={(e) => setRole(e.target.value)} aria-label="What they are here" placeholder="What they are here, for example board member" />
          <label className="gwui-invite-actions">
            <Toggle look="checkbox" on={yearEnd} onChange={setYearEnd} label="Prepare their year-end report" />
            <span>Prepare their year-end report and keep a list of what is still outstanding for them.</span>
          </label>
          <div className="gwui-invite-actions">
            <Button kind="secondary" size="small" onClick={() => add.mutate()} disabled={!ready || add.isPending}>{add.isPending ? 'Adding…' : 'Add and introduce them'}</Button>
            <Button kind="quiet" size="small" onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </Stack>
      )}
    </Section>
  )
}
