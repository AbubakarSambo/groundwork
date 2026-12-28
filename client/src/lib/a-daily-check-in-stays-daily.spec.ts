import { describe, it, expect } from 'vitest'
import { theScheduleTheySaid } from './the-schedule-they-said'

/**
 * BARIDI APPLIANCES'S "DAILY" STAYED DAILY (local test, 15 October 2026), AND LERATO'S "ONE TIME ONLY" STAYED ONE TIME (20-day run, D-039).
 *
 * Both were lost the same way: a word pattern on this page read a rhythm that named something else ("the weekly review" she runs,
 * "the delivery every two weeks" in the agreement) and overwrote what the lead said about the check-in. Changed 14 December 2026:
 * the rhythm is now read only by the setup reading on the server, which understands a correction, so this page reads none at all.
 * What the setup reading is told is held to account in api/src/modules/entry/cadence-from-what-they-said.case.spec.ts.
 */
const DROP = [
  'A daily check-in for my sales team: deals in progress, what was sold with proof, and who is waiting on whom',
  'We want 40 paid sales by 31 December. A sale counts only when finance has matched an M-Pesa receipt or bank slip to the invoice.',
  'One shared target for the team. I own my own 10 deals and the weekly review.',
]
const LERATO = [
  'We are about to sign a clay supply agreement with Mlima Clay Ltd. Before signing I want each side to say what they think the terms mean: price per tonne, delivery every two weeks, and who pays if a batch is bad.',
  'Yes. It is one time only, before we sign on Friday. The delivery every two weeks is part of the agreement, not how often we check in.',
]

describe('how often is not read on this page', () => {
  it('reads no rhythm from Hafsah\'s words, so "the weekly review" cannot turn her daily check-in weekly', () => {
    expect((theScheduleTheySaid(DROP) as any).cadence).toBeUndefined()
  })
  it('reads no rhythm from Lerato\'s words, so "delivery every two weeks" cannot overwrite "one time only"', () => {
    expect((theScheduleTheySaid(LERATO) as any).cadence).toBeUndefined()
  })
  /* Changed 28 December 2026 (recording 24, F5): the days are the setup reading's too now, so only the end is read here. */
  it('still reads the end she said', () => {
    expect(theScheduleTheySaid(['Daily, weekdays only, until 30 December.'], new Date(2026, 9, 13))).toEqual({ endsOn: '2026-12-30' })
  })
})
