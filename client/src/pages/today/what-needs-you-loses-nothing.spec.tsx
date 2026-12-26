import { describe, it, expect } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { Need } from '@/api/today'
import { WhatNeedsYouList } from './WhatNeedsYouList'
import { arrangeWhatNeedsYou } from './arrange-what-needs-you'

/** A long list is folded, never shortened: every row the server sends is on the page, with its own link. */
const need = (i: number, label: string, title = `Thing ${i}`): Need => ({ key: `k${i}`, kind: 'decide', title, detail: null, action: { label, to: `/grounds/${i}` }, groundId: `${i}`, organizationId: 'o' })
const LONG_LIST = [
  ...Array.from({ length: 9 }, (_, i) => need(i, 'Open')), ...Array.from({ length: 4 }, (_, i) => need(20 + i, 'Start it', `Your first check-in for Team ${i}`)),
  ...Array.from({ length: 5 }, (_, i) => need(40 + i, 'Decide', `Decide how Team ${i} ends`)), need(60, 'See who has started'), need(70, 'A label nobody has used before'),
]
const draw = (needs: Need[]) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><WhatNeedsYouList needs={needs} unfinished={null} /></MemoryRouter></QueryClientProvider>)
const hrefs = () => [...new Set([...document.querySelectorAll('a')].map(a => a.getAttribute('href')))].sort()

describe('a long "What needs you"', () => {
  it('has every row the server sent, each with its link', () => { draw(LONG_LIST); expect(hrefs()).toEqual(LONG_LIST.map(n => n.action.to).sort()) })
  it('puts each row in one place only, in the server’s order', () => {
    const l = arrangeWhatNeedsYou(LONG_LIST)
    const all = [...l.rows, ...(l.start ? [l.start] : []), ...l.starts, ...l.endings, ...l.notStarted]
    expect(all.length).toBe(LONG_LIST.length); expect(new Set(all).size).toBe(LONG_LIST.length)
    for (const g of [l.rows, l.starts, l.endings]) expect(g).toEqual(LONG_LIST.filter(n => g.includes(n)))
  })
  it('opens the rest when asked', () => { draw(LONG_LIST); expect(screen.queryByText('Thing 8')?.closest('[hidden]')).toBeTruthy(); fireEvent.click(screen.getByText(/Show the other/)); expect(screen.getByText('Thing 8').closest('[hidden]')).toBeNull() })
  it('leaves a short list as the server sent it', () => { draw(LONG_LIST.slice(0, 5)); expect(document.querySelectorAll('[hidden]').length).toBe(0) })
})
