import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { HeadlineSection } from './TheSwitchboardsSections'
import { theLinesBesideATarget } from '@/components/gw/the-lines-beside-a-target'

/**
 * D-03-R5-03 AND D-03-R4-02: BRIAN'S 5 OF 14, SAID AND NOT SHOWN, IS READ BESIDE THE TARGET. The server writes the sentence for the reader
 * (the lead reads his name, Brian reads "You say"); every board that draws a target draws it under the target, after what the items say.
 */
const BRIANS = 'Brian Tumusiime says 5 of the 14 so far. It is not counted until it is shown.'
const fridges = {
  id: 'o1', name: 'Solar vaccine fridges installed at Kagadi health centres', count: 0, target: 14,
  saidBy: [{ participantId: 'p-brian', name: 'Brian Tumusiime', count: 5, said: 'So far 5 of the 14 fridges are in.', atSession: 1, says: BRIANS }],
}

describe('a person\'s own figure beside the target, as the lead reads it', () => {
  it('Patrick reads Brian\'s figure under the target\'s bar', () => {
    render(
      <HeadlineSection
        headline={{ question: 'Will all 14 fridges be in by 31 January?', answer: null, bars: [{ objectiveId: 'o1', now: 0, target: 14, filled: 0, word: null }] } as any}
        objectives={[fridges as any]}
      />,
    )
    expect(screen.getByText(BRIANS)).toBeTruthy()
  })
  it('the items\' own sentences come first, and a figure already counted says nothing', () => {
    expect(theLinesBesideATarget({ fromTheItems: { says: 'Two are said, one is shown.', shares: ['Brian has two.'] }, saidBy: [{ says: BRIANS }, { says: null }] }))
      .toEqual(['Two are said, one is shown.', 'Brian has two.', BRIANS])
  })
  it('where no fridge is said installed on its own, the card reads only what Brian said, never "None of the 14 is said to be installed" above it', () => {
    render(
      <HeadlineSection
        headline={{ question: 'Will all 14 fridges be in by 31 January?', answer: null, bars: [{ objectiveId: 'o1', now: 0, target: 14, filled: 0, word: null }] } as any}
        objectives={[{ ...fridges, fromTheItems: { says: '', said: 0, proven: 0, shares: [] } } as any]}
      />,
    )
    expect(screen.getByText(BRIANS)).toBeTruthy()
    expect(screen.queryByText(/None of the/)).toBeNull()
    expect(theLinesBesideATarget({ fromTheItems: { says: '', shares: [] }, saidBy: [{ says: BRIANS }] })).toEqual([BRIANS])
  })
})
