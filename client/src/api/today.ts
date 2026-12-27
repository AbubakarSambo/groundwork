import { apiClient } from './client'

/**
 * TODAY (C1, U.5): what needs you now, gathered by the server across every check-in you can see.
 * The server decides what is on it and writes the sentences; the screen only says when.
 */
export type NeedKind = 'ready' | 'decide' | 'look'

export interface Need {
  key: string
  kind: NeedKind
  title: string
  detail: string | null
  action: { label: string; to: string }
  groundId: string
  organizationId: string
  /** What the lead presses on the check-in's board for this item (a decision's Yes and No), where it came from the board's own rows. The board draws Today's items for its check-in (R7-4). */
  boardAction?: unknown
  /** Where a decision from the board's own rows comes from, in words ("This comes from Amani Wekesa."), said after its why on the board. */
  from?: string
  /** Only on your own item about your own missed check-ins (decision 136): where your reason is kept, and the reason you already gave. */
  missedReason?: { checkInId: string; given: string | null }
  /** The ids of the records it is about (a wait, a bill, a risk's item), so a board that draws the same thing in a row of its own does not draw it twice. */
  about?: string[]
  /** A risk, from the risk writer's one store: `about` starts with its item, then the waits it is about. */
  aRisk?: true
}

export interface ComingUp {
  /** A moment. The screen says it in the reader's own time: "Tomorrow, 4pm". */
  at: string
  what: string
  to: string
  /** The check-in it is about, and the day it started, so two close names can be told apart by the thing (request 193). */
  groundId?: string
  checkInStartedOn?: string
  /** A day with no time (the day a check-in ends): said as the day alone, never as "3am". */
  dayOnly?: true
}

/**
 * WHAT NEEDS YOU, AS THE SERVER SERVES IT: one list, each thing said once, most important first, and `count`, its length. For a lead
 * it already holds what the daily summary and the mail add (what-needs-you-said-once.ts on the server). Today and the side menu draw it.
 */
export interface WhatNeedsYou {
  /** The day Today is read on, from the server's one clock. The screen says the same day the server does. */
  now?: string
  needs: Need[]
  count: number
  line: string | null
  comingUp: ComingUp[]
  /** For an admin while the organisation's free trial runs: one sentence with the day it ends. */
  freeTrial?: string | null
  /** "You can also check in on WhatsApp.", with "Connect WhatsApp", when one of your own check-ins is there to answer and WhatsApp is on (fix list, item 5). */
  checkInOnWhatsApp?: { says: string; link: string; label: string } | null
  /** The one person the line names as not checked in yet, for the lead: the board's own nudge, beside the line. */
  lineNudge?: { groundId: string; participantId: string; firstName: string } | null
  /** Who the line says has not joined yet, for the lead: "Send it to them again" sends each their invitation again. */
  lineResend?: { groundId: string; participantIds: string[]; firstNames: (string | null)[] } | null
  /** The invitations the lead held ready while she checked in on her own first: the line says how many, and the button sends them. */
  lineReadyToSend?: { groundId: string; count: number; label: string } | null
  /** "Since yesterday" (C1): what moved since the round before, for the check-in the line is about. */
  sinceYesterday?: { heading: string; says: string; also: string | null } | null
}

export const todayApi = {
  get: (): Promise<WhatNeedsYou> => apiClient.get<WhatNeedsYou>('/today').then(r => r.data),
  /** How many things need you in each organisation you belong to: "3 new" on "Choose an organisation". */
  everywhere: (): Promise<{ organizationId: string; count: number }[]> =>
    apiClient.get<{ organizationId: string; count: number }[]>('/today/everywhere').then(r => (Array.isArray(r.data) ? r.data : [])),
  /** Give the reason you missed your check-ins. Only you can give it; the person who runs the check-in reads it beside the line about it. */
  giveMissedReason: (checkInId: string, reason: string): Promise<{ kept: true }> =>
    apiClient.post<{ kept: true }>('/today/missed-reason', { checkInId, reason }).then(r => r.data),
}
