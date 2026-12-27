import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { apiClient } from '@/api/client'
import { Button } from '@/components/gw/ui'
import type { OrgMember } from './people-here'
import { PhoneBox } from '@/components/gw/PhoneNumberField'
import { aNumberAsItReads } from '@/lib/a-number-as-it-reads'

/**
 * SOMEBODY'S NUMBER, SAVED ONE WAY (Hafsah, 30 October 2026: "each person must have their phone number shown and editable, in
 * their row and on their profile"). The person's page and their row on People both save through this, so the number has one
 * way in from People. Saving an empty number removes it.
 */
export function useSaveTheirNumber(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (number: string) => apiClient.patch(`/users/${id}`, { phoneNumber: number }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['org-members'] }); toast.success('Saved.') },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'That number did not save. Nothing else changed.'),
  })
}

/** Their number in their row on People, with "Add" or "Change" there. It is a phone number, whether WhatsApp is on or off (Hafsah, 30 October 2026); only what is said about WhatsApp shows while it is on (her rule of 26 September). */
export function TheirNumberInTheRow({ m, first, whatsappOn }: { m: OrgMember; first: string; whatsappOn: boolean }) {
  const save = useSaveTheirNumber(m.id)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  if (editing) {
    return (
      <span className="gwui-edge-acts" data-testid="their-number">
        <PhoneBox aria-label={`Phone number for ${first}`} value={draft} onChange={(e) => setDraft(e.target.value)} />
        <Button kind="quiet" size="small" disabled={save.isPending} onClick={() => { save.mutate(draft); setEditing(false) }}>Save</Button>
        <Button kind="quiet" size="small" onClick={() => setEditing(false)}>Cancel</Button>
      </span>
    )
  }
  /* One plain line from the server (can-they-check-in-on-whatsapp.ts theirPhoneLine): the number, whether it is connected, and
     whether they can check in on WhatsApp (Hafsah, 21 November 2026). An older server that sends none reads as before. */
  const said = (m.phoneLine ?? [m.phoneNumber ? `Their phone number is ${aNumberAsItReads(m.phoneNumber)}.` : 'No phone number yet.', whatsappOn && m.whatsappSays ? m.whatsappSays : ''].filter(Boolean).join(' ')).trim()
  /* Somebody on the roster who never signs in has a number too, and it is changed here the same way (D-009). */
  const mayChange = !m.noAccountYet || m.onTheRosterOnly
  /* "Change" always ends the sentence, held to its last word by a space that does not break, so it never wraps onto a line of its own
     (recording 18: it sat alone under some people's line and at the end of others'). */
  return (
    <span className="gwui-note" data-testid="their-number">
      {' '}{mayChange ? `${said}\u00a0` : said}
      {mayChange && (
        <Button kind="quiet" size="small" aria-label={`${m.phoneNumber ? 'Change' : 'Add'} the phone number for ${first}`} onClick={() => { setDraft(m.phoneNumber ?? ''); setEditing(true) }}>
          {m.phoneNumber ? 'Change' : 'Add'}
        </Button>
      )}
    </span>
  )
}
