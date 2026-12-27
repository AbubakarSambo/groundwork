import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { HowItIsGoing, type Glance } from './how-it-is-going'

/**
 * BOARD REVIEW, 30 SEPTEMBER, TWO PASSES: the rounds line ("1 of 12 rounds are done") and the
 * "answered this round" line ("1 of 1 people have answered") both read as numbers forced to agree
 * with each other rather than as something a person would actually say. This checks every shape
 * named in the second pass.
 */
const glance = (progress: Partial<Glance['progress']> = {}): Glance => ({
  progress: { roundsDone: 5, roundsPlanned: 12, answeredThisRound: 0, ofPeople: 0, ...progress },
  inTheWay: { count: 0, oldest: null, daysWaiting: null },
})

describe('HowItIsGoing: the sessions line', () => {
  /* Changed 19 December (D-02-R4-01, D-01-R5-01): "None of the 11 check-ins is done yet" stood beside Achieng's eighth check-in and
     "No check-in is done yet. Nobody has checked in yet." beside Wanza's answers. With none done, only the one count is said. */
  it('says no count of check-ins done before any is done, only who has answered, from the one count', () => {
    render(<HowItIsGoing glance={glance({ roundsDone: 0, roundsPlanned: 11, ofPeople: 1 })} theCountSays="The one person in it has started and not finished yet." />)
    expect(document.body.textContent).toBe('The one person in it has started and not finished yet.Nothing is in the way.')
    expect(screen.queryByText(/done yet/)).toBeNull()
  })
  it('reads "One of the 12 sessions is done." for a single round done, short of the plan', () => {
    render(<HowItIsGoing glance={glance({ roundsDone: 1, roundsPlanned: 12 })} />)
    expect(screen.getByText('One of the 12 check-ins is done.')).toBeTruthy()
  })

  it('reads "5 of 12 sessions are done." for more than one, short of the plan', () => {
    render(<HowItIsGoing glance={glance({ roundsDone: 5, roundsPlanned: 12 })} />)
    expect(screen.getByText('5 of the 12 check-ins are done.')).toBeTruthy()
  })

  it('reads "One session is done." once the plan is met, with only one round', () => {
    render(<HowItIsGoing glance={glance({ roundsDone: 1, roundsPlanned: 1 })} />)
    expect(screen.getByText('One check-in is done.')).toBeTruthy()
  })

  /**
   * B-057: E1 on Riverbank Trading's old data (docs/existing-users-check.md) found this reading
   * "9 sessions are done." on a check-in planned for 8 - old data had given one person more
   * completed sessions than the check-in's own plan. A count can never say more is done than the
   * plan allows.
   */
  it('clamps to the planned total, rather than reading more sessions done than the check-in is planned for', () => {
    render(<HowItIsGoing glance={glance({ roundsDone: 9, roundsPlanned: 8 })} />)
    expect(screen.getByText('8 check-ins are done.')).toBeTruthy()
    expect(screen.queryByText(/9 check-ins/)).toBeNull()
  })
})

describe('HowItIsGoing: "answered this session", read naturally', () => {
  it('reads "Nobody has answered this session yet." when nobody has', () => {
    render(<HowItIsGoing glance={glance({ answeredThisRound: 0, ofPeople: 6 })} />)
    expect(screen.getByText(/Nobody has answered this check-in yet\.$/)).toBeTruthy()
  })

  it('reads "The one person in this session has answered." when there is only the one', () => {
    render(<HowItIsGoing glance={glance({ answeredThisRound: 1, ofPeople: 1 })} />)
    expect(screen.getByText(/The one person in this check-in has answered\.$/)).toBeTruthy()
  })

  it('reads "1 of 6 people has answered this session." - "has", because the subject is "1"', () => {
    render(<HowItIsGoing glance={glance({ answeredThisRound: 1, ofPeople: 6 })} />)
    expect(screen.getByText(/1 of 6 people has answered this check-in\.$/)).toBeTruthy()
  })

  it('reads "4 of 6 people have answered this session." for more than one, short of everybody', () => {
    render(<HowItIsGoing glance={glance({ answeredThisRound: 4, ofPeople: 6 })} />)
    expect(screen.getByText(/4 of 6 people have answered this check-in\.$/)).toBeTruthy()
  })

  it('reads "Everybody has answered this session." once everybody has, and there is more than one', () => {
    render(<HowItIsGoing glance={glance({ answeredThisRound: 6, ofPeople: 6 })} />)
    expect(screen.getByText(/Everybody has answered this check-in\.$/)).toBeTruthy()
  })

  /* Reviewer, 14 October: Grace read "Everybody has answered" before her reps had been contacted. */
  it('never says "Everybody" while somebody invited has not joined, and says how many beside it', () => {
    const { container } = render(<HowItIsGoing glance={glance({ answeredThisRound: 2, ofPeople: 2, notJoinedYet: 2,
      notJoinedSays: 'Two of them were invited and have not joined yet.' })} />)
    expect(container.textContent).toContain('Everybody who has joined has answered this check-in.')
    expect(container.textContent).toContain('Two of them were invited and have not joined yet.')
    expect(container.textContent).not.toMatch(/Everybody has answered/)
  })
})

/**
 * ENGINE MERGE, 2 OCTOBER (REQUEST 117, PART 9): "WAITING SINCE 27 SEPTEMBER", NOT A COUNT THAT
 * CREEPS FORWARD. Read live on "Sales team, Q3": "4 things are in the way, the oldest being the
 * discount decision, waiting 2 days." - `daysWaiting`, which grows by one on every later visit
 * even though nothing on the board has changed. `sinceSays` is drawn from the wait's own clock
 * instead, so the same wait reads the same at any hour.
 */
describe('HowItIsGoing: "in the way", since a fixed day rather than a count that creeps forward', () => {
  it('reads "waiting since 27 September" when the server sends sinceSays', () => {
    render(<HowItIsGoing glance={{
      progress: { roundsDone: 0, roundsPlanned: 12, answeredThisRound: 4, ofPeople: 5 },
      inTheWay: { count: 4, oldest: 'the discount decision', daysWaiting: 2, sinceSays: 'since 27 September' },
    }} />)
    expect(screen.getByText('4 things are in the way, the oldest being the discount decision, waiting since 27 September.')).toBeTruthy()
    expect(screen.queryByText(/waiting 2 days/)).toBeNull()
  })

  it('falls back to the day count when sinceSays is absent', () => {
    render(<HowItIsGoing glance={{
      progress: { roundsDone: 0, roundsPlanned: 12, answeredThisRound: 4, ofPeople: 5 },
      inTheWay: { count: 1, oldest: 'the price list', daysWaiting: 2 },
    }} />)
    expect(screen.getByText('1 thing is in the way, the oldest being the price list, waiting 2 days.')).toBeTruthy()
  })
  it('says what stops the team\'s work instead of "Nothing is in the way." when a goal changed because the work stopped (Baridi Appliances, 22 November)', () => {
    render(<HowItIsGoing glance={{
      progress: { roundsDone: 1, roundsPlanned: 12, answeredThisRound: 0, ofPeople: 3 },
      inTheWay: { count: 0, oldest: null, daysWaiting: null, stopped: 'On 22 November the goal changed, because freezers are out of stock.' },
    }} />)
    expect(screen.getByText('On 22 November the goal changed, because freezers are out of stock.')).toBeTruthy()
    expect(screen.queryByText('Nothing is in the way.')).toBeNull()
  })
})
