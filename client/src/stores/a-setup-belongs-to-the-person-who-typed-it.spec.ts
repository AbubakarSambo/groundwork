import { describe, it, expect, beforeEach, vi } from 'vitest'

const kept: unknown[] = []
vi.mock('@/api/entry', () => ({ entryApi: { keepUnfinished: vi.fn(async (r: unknown) => { kept.push(r) }), unfinished: vi.fn(async () => null) } }))

import { useAuthStore } from './auth'
import { keepTheSetup, theSetupIsKept } from '@/pages/auth/entry-handover'
import type { User } from '@/types'

/**
 * D-024 (20-day run, day 01): A SET-UP BELONGS TO THE PERSON WHO TYPED IT.
 *
 * Lerato, signed in, typed a set-up ("Baraka Ouma ... glaze orders"). Chausiku's sign-in link was then opened in the same browser
 * without Lerato signing out. Chausiku's /start showed Lerato's whole conversation, and it was kept on the server as Chausiku's.
 * The store is driven the way every sign-in page drives it; the set-up is kept the way /start keeps it.
 */
const LERATO = { id: 'u-lerato', email: 'lerato@tausipottery.test', firstName: 'Lerato', lastName: 'Moyo', role: 'ADMIN', organizationId: 'o1' } as unknown as User
const CHAUSIKU = { id: 'u-chausiku', email: 'chausiku@tausipottery.test', firstName: 'Chausiku', lastName: 'Ali', role: 'MEMBER', organizationId: 'o1' } as unknown as User
/* Changed 21 December 2026: each kept set-up also carries its set-up key since D-154 (one set-up, one check-in), so what the server is sent
   is matched with that key beside the owner; who owns it is what this spec checks. */
const HER_SETUP = { history: [{ role: 'user', content: 'Baraka Ouma looks after the glaze orders.' }], onboardingStep: 2 }

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  kept.length = 0
  useAuthStore.setState({ user: null, token: null, isAuthenticated: false, _hasHydrated: false })
})

describe('a set-up belongs to the person who typed it', () => {
  it('is marked as Lerato\'s when she keeps it, on this browser and on the server', async () => {
    useAuthStore.getState().setAuth(LERATO, 'lerato-token')
    keepTheSetup(HER_SETUP)
    await theSetupIsKept()
    expect(JSON.parse(localStorage.getItem('gw_entry_session')!).owner).toBe('u-lerato')
    expect(kept).toEqual([{ ...HER_SETUP, owner: 'u-lerato', setupKey: expect.any(String) }])
  })

  it('is gone from this browser the moment somebody else signs in here, so Chausiku\'s /start never opens it', () => {
    useAuthStore.getState().setAuth(LERATO, 'lerato-token')
    keepTheSetup(HER_SETUP)
    localStorage.setItem('gw_commit_payload', JSON.stringify({ contributors: ['baraka@tausipottery.test'] }))
    localStorage.setItem('gw_draft_token', 'leratos-draft')

    useAuthStore.getState().setAuth(CHAUSIKU, 'chausiku-token')

    expect(localStorage.getItem('gw_entry_session')).toBeNull()
    expect(localStorage.getItem('gw_commit_payload')).toBeNull()
    expect(localStorage.getItem('gw_draft_token')).toBeNull()
    expect(localStorage.getItem('token')).toBe('chausiku-token')
  })

  it('what Chausiku then types is hers, and nothing of Lerato\'s goes to the server under her sign-in', async () => {
    useAuthStore.getState().setAuth(LERATO, 'lerato-token')
    keepTheSetup(HER_SETUP)
    await theSetupIsKept()
    useAuthStore.getState().setAuth(CHAUSIKU, 'chausiku-token')
    const hers = { history: [{ role: 'user', content: 'I want to track my pottery classes.' }], onboardingStep: 1 }
    keepTheSetup(hers)
    await theSetupIsKept()
    expect(kept).toEqual([{ ...HER_SETUP, owner: 'u-lerato', setupKey: expect.any(String) }, { ...hers, owner: 'u-chausiku', setupKey: expect.any(String) }])
  })

  it('a set-up begun before signing in becomes the person\'s who signs in, the way the entry flow hands it over', async () => {
    keepTheSetup(HER_SETUP)
    expect(JSON.parse(localStorage.getItem('gw_entry_session')!).owner).toBeUndefined()
    useAuthStore.getState().setAuth(LERATO, 'lerato-token')
    expect(localStorage.getItem('gw_entry_session')).not.toBeNull()
    keepTheSetup(HER_SETUP)
    await theSetupIsKept()
    expect(kept).toEqual([{ ...HER_SETUP, owner: 'u-lerato', setupKey: expect.any(String) }])
  })

  it('the same person signing in again keeps her own set-up', () => {
    useAuthStore.getState().setAuth(LERATO, 'lerato-token')
    keepTheSetup(HER_SETUP)
    useAuthStore.getState().setAuth(LERATO, 'lerato-token-2')
    expect(JSON.parse(localStorage.getItem('gw_entry_session')!).history).toEqual(HER_SETUP.history)
  })
})
