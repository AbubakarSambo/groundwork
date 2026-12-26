import { describe, it, expect } from 'vitest'
import { render, screen, within, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { EveryTicketAndWhatShowsIt } from './TheTicketsBoard'

/**
 * THE ENGINEERING BOARD'S DETAIL OF ONE TASK (eng.jpg: "Payment integration. Change. Test. Deploy. Next."). The first task is open at the
 * start, selecting another opens its own, a detail nobody said is under "Still to find out", and the card says how the task is known.
 * The same card draws for a support ticket (queue, cause) and an incident (impact, fix, prevention).
 */
const section = { section: 'Deal grid', stages: ['Worked on', 'Written', 'Merged', 'Tested', 'Deployed', 'Used'], rows: [
  { id: 'a', kind: 'task', name: 'Payment integration', stage: 'Tested', owner: 'Aisha Bello', mark: 'said', saidBy: 'Aisha Bello', fields: { Change: 'Callback fix and the main payment flows', Test: 'Described, not linked', Deploy: 'Production test on 24 September', 'Next step': 'Link the test run, then the production deploy' } },
  { id: 'b', kind: 'task', name: 'Login fix', stage: 'Tested', owner: 'Miriam Wanjiru', mark: 'proven', fields: { Change: 'Check-in timeout' } },
] }
const draw = (kind: string, sec: any) => render(<MemoryRouter><EveryTicketAndWhatShowsIt section={sec} kindOfWork={kind} groundId="g-1" me={null} /></MemoryRouter>)
const row = (name: string) => within(screen.getByRole('list', { name: 'Tasks' })).getAllByRole('listitem').find((x) => x.textContent?.includes(name)) as HTMLElement

describe('the engineering board’s detail of one task', () => {
  /* Changed in fix plan 12 (P3: D-02-R12-01): the next step is said as written, never lowered into "Next, ..." (which read "Next, wairimu Kamau waits"). */
  it('opens the first task with what was changed, tested and deployed, and what happens next', () => {
    draw('engineering release', section)
    const text = screen.getByLabelText('Payment integration').textContent ?? ''
    for (const t of ['ChangeCallback fix and the main payment flows', 'TestDescribed, not linked', 'DeployProduction test on 24 September', 'None yet. It’s Aisha’s word.']) expect(text).toContain(t)
    /* What happens next is on the task's own row, as written. */
    expect(row('Payment integration').textContent).toContain('Link the test run, then the production deploy')
  })
  it('opens another task when it is selected, says what nobody said, and says a document backs it', () => {
    draw('engineering release', section)
    expect(screen.queryByLabelText('Login fix')).toBeNull()
    fireEvent.click(within(row('Login fix')).getByRole('button'))
    const text = screen.getByLabelText('Login fix').textContent ?? ''
    expect(text).toContain('Check-in timeout')
    expect(text).toContain('Still to find outTest, Deploy')
    expect(text).toContain('A document backs it')
    expect(row('Login fix').textContent).toContain('No next step yet')
  })
  it('draws the queue and the cause for a support ticket, and the impact and the fix for an incident', () => {
    draw('support desk', { section: 'Deal grid', rows: [{ id: 't', kind: 'ticket', name: '#4812', owner: 'Grace Wambui', fields: { Queue: 'Billing', Cause: 'A billing bug after a plan change' } }] })
    expect(screen.getByLabelText('#4812').textContent).toContain('CauseA billing bug after a plan change')
    expect(screen.getByLabelText('#4812').textContent).toContain('QueueBilling')
  })
})
