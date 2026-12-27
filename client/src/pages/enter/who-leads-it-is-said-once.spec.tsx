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

/**
 * NOT CHOSEN YET, FOR SOMEBODY WITH NO PART IN IT (recording 18, F5.F1.3). Abubakar said "I have no part in it. I am from the setup team",
 * and the panel still said "You" leads it. It says the lead is not chosen yet, and that until then it stays with him, which is what the save
 * does. Somebody setting up their own check-in still reads "You".
 */
describe('who leads it, for somebody setting it up for others', () => {
  it('the drop-down says "Not chosen yet", with what that means under it', () => {
    render(<FillsInAsYouTalk {...FEDERAL} leadChoices={['Tunde Adeyemi']} onChooseLead={vi.fn()} noPartForYou />)
    const read = theRow().getByText('Who leads it').parentElement!.textContent
    console.log(`ABUBAKAR READS\n${read}`)
    expect(theRow().getByRole('combobox', { name: /lead/i })).toBeTruthy()
    expect(theRow().getByRole('option', { name: 'Not chosen yet' })).toBeTruthy()
    expect(theRow().queryByText('You')).toBeNull()
    expect(theRow().getByText('Until you choose somebody, it stays with you.')).toBeTruthy()
  })
  it('once somebody is chosen, the panel names them and says nothing more', () => {
    render(<FillsInAsYouTalk {...FEDERAL} leadChoices={['Tunde Adeyemi']} onChooseLead={vi.fn()} noPartForYou leadName="Tunde Adeyemi" />)
    expect(theRow().queryByText('Until you choose somebody, it stays with you.')).toBeNull()
  })
})

/**
 * THE QUESTIONS NAME WHO IS ASKED (recording 18, F5.F1.3). Federal requests read "Tunde Adeyemi is asked", and National Assembly, whose
 * questions were for everyone, read "Everyone is asked" though Ngozi Eze was the one person in it. A question for everyone names the people
 * in it where they are known.
 */
describe('the questions, as Abubakar reads them on both panels', () => {
  const asked = (props: any) => { render(<FillsInAsYouTalk {...FEDERAL} {...props} />); return screen.getByText('Questions asked word for word').parentElement!.textContent }
  it('a question for everyone names Ngozi, the one person in it', () => {
    const read = asked({ leadChoices: ['Ngozi Eze'], onChooseLead: vi.fn(), questions: [{ who: 'everyone', question: 'Did any bill on the watchlist move?' }] })
    console.log(`ABUBAKAR READS\n${read}`)
    expect(read).toContain('Ngozi Eze is asked “Did any bill on the watchlist move?”')
    expect(read).not.toContain('Everyone')
  })
  it('two people are named together, and a question for one person names them as before', () => {
    expect(asked({ leadChoices: ['Tunde Adeyemi', 'Ngozi Eze'], onChooseLead: vi.fn(), questions: [{ who: 'everyone', question: 'Is anything stuck?' }, { who: 'Tunde Adeyemi', question: 'What is it worth in naira?' }] }))
      .toContain('Tunde Adeyemi and Ngozi Eze are asked “Is anything stuck?”Tunde Adeyemi is asked “What is it worth in naira?”')
  })
  it('"Everyone" only while nobody is named', () => {
    expect(asked({ questions: [{ who: 'everyone', question: 'Is anything stuck?' }] })).toContain('Everyone is asked “Is anything stuck?”')
  })
})

/* Recording 19, F1: "It’s something else" sat alone under the kind, with nothing to say what it does. */
describe('the kind of check-in, as Abubakar reads it', () => {
  it('says what "It’s something else" is for, beside it', () => {
    render(<FillsInAsYouTalk {...FEDERAL} meaning="Ask one thing, get one report back." onSomethingElse={vi.fn()} />)
    const read = screen.getByText('Get updates from your team').parentElement!.textContent
    console.log(`ABUBAKAR READS\n${read}`)
    expect(read).toBe('Get updates from your teamAsk one thing, get one report back.If this is not the kind of check-in you mean, you can choose another.It’s something else')
  })
})
