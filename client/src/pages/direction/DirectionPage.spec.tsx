import { describe, it, expect, vi } from 'vitest'
import { render, screen, within, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'

const { recommit, read, setWhoMustAgree } = vi.hoisted(() => ({ recommit: vi.fn(async (_: unknown) => ({ outcome: 'stopped', says: 'Stopped. It will not be counted as missed.' })), read: vi.fn(), setWhoMustAgree: vi.fn(async (_: unknown) => ({})) }))
const ORION_CHOICES = {
  teams: [{ team: 'Payables', headUserId: 'u-sipho', headName: 'Sipho Dlamini' }, { team: 'Treasury', headUserId: null, headName: null }],
  checkIns: [{ groundId: 'g-r06', label: 'R06 Supplier statements', leadUserId: 'u-sipho', leadName: 'Sipho Dlamini' }],
  people: [{ userId: 'u-riaan', name: 'Riaan Botha' }],
}
vi.mock('@/api/direction', async () => { const F = (await import('./__fixtures__.json')).default; read.mockImplementation(async () => F.read); return { directionApi: { read, brief: vi.fn(async () => F.brief), mine: vi.fn(async () => F.mine), recommit, approve: vi.fn(), setBrief: vi.fn(), setNew: vi.fn(), whoCouldAgree: vi.fn(async () => ORION_CHOICES), setWhoMustAgree } } })
vi.mock('@/api/grounds', () => ({ groundsApi: { get: vi.fn(async () => ({ participants: [] })), list: vi.fn(async () => []) } }))
import { DirectionPage } from './DirectionPage'

/* Release 6, hand-written data only: Baridi Appliances (test)'s direction, built by the engine (modules/direction) and read by Wairimu, who leads Sales. */
const open = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><DirectionPage /></MemoryRouter></QueryClientProvider>)

