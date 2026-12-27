/* S18 (staging check, 4 November): how often is said in the one wording every page uses (howOftenTheTeamChecksIn); "Weekly, Mondays." was a second wording. */
/**
 * TWICE A WEEK, AS EACH PAGE SAYS IT (2 November 2026): the check-in's row, its label and the rhythm sentence all read
 * "Twice a week, on Monday and Thursday.", and the count of sessions is two a week. Once a week reads as before.
 */
import { describe, expect, it } from 'vitest'
import { cadenceLabel, timesAWeek } from './cadence'
import { howOften } from '@/pages/grounds/how-a-row-reads'
import { theRhythmInFull } from './the-closing-after-your-first-check-in'
import { plannedSessionsFor } from './sessionCount'
import { theScheduleInWords } from '@/pages/board/pictured/ThePicturedSalesBoard'

describe('a check-in that meets twice a week', () => {
  it('reads "Twice a week, on Monday and Thursday." on its row, its label and its rhythm', () => {
    expect(howOften({ cadence: 'WEEKLY', cadenceDays: [4, 1], cadenceAnchorDay: 1 } as any)).toBe('Twice a week, on Monday and Thursday.')
    expect(cadenceLabel('WEEKLY', [1, 4])).toBe('Twice a week, on Monday and Thursday')
    expect(theRhythmInFull({ cadence: 'WEEKLY', cadenceDays: [1, 4] })).toBe('Twice a week, on Monday and Thursday.')
  })

  it('holds two sessions a week', () => {
    expect(plannedSessionsFor(28, 'WEEKLY', null, [1, 4])).toBe(8)
  })

  it('once a week reads as before', () => {
    expect(timesAWeek('WEEKLY', [1])).toBeNull()
    expect(howOften({ cadence: 'WEEKLY', cadenceAnchorDay: 1 } as any)).toBe('Every Monday.')
    expect(cadenceLabel('WEEKLY', null)).toBe('Every week')
    expect(plannedSessionsFor(28, 'WEEKLY')).toBe(4)
  })
})

/* Assessment test, 2 November: the board's line said "Weekly, Thursdays." of the field check-in that met Monday and Thursday. */
describe('every cadence line reads the days', () => {
  const field = { cadence: 'WEEKLY', cadenceDays: [1, 4], cadenceAnchorDay: 4, workingDays: [1, 2, 3, 4, 5], timelineDays: 46 }
  it('the board and the report headers say "Twice a week, on Monday and Thursday."', () => {
    expect(theScheduleInWords(field, null)).toBe('Twice a week, on Monday and Thursday.')
    expect(theScheduleInWords({ ...field, cadenceDays: [] }, null)).toBe('Every Thursday.')
  })
  /* Changed for the round 4 review (20-day run): theRhythmLine had only spec callers and is deleted; People and setup says the rhythm
     with theRhythmInFull and the one count with plannedSessionsFor, read here as the page reads them. */
  it('People and setup says the rhythm and the one count, with no single day it lands on', () => {
    expect(theRhythmInFull(field)).toBe('Twice a week, on Monday and Thursday.')
    expect(plannedSessionsFor(field.timelineDays, field.cadence, null, field.cadenceDays)).toBe(13)
  })
})
