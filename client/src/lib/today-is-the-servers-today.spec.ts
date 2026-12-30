import { describe, it, expect, afterEach } from 'vitest'
import { theOrganisationsToday, theServerSaysNowIs, setDisplayTimezone } from './a-date-reads-the-same-everywhere'

/**
 * TODAY IS THE SERVER'S TODAY (Msingi round 6, R6-9). Baraka's setup card said his team's first check-in opens on "Friday 11 December"
 * while the server, whose clock was on 1 November, opens it on Friday 6 November: the card counted from the browser's own date. The server
 * now says its now with who you are, and the card counts from that.
 */
describe('today, as the setup card counts it', () => {
  afterEach(() => theServerSaysNowIs(new Date().toISOString()))

  it('is the server\'s day, in the organisation\'s zone, whatever the browser\'s clock says', () => {
    setDisplayTimezone('Africa/Nairobi')
    const browserNow = Date.parse('2026-12-06T09:00:00Z')
    theServerSaysNowIs('2026-11-01T06:00:00Z', browserNow)
    const today = theOrganisationsToday(new Date(Date.parse('2026-11-01T06:00:00Z')))
    expect([today.getFullYear(), today.getMonth() + 1, today.getDate()]).toEqual([2026, 11, 1])
  })

  it('keeps the server\'s clock as time goes on, by the difference it heard', () => {
    setDisplayTimezone('Africa/Nairobi')
    theServerSaysNowIs('2026-11-01T06:00:00Z', Date.now())
    const today = theOrganisationsToday()
    expect([today.getFullYear(), today.getMonth() + 1, today.getDate()]).toEqual([2026, 11, 1])
  })
})
