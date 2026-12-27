import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { readFileSync } from 'fs'
import { join } from 'path'

/**
 * A TEAM UPDATE'S LINK OPENS THE CHECK-IN'S OWN PAGE (recording 15, F1.8). Tunde's and Ngozi's email links opened a bare chat card in the
 * top left of an otherwise empty page, with no sidebar. By the time the link lands they are signed in, so it opens the same check-in page
 * any signed-in person gets, with the sidebar, and the mark it carries still ends the conversation as an update ends.
 */
vi.mock('@/api/conversation', () => ({ conversationApi: { transcript: vi.fn(async () => ({ checkIn: { groundId: 'g-federal' } })) } }))
import { TheConversationLivesInItsTab } from './TheConversationLivesInItsTab'

const WhereItWent = () => { const l = useLocation(); return <p>{`${l.pathname}${l.search}`}</p> }

describe('Tunde opens his link to Federal requests', () => {
  it('lands on the check-in page, in its conversation tab, with the update\'s mark carried', async () => {
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={['/checkin/c-tunde?just=1']}>
          <Routes>
            <Route path="/checkin/:checkInId" element={<TheConversationLivesInItsTab />} />
            <Route path="/grounds/:id" element={<WhereItWent />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )
    expect(await screen.findByText('/grounds/g-federal?just=1&tab=chat&c=c-tunde')).toBeTruthy()
  })

  it('and the frame does not take the sidebar away for it', () => {
    const strip = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    const shell = strip(readFileSync(join(__dirname, '..', '..', 'components', 'gw', 'AppShell.tsx'), 'utf8'))
    expect(shell).not.toMatch(/justTheQuestion/)
    const chat = strip(readFileSync(join(__dirname, 'ChatPage.tsx'), 'utf8'))
    expect(chat).toMatch(/<div className="gwui-ci-in-tab nl nl-chat">/)
  })
})
