import { describe, it, expect } from 'vitest'
import { theCheckInsTheyOnlyRun, whatYouAreHere } from '@/components/gw/your-organisations'
import { statusWord, theRoleLine, type OrgMember } from './people-here'
import { aPersonsLine } from './EveryoneHere'

/**
 * SOMEBODY WHO RUNS THEIR CHECK-INS IS TOLD SO, EVERYWHERE, FROM ONE OWNER (recording 15, F1.6 and F1.8). Hajiya Fatima runs both of
 * Halden Abuja's check-ins, "Federal requests" and "National Assembly", and takes part in neither. Her role in the organisation is "Takes
 * part" (MEMBER). The new People list showed her as "Takes part" with no status, as it showed a status only where it needed something;
 * under the organisation's name on her own screens she read "Takes part". Recordings 5 and 14 read "Runs 2 check-ins". Both now read
 * theCheckInsTheyOnlyRun, from the server's own fields: `runsIt` on People, `viewerIsInitiator` on the list of check-ins.
 */
const FATIMA = {
  id: 'u-fatima', role: 'MEMBER', firstName: 'Fatima', lastName: 'Bello', email: 'fatima@halden-demo.test', state: 'signed in',
  checkInsOn: 2, checkInsAnswered: 0, checkInsNotOpened: 0,
  checkIns: [{ id: 'g-fed', label: 'Federal requests', runsIt: true }, { id: 'g-na', label: 'National Assembly', runsIt: true }],
} as unknown as OrgMember

describe('somebody who runs their check-ins is told so everywhere (recording 15, F1.6 and F1.8)', () => {
  /* Changed for recording 16, F1: her row read "Takes part" above the tag, and "Takes part in check-ins" inside, though she takes part in none. */
  it('People says "Runs 2 check-ins" for Hajiya Fatima once, in her status tag, and never "Takes part"', () => {
    expect(statusWord(FATIMA)).toBe('Runs 2 check-ins')
    expect(theRoleLine(FATIMA, null)).toBeNull()
    expect(aPersonsLine(FATIMA, theRoleLine(FATIMA, null))).toBe('No team yet.')
    const TUNDE = { ...FATIMA, id: 'u-tunde', checkIns: [{ id: 'g-fed', label: 'Federal requests', runsIt: false }], checkInsOn: 1, checkInsAnswered: 1 } as unknown as OrgMember
    expect(theRoleLine(TUNDE, null)).toBe('Takes part')
    expect(aPersonsLine(TUNDE, theRoleLine(TUNDE, null))).toBe('No team yet. Takes part in check-ins.')
    expect(theRoleLine(FATIMA, 'u-fatima')).toBe('Owner')
  })

  it('under the organisation\'s name she reads "Runs 2 check-ins"; an admin is still "Admin", and somebody who takes part in one reads their role', () => {
    const fromTheList = [{ runsIt: true }, { runsIt: true }]
    expect(whatYouAreHere('MEMBER', fromTheList)).toBe('Runs 2 check-ins')
    expect(whatYouAreHere('ADMIN', fromTheList)).toBe('Admin')
    expect(whatYouAreHere('MEMBER', [{ runsIt: true }, { runsIt: false }])).toBe('Takes part')
    expect(whatYouAreHere('LEAD', [])).toBe('Can open check-ins')
    /* While the list is not known yet, the role. */
    expect(whatYouAreHere('MEMBER', null)).toBe('Takes part')
    expect(theCheckInsTheyOnlyRun([{ runsIt: true }])).toBe('Runs 1 check-in')
  })
})

/* Recording 20, F1.6: Comfort, invited with no check-in yet, read "Takes part" beside "On no check-in yet". */
describe('somebody on no check-in yet', () => {
  it('is not said to take part', () => {
    const comfort: any = { id: 'u-c', role: 'MEMBER', state: 'invited', checkInsOn: 0, checkIns: [] }
    expect(theRoleLine(comfort, 'u-owner')).toBeNull()
    expect(theRoleLine({ ...comfort, checkInsOn: 1, checkIns: [{ runsIt: false }] }, 'u-owner')).toBe('Takes part')
  })
})
