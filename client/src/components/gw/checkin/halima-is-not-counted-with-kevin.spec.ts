import { describe, it, expect } from 'vitest'
import { theRoundsPeople } from './YourWork'
import { whatItCanSay } from '../WhatTheReportCanSayYet'

const aCount = (session: number, onTheCheckIn: string[], answered: string[]) => ({
  theCount: { session, said: null, bySession: { [session]: { sessionNumber: session, onTheCheckIn, answered, notYet: [], notJoined: [], declined: [], notLetIn: [] } } },
})

/* D-312A, day 01 retest 15: Halima's My work read "1 of 2 have answered" on D1X Pest control offer, counting Kevin, who runs it and does not
   answer. The people are now the server's one count of the round, which never counts Kevin (it was the page's own roster before). */
describe('Halima, on the agreement Kevin runs', () => {
  it('reads that 1 of 1 has answered, because Kevin does not answer', () => {
    const people = theRoundsPeople(aCount(1, ['p-halima'], ['p-halima']))!
    expect(people.parties).toBe(1)
    const { rows, headline } = whatItCanSay({ iHaveCheckedIn: true, answered: people.answered, parties: people.parties, waitingOn: [], corroborated: null, documentBackedPct: null, filesAttached: 0, roundsFinished: 1 } as any)
    expect(JSON.stringify({ rows, headline })).not.toContain('1 of 2 have answered')
  })
})

/* Retest 19, D-02-R19-01: Zawadi joined D2U2 late; her My work read "Nobody else is on this check-in yet." beside ten people, nine checked in. */
describe('Zawadi, who joined D2U2 after check-in 1', () => {
  it('reads the round\'s people from the one count, never "Nobody else is on this check-in yet"', () => {
    const ten = ['z', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i']
    const people = theRoundsPeople(aCount(1, ten, ten.slice(1)))!
    expect(people).toEqual({ parties: 10, answered: 9 })
    const { rows } = whatItCanSay({ iHaveCheckedIn: true, answered: people.answered, parties: people.parties, waitingOn: [], corroborated: null, documentBackedPct: null, filesAttached: 0, roundsFinished: 1 } as any)
    const differences = rows.find((r) => r.short === 'differences')!
    console.log(`ZAWADI'S MY WORK, WHERE PEOPLE SEE IT DIFFERENTLY: ${differences.says}. ${differences.can ? '(it can say this)' : differences.because}`)
    expect(JSON.stringify(rows)).not.toContain('Nobody else is on this check-in yet.')
    expect(differences.can).toBe(true)
  })
})
