import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ThePicturedBoard, theBoardHasNothingOnIt } from './ThePicturedBoard'

/**
 * A BOARD WITH NOTHING ON IT SAYS WHAT IS MISSING, AND NEVER SAYS EVERYBODY HAS ANSWERED WHEN NOBODY WAS ASKED (board assessment, 15 November).
 * Read as the lead reads it: nobody asked, people asked and none answered, and one answered; and as somebody who takes part reads it.
 */
const board = (rows: any[]) => ({ kindOfWork: 'MarketView where next', checkInGrid: { rows, sessions: [] }, workRecords: [], objectives: [] }) as any
const draw = (b: any, runsIt = true) => render(
  <QueryClientProvider client={new QueryClient()}><MemoryRouter>
    <ThePicturedBoard {...({ b, groundId: 'g', order: ['inShort', 'cantTellYou'], navigate: () => {}, runsIt } as any)} />
  </MemoryRouter></QueryClientProvider>,
)

describe('an empty board', () => {
  it('where nobody was asked, says so and says what would fill it, and does not say everybody has answered', () => {
    draw(board([]))
    expect(screen.getByText('Nobody has checked in yet. Add the people and send the invitations.')).toBeTruthy()
    expect(screen.queryByText(/so there is nothing here to read/)).toBeNull()
    expect(screen.queryByText(/Everybody asked has answered/)).toBeNull()
  })
  /* 20-day run, day 01, D-034: Thabo, who takes part, was told to "Add the people and send the invitations". Only the lead does that. */
  it('never asks somebody who takes part to add people or send invitations', () => {
    draw(board([]), false)
    expect(screen.getByText('Nobody has checked in yet.')).toBeTruthy()
    expect(document.body.textContent).not.toMatch(/send the invitations|Add the people/)
  })
  /* D-034: Baraka's board said "3 people have been invited and nobody has checked in yet." over four sessions all three had answered,
     because it read only the fifth, opened that morning. Every session of the one count is read. */
  it('is not empty, and never says nobody has checked in, when people answered earlier sessions and the new one has just opened', () => {
    const ids = ['musa', 'wairimu', 'thabo']
    const round = (n: number, answered: string[]) => ({ sessionNumber: n, onTheCheckIn: ids, answered, notYet: ids.filter((i) => !answered.includes(i)), notJoined: [], declined: [], notLetIn: [] })
    const baraka = { ...board(ids.map((id) => ({ participantId: id, name: id, cells: {} }))),
      theCount: { session: 5, planned: null, bySession: { 1: round(1, ids), 2: round(2, ids), 3: round(3, ids), 4: round(4, ids), 5: round(5, []) }, said: null } }
    expect(theBoardHasNothingOnIt(baraka)).toBe(false)
    for (const runsIt of [true, false]) {
      const { unmount } = draw(baraka, runsIt)
      expect(document.body.textContent).not.toMatch(/nobody has checked in yet|Nothing is on this board yet/i)
      unmount()
    }
  })
  it('where people were asked and none has answered, says how many were asked', () => {
    draw(board([{ participantId: 'a', name: 'Amina Yusuf', cells: {} }, { participantId: 'b', name: 'Bayo Ade', cells: {} }]))
    expect(screen.getByText('2 people have been invited and nobody has checked in yet.')).toBeTruthy()
  })
  it('is not empty once somebody has answered', () => {
    expect(theBoardHasNothingOnIt(board([{ participantId: 'a', name: 'Amina', cells: { 1: 'done' } }]))).toBe(false)
  })
  /* Boards pass 4, defect 15: the project board said "Nothing is on this board yet" above its own plan, money and stakeholders. */
  it('is not empty when the board holds a plan, money or stakeholders, even with nobody checked in', () => {
    expect(theBoardHasNothingOnIt({ ...board([]), project: { plan: [{ id: 'm1', title: 'Baseline survey' }] } })).toBe(false)
    expect(theBoardHasNothingOnIt({ ...board([]), project: { money: { months: [{ month: 'October', says: 'Money in is KES 2 million.' }] } } })).toBe(false)
    expect(theBoardHasNothingOnIt({ ...board([]), project: { stakeholders: [{ id: 's1' }] } })).toBe(false)
    expect(theBoardHasNothingOnIt({ ...board([]), project: { comingUp: [{ id: 'c1' }] } })).toBe(false)
    expect(theBoardHasNothingOnIt({ ...board([]), workPlan: [{ id: 'w1' }] })).toBe(false)
    expect(theBoardHasNothingOnIt({ ...board([]), project: { plan: [], stakeholders: [] } })).toBe(true)
  })
  /*
   * Changed 19 December 2026 (D-03-R4-02, retest 6). A programme whose people had answered was called empty because no county row was on
   * record: Grace's 4,200 of 6,000 nets were on the record and Patrick read "Nothing is on this board yet". Decided from the record alone, for
   * every kind: a programme somebody has answered is not empty, an answer in a session still open included.
   */
  it('is not empty on a government programme where people have checked in, whatever its county rows hold', () => {
    const gov = { ...board([{ participantId: 'a', name: 'Amina', cells: { 1: 'done' } }]), kindOfWork: 'a government programme', whatEachLevelUnderstood: null, theCounties: null }
    expect(theBoardHasNothingOnIt(gov)).toBe(false)
  })
  it('never says nobody has checked in on a programme where somebody has answered in a session still open (D-03-R4-02)', () => {
    const ids = ['grace', 'moses']
    const hoima = { ...board(ids.map((id) => ({ participantId: id, name: id, cells: {} }))), kindOfWork: 'a government programme', whatEachLevelUnderstood: null, theCounties: null,
      theCount: { session: 1, planned: null, said: null, bySession: { 1: { sessionNumber: 1, onTheCheckIn: ids, answered: [], notYet: ids, started: ids, notJoined: [], declined: [], notLetIn: [] } } } }
    expect(theBoardHasNothingOnIt(hoima)).toBe(false)
  })
  it('does not say it where a level has said something', () => {
    expect(theBoardHasNothingOnIt({ ...board([]), kindOfWork: 'a government programme', whatEachLevelUnderstood: { levels: [{ who: 'County team', said: ['x'] }] } })).toBe(false)
  })
})
