import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { TheCollectionsBoard } from './TheCollectionsBoard'
import SERVED from './__fixtures__/s07-served-to-thandiwe.json'

/**
 * RETEST 29, D-11-R29-01: THANDIWE READS THE S07 VENDOR PORTAL BOARD. None of its parts said that Johan is to load 50 suppliers by
 * 26 February, or that Lerato and Johan have not joined; only "Show the whole board" did. The served board (the bed's own output, as
 * Thandiwe, 26 December) holds both in its targets, so "What needs you" draws them, in the board's own words.
 */
describe('Thandiwe reads the S07 board', () => {
  it('What needs you names the 50 suppliers and who has not joined to see each target', () => {
    const S: any = SERVED
    render(<MemoryRouter><TheCollectionsBoard board={S.collections} b={S} /></MemoryRouter>)
    const text = document.body.textContent ?? ''
    console.log(`THANDIWE READS IN WHAT NEEDS YOU\n${[...document.querySelectorAll('.pb-kv-list')].map((e) => e.textContent).join('\n')}`)
    expect(text).toContain('Suppliers loaded should reach 50 for Johan Venter.')
    expect(text).toContain('It is due on 26 February. Johan Venter has been invited and has not joined yet, so Johan has not seen this target.')
    expect(text).toContain('Lerato Mokoena has been invited and has not joined yet, so Lerato has not seen this target.')
    expect(text).not.toContain('Nothing needs you on the items right now.')
  })
})
