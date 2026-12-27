import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { leaveBoardApi, type LeaveWaiting } from '@/api/suites'
import { useAuthStore } from '@/stores/auth'
import { useSuitesOnForYou } from '@/hooks/useSuitesOnForYou'
import { Page, PageTitle, Section, Button, Note, Empty, RowList, Row, ExampleExchange, FieldLabel, TextArea, Skeleton, OpenRow, OpenRows } from '@/components/gw/ui'
import { theDaysInFull, theDaysShort } from './the-days-someone-is-off'
import { AskAQuestion } from './AskAQuestion'
import { useAskName } from '@/lib/ask-name'
import { maySeeSuites, SuiteOffMessage, theToneForARefusal } from '@/lib/suite-is-off'

/**
 * THE LEAVE BOARD (E2, #/suite/leave, group 2 piece 4). The wording is copied from
 * docs/prototype/screens/E-suites/suite-leave.txt.
 *
 * WHAT EACH READER IS GIVEN IS THE SERVER'S (GET /suites/leave/board): an admin reads everything, a
 * lead only their own team's, and only while the suite is on. Approve and Decline are offered only
 * on a request the server says this reader approves, and the server checks again.
 *
 * REBUILT FROM THE SHARED PARTS: `Page`/`PageTitle` (its own `crumbs` and `subtitle`), `Section` for
 * "Waiting for approval" and "Who's off" (the latter's "The next two weeks" is `Section`'s own
 * `note`), `RowList`/`Row` for both lists, `Button` for Approve/Decline, and `Note`/`Empty` for the
 * loading, error and empty states. No new parts were needed.
 *
 * UNDER EACH REQUEST IS THE SERVER'S, NOT THE SCREEN'S (4 October review, L2 and L4): `where` ("Wairimu
 * has approved it, and it is now waiting for you."), the kind of leave, and `said`, the request as this
 * reader reads it, which already holds the days left, who else is off, the stand-in, what the person
 * owns in those days (decision 85.1), the rules that apply, and each question with its answer. Whoever
 * decides it can also ask a question. Whoever holds HR reads "Leave you are told about" (`toldToHr`).
 * "How people ask" says where requests are made (requests 21 and 26 are done), without the prototype's
 * example chat, which is sample data with made-up days and names.
 *
 * WORDING NO SCREEN SHOWS (item 28): "Nothing is waiting for approval.", "Nobody is off in the next
 * two weeks.", "... stands in.", "The board did not load.", and the days left on every request.
 */
const DID_NOT_GO = 'That did not go through, and nothing has changed. Try again.'

export function LeaveBoardPage() {
  const user = useAuthStore(s => s.user)
  const askName = useAskName()
  const suitesOn = useSuitesOnForYou()
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['suite-leave'],
    queryFn: leaveBoardApi.get,
    enabled: !!user && suitesOn.known && suitesOn.mayOpenTheLeaveBoard,
    retry: false,
  })
  const refusedBeforeAsking = !suitesOn.known ? null
    : !suitesOn.leave ? 'The leave suite is not switched on. An admin switches it on under Suites.'
      : !suitesOn.mayOpenTheLeaveBoard ? 'Only an admin or a lead can open this board.' : null
  const refused = (error as { response?: { status?: number; data?: { message?: string } } } | null)?.response

  return (
    <Page>
      <PageTitle
        crumbs={[{ label: 'Suites', to: maySeeSuites(user?.role) ? '/settings/suites' : undefined }, { label: 'Leave requests' }]}
        title="Leave requests"
        subtitle={`People ask for time off in their check-in or chat, and ${askName} checks their balance and who else is off, and sends it to the right approver.`}
      />

      {(isLoading || (!!user && !suitesOn.known)) && <Skeleton what="Getting this page" shape="rows" />}
      {/* Refused before asking, by the rule the server serves on /suites/mine, in the words the server would say (page loads, 22 November 2026). */}
      {refusedBeforeAsking && <Note tone={theToneForARefusal(refusedBeforeAsking)}><SuiteOffMessage message={refusedBeforeAsking} role={user?.role} /></Note>}
      {isError && (
        refused?.status === 403 || refused?.status === 404 ? (
          <Note tone={theToneForARefusal(refused.data?.message ?? 'Only an admin or a lead can open this board.')}><SuiteOffMessage message={refused.data?.message ?? 'Only an admin or a lead can open this board.'} role={user?.role} /></Note>
        ) : (
          <div>
            <Note tone="error">The board did not load.</Note>
            <Button kind="secondary" size="small" onClick={() => refetch()} disabled={isFetching}>Try again</Button>
          </div>
        )
      )}

      {data && (
        <>
          <Section heading="Waiting for approval">
            {(data.waiting ?? []).length === 0
              ? <Empty>Nothing is waiting for approval.</Empty>
              : (
                <OpenRows label="Waiting for approval">
                  {(data.waiting ?? []).map(w => <ARequest key={w.id} w={w} />)}
                </OpenRows>
              )}
          </Section>

          <Section heading="Who’s off" note="The next two weeks">
            {(data.off ?? []).length === 0
              ? <Empty>Nobody is off in the next two weeks.</Empty>
              : (
                <OpenRows label="Who’s off">
                  {(data.off ?? []).map(o => <OpenRow key={o.id} name={o.name} round sub={o.kindName ?? 'Annual leave'} side={theDaysShort(o.startsOn, o.endsOn)} />)}
                </OpenRows>
              )}
          </Section>

          <Section heading="How people ask">
            <ExampleExchange
              label={`An example: someone asks ${askName} for leave in chat, and is told how many days they have left and who else is off, before it is sent to the right approver.`}
              lines={[
                { mine: true, text: 'I need next Thursday and Friday off.' },
                { mine: false, text: 'You have 16 days left and nobody else in your team is off then. Shall I send it to your manager?' },
              ]}
            />
            <p className="gwui-panel-text">In their check-in, in chat, on WhatsApp, or with the Request leave form.</p>
          </Section>

          {(data.toldToHr ?? []).length > 0 && (
            <Section heading="Leave you are told about" note="Because you look after HR.">
              <RowList label="Leave you are told about">
                {data.toldToHr!.map(t => (
                  <Row key={t.id} columns="minmax(0, 1fr)">
                    <div>
                      <b>{`${t.name}: ${theDaysInFull(t.startsOn, t.endsOn)}`}</b>
                      {/* said[0] is the "<name> asked for leave from ... which is N working days."
                          sentence - the same dates the title above already gives, in another shape
                          (fault 5 of the live walk: shown once, not twice). */}
                      {t.said.slice(1).map((line, i) => <p key={i} className="gwui-panel-text">{line}</p>)}
                    </div>
                  </Row>
                ))}
              </RowList>
            </Section>
          )}
        </>
      )}
    </Page>
  )
}

