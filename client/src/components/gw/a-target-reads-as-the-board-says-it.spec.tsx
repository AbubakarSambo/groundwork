import { describe, it, expect, vi } from 'vitest'
import { render } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { EachPerson } from './EachPerson'
import { TargetsBand } from './TargetsBand'

vi.mock('./ExpectationsPanel', () => ({ ExpectationsPanel: () => null }))
vi.mock('@/api/board', () => ({ boardApi: { updateObjective: vi.fn(async () => ({})) } }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

/*
 * A TARGET READS THE SAME ON EVERY PAGE (20-day run, day 02, retest 5, D-322W). The whole board said "At most 36. 0 so far.", while
 * My work's Targets and People and setup's "Their numbers" said a bare "36" and "1,500" for the same limits. Both now say it with the
 * board's one sentence (client/src/lib/how-a-target-stands.ts), so the pages cannot disagree. The D2Y Lake corridor set-up, as served.
 */
const people = [
  { id: 'p-achieng', userId: 'u-achieng', partyType: 'INITIATOR', user: { firstName: 'Achieng', lastName: 'Odhiambo' }, objective: { all: [] } },
  { id: 'p-wairimu', userId: 'u-wairimu', partyType: 'PARTY', user: { firstName: 'Wairimu', lastName: 'Kamau' }, objective: { all: [] } },
  { id: 'p-hamid', userId: 'u-hamid', partyType: 'PARTY', user: { firstName: 'Hamid', lastName: 'Qureshi' }, objective: { all: [] } },
]
const targets = [
  { id: 't-dwell', name: 'Malaba border dwell per truck', target: 36, direction: 'LIMIT', count: 0, ownerParticipantId: 'p-wairimu' },
  { id: 't-tyres', name: 'Tyre spend a month', target: 1500, direction: 'LIMIT', count: 0, ownerParticipantId: 'p-wairimu' },
  { id: 't-boxes', name: 'Containers moved', target: 25, direction: 'UP', count: 3, ownerParticipantId: 'p-hamid' },
]

describe('People and setup, Wairimu’s card as Achieng, her lead, reads it', () => {
  it('says each of her limits as a limit, never a bare number', () => {
    render(<EachPerson groundId="g1" people={[people[1]] as any} targets={targets} toDos={[]} files={[]} asks={{}} viewerUserId="u-achieng" isLead isTheLead bare />)
    const text = document.body.textContent ?? ''
    expect(text).toContain('Their numbers')
    expect(text).toContain('Malaba border dwell per truck0 so far. The limit is 36.')
    expect(text).toContain('Tyre spend a month0 so far. The limit is 1,500.')
  })
})

describe('My work’s Targets, as Wairimu reads her own and as Achieng reads them all', () => {
  const draw = (viewerUserId: string, isTheLead: boolean, rows: typeof targets) => render(
    <QueryClientProvider client={new QueryClient()}>
      <TargetsBand groundId="g1" targets={rows} participants={people} viewerUserId={viewerUserId} isTheLead={isTheLead} numbersShared={false} />
    </QueryClientProvider>,
  )
  const row = (id: string) => (document.querySelector(`[data-gw-target="${id}"]`) as HTMLElement).textContent

  it('Wairimu reads her two limits in the board’s sentence', () => {
    draw('u-wairimu', false, targets.slice(0, 2))
    expect(row('t-dwell')).toContain('0 so far. The limit is 36.')
    expect(row('t-tyres')).toContain('0 so far. The limit is 1,500.')
  })

  it('Achieng reads the limits and Hamid’s aim, "3 of 25.", never called a limit', () => {
    draw('u-achieng', true, targets)
    expect(row('t-dwell')).toContain('0 so far. The limit is 36.')
    expect(row('t-boxes')).toContain('3 of 25.')
    expect(row('t-boxes')).not.toMatch(/At most|limit/)
  })
})

/* D-322W, retest 6: "Busia border wait per truck 0 of 30" with nothing reported. Served with what has been said against it (none). */
describe('a limit nobody has reported against yet, as each page draws it', () => {
  const busia = [{ id: 't-busia', name: 'Busia border wait per truck', target: 30, direction: 'LIMIT', count: 0, said: [], ownerParticipantId: 'p-wairimu' }]
  it('People and setup says the limit and that nothing has been reported', () => {
    render(<EachPerson groundId="g1" people={[people[1]] as any} targets={busia as any} toDos={[]} files={[]} asks={{}} viewerUserId="u-achieng" isLead isTheLead bare />)
    const text = document.body.textContent ?? ''
    expect(text).toContain('Busia border wait per truckAt most 30. Nothing has been reported yet.')
    expect(text).not.toContain('0 of 30')
  })
  it('My work’s Targets, read by Wairimu, says the same', () => {
    render(<QueryClientProvider client={new QueryClient()}><TargetsBand groundId="g1" targets={busia as any} participants={people} viewerUserId="u-wairimu" isTheLead={false} numbersShared={false} /></QueryClientProvider>)
    expect((document.querySelector('[data-gw-target="t-busia"]') as HTMLElement).textContent).toContain('At most 30. Nothing has been reported yet.')
  })
})

/* D-323W: "What is expected of them. Nothing yet." sat directly above "Their numbers. Busia border wait per truck 0 of 30." */
describe('what is expected of somebody with a target and no written expectation', () => {
  it('reads their target, never "Nothing yet"', () => {
    const busia = [{ id: 't-busia', name: 'Busia border wait per truck', target: 30, direction: 'LIMIT', count: 0, said: [], ownerParticipantId: 'p-wairimu' }]
    render(<EachPerson groundId="g1" people={[people[1]] as any} targets={busia as any} toDos={[]} files={[]} asks={{}} viewerUserId="u-achieng" isLead isTheLead bare />)
    const text = document.body.textContent ?? ''
    expect(text).toContain('What is expected of themWairimu Kamau is expected to meet the target below.')
    /* The to-dos further down the card may say "Nothing yet"; what is expected of her never does. */
    expect(text).not.toContain('What is expected of themNothing yet')
  })
})

/* D-336W: Musa's dated targets read "no number" and "No number set", with the due date on neither. */
describe('a target with only a date, as each page draws it', () => {
  const lease = [{ id: 't-lease', name: 'Mombasa yard lease renewed', target: null, direction: null, count: 0, dueOn: '2027-02-24', ownerParticipantId: 'p-wairimu' }]
  it('People and setup says when it is due', () => {
    render(<EachPerson groundId="g1" people={[people[1]] as any} targets={lease as any} toDos={[]} files={[]} asks={{}} viewerUserId="u-achieng" isLead isTheLead bare />)
    const text = document.body.textContent ?? ''
    expect(text).toContain('Mombasa yard lease renewedDue on Wednesday 24 February.')
    expect(text).toContain('Wairimu Kamau is expected to meet the target below.')
    expect(text).not.toContain('no number')
  })
  it('My work’s Targets says the same', () => {
    render(<QueryClientProvider client={new QueryClient()}><TargetsBand groundId="g1" targets={lease as any} participants={people} viewerUserId="u-wairimu" isTheLead={false} numbersShared={false} /></QueryClientProvider>)
    expect((document.querySelector('[data-gw-target="t-lease"]') as HTMLElement).textContent).toContain('Due on Wednesday 24 February.')
  })
})
