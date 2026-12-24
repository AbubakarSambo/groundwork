import { describe, it, expect } from 'vitest'
import { render, screen, within, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { EveryTicketAndWhatShowsIt } from './TheTicketsBoard'
import { TheBoardFrame } from '../TheBoardFrame'

/**
 * THE TICKETS FAMILY'S ONE LIST (support.jpg, ops.jpg, eng.jpg), as the lead reads it. A row for every ticket, incident or task, and on
 * opening one, the details of each kind read from what the person said, "Still to find out" for what nobody has, and "A document backs
 * it" only where one does.
 */
const draw = (kind: string, section: any, me: string | null = null) =>
  render(<MemoryRouter><TheBoardFrame title="The board" tabs={[{ key: 'board', label: 'Board' }]}><EveryTicketAndWhatShowsIt section={section} kindOfWork={kind} groundId="g-1" me={me} /></TheBoardFrame></MemoryRouter>)
const tickets = () => screen.getAllByRole('listitem').filter((x) => x.classList.contains('nl-deal'))
const rowNamed = (name: string) => tickets().find((x) => x.textContent?.includes(name)) as HTMLElement
const rowOf = (name: string) => rowNamed(name).textContent ?? ''
/* Tapping a row opens everything on record about it, beside the list on a computer. */
const opened = (name: string) => {
  fireEvent.click(within(rowNamed(name)).getByRole('button'))
  const side = screen.getByRole('complementary')
  expect(side.textContent).toContain(name)
  return side.textContent ?? ''
}

describe('support tickets', () => {
  const section = { section: 'Deal grid', rows: [
    { id: 't1', kind: 'ticket', name: '#4812, Double charge after a plan change', stage: 'Waiting on engineering', owner: 'Grace Wambui', ownerParticipantId: 'p1', mark: 'said', saidBy: 'Grace Wambui', fields: { Queue: 'Billing', Cause: 'Billing bug after a plan change', 'Seen before': '9 tickets this week', 'Next step': 'Refund manually while the fix waits' } },
    { id: 't2', kind: 'ticket', name: '#4790, Password reset loop', owner: 'Tom Otieno', ownerParticipantId: 'p2', mark: 'proven', fields: {} },
  ] }
  it('has one row for each ticket, with who has it, where it is and what is next, and its queue and cause as said once it is open', () => {
    draw('support desk', section)
    expect(screen.getByRole('heading', { name: 'Tickets' })).toBeTruthy()
    const rows = tickets()
    expect(rows).toHaveLength(2)
    for (const t of ['Double charge after a plan change', '#4812', 'Grace', 'Waiting on engineering', 'Refund manually while the fix waits']) expect(rowOf('Double charge')).toContain(t)
    const open = opened('Double charge')
    for (const t of ['Billing', 'Billing bug after a plan change', '9 tickets this week', 'None yet. It’s Grace’s word.']) expect(open).toContain(t)
  })
  it('says what nobody has said, and says a document backs only the ticket a document backs', () => {
    draw('support desk', section)
    expect(rowOf('Password reset loop')).toContain('No next step yet')
    const second = opened('Password reset loop')
    expect(second).toContain('Still to find outQueue, Cause, Seen before')
    expect(second).toContain('A document backs it')
    expect(opened('Double charge')).not.toContain('A document backs it')
  })
  /* The bar over the table, filled for the tickets a document backs, went with the table; how many there are is counted beside each stage. */
  it('counts the tickets at each stage, with no sentence repeating it', () => {
    draw('support desk', section)
    expect(screen.queryByText('2 tickets on record. 1 has a document behind it.')).toBeNull()
    const stages = within(screen.getByRole('group', { name: 'Show tickets' })).getAllByRole('button').map((x) => x.textContent)
    expect(stages).toEqual(expect.arrayContaining(['All 2', 'Waiting on engineering 1']))
  })
})

describe('where a ticket stands, for a kind with no stages', () => {
  it('is what the person said about where it stands, on its row, and it is never called "Not started"', () => {
    const { container } = draw('support desk', { rows: [{ id: 's', kind: 'ticket', name: '#4802, Slow export', stage: 'Reopened', owner: 'Otieno Ouma', ownerParticipantId: 'p', mark: 'said', fields: {} }, { id: 't', kind: 'ticket', name: '#4801, API timeout', owner: 'Otieno Ouma', ownerParticipantId: 'p', mark: 'said', fields: { 'Where it stands': 'Passed to engineering' } }] })
    expect(rowOf('API timeout')).toContain('Passed to engineering')
    expect(container.textContent).not.toContain('Not started')
  })
})

describe('incidents', () => {
  it('shows the site, impact, cause, fix and prevention as said', () => {
    draw('distribution operations', { rows: [{ id: 'i1', kind: 'incident', name: 'Forklift 3 stopped', owner: 'Fatuma Said', ownerParticipantId: 'p1', mark: 'said', fields: { Site: 'Mombasa', Impact: '2.5h down; 14 orders late', Fix: 'Topped up fluid', Prevention: 'Replace seals' } }] }, 'p1')
    expect(rowOf('Forklift 3 stopped')).toContain('You')
    const open = opened('Forklift 3 stopped')
    for (const t of ['SiteMombasa', 'Impact2.5h down; 14 orders late', 'FixTopped up fluid', 'PreventionReplace seals']) expect(open).toContain(t)
    expect(open).toContain('Still to find outCause')
  })
})

describe('engineering tasks', () => {
  const section = { stages: ['Worked on', 'Written', 'Merged', 'Tested', 'Deployed', 'Used'], rows: [
    { id: 'k1', kind: 'task', name: 'Payment integration', stage: 'Tested', owner: 'Aisha Bello', ownerParticipantId: 'p1', mark: 'said', fields: { Done: '60% done', Change: 'Callback fix' } },
    { id: 'k2', kind: 'task', name: 'Login fix', stage: 'Tested', owner: 'Miriam Njeri', ownerParticipantId: 'p2', mark: 'proven', fields: {} },
  ] }
  it('draws how far along each task is, and says which has a document behind it and what percent somebody said', () => {
    draw('engineering release', section)
    const along = screen.getAllByRole('img', { name: 'Tested, step 4 of 6' })
    expect(along).toHaveLength(2)
    for (const x of along) expect(x.querySelectorAll('.on')).toHaveLength(4)
    const said = opened('Payment integration')
    expect(said).toContain('Done60% done')
    expect(said).toContain('None yet. It’s Aisha’s word.')
    expect(opened('Login fix')).toContain('A document backs it')
  })
  it('has no row of stage chips: each task’s stage is in the table', () => {
    draw('engineering release', section)
    expect(screen.queryByText('Tested 2')).toBeNull()
  })
})

it('draws nothing for a kind that is not in the family, or for no records', () => {
  const drawAlone = (kind: string, section: any) => render(<MemoryRouter><EveryTicketAndWhatShowsIt section={section} kindOfWork={kind} groundId="g-1" me={null} /></MemoryRouter>)
  const { container } = drawAlone('sales team', { rows: [{ id: 'x', kind: 'deal', name: 'A deal' }] })
  expect(container.textContent).toBe('')
  const again = drawAlone('support desk', { rows: [] })
  expect(again.container.textContent).toBe('')
})
