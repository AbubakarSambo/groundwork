import { createContext, useContext } from 'react'

/** On a board, a row is one line about one thing: who it waits for and by when. The whole of it opens under it. */
export const RowsOpenInPlace = createContext(false)
export const useRowsOpenInPlace = () => useContext(RowsOpenInPlace)

/** The first sentence, and everything after it. A full stop inside "Q2." or before a small letter does not end a sentence. */
export function firstSentence(text: string): [string, string] {
  const m = /^(.{24,}?[a-z0-9)”"’%][.!?]["”’]?)\s+(?=[A-Z“"])(.+)$/s.exec(text.trim())
  return m ? [m[1], m[2]] : [text.trim(), '']
}

/** Who it waits for and by when, read out of the server's own two sentences. Null where they are not there. */
export function whoAndWhen(text: string): { says: string; late: boolean } | null {
  const who = /\bIt is yours to act on\b/.test(text) ? 'Yours to do' : (() => { const m = /\b([A-Z][\w’'-]+(?: [A-Z][\w’'-]+)?) is the one to act on it\b/.exec(text); return m ? `${m[1]} to do` : null })()
  const when = /The latest useful day to act (is|was) (?:[A-Z]\w+day )?(\d{1,2} [A-Z]\w+)/.exec(text)
  if (!who && !when) return null
  const late = when?.[1] === 'was'
  return { says: [who, when && (late ? `${who ? 'late' : 'Late'} since ${when[2]}` : `${who ? 'by' : 'By'} ${when[2]}`)].filter(Boolean).join(', '), late }
}
export const isAPersonsName = (t: string) => t === 'You' || /^[A-Z][\w’'-]+(?: [A-Z][\w’'-]+){1,2}$/.test(t)
