import { useEffect, useRef } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { reportsApi } from '@/api/reports'

/**
 * WHERE SHARING ONE REPORT HAS GOT TO (25 December 2026). It can take minutes, and it used to be a grey button with nothing said. The server
 * owns the state and carries on if the page is closed, so somebody who leaves and comes back reads that it is still going, or that it failed.
 */
export function useHowTheSharingIsGoing({ groundId, sessionNumber, pressed, ask = true }: { groundId: string; sessionNumber: number | null | undefined; /** The press is waiting for its answer. */ pressed: boolean; /** Only whoever may share it asks. */ ask?: boolean }) {
  const qc = useQueryClient()
  const { data } = useQuery({
    queryKey: ['how-the-sharing-is-going', groundId, sessionNumber],
    queryFn: () => reportsApi.share(groundId, sessionNumber as number),
    enabled: ask && sessionNumber != null,
    retry: false,
    refetchInterval: (q) => (q.state.data?.state === 'SHARING' ? 3000 : false),
  })
  const going = pressed || data?.state === 'SHARING'
  /* It finished while the page was open, whoever pressed it: the report and the check-in are read again. */
  const was = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (was.current === 'SHARING' && data?.state === 'SHARED') for (const k of ['session-shaped-report', 'ground', 'report', 'board']) void qc.invalidateQueries({ queryKey: [k, groundId] })
    was.current = data?.state
  }, [data?.state, groundId, qc])
  /* A press starts it and a press can fail: either way the state is asked for again. */
  useEffect(() => { if (ask && sessionNumber != null) void qc.invalidateQueries({ queryKey: ['how-the-sharing-is-going', groundId, sessionNumber] }) }, [pressed, ask, groundId, sessionNumber, qc])
  return { going, failed: !going && data?.state === 'FAILED' ? data.says : null }
}

export function SharingNow({ going, failed }: { going: boolean; failed: string | null }) {
  if (going) {
    return (
      <p className="nl-sharing" role="status">
        <i aria-hidden /><span><b>Sharing this report now.</b> It is usually done in a few minutes. You can leave this page and it will still be shared.</span>
      </p>
    )
  }
  return failed ? <p className="nl-sharing nl-sharing-failed" role="alert"><span><b>This report wasn’t shared.</b> {failed}</span></p> : null
}
