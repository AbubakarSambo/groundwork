import { describe, it, expect } from 'vitest'
import { theScheduleTheySaid } from './the-schedule-they-said'

/* Walked on 13 October: "Daily, weekdays only, until 30 December" reached the summary as "Any day"
   and an end in January. The summary is filled in from what the lead said, and only from that. */
const TODAY = new Date(2026, 9, 13)

describe('the schedule the lead said, in her own words', () => {
  /* Changed 28 December 2026 (recording 24, F5): the days are read by the setup reading on the server, the reading the save uses, not by
     a pattern here. This page's pattern and the server's reading disagreed, and the panel said "Every week" for a check-in saved as every
     weekday. So the walked sentence gives only its end here. */
  it('reads the last day from the walked sentence, and leaves the days to the setup reading', () => {
    expect(theScheduleTheySaid(['Esther and Kwesi. Daily, weekdays only, until 30 December. Call it Sales team, Q4.'], TODAY))
      .toEqual({ endsOn: '2026-12-30' })
    for (const said of ['No weekends please', 'Monday to Friday', 'Every day, the team works Saturdays as well.']) {
      expect((theScheduleTheySaid([said], TODAY) as any).workingDays).toBeUndefined()
    }
  })

  it('reads an end said either way round, and a date already past is next year', () => {
    expect(theScheduleTheySaid(['Run it until December 30th'], TODAY).endsOn).toBe('2026-12-30')
    expect(theScheduleTheySaid(['from 1 July to 30 September'], TODAY).endsOn).toBe('2027-09-30')
    expect(theScheduleTheySaid(['ending 31 March 2027'], TODAY).endsOn).toBe('2027-03-31')
  })

  it('two different ends are not one answer', () => {
    expect(theScheduleTheySaid(['until 30 November', 'actually until 15 December'], TODAY).endsOn).toBeUndefined()
  })

  it('reads "until I end it" as no end date', () => {
    expect(theScheduleTheySaid(['Weekly, and it runs until I end it.'], TODAY)).toEqual({ runsUntilEnded: true })
  })

  it('a date said in passing is not an end', () => {
    expect(theScheduleTheySaid(['We met on 30 December last year and talked to 3 shops.'], TODAY).endsOn).toBeUndefined()
  })
  /* Setup page review, 13 October: Tendai's sentence left the card at "0 of 4 set". */
  /* Changed 27 November 2026 (Halden quarter test, R68): the name is read by the setup reading on the server, not by a pattern here. */
  /* Changed 14 December 2026 (20-day run, D-039): the rhythm is read by the setup reading on the server too. A pattern here turned
     "one time only" into every two weeks because the lead's sentence also named the agreement's delivery rhythm. */
  it('reads "with no end" from what Tendai said, and leaves the name and the rhythm to the setup reading', () => {
    expect(theScheduleTheySaid(['Weekly, on Thursdays, with no end. Call it New accounts.'], TODAY))
      .toEqual({ runsUntilEnded: true })
  })
})
