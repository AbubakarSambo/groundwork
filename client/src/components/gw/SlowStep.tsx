import { useState, useEffect } from 'react'

/**
 * THE ONE SLOW STEP, SAID OUT LOUD.
 *
 * Closing a session runs two model calls before it answers - scoring how
 * specific the account was, then pulling the record entries out of it. It takes
 * about half a minute, and Hafsah read that silence as the conversation being
 * slow ("this is taking so long, it is taking like 20 seconds") when the
 * conversation is not where the time goes.
 *
 * Half a minute of one unchanging word reads as a hang. So this says what is
 * actually happening, in the order it happens, and it never claims to be nearly
 * done - the steps are honest names for real work, not a progress bar pretending
 * to know how far along it is.
 *
 * Lifted out of EntryChatPage because the signed-in finish has exactly the same
 * wait and showed only "Saving…". That is the path everybody is on from session
 * two onwards.
 */
export function SlowStep({ steps, everyMs = 9000 }: { steps: string[]; everyMs?: number }) {
  const [step, setStep] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setStep(s => Math.min(s + 1, steps.length - 1)), everyMs)
    return () => clearInterval(t)
    // Steps are literals at every call site; re-running on identity would reset
    // the sequence to the first line on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [everyMs, steps.length])
  return (
    <div style={{ background: 'var(--gw-bg)', borderRadius: 10, padding: '14px 16px', fontSize: 13, color: 'var(--gw-sub)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span className="gw-dot" /><span className="gw-dot" /><span className="gw-dot" />
        <span>{steps[step]}…</span>
      </div>
    </div>
  )
}

/**
 * What closing a session actually does, in order, in words an impatient lead reads at a glance
 * (Hafsah, 30 October 2026, first-experience round 1): no "specific enough to stand on", and no
 * note saying how long it takes, the way the prototype's waiting state says only what is happening.
 */
export const CLOSING_STEPS = [
  'Reading what you said',
  'Finding what is still open',
  'Writing your report',
]

/**
 * What setting up a check-in does while the panel waits (20-day run, D-012). The set-up read "Writing your report", the closing's
 * words, while it was working out the check-in, so the person thought a report was being written about them.
 */
export const SETTING_UP_STEPS = [
  'Reading what you said',
  'Setting up your check-in',
]
