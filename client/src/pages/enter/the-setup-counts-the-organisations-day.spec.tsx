/* The browser is in Nairobi (UTC+3), the organisation in Lagos (UTC+1). Pinned so the suite reads the same on any computer. */
process.env.TZ = 'Africa/Nairobi'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { useState } from 'react'
import { render, screen, fireEvent, within } from '@testing-library/react'
import { TheSetup } from './TheSetup'
import { WhichDaysTheyWork } from '@/components/gw/WhichDaysTheyWork'
import { setDisplayTimezone, theOrganisationsToday } from '@/lib/a-date-reads-the-same-everywhere'

/**
 * THE SETUP CARD COUNTS FROM THE ORGANISATION'S DAY (Halden quarter test, R94). Ebele's setup card read its dates from the
 * browser's own day. At 00:30 on Wednesday 2 December in Nairobi it is still 22:30 on Tuesday 1 December in Lagos, where
 * Halden is, so "Tomorrow" is Wednesday 2 December there, and the server makes the check-in on that day. The card is rendered
 * here with no `today` handed in, as every setup page renders it.
 */
function Harness() {
  const [s, setS] = useState('')
  const [wd, setWd] = useState<number[]>([])
  return (
    <TheSetup cadence="WEEKLY" cadenceChosen onCadence={() => {}} anchorDay={null} workingDays={wd}
      daysPicker={<WhichDaysTheyWork value={wd} onChange={setWd} />} startsOn={s} onStartsOn={setS} endsOn="" onEndsOn={() => {}} />
  )
}

afterEach(() => { vi.useRealTimers() })

describe('the setup card, with the organisation in Lagos and the browser in Nairobi, just after midnight in Nairobi', () => {
  it('says tomorrow is the organisation’s tomorrow, not the browser’s', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-01T21:30:00Z'))
    setDisplayTimezone('Africa/Lagos')
    expect(theOrganisationsToday().getDate()).toBe(1)
    render(<Harness />)
    fireEvent.click(within(screen.getByRole('region', { name: 'When it starts' })).getByRole('radio', { name: 'Tomorrow' }))
    expect(screen.getByText('Tomorrow, Wednesday 2 December.')).toBeTruthy()
    expect(screen.queryByText(/Thursday 3 December/)).toBeNull()
  })
})
