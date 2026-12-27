import { describe, it, expect } from 'vitest'
import { howARowReads } from './how-a-row-reads'

/** D-271W: before Thabo confirmed, his list said "Waiting on 3 people. Just started", and nobody had been invited. */
const row = {
  id: 'g1', label: 'D2Y Durban gate', status: 'AWAITING_LEAD', initiatorId: 'u-thabo', cadence: 'WEEKLY',
  participants: [
    { id: 'p-t', userId: 'u-thabo', partyType: 'INITIATOR', user: { firstName: 'Thabo', lastName: 'Ndlovu' } },
    { id: 'p-s', userId: null, partyType: 'PARTICIPANT', nameGiven: 'Sophie Clarke' },
  ],
  checkIns: [], glance: { progress: { waitingOn: ['p-s'], answeredThisRound: 0, ofPeople: 1 } },
} as any

describe('a check-in waiting for the person named to run it', () => {
  it('to him: it is his to confirm, and it has not started', () => {
    const r = howARowReads(row, 'u-thabo')
    expect([r.needs?.text, r.stands]).toEqual(['Yours to confirm', 'Not started yet'])
  })
  it('to whoever set it up: it waits for him, and it has not started', () => {
    const r = howARowReads(row, 'u-baraka', new Date(), { isAdmin: true })
    expect([r.needs?.text, r.stands]).toEqual(['Waiting for Thabo to confirm it', 'Not started yet'])
  })
})
