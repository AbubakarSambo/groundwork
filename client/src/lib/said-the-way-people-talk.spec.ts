import { describe, expect, it } from 'vitest'
import { inPlainWords, isReading, sayItPlainly } from './said-the-way-people-talk'

describe('what the server says, said the way people talk', () => {
  it.each([
    ['3 of at most 2', '3. The limit is 2'],
    ['148 tickets. 88 in 100 solved within a day.', '148 tickets. 88% solved within a day.'],
    ['Joseph and you see The price of a dispenser is not the same everywhere differently', 'You and Joseph see this differently. The price of a dispenser is not the same everywhere'],
    ['Imani Hassan has answered 1 check-in, and has made no commitment on record yet.', 'Imani Hassan has checked in once and hasn’t promised to do anything yet.'],
    ['None of the four criteria is on record yet.', 'None of the four criteria is known yet.'],
    ['The price is not on record yet.', 'The price is not known yet.'],
    ['Nothing on record points towards one outcome or another yet.', 'It’s too early to say which way this is going.'],
    ['Peter’s deal waits on a answer from you', 'Peter’s deal waits on an answer from you'],
  ])('%s', (from, to) => expect(inPlainWords(from)).toBe(to))

  it('never touches what a person said', () => {
    expect(inPlainWords('Kito said, “88 in 100 is on record so far.”')).toBe('Kito said, “88 in 100 is on record so far.”')
    expect(sayItPlainly({ said: '3 of at most 2', kind: 'on record yet' })).toEqual({ said: '3 of at most 2', kind: 'on record yet' })
  })

  it('leaves a sentence it does not know, and a conversation, as they came', () => {
    expect(inPlainWords('The scanners have not been ordered.')).toBe('The scanners have not been ordered.')
    expect(isReading('get', '/sessions/1/messages')).toBe(false)
    expect(isReading('post', '/grounds/1/board')).toBe(false)
    expect(isReading('get', '/grounds/1/board')).toBe(true)
  })
})
