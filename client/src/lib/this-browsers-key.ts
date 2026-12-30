/**
 * A random key this browser makes once and keeps, so that a button in an email works again in the browser it was first opened in
 * and in no other. The server keeps only its hash. It is about the browser, not the person, so signing out leaves it.
 */
const KEY = 'gw_this_browser'
let made: string | null = null

export function thisBrowsersKey(): string {
  try {
    const kept = localStorage.getItem(KEY)
    if (kept) return kept
  } catch { /* storage may be unavailable: the key then lasts as long as this page */ }
  made ??= Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join('')
  try { localStorage.setItem(KEY, made) } catch { /* as above */ }
  return made
}
