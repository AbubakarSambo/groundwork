import { useRef } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { authApi } from '@/api/auth'
import { FieldRow, Button } from '@/components/gw/ui'
import { API_ORIGIN } from '@/lib/where-the-api-lives'

const TOO_LARGE = 'That picture is larger than 2 MB, so nothing was changed. Choose a smaller one.'

/** The organisation's logo, in Settings beside its name. The server keeps it to admins and decides what a logo may be. */
export function TheOrganisationsLogo() {
  const qc = useQueryClient()
  const picker = useRef<HTMLInputElement>(null)
  const q = useQuery({ queryKey: ['organisation-logo'], queryFn: authApi.organisationLogo })
  const change = useMutation({
    mutationFn: (file: File | null) => (file ? authApi.setOrganisationLogo(file) : authApi.removeOrganisationLogo()),
    onSuccess: (r, file) => { qc.setQueryData(['organisation-logo'], r); toast.success(file ? 'Your logo is saved.' : 'Your logo is removed.') },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'That didn’t save. Try again.'),
  })
  function choose(file: File | undefined) {
    if (!file) return
    if (file.size > 2 * 1024 * 1024) { toast.error(TOO_LARGE); return }
    change.mutate(file)
  }
  if (!q.data) return null
  const key = q.data.logoKey
  return (
    <FieldRow
      label="Logo"
      value={
        <span>
          {key ? <img src={`${API_ORIGIN}/api/v1/logos/${key}.png`} alt="Your logo" /> : 'Not set'}
          <span className="gwui-field-help">Your logo. It goes at the top of the emails your team gets.</span>
        </span>
      }
      action={
        <span className="gwui-invite-actions">
          <input ref={picker} type="file" hidden accept="image/png,image/jpeg" aria-label="Choose a logo" onChange={e => { choose(e.target.files?.[0]); e.target.value = '' }} />
          <Button kind="quiet" size="small" onClick={() => picker.current?.click()} disabled={change.isPending}>{change.isPending ? 'Saving…' : 'Choose file'}</Button>
          {key && <Button kind="quiet" size="small" onClick={() => change.mutate(null)} disabled={change.isPending}>Remove</Button>}
        </span>
      }
    />
  )
}
