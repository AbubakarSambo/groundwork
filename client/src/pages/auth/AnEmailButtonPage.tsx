import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { authApi, type WhatAnEmailButtonOpened } from '@/api/auth'
import { Button, FlexRow, Note } from '@/components/gw/ui'
import { thisBrowsersKey } from '@/lib/this-browsers-key'
import { useAuthStore } from '@/stores/auth'
import { AuthCard, AuthError } from './auth-kit'
import { LinkDidNotWork } from './LinkExpired'
import { MagicVerifyPage } from './MagicVerifyPage'

/** How the server starts the token of an email's button (a-button-that-signs-in.ts), and no other link. */
const AN_EMAIL_BUTTON_STARTS = 'eb-'

/** /verify-email: a sign-in or sign-up link as it always was, or the button from one of our emails. */
export function TheLinkFromAnEmail() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  return token.startsWith(AN_EMAIL_BUTTON_STARTS) ? <AnEmailButtonPage key={token} token={token} /> : <MagicVerifyPage />
}

type Shown = Exclude<WhatAnEmailButtonOpened, { kind: 'signed-in' | 'already-here' }> | { kind: 'opening' } | { kind: 'failed'; says: string }

/**
 * THE BUTTON IN AN EMAIL, OPENED. In the first browser it signs its reader in and goes on to its page. Anywhere else it says whose
 * email it was for and nothing more: never the address, never the page.
 */
export function AnEmailButtonPage({ token }: { token: string }) {
  const navigate = useNavigate()
  const setAuth = useAuthStore(s => s.setAuth)
  const [shown, setShown] = useState<Shown>({ kind: 'opening' })
  const [sent, setSent] = useState<string | null>(null)
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)

  async function open(switchPerson: boolean, stillHere: () => boolean = () => true) {
    try {
      const res = await authApi.openAnEmailButton(token, thisBrowsersKey(), switchPerson)
      if (!stillHere()) return
      if (res.kind === 'signed-in' || res.kind === 'already-here') {
        if (res.user && res.accessToken) setAuth(res.user, res.accessToken)
        navigate(/^\/(?![/\\])/.test(res.next) ? res.next : '/today', { replace: true })
      } else setShown(res)
    } catch (err: any) {
      if (!stillHere()) return
      setShown({ kind: 'failed', says: err?.response?.status === 429 ? 'Too many tries. Wait a minute, then try again.' : 'That did not open, because something went wrong on my side. Try again.' })
    }
  }

  useEffect(() => {
    let here = true
    void open(false, () => here)
    return () => { here = false }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function press(what: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setProblem('')
    try { await what() } finally { setBusy(false) }
  }

  const sendANewOne = () => press(async () => {
    try {
      setSent((await authApi.sendANewEmailButton(token)).message)
    } catch (err: any) {
      setProblem(err?.response?.status === 429 ? 'Too many tries. Wait a minute, then try again.' : 'That did not send. Try again.')
    }
  })

  if (shown.kind === 'opening') return <AuthCard title="One moment." />
  if (shown.kind === 'unknown') return <LinkDidNotWork kind="sign-in" />
  if (shown.kind === 'failed') {
    return (
      <AuthCard title="That did not go through" sub={shown.says}>
        <Button onClick={() => press(() => open(false))} disabled={busy}>Try again</Button>
      </AuthCard>
    )
  }
  if (shown.kind === 'somebody-else') {
    const whose = shown.firstName ?? 'somebody else'
    return (
      <AuthCard title={`You are signed in as ${shown.signedInAs}`} sub={`This link was for ${shown.firstName ? `${shown.firstName}’s` : 'somebody else’s'} email. Nothing changes until you press Switch.`}>
        <FlexRow gap={10} align="center" wrap>
          <Button onClick={() => press(() => open(true))} disabled={busy}>Switch to {whose}</Button>
          <Button kind="quiet" to="/">Stay signed in as {shown.signedInAs}</Button>
        </FlexRow>
      </AuthCard>
    )
  }
  return (
    <AuthCard title={shown.firstName ? `This link was for ${shown.firstName}’s email.` : 'This link was for the email it came in.'}>
      {sent ? <Note>{sent}</Note> : <Button onClick={sendANewOne} disabled={busy}>Send a new one</Button>}
      {problem && <AuthError>{problem}</AuthError>}
    </AuthCard>
  )
}
