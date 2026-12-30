import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useParams, useSearchParams } from 'react-router-dom'
import { groundsApi } from '@/api/grounds'
import { Button, Callout, FlexRow, Note, Page, PageTitle, Skeleton, Stack } from '@/components/gw/ui'

/**
 * "SHOULD I KEEP ASKING RITA?", opened from the email that asks the lead. The answer in the address only chooses which question is
 * asked here: nothing changes until the button is pressed, and only "Stop" changes anything.
 */
export function StillHerePage() {
  const { id = '', participantId = '' } = useParams<{ id: string; participantId: string }>()
  const [params] = useSearchParams()
  const qc = useQueryClient()
  const [stopping, setStopping] = useState(params.get('answer') === 'no')
  const [kept, setKept] = useState(false)
  const who = useQuery({ queryKey: ['still-here', id, participantId], queryFn: () => groundsApi.whoIsStillHere(id, participantId), retry: false })
  const stop = useMutation({
    mutationFn: () => groundsApi.takeSomebodyOff(id, participantId),
    onSuccess: () => qc.invalidateQueries(),
    /* Already taken off in another tab, or by an admin: read again and say so. */
    onError: () => void who.refetch(),
  })

  const back = <Button kind="secondary" to={`/grounds/${id}/board`}>Go to the board</Button>
  const page = (title: string, sub: string | undefined, children: React.ReactNode) => (
    <Page narrow>
      <PageTitle title={title} subtitle={sub} />
      <Stack gap={12}>{children}</Stack>
    </Page>
  )

  if (who.isPending) return <Page narrow><Skeleton what="this person" /></Page>
  if (!who.data) {
    const said = (who.error as any)?.response?.data?.message
    return page('That did not open', typeof said === 'string' ? said : 'Something went wrong on my side. Try again.', <Button kind="secondary" to="/grounds">Go to my check-ins</Button>)
  }

  const { firstName, checkIn, off } = who.data
  if (stop.isSuccess) return page(`I have stopped asking ${firstName}`, 'Everything they already told me is kept.', back)
  if (off) return page(`${firstName} is already off this check-in`, `I am not asking them anything in “${checkIn}”. Everything they already told me is kept.`, back)
  if (kept) return page(`I will keep asking ${firstName}`, 'Nothing has changed.', back)

  return stopping
    ? page(`Stop asking ${firstName}?`, 'Everything they already told me is kept.', <>
        {stop.isError && <Callout tone="warning" role="alert">{(stop.error as any)?.response?.data?.message ?? 'That did not go through, and nothing has changed. Try again.'}</Callout>}
        <FlexRow gap={10} align="center" wrap>
          <Button onClick={() => stop.mutate()} disabled={stop.isPending}>{stop.isPending ? 'Stopping…' : `Stop asking ${firstName}`}</Button>
          <Button kind="quiet" onClick={() => setStopping(false)} disabled={stop.isPending}>Keep asking {firstName} instead</Button>
        </FlexRow>
      </>)
    : page(`Keep asking ${firstName}?`, undefined, <>
        <Note>I will go on asking them in “{checkIn}”, as I do now.</Note>
        <FlexRow gap={10} align="center" wrap>
          <Button onClick={() => setKept(true)}>Keep asking {firstName}</Button>
          <Button kind="quiet" onClick={() => setStopping(true)}>Stop asking {firstName} instead</Button>
        </FlexRow>
      </>)
}
