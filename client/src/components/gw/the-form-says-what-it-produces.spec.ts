import { describe, it, expect } from 'vitest'
import { whenTheCheckInsLand, sayTheDate, whatIsSetAndWhatIsNot, theNextDayTheyWork, WEEKDAYS } from './when-the-check-ins-land'
import { theClosingAsOneSentence } from '../../lib/the-closing-after-your-first-check-in'

// 13 Sep 2026 is a Sunday.
const sunday = () => new Date(2026, 8, 13)

describe('the form says what it produces', () => {
  it('starts a weekdays-only run on the Monday, not the Sunday', () => {
    const [first] = whenTheCheckInsLand({ cadence: 'DAILY', anchorDay: null, startsAt: sunday(), workingDays: WEEKDAYS })
    expect(sayTheDate(first)).toBe('Monday 14 Sep')
  })

  it('skips the weekend on a daily run', () => {
    const dates = whenTheCheckInsLand({ cadence: 'DAILY', anchorDay: null, startsAt: sunday(), workingDays: WEEKDAYS, howMany: 6 })
    expect(dates.map(sayTheDate)).toEqual([
      'Monday 14 Sep', 'Tuesday 15 Sep', 'Wednesday 16 Sep', 'Thursday 17 Sep', 'Friday 18 Sep', 'Monday 21 Sep',
    ])
  })

  it('lands on the weekend when nobody said otherwise', () => {
    const dates = whenTheCheckInsLand({ cadence: 'DAILY', anchorDay: null, startsAt: sunday(), workingDays: [], howMany: 3 })
    expect(dates.map(sayTheDate)).toEqual(['Sunday 13 Sep', 'Monday 14 Sep', 'Tuesday 15 Sep'])
  })

  it('holds a weekly anchor', () => {
    const dates = whenTheCheckInsLand({ cadence: 'WEEKLY', anchorDay: 1, startsAt: new Date(2026, 8, 14), workingDays: [], howMany: 3 })
    expect(dates.map(sayTheDate)).toEqual(['Monday 14 Sep', 'Monday 21 Sep', 'Monday 28 Sep'])
  })

  it('does not invent a series for a one-off or a triggered run', () => {
    expect(whenTheCheckInsLand({ cadence: 'ONE_TIME', anchorDay: null, startsAt: sunday(), workingDays: [] })).toHaveLength(1)
    expect(whenTheCheckInsLand({ cadence: 'SEQUENTIAL', anchorDay: null, startsAt: sunday(), workingDays: [] })).toHaveLength(1)
  })

  it('rolls forward and never back', () => {
    expect(theNextDayTheyWork(new Date(2026, 8, 19), WEEKDAYS).getDate()).toBe(21)
  })

  it('names what is not set without telling anybody off', () => {
    const s = whatIsSetAndWhatIsNot({ name: '', cadenceChosen: false, startsAt: null, workingDays: [], peopleAdded: 0 })
    /* Updated 14 December 2026 (D-011): a full sentence, never "Still to set:" with a colon. */
    expect(s).toBe('You have not given it a name, a rhythm, a start date or any people yet. You can start without any of it, and it is easier to change now than later.')
    expect(s).not.toContain(':')
    expect(s).not.toMatch(/must|required|you need to/i)
  })

  it('says plainly when everything is set', () => {
    const s = whatIsSetAndWhatIsNot({ name: 'Support response', cadenceChosen: true, startsAt: sunday(), workingDays: WEEKDAYS, peopleAdded: 3 })
    expect(s).toBe('It has a name, a rhythm, a start date and 3 people. Check-ins only open on the days you picked.')
  })

  /* Msingi round 5, R5-1: "every Friday" set up on Sunday 1 November starts on Friday 6 November, the team's first Friday, never on the
     Sunday; and the lead's closing says that day. */
  it('starts a weekly Friday check-in set up on a Sunday on the first Friday', () => {
    const dates = whenTheCheckInsLand({ cadence: 'WEEKLY', anchorDay: 5, startsAt: null, workingDays: WEEKDAYS, today: new Date(2026, 10, 1, 9, 4), howMany: 3 })
    expect(dates.map(sayTheDate)).toEqual(['Friday 6 Nov', 'Friday 13 Nov', 'Friday 20 Nov'])
    expect(theClosingAsOneSentence({ cadence: 'WEEKLY', cadenceAnchorDay: 5, createdAt: new Date(2026, 10, 1, 9, 4).toISOString(), workingDays: WEEKDAYS }, new Date(2026, 10, 1, 9, 30)))
      .toBe("That's your first one done. Your team's first check-in opens on Friday 6 November, then every Friday. Change how often")
  })
})
