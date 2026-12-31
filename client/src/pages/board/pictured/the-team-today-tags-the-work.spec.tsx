import { it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { TheTeamToday, aTagForTheWork } from './ThePicturedSalesBoard'
import { TheGoal } from '../new/TheGoal'

/**
 * "THE TEAM TODAY", EACH ROW'S SHORT TAG (board-as-lead.txt): Aisha "Deals moving", Brian "Many visits, few moves", David
 * "Visits without names", Omar "Not in yet". The two about visits are the server's, from a pattern about the work
 * (a-short-tag-for-the-work.ts); a deal moving with proof this week, or not having checked in, still comes first.
 */
const TODAY = '2026-09-23'
const B = {
  eachPerson: [
    { participantId: 'p-a', reason: 'nothing to do' }, { participantId: 'p-b', reason: 'nothing to do' },
    { participantId: 'p-d', reason: 'nothing to do' }, { participantId: 'p-o', reason: 'has not answered' },
  ],
  eachPersonToday: [
    { participantId: 'p-a', who: 'Aisha Otieno', line: 'I spoke to John Butchery.', workTag: 'Many visits, few moves' },
    { participantId: 'p-b', who: 'Brian Mwangi', line: 'I made 8 visits and 6 older follow-ups.', workTag: 'Many visits, few moves' },
    { participantId: 'p-d', who: 'David Kariuki', line: 'I made 8 visits today.', workTag: 'Visits without names' },
    { participantId: 'p-o', who: 'Omar Said', line: 'Omar has not checked in.', workTag: 'Visits without names' },
  ],
  patterns: [],
}
const DEALS = { rows: [{ kind: 'deal', ownerParticipantId: 'p-a', contactHistory: [{ on: '2026-09-22', how: 'proof: quote photo' }] }] }

it('Wairimu reads each person’s tag about the work, as pictured', () => {
  render(<MemoryRouter><TheTeamToday b={B} deals={DEALS} today={TODAY} groundId="g1" /></MemoryRouter>)
  const rowOf = (name: string) => screen.getByText(name).closest('[role="listitem"]') as HTMLElement
  expect(rowOf('Aisha').textContent).toContain('Deals moving')
  expect(rowOf('Brian').textContent).toContain('Many visits, few moves')
  expect(rowOf('David').textContent).toContain('Visits without names')
  expect(rowOf('Omar').textContent).toContain('Not in yet')
  expect(rowOf('Omar').textContent).not.toContain('Visits without names')
})

it('with no tag from the server, the row reads as before', () => {
  expect(aTagForTheWork('nothing to do', [], TODAY)).toEqual({ word: 'Nothing to do', tone: 'proven' })
  expect(aTagForTheWork('nothing to do', [], TODAY, 'Visits without names')).toEqual({ word: 'Visits without names', tone: 'attention' })
})

it('a person’s own target for the day reads beside what they said, never beside a nought nobody gave', () => {
  const b = { ...B, objectives: [
    { ownerParticipantId: 'p-a', target: 10, unit: 'lamps', count: 0, saidSoFar: { figure: 11, says: 'Aisha said 11 lamps on Monday 21 September, with no proof yet.' } },
    { ownerParticipantId: 'p-b', target: 10, unit: 'lamps', count: 0, saidSoFar: null },
  ] }
  render(<MemoryRouter><TheTeamToday b={b} deals={{ rows: [] }} today={TODAY} groundId="g1" /></MemoryRouter>)
  expect(screen.getByText('Aisha said 11 lamps on Monday 21 September, with no proof yet. Aisha’s target is 10 lamps.')).toBeTruthy()
  expect(screen.getByText('None so far. Brian’s target is 10 lamps.')).toBeTruthy()
})

it('the goal reads 38 said out of 400 as said, with a bar as long as its words', () => {
  render(<MemoryRouter><TheGoal b={{}} today={TODAY} aim={{ name: 'Interview farmers', count: 0, target: 400, saidSoFar: { figure: 38, says: 'Hauwa said 38 farmers on Monday 21 September, with no proof yet.' } }} /></MemoryRouter>)
  const goal = screen.getByLabelText('The goal')
  expect(goal.textContent).toContain('38 said so far, none with proof yet')
  expect(goal.textContent).not.toContain('none yet')
  expect([...goal.querySelectorAll<HTMLElement>('.nl-goal-bar i')].map((i) => i.style.width)).toEqual(['9.5%'])
})
