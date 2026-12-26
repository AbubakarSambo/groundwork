import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth'
import { authApi } from '@/api/auth'
import { Button, FieldLabel } from '@/components/gw/ui'
import { PhoneBox } from './PhoneNumberField'
import { useWhatsAppIsOn } from '@/lib/whatsapp-is-on'

/* Asked again each time they sign in, never twice in one visit. */
const KEY = 'gw-number-not-now'
const notNow = () => { try { return window.sessionStorage.getItem(KEY) === '1' } catch { return false } }
/** Where somebody lands. Never over a check-in they are answering, a form or a page they were sent to. */
const LANDS_ON = /^\/(today|grounds|company|you|boards)\/?$/

/** Digits enough to be a number somewhere, with what people type between them left alone. */
export const looksLikeANumber = (v: string) => /^\+?[\d\s()-]+$/.test(v.trim()) && v.replace(/\D/g, '').length >= 9

/**
 * THEIR PHONE NUMBER, ASKED ONCE THEY ARE IN (Hafsah, 24 December: "get every user's phone number at sign-in as a matter of priority").
 * One question, one box, saved through the same PATCH /auth/me Settings uses. "Not now" lets them past, and it is asked again the next time
 * they sign in. WhatsApp is named only while it is on.
 */
export function WhatIsYourNumber() {
  const user = useAuthStore((s) => s.user)
  const updateUser = useAuthStore((s) => s.updateUser)
  const whatsappOn = useWhatsAppIsOn()
  const { pathname } = useLocation()
  const [value, setValue] = useState('')
  const [gone, setGone] = useState(notNow)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  if (!user || user.phoneNumber || gone || !LANDS_ON.test(pathname)) return null
  const save = async () => {
    if (!looksLikeANumber(value)) { setProblem('Write the whole number, with the country code. Like +254 712 345 678.'); return }
    setBusy(true); setProblem(null)
    try {
      const saved = await authApi.setPhoneNumber(value.trim())
      updateUser({ phoneNumber: saved?.phoneNumber ?? value.trim() })
    } catch (e: any) {
      const m = e?.response?.data?.message
      setProblem(typeof m === 'string' ? m : 'That didn’t save. Check your connection and try again.')
    } finally { setBusy(false) }
  }
  return (
    <div className="nl-ask-number" role="dialog" aria-modal="true" aria-labelledby="your-number-title">
      <form className="nl-ask-number-card" noValidate onSubmit={(e) => { e.preventDefault(); void save() }}>
        <h2 id="your-number-title">{whatsappOn ? 'What’s your WhatsApp number?' : 'What’s your phone number?'}</h2>
        <p>{whatsappOn ? 'You can then do your check-ins on WhatsApp. No need to open this app.' : 'So your team can reach you.'}</p>
        <FieldLabel htmlFor="your-number">Phone number</FieldLabel>
        <PhoneBox id="your-number" autoComplete="tel" autoFocus value={value} onChange={(e) => { setValue(e.target.value); setProblem(null) }} aria-invalid={!!problem} />
        {problem && <p role="alert" className="nl-late">{problem}</p>}
        <div className="nl-ask-number-acts">
          <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button>
          <Button kind="quiet" onClick={() => { try { window.sessionStorage.setItem(KEY, '1') } catch { /* private mode: asked again on the next page */ } setGone(true) }}>Not now</Button>
        </div>
      </form>
    </div>
  )
}
