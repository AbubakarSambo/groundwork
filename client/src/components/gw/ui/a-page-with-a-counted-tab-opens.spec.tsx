import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { InTabs } from './InTabs'
import { Section } from './Section'
import { howThisPageIsTabbed } from './how-each-page-is-tabbed'

/* Leave, Spending, Finance, You and My work broke as soon as something was listed under their counted tab: `count` was handed on as "yes" where the
   tabs read it as the headings to count (found on the leave page, 31 December 2026). */
describe('a page whose tab carries a number opens', () => {
  it.each([
    ['/suite/leave', null, ['Waiting for approval', 'Who’s off', 'How people ask'], 'Waiting'],
    ['/suite/spend', null, ['Waiting for approval', 'The budget', 'How it works'], 'Waiting'],
    ['/suite/spend/finance', null, ['Waiting to be paid', 'Paid', 'This month'], 'To pay'],
    ['/you', null, ['Your to-dos', 'Your goals', 'Your check-ins'], 'To do'],
    ['/grounds/g1', 'mywork', ['To do', 'Targets', 'Coaching'], 'To do'],
  ] as const)('%s', (path, tab, headings, counted) => {
    const how = howThisPageIsTabbed(path, tab)!
    render(<InTabs how={how}>{headings.map((h) => <Section key={h} heading={h}><div data-things="2">{h}</div></Section>)}</InTabs>)
    expect(screen.getByRole('button', { name: new RegExp(`^${counted}\\s*2$`) })).toBeTruthy()
  })
})