describe('Release 6: the Direction page', () => {
  it('reads the company tab as "Direction: the company": now, what changed, each team, has it realigned', async () => {
    open()
    await screen.findByRole('heading', { name: 'Now' })
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Now', 'What changed', 'What it means for each team', 'Has the organisation actually realigned?'])
    expect(screen.getByText('Keep the customers we have, and get paid on time.', { selector: '.nl-aim p' })).toBeTruthy()
    /* The aim and why are said big; everything else the server says about the direction is a row to tap under them. */
    const F = (await import('./__fixtures__.json')).default as any
    for (const x of F.read.direction.now) { expect(screen.getAllByText(x.title).length, x.title).toBeGreaterThan(0); expect(screen.getAllByText(x.says).length, x.says).toBeGreaterThan(0) }
    const teams = screen.getByRole('list', { name: 'What it means for each team' })
    expect(within(teams).getByText('Waiting for Njeri')).toBeTruthy()
    /* Changed 19 December 2026 (D-07-05): the realignment reads the one list of who must agree, so it says "agreed" and counts the people listed. */
    expect(screen.getByText('What it means for Operations is waiting for Njeri.')).toBeTruthy()
    expect(screen.getByText('Not yet. 3 of the 4 people who must agree have agreed, and none of the 2 goals on the board has been continued, changed or stopped yet.')).toBeTruthy()
  })

  it('opens a team\'s tab on its brief, and lets the person stop a goal, which is not counted as missed', async () => {
    open()
    fireEvent.click(await screen.findByRole('tab', { name: 'Sales' }))
    expect(await screen.findByRole('heading', { name: 'Wairimu’s brief' })).toBeTruthy()
    expect(screen.getByText('Chasing 20 new small shops a month (Miriam)')).toBeTruthy()
    expect(screen.getByText('“Which of your customers are at risk of paying late, and what are you doing about it?” replaces “How many new shops did you visit?”')).toBeTruthy()
    const mine = await screen.findByRole('list', { name: 'Your goals' })
    fireEvent.click(within(mine).getByRole('button', { name: 'Stop' }))
    await vi.waitFor(() => expect(recommit).toHaveBeenCalledWith({ objectiveId: 'o-miriam', outcome: 'stop' }))
  })

  /* D-07-05 (Hafsah, 19 December: "whatever Thandiwe decides, ask her"): the person who set it is asked who must agree, and chooses here. */
  it('asks the person who set it who must agree, and keeps what she ticks', async () => {
    const F = (await import('./__fixtures__.json')).default as any
    read.mockImplementationOnce(async () => ({ ...F.read, mayChange: true, direction: { ...F.read.direction, setByYou: true, teams: [], whoMustAgreeAsks: 'Who needs to agree to what your new direction means for them? It can be the head of each team, the lead of each check-in, or people you name.', realignedSays: 'Not yet. Nobody has said yet who must agree to it, and no goal has been continued, changed or stopped yet.' } }))
    open()
    expect(await screen.findByText('Who needs to agree to what your new direction means for them? It can be the head of each team, the lead of each check-in, or people you name.')).toBeTruthy()
    expect(screen.getByText('Not yet. Nobody has said yet who must agree to it, and no goal has been continued, changed or stopped yet.')).toBeTruthy()
    const form = await screen.findByRole('form', { name: 'Who must agree' })
    expect(within(form).getByLabelText('Treasury. Nobody heads it yet, so it cannot be ticked.')).toHaveProperty('disabled', true)
    fireEvent.click(within(form).getByLabelText('Payables, headed by Sipho Dlamini'))
    fireEvent.click(within(form).getByLabelText('Riaan Botha'))
    fireEvent.click(within(form).getByRole('button', { name: 'Keep who must agree' }))
    await vi.waitFor(() => expect(setWhoMustAgree).toHaveBeenCalledWith({ teams: ['Payables'], userIds: ['u-riaan'] }))
  })

  /* D-07-R10-03 (day 7, retest 10): "Change who must agree" opened with nothing ticked though five were listed. It starts from the list. */
  it('as Thandiwe: changing who must agree starts from the people already on the list', async () => {
    const F = (await import('./__fixtures__.json')).default as any
    read.mockImplementationOnce(async () => ({ ...F.read, mayChange: true, direction: { ...F.read.direction, setByYou: true, whoMustAgreeAsks: null, teams: [
      { key: 'team:Payables', groundId: null, for: 'team', title: 'Payables', says: 'What it means for Payables is not written yet.', tag: 'Waiting for Sipho', approved: false },
      { key: 'person:u-riaan', groundId: null, for: 'person', title: 'Riaan Botha’s work', says: 'What it means for them is not written yet.', tag: 'Waiting for Riaan', approved: false },
    ] } }))
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Change who must agree' }))
    const form = await screen.findByRole('form', { name: 'Who must agree' })
    expect(await within(form).findByLabelText('Payables, headed by Sipho Dlamini')).toHaveProperty('checked', true)
    expect(within(form).getByLabelText('Riaan Botha')).toHaveProperty('checked', true)
    expect(within(form).getByLabelText('R06 Supplier statements, led by Sipho Dlamini')).toHaveProperty('checked', false)
    /* D-07-R10-03 (retest 11): the box sits beside its name at 375, so its label is a row, never a stacking column. */
    expect(within(form).getByLabelText('Riaan Botha').closest('label')!.className).toBe('gw-tick t-small')
  })

  /* D-07-R10-03 (retest 11): the confirmation said only the new count, not that Payroll and Nomvula left. It now says what changed. */
  it('as Thandiwe: once kept, the confirmation says what changed for each person', async () => {
    const { whatWasKept } = await import('./DirectionPage')
    const page = { on: true, changed: ['Nomvula Mahlangu is no longer asked to agree.'], direction: { teams: [{}, {}, {}, {}] } } as any
    expect(whatWasKept(page)).toBe('Kept. 4 people are asked to agree to what the direction means for them, on their Today page. Nomvula Mahlangu is no longer asked to agree.')
  })

  /* D-07-R10-04: Today tells a person on the list they can write it in their own words; the page gives them the box to do it. */
  it('as Sipho: he can write what it means for him in his own words and agree to it', async () => {
    const F = (await import('./__fixtures__.json')).default as any
    const { directionApi } = await import('@/api/direction')
    read.mockImplementationOnce(async () => ({ ...F.read, direction: { ...F.read.direction, teams: [
      { key: 'person:u-sipho', groundId: null, for: 'person', title: 'Sipho Dlamini’s work', says: 'What it means for them is not written yet.', tag: 'Waiting for Sipho', approved: false, youLeadIt: true },
    ] } }))
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Write it in your own words' }))
    const form = await screen.findByRole('form', { name: 'What it means for you' })
    fireEvent.change(within(form).getByLabelText('What the direction means for your work, in your own words.'), { target: { value: 'Supplier statements reconciled by day three.' } })
    fireEvent.click(within(form).getByRole('button', { name: 'Agree to it in these words' }))
    await vi.waitFor(() => expect(directionApi.approve).toHaveBeenCalledWith('person:u-sipho', 'Supplier statements reconciled by day three.'))
  })

  it('shows the loop and the revisions', async () => {
    open()
    fireEvent.click(await screen.findByRole('tab', { name: 'Check it still works' }))
    expect(screen.getByText('Version 2, set on 15 September')).toBeTruthy()
    expect(screen.getByText('Version 1, set on 1 July')).toBeTruthy()
  })
})
