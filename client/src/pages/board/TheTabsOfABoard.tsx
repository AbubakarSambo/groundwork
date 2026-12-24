import type { ReactNode } from 'react'
import { InTabs, type HowAPageIsTabbed } from '@/components/gw/ui/InTabs'
import { headingInPlainWords } from './new/in-plain-words'
import { placeOf, TABS, TABS_FROM } from './the-parts-of-a-board'

const HOW: HowAPageIsTabbed = {
  label: 'Parts of this board', from: TABS_FROM, placeOf, say: headingInPlainWords,
  tabs: TABS.map((t) => ({ ...t, count: t.key === 'needs' || t.key === 'problems', ...(t.key === 'work' ? { named: (h: string[]) => (h.includes('Every deal, day by day') ? 'Deals' : t.name) } : {}) })),
}
/** A BOARD, A TAB AT A TIME: Needs you, Deals or Work, People, Stuck, More (the-parts-of-a-board.ts). */
export const TheTabsOfABoard = ({ children }: { children: ReactNode }) => <InTabs how={HOW}>{children}</InTabs>
