import { useEffect, useState } from 'react'

/** Reads words out with a voice kept on the device. `can` is false where there is none, and then no button is drawn. */
export function useReadItOut() {
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null)
  const [reading, setReading] = useState(false)
  useEffect(() => {
    const s = typeof window !== 'undefined' ? window.speechSynthesis : undefined
    if (!s) return
    const find = () => { const here = s.getVoices().filter(v => v.localService); setVoice(here.find(v => v.lang === navigator.language) ?? here.find(v => v.lang.startsWith('en')) ?? null) }
    find(); s.addEventListener?.('voiceschanged', find)
    return () => { s.removeEventListener?.('voiceschanged', find); s.cancel() }
  }, [])
  const read = (words: string) => {
    const s = window.speechSynthesis
    if (reading) { s.cancel(); setReading(false); return }
    if (!voice || !words.trim()) return
    const u = new SpeechSynthesisUtterance(words); u.voice = voice; u.lang = voice.lang; u.onend = u.onerror = () => setReading(false)
    s.cancel(); setReading(true); s.speak(u)
  }
  return { can: !!voice, reading, read }
}
