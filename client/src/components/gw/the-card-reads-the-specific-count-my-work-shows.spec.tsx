import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import { WhatYourRecordCanSupport } from './WhatYourRecordCanSupport'

/*
 * D-302A, retest 12 of day 01. Halima Juma set out every term of the cleaning agreement, and My work showed "Specific 1 of 1", while the
 * card beside it said "Not much yet. Most of this is general". The card now reads the same count, so the two cannot disagree.
 */
const card = (specific: { count: number; of: number } | null) =>
  render(<WhatYourRecordCanSupport specific={specific} sessions={[{ sessionNumber: 1, state: 'done' }]} totalSessions={1} />)

describe('the card reads the specific count My work shows', () => {
  it('Halima, 1 of 1 specific, reads that a reader would know what happened', () => {
    card({ count: 1, of: 1 })
    expect(screen.getByText('A fair amount. Someone reading only this would know what happened.')).toBeTruthy()
    expect(screen.queryByText(/Not much yet/)).toBeNull()
  })
  it('none specific reads not much yet', () => {
    card({ count: 0, of: 2 })
    expect(screen.getByText(/^Not much yet\. Most of this is general/)).toBeTruthy()
  })
  it('with no count served, nothing is said about it', () => {
    const { container } = card(null)
    expect(container.textContent).not.toMatch(/Not much yet|A fair amount|Some of it/)
  })
})
