import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { FillsInAsYouTalk, type WhatSetupKnows } from './FillsInAsYouTalk'

/**
 * "HERE IS WHAT YOU SAID." SAYS WHAT THE CHECK-IN IS ABOUT (20-day run, day 01, D-073). Kevin gave the Nimbus agreement's terms and the
 * panel said the name, the kind, "Once", "Until 15 January" and Peter, and none of the terms. The panel reads the key facts the setup
 * reading heard, each as its own sentence, the same facts the save keeps on References and resources.
 */
const kevins: WhatSetupKnows = {
  name: 'Nimbus Hosting agreement', situation: 'Check an agreement before signing', cadence: 'ONE_TIME', cadenceChosen: true, workingDays: [],
  startsOn: '', endsOn: '2027-01-15', endSaid: true, mentioned: ['Peter Otieno'], added: [], people: ['Peter Otieno, peter@nimbushosting.test'],
  keyFacts: [
    { label: 'Uptime', fact: 'Nimbus Hosting promises 99.9% uptime each month, with a credit of 10% of the monthly fee for each hour below that.' },
    { label: 'Price', fact: 'The hosting costs KES 180,000 a month.' },
    { label: 'Support', fact: 'Nimbus Hosting support answers within 4 hours.' },
  ],
  ready: { opens: '', onSend: () => undefined, sending: false, waits: true },
}

describe('the save panel, as Kevin reads it', () => {
  it('says back each term he gave, as a sentence of its own, under Key facts', () => {
    render(<FillsInAsYouTalk {...kevins} />)
    const row = screen.getAllByRole('listitem').find((li) => li.textContent?.startsWith('Key facts'))
    expect(row).toBeTruthy()
    expect(Array.from(row!.querySelectorAll('.gwui-setrow-value')).map((s) => s.textContent)).toEqual(kevins.keyFacts!.map((f) => f.fact))
    expect(screen.getByText('Send it to an admin to approve')).toBeTruthy()
  })

  it('has no Key facts line when none were given', () => {
    render(<FillsInAsYouTalk {...kevins} keyFacts={[]} />)
    expect(screen.getAllByRole('listitem').some((li) => li.textContent?.startsWith('Key facts'))).toBe(false)
  })
})

/* D-338W: Achieng's "in exactly these words" question was not on the panel; she first read it on People and setup after sending. */
describe('a question asked word for word, on the panel', () => {
  it('is listed in her exact words, with who is asked', () => {
    render(<FillsInAsYouTalk {...kevins} questions={[{ who: 'Wairimu Kamau', question: 'What held our trucks at Busia this week?' }]} />)
    const row = screen.getAllByRole('listitem').find((li) => li.textContent?.startsWith('Questions asked word for word'))
    expect(row).toBeTruthy()
    expect(row!.textContent).toContain('Wairimu Kamau is asked “What held our trucks at Busia this week?”')
  })
  /* Recording 21, F1.3: three long key facts pushed the two questions out of view beside the chat. */
  it('comes before the key facts, so long facts never push it out of view', () => {
    render(<FillsInAsYouTalk {...kevins} questions={[{ who: 'Wairimu Kamau', question: 'What held our trucks at Busia this week?' }]} />)
    const labels = screen.getAllByRole('listitem').map((li) => li.querySelector('.gwui-setrow-label')?.textContent)
    expect(labels.indexOf('Questions asked word for word')).toBe(labels.indexOf('Key facts') - 1)
  })
})

/* D-314A: "Here are the questions for Halima:" stood with nothing after it, and the questions said back were then replaced by the closer. */
describe('the set-up reply with the questions said back', () => {
  /* Changed 17 December 2026 (D-341W): the product's own last line ends the reply, so no closer is added after it (three closes stacked). */
  it('keeps the heading with its questions, and only the question to her goes, with one close', async () => {
    const { onboardDisplayReply } = await import('./EntryChatPage')
    const reply = 'I will set up D1Y Carpet deep clean as a one-time check-in. Here are the questions for Halima:\n1. “What is your price for both floors?”\nShall I keep them?\n\nSend the invitations when you are ready.'
    expect(onboardDisplayReply(reply, true)).toBe('I will set up D1Y Carpet deep clean as a one-time check-in. Here are the questions for Halima:\n1. “What is your price for both floors?”\n\nSend the invitations when you are ready.')
  })
  it('never leaves a heading with nothing after it', async () => {
    const { onboardDisplayReply, whileItIsBeingWritten } = await import('./EntryChatPage')
    expect(onboardDisplayReply('I will set it up. Here are the questions for Halima: Is that right?\n\nSend the invitations when you are ready.', true)).toBe('I will set it up.\n\nSend the invitations when you are ready.')
    expect(whileItIsBeingWritten('I have set it up. Here are the questions for Halima:')).toBe('I have set it up.')
  })
})
