import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { TheCollectionsBoard } from './TheCollectionsBoard'
import SERVED from './__fixtures__/office-items-served.json'

/**
 * AN OFFICE'S OPEN ITEMS, DRAWN BY THE COLLECTIONS BOARD, AS EACH PERSON READS IT ON SCREEN (Hafsah, 27 November 2026). The JSON is the
 * server's own output for Halden's Abuja office (api/src/modules/board/an-offices-open-items-as-each-reader-reads-it.spec.ts writes it):
 * Ebele runs the check-in, Amina is in it. The screen words nothing of its own beyond laying the served board out.
 */
const S: any = SERVED
const draw = (board: any) => render(<MemoryRouter><TheCollectionsBoard board={board} onRecordTheDecision={() => undefined} /></MemoryRouter>)
const text = () => document.body.textContent ?? ''

describe('Ebele, who runs the office check-in, reads every item', () => {
  it('the question, the answer, and what needs her', () => {
    draw(S.ebele)
    expect(screen.getByText('Is each item being dealt with by the day it is due, and why not where it isn’t?')).toBeTruthy()
    expect(screen.getByText('Five items are on record. Two are done, and documents show one of them. Two are overdue. Nobody has spoken of one of them for 3 weeks.')).toBeTruthy()
    expect(screen.getByText('IDEC-2026-030 girth gear is overdue')).toBeTruthy()
    expect(screen.getByText('It was due on 20 November, 7 days ago. Amina has it. It is waiting on someone else.')).toBeTruthy()
    expect(screen.getByText('October cash-book gap is said to be done, and nothing shows it yet')).toBeTruthy()
  })

  it('every item with its owner, who sent it, its due day, where it stands and who raised it, and ₦ as said', () => {
    draw(S.ebele)
    const every = screen.getByRole('region', { name: 'Every item, and what shows it' })
    for (const h of ['Item', 'Owner', 'From', 'Due', 'Where it stands', 'Raised by']) expect(within(every).getByRole('columnheader', { name: h })).toBeTruthy()
    const row = (n: string) => within(every).getByText(n).closest('tr') as HTMLElement
    expect(row('IDEC-2026-030 girth gear').textContent).toContain('₦45 million')
    expect(row('IDEC-2026-030 girth gear').textContent).toContain('Ministry of Finance')
    expect(row('IDEC-2026-030 girth gear').textContent).toContain('20 November, 7 days ago')
    expect(row('IDEC-2026-030 girth gear').textContent).toContain('Waiting on someone else, and overdue')
    expect(row('MITI invitation').textContent).toMatch(/Done on \d{1,2} \w+, with proof/)
    expect(within(row('MITI invitation')).getByRole('img', { name: /proven/i })).toBeTruthy()
    expect(row('October cash-book gap').textContent).toContain('Done, as Amina said, and nothing shows it yet')
    expect(row('HB. 1423 levy bill').textContent).toContain('Groundwork')
    expect(row('HB. 1423 levy bill').textContent).toContain('Second reading')
    expect(document.body.innerHTML).toContain('25% done with proof')
    /* Recording 15, F2.3: the bar's outline has its key, a field nobody gave is left empty, and a detail is a label over its value. */
    expect(screen.getByText('The outline is what people told us. The solid part has proof.')).toBeTruthy()
    expect(row('October cash-book gap').textContent).not.toMatch(/Not said(?! yet)/)
    expect(text()).not.toContain('Logged')
    const how = within(row('HB. 1423 levy bill')).getByText('How')
    /* CHANGED (recording 18, F2.3): the detail has its own class, so it no longer takes the sales panel's 16px gap; the label sits tight
       over its value, with more space before the next pair, and the value is in ordinary weight. */
    expect(how.className).toBe('pb-item-detail-label')
    expect(how.parentElement!.textContent).toBe('HowA memorandum')
    expect(how.parentElement!.closest('b')).toBeNull()
    const css = readFileSync(resolve(__dirname, 'pictured-board.css'), 'utf8')
    const rule = /\.pb-item-detail \{([^}]*)\}/.exec(css)![1]
    expect(rule).not.toContain('gap:') /* the label sits straight on its value, */
    expect(rule).toContain('margin-top: var(--ds-space-8)') /* with clear space before the next pair */
    expect(rule).toContain('font-weight: 400')
    expect(text()).toContain('This happened to one item. It is not done yet.')
    expect(text()).not.toMatch(/\bKES\b|\bpaid\b|client|invoice/i)
  })
})

describe('Amina, who is in the check-in, reads her own items only', () => {
  it('no "What needs you", no other person’s item, and none of the lead’s sections', () => {
    draw(S.amina)
    expect(screen.getByText('Are your items being dealt with by the day they are due?')).toBeTruthy()
    expect(screen.queryByText('What needs you')).toBeNull()
    expect(screen.queryByText('Where this is heading')).toBeNull()
    expect(screen.queryByText('Follow-up given, and whether it helped')).toBeNull()
    expect(text()).toContain('Done, as you said, and nothing shows it yet')
    expect(text()).not.toMatch(/Tunde|MITI invitation|HB\. 1423/)
  })
})
