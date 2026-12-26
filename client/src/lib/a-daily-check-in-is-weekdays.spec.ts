import { describe, it, expect } from 'vitest'
import { theDaysADailyCheckInTakes, theDaysToSave } from './a-daily-check-in-is-weekdays'
import { theScheduleTheySaid } from './the-schedule-they-said'
import { whenTheyOpen } from '@/pages/enter/TheSetup'

/**
 * A DAILY CHECK-IN IS MONDAY TO FRIDAY UNLESS THE LEAD SAYS OTHERWISE (Hafsah, 15 October 2026). In the local test of
 * staging's code, Baridi Appliances's "Every day" made 90 check-ins with every weekend in them, running to 12 January 2027, and
 * Muchemi's "every working day until the end of the year" opened on Saturdays and Sundays and ended on 26 December.
 */
const TODAY = new Date(2026, 9, 15) // Thursday 15 October 2026

describe('what Hafsah reads on the setup when she says "daily"', () => {
  it('the days default to Monday to Friday, and the list skips the weekend', () => {
    const days = theDaysADailyCheckInTakes('DAILY', [], false, false)!
    expect(days).toEqual([1, 2, 3, 4, 5])
    expect(whenTheyOpen({ cadence: 'DAILY', anchorDay: null, startsOn: '2026-10-15', endsOn: '2026-12-31', workingDays: days, today: TODAY }))
      .toBe('Check-ins open on Thu 15 October, Fri 16, Mon 19, Tue 20, Wed 21 and so on, until 31 December, 56 check-ins in all.')
  })

  it('"Any day is fine", once she chooses it, stays her choice and is saved as every day', () => {
    expect(theDaysADailyCheckInTakes('DAILY', [], true, false)).toBeNull()
    expect(theDaysToSave('DAILY', [], true)).toEqual([0, 1, 2, 3, 4, 5, 6])
    expect(theDaysToSave('DAILY', [1, 2, 3, 4, 5], false)).toEqual([1, 2, 3, 4, 5])
  })

  it('a weekly check-in keeps no weekday default, so a Saturday stays a Saturday', () => {
    expect(theDaysADailyCheckInTakes('WEEKLY', [1, 2, 3, 4, 5], false, true)).toEqual([])
    expect(theDaysADailyCheckInTakes('WEEKLY', [], false, false)).toBeNull()
    expect(theDaysToSave('WEEKLY', [], false)).toBeUndefined()
  })
})

describe('Muchemi\'s "every working day until the end of the year"', () => {
  /* Changed 14 December 2026 (20-day run, D-061): this page no longer reads a rhythm (b07d3696a, D-039); "daily" is the setup
     reading's on the server. The days and the end are still read here, and those are what this checks. */
  it('is read as Monday to Friday, ending on 31 December, and leaves the rhythm to the setup reading', () => {
    expect(theScheduleTheySaid(['Daily, every working day until the end of the year.'], TODAY)).toEqual({ workingDays: [1, 2, 3, 4, 5], endsOn: '2026-12-31' })
  })
  it('and "until the end of November" ends on the last day of November', () => {
    expect(theScheduleTheySaid(['Weekly until the end of November'], TODAY).endsOn).toBe('2026-11-30')
  })
})
