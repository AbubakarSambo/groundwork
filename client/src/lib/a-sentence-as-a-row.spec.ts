import { describe, it, expect } from 'vitest'
import { aSentenceAsARow } from './a-sentence-as-a-row'

/* Rows from Grace's Today (Baridi Appliances, test): one line of title, at most one line of detail, nothing lost. */
describe('a sentence as a row', () => {
  it('splits at the first natural break', () => {
    /* Never at ", which" (Y5, D-08-R19-02): read as "it", ", which are needed" became "It are needed". The sentence stays whole. */
    const which = 'The back-cover contact block is still blank because you have not yet sent the new booking number and Instagram handle from the guesthouse, which are needed to finish both pages by Tuesday 26 January.'
    expect(aSentenceAsARow(which)).toEqual({ title: which })
    expect(aSentenceAsARow('In check-in 1, you committed to send the contract back with the penalty clause marked by Friday 30 October. It is marked open, and the record does not say who marked it.'))
      .toEqual({ title: 'In check-in 1, you committed to send the contract back with the penalty clause marked by Friday 30 October.', detail: 'It is marked open, and the record does not say who marked it.' })
  })
  it('never splits at ", and", which would leave a line with no subject (Zainab, day 1 retest 4, D-122)', () => {
    const t = 'The weighbridge at the Kano depot went down with the same fault on Friday 18 December when 11 trucks waited, and failed a third time by Monday 28 December when the depot had to use the old scale at the market.'
    expect(aSentenceAsARow(t)).toEqual({ title: t })
  })
  it('never splits at a bare "since", which is often a preposition (Zainab, day 1 retest 6, D-122)', () => {
    const t = 'Tolulope Bankole said the trucks were loaded, and nothing on the record since Monday 4 January 2027 shows any deliveries reaching the depot.'
    expect(aSentenceAsARow(t)).toEqual({ title: t })
  })
  it('leaves a short title, or one with its own detail, as it is', () => {
    expect(aSentenceAsARow('Answer Peter Njoroge on a specific area to focus on.')).toEqual({ title: 'Answer Peter Njoroge on a specific area to focus on.' })
    expect(aSentenceAsARow('A long title that goes on and on well past one line of text in the row here', 'Its own detail.')).toEqual({ title: 'A long title that goes on and on well past one line of text in the row here', detail: 'Its own detail.' })
  })
})
