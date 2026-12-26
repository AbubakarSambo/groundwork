import { describe, it, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { FillsInAsYouTalk } from './FillsInAsYouTalk'

/**
 * WHO LEADS IT IS SAID ONCE (recording 15, F1.2). Abubakar's setup panel read "Who leads it", then "You", then a drop-down also saying
 * "You". With people to choose from, the drop-down says it; with nobody to choose, the line does.
 */
const FEDERAL = {
  name: 'Federal requests', situation: 'Get updates from your team', cadence: 'DAILY' as any, cadenceChosen: true, workingDays: [1, 2, 3, 4, 5],
  startsOn: '', endsOn: '', runsUntilEnded: true, mentioned: [], added: [], people: ['Tunde Adeyemi, federal@halden-demo.test, +2347000000114'], opensAt: '08:00',
}
const theRow = () => within(screen.getByText('Who leads it').closest('li, [role="listitem"], .gwui-row') as HTMLElement)

describe('the setup panel, as Abubakar reads who leads it', () => {
  it('with Tunde to choose from: the drop-down alone says "You"', () => {
    render(<FillsInAsYouTalk {...FEDERAL} leadChoices={['Tunde Adeyemi']} onChooseLead={vi.fn()} />)
    console.log(`ABUBAKAR READS\n${theRow().getByText('Who leads it').parentElement!.textContent}`)
    expect(theRow().getByRole('combobox', { name: /lead/i })).toBeTruthy()
    expect(theRow().getAllByText('You')).toHaveLength(1)
  })

  it('with nobody to choose from: the line says "You"', () => {
    render(<FillsInAsYouTalk {...FEDERAL} />)
    expect(theRow().getByText('You')).toBeTruthy()
    expect(theRow().queryByRole('combobox')).toBeNull()
  })
})
