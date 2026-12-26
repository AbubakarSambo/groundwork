import type { ReactNode } from 'react'
import { InTabs, type HowAPageIsTabbed } from '@/components/gw/ui/InTabs'
import { headingInPlainWords } from './new/in-plain-words'

/* The check-in's own tabs are the one row on a board (checkInHeaderTabs, d47a57e26): a second row of the board's parts under them named
   People twice (recording 19, F1.3). The parts are drawn one under the other, as in board-as-lead.txt, each said in plain words. */
const HOW: HowAPageIsTabbed = { label: 'Parts of this board', from: Infinity, tabs: [{ key: 'all', name: 'All' }], placeOf: () => 'all', say: headingInPlainWords }
/** A BOARD'S PARTS, ONE UNDER THE OTHER, each with its "Show more". */
export const TheTabsOfABoard = ({ children }: { children: ReactNode }) => <InTabs how={HOW}>{children}</InTabs>
