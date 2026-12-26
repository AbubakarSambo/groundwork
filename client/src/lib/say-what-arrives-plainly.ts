import type { AxiosInstance } from 'axios'
import { apiClient } from '@/api/client'
import { isReading, sayItPlainly } from './said-the-way-people-talk'

/**
 * THE SERVER'S RECORD-STYLE SENTENCES, REWORDED ON THE WAY TO THE SCREEN. `src/api/` is left exactly as the server's contract has it. This
 * sits on top, is switched on by one line in main.tsx, and goes the day the server writes these sentences plainly itself.
 *
 * NOTHING REWORDED IS EVER SAVED. If a screen sends a sentence back (somebody opened an edit box and changed something else), the
 * server gets its own words back, not ours.
 */
export function sayWhatArrivesPlainly(client: AxiosInstance = apiClient): void {
  const itsOwnWords = new Map<string, string>()
  const giveBack = (x: unknown): unknown => {
    if (typeof x === 'string') return itsOwnWords.get(x) ?? x
    if (Array.isArray(x)) return x.map(giveBack)
    if (x && typeof x === 'object' && Object.getPrototypeOf(x) === Object.prototype) return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, giveBack(v)]))
    return x
  }
  client.interceptors.response.use((r) => {
    if (isReading(r.config?.method, r.config?.url ?? '')) r.data = sayItPlainly(r.data, (was, now) => { if (was !== now) itsOwnWords.set(now, was) })
    return r
  })
  client.interceptors.request.use((c) => { c.data = giveBack(c.data); return c })
}
