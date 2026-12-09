import { create } from 'zustand'

interface EntryStore {
  groundName: string
  sessions: number
  setGroundName: (name: string) => void
  setSessions: (n: number) => void
}

/** The name a draft carries until somebody gives one: never a name anybody chose, so anything that offers a real name may replace it. */
export const NO_NAME_YET = 'Entry check-in'

/** Whether the draft still has no name of its own. The one test; nothing compares the words itself. */
export function hasNoNameYet(name: string | null | undefined): boolean {
  const n = (name ?? '').trim()
  return !n || n === NO_NAME_YET
}

export const useEntryStore = create<EntryStore>()((set) => ({
  groundName: NO_NAME_YET,
  sessions: 1,
  setGroundName: (name) => set({ groundName: name }),
  setSessions: (n) => set({ sessions: n }),
}))