function ARequest({ w }: { w: LeaveWaiting }) {
  const qc = useQueryClient()
  const [problem, setProblem] = useState<string | null>(null)
  const [declining, setDeclining] = useState(false)
  const [reason, setReason] = useState('')
  const decide = useMutation({
    mutationFn: (outcome: 'approve' | 'decline') =>
      outcome === 'decline' ? leaveBoardApi.decide(w.id, outcome, reason.trim() || undefined) : leaveBoardApi.decide(w.id, outcome),
    onSuccess: (board) => { setProblem(null); qc.setQueryData(['suite-leave'], board) },
    onError: (e: any) => setProblem(e?.response?.data?.message || DID_NOT_GO),
  })
  /* Everything under the title is the server's own sentences: where the request stands, then the request as this
     reader reads it (the days left, who else is off, the stand-in, what the person owns, the rules, the questions).
     said[0] is dropped: it is the "<name> asked for leave from ... which is N working days." sentence, the same
     dates the title above already gives, in another shape (fault 5 of the live walk: shown once, not twice). */
  const overTheirDays = w.daysLeft != null && w.days > w.daysLeft ? `More than they have. ${w.daysLeft === 1 ? '1 day is' : `${w.daysLeft} days are`} left.` : null
  return (
    <OpenRow name={w.name} round show={declining || !!problem} sub={theDaysInFull(w.startsOn, w.endsOn)} side={`${w.days} ${w.days === 1 ? 'day' : 'days'}`}
      act={!declining && (w.mayDecide || overTheirDays || w.rules?.length > 0) && (
        <>
          {w.mayDecide && <Button kind="secondary" size="small" onClick={() => decide.mutate('approve')} disabled={decide.isPending} aria-label={`Approve ${w.name}’s request`}>Approve</Button>}
          {w.mayDecide && <Button kind="quiet" size="small" onClick={() => setDeclining(true)} disabled={decide.isPending} aria-label={`Decline ${w.name}’s request`}>Decline</Button>}
          {/* What a yes would go against is said beside the button, never only inside the closed row. */}
          {overTheirDays && <span className="nl-quiet">{overTheirDays}</span>}
          {(w.rules ?? []).map((r) => <span key={r} className="nl-quiet">{r}</span>)}
          {w.clash?.says && <span className="nl-quiet">{w.clash.says}</span>}
        </>
      )}>
      <div>
        {w.leaveKind && <p className="gwui-panel-text">{w.leaveKind}{w.daysLeft != null ? `, ${w.daysLeft} days left after this year’s leave so far` : ''}</p>}
        <p className="gwui-panel-text">{w.where}</p>
        {w.said.slice(1).map((line, i) => <p key={i} className="gwui-panel-text">{line}</p>)}
        {w.mayDecide && (
          <AskAQuestion id={w.id} who={w.name} send={async q => qc.setQueryData(['suite-leave'], await leaveBoardApi.ask(w.id, q))} />
        )}
        {/* As spending's Decline (live walk, fault 6): an optional reason first, which the person is told. */}
        {declining && (
          <form className="gwui-suite-ask" onSubmit={e => { e.preventDefault(); decide.mutate('decline') }}>
            <div className="gwui-suite-q">
              <FieldLabel htmlFor={`leave-decline-${w.id}`}>Say why (optional)</FieldLabel>
              <TextArea id={`leave-decline-${w.id}`} rows={2} value={reason} onChange={e => setReason(e.target.value)} maxLength={1000} />
            </div>
            <div className="gwui-edge-acts">
              <Button kind="secondary" size="small" type="submit" disabled={decide.isPending}>Decline</Button>
              <Button kind="quiet" size="small" onClick={() => { setDeclining(false); setReason(''); setProblem(null) }}>Cancel</Button>
            </div>
          </form>
        )}
        {problem && <Note tone="error">{problem}</Note>}
      </div>
    </OpenRow>
  )
}
