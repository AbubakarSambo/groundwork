import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'

const open = vi.fn()
const fresh = vi.fn()
vi.mock('@/api/auth', () => ({ authApi: { openAnEmailButton: (...a: any[]) => open(...a), sendANewEmailButton: (...a: any[]) => fresh(...a) } }))
vi.mock('./MagicVerifyPage', () => ({ MagicVerifyPage: () => <p>the ordinary link page</p> }))
import { TheLinkFromAnEmail } from './AnEmailButtonPage'
import { useAuthStore } from '@/stores/auth'
import { thisBrowsersKey } from '@/lib/this-browsers-key'
import { takeItAllWithYou } from '@/lib/what-signing-out-takes-with-it'

const RITA = { id: 'u-rita', email: 'rita@kijani.test', firstName: 'Rita', lastName: 'Njeri', role: 'MEMBER', organizationId: 'o1' } as any
const at = (token: string) => render(
  <MemoryRouter initialEntries={[`/verify-email?token=${token}`]}>
    <Routes>
      <Route path="/verify-email" element={<TheLinkFromAnEmail />} />
      <Route path="/grounds/g1/board" element={<p>the board</p>} />
    </Routes>
  </MemoryRouter>,
)

beforeEach(() => { open.mockReset(); fresh.mockReset(); localStorage.clear(); useAuthStore.setState({ user: null, token: null, isAuthenticated: false }) })

describe('the button in an email', () => {
  it('leaves every other link to the page it always had', () => {
    at('a'.repeat(64))
    expect(screen.getByText('the ordinary link page')).toBeTruthy()
    expect(open).not.toHaveBeenCalled()
  })

  it('signs its reader in with this browser’s key and goes on to the page', async () => {
    open.mockResolvedValue({ kind: 'signed-in', next: '/grounds/g1/board', user: RITA, accessToken: 't1' })
    at('eb-1')
    expect(await screen.findByText('the board')).toBeTruthy()
    expect(open).toHaveBeenCalledWith('eb-1', thisBrowsersKey(), false)
    expect(useAuthStore.getState().token).toBe('t1')
  })

  it('keeps somebody’s own sign-in when they are already here', async () => {
    useAuthStore.setState({ user: RITA, token: 'own', isAuthenticated: true })
    open.mockResolvedValue({ kind: 'already-here', next: '/grounds/g1/board' })
    at('eb-1')
    expect(await screen.findByText('the board')).toBeTruthy()
    expect(useAuthStore.getState().token).toBe('own')
  })

  it('elsewhere: one line and one button, never the address or the page', async () => {
    open.mockResolvedValue({ kind: 'not-here', firstName: 'Rita' })
    fresh.mockResolvedValue({ message: 'the one answer' })
    const { container } = at('eb-1')
    expect(await screen.findByText('This link was for Rita’s email.')).toBeTruthy()
    expect(container.textContent).not.toMatch(/@|board/)
    expect(screen.getAllByRole('button')).toHaveLength(1)
    fireEvent.click(screen.getByText('Send a new one'))
    expect(await screen.findByText('the one answer')).toBeTruthy()
    expect(fresh).toHaveBeenCalledWith('eb-1')
  })

  it('with somebody else signed in, changes nothing until Switch is pressed', async () => {
    useAuthStore.setState({ user: { ...RITA, id: 'u-grace' }, token: 'grace', isAuthenticated: true })
    open.mockResolvedValueOnce({ kind: 'somebody-else', firstName: 'Rita', signedInAs: 'Grace Wambui' })
    at('eb-1')
    expect(await screen.findByText('You are signed in as Grace Wambui')).toBeTruthy()
    expect(useAuthStore.getState().token).toBe('grace')
    open.mockResolvedValueOnce({ kind: 'signed-in', next: '/grounds/g1/board', user: RITA, accessToken: 't1' })
    fireEvent.click(screen.getByText('Switch to Rita'))
    await waitFor(() => expect(open).toHaveBeenLastCalledWith('eb-1', thisBrowsersKey(), true))
    expect(await screen.findByText('the board')).toBeTruthy()
    expect(useAuthStore.getState().user?.id).toBe('u-rita')
  })

  it('the browser’s key is random, kept, and still here after signing out', () => {
    const key = thisBrowsersKey()
    expect(key).toMatch(/^[a-f0-9]{64}$/)
    takeItAllWithYou()
    expect(localStorage.getItem('gw_this_browser')).toBe(key)
  })
})
