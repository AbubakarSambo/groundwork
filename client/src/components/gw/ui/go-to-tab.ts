import { createContext } from 'react'

/** Opens another tab of the page a part is drawn on. Given by InTabs. */
export const GoToTab = createContext<((key: string) => void) | null>(null)
