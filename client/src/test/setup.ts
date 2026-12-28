import '@testing-library/jest-dom/vitest'
import { configure } from '@testing-library/react'

/* How long findBy and waitFor keep looking. The default is 1 second, and on a busy machine a page can take longer to draw, so a
   different test failed on each full run (28 December 2026). Like testTimeout in vite.config.ts, a limit changes nothing a test checks. */
configure({ asyncUtilTimeout: 10_000 })

// This jsdom/vitest/Node combination does not construct window.localStorage
// (nor sessionStorage) at all - confirmed by direct probe, not assumed. Any
// test that imports something touching localStorage (zustand's persist
// middleware, most auth-aware components) fails with "Cannot read properties
// of undefined" without this. A minimal in-memory polyfill, installed once
// here so every test file gets it regardless of import order.
if (typeof window !== 'undefined' && !window.localStorage) {
  class MemoryStorage implements Storage {
    private store = new Map<string, string>()
    get length() { return this.store.size }
    clear() { this.store.clear() }
    getItem(key: string) { return this.store.has(key) ? this.store.get(key)! : null }
    key(index: number) { return Array.from(this.store.keys())[index] ?? null }
    removeItem(key: string) { this.store.delete(key) }
    setItem(key: string, value: string) { this.store.set(key, String(value)) }
  }
  Object.defineProperty(window, 'localStorage', { value: new MemoryStorage(), configurable: true })
  Object.defineProperty(window, 'sessionStorage', { value: new MemoryStorage(), configurable: true })
}

// Today's rows a spec set for the board it serves (todays-share-of-a-board.ts) never carry into the next test.
import { afterEach } from 'vitest'
import { aSpecsToday } from './todays-share-of-a-board'
afterEach(() => { aSpecsToday.share = null })
