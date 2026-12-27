import type { ScenarioCard } from '@/pages/grounds/CreateGroundPage'

/**
 * COLLECT WHAT'S OWED (COLLECTIONS, working label; release plan, Release 2), FOR THE SCREENS.
 *
 * OFFERED ONLY WHERE THE ORGANISATION'S RELEASE 2 SWITCH IS ON. The server says so on GET /grounds/situations-offered, and asks
 * again when the check-in is created, so hiding it here is never the guard. Where it is off, every picker reads exactly as it
 * did: this card is kept out of SCENARIO_LABELS and SCENARIO_FACTS, which both pickers build their lists from, the same way the
 * anchor's own situation is (scenario-catalog.ts, HELP_TEAM_UNDERSTAND).
 *
 * A COPY OF THE SERVER'S WORDS where the screen needs them before anything exists (api/src/modules/grounds/collect-whats-owed.ts):
 * the label, the one line, the detection words and the default rhythm.
 */
export const COLLECT_WHATS_OWED = 'Collect what’s owed'

export const COLLECT_WHATS_OWED_ONE_LINE = 'Which bills are due, what has been paid with proof, and what is in the way.'

/** The sentence the card starts the conversation with, as every other card has one. */
export const COLLECT_WHATS_OWED_OPENER = 'We are following up what is owed to us, and I want to know which bills are due, what has been paid with proof, and what is in the way.'

/** The heading it sits under in "every situation": a read on work that is already running. */
export const COLLECT_WHATS_OWED_GROUP = 'reading' as const

export const COLLECT_WHATS_OWED_CARD: ScenarioCard = {
  cardKey: 'COLLECTIONS',
  scenario: 'COLLECTIONS',
  label: COLLECT_WHATS_OWED,
  desc: 'Agree which bills each person follows up, and what counts as paid. Each check-in asks about every open bill by name. It asks what makes the bill due, what has been paid with proof, and what is in the way.',
  moment: COLLECT_WHATS_OWED_ONE_LINE,
  agreed: 'Agree which bills each person follows up, and what counts as paid.',
  tests: 'Each check-in asks about every open bill by name. It asks what makes the bill due, what has been paid with proof, and what is in the way.',
  examples: [
    'Fee notes go out late, and nobody knows which clients have paid.',
    'Borrowers repay each week, and you only hear about the ones who stop.',
  ],
}

/** "For example", in the "You picked" panel, in full sentences. */
export const COLLECT_WHATS_OWED_FOR_EXAMPLE: [string, string] = [
  'Fee notes go out late, and nobody knows which clients have paid.',
  'Borrowers repay each week, and you only hear about the ones who stop.',
]

/**
 * THE DETECTION WORDS (release plan, Release 2): collect, owed, invoice, fee note, debtor, repay, loan, credit, each a whole word
 * with its ordinary endings. Read only where the switch is on, on words the lead typed herself.
 */
const DETECTS = /\b(?:collect(?:s|ed|ing|ions?)?|owed|owing|invoic(?:e|es|ed|ing)|fee[- ]?notes?|debtors?|repa(?:y|ys|id|ying|yments?)|loans?|credit(?:s|ors?)?)\b/i

export function soundsLikeCollectingWhatsOwed(words: string | null | undefined): boolean {
  return DETECTS.test(String(words ?? ''))
}

/** The default rhythm a new one starts with (the server's RECOMMENDED_CADENCE and DEFAULT_TIMELINE_DAYS). */
export const COLLECT_WHATS_OWED_FACTS = { cadence: 'Weekly', timelineDays: 90 } as const

/**
 * THE COLLECTIONS BOARD AS THE SERVER SERVES IT (api/src/modules/board/the-collections-board.ts), already walled for this reader
 * and already worded: the screen draws it and words nothing of its own. Served as `collections` on the board, only where the
 * switchboard picks the collections board or the loans board (Release 2 on, a "Collect what's owed" check-in, its type on record).
 */
export type ACollectionsGroup = 'paid' | 'on-track' | 'behind-in-touch' | 'blocked' | 'not-heard' | 'on-event' | 'not-raised'
export interface TheCollectionsBoard {
  /** "office items": an office's open items, drawn in this shape in the words of an item (api/src/modules/board/an-offices-open-items.ts). */
  type: 'invoices or fee notes' | 'loans' | 'office items'
  billWord: string
  question: string
  answer: string
  answerFrom: string
  bar: { proven: number; said: number } | null
  needsYou: {
    heading: string; rows: { title: string; says: string }[]; empty: string | null
    /** To whoever runs it: the bill each row is about, in the rows' order, so the morning's line about the same bill is drawn once. */
    refs?: string[]
    /** Lines that came close to the event a fee note waits for, for the lead to confirm (Release 2, pull request 3). Lead only. */
    toConfirm?: { id: string; title: string; says: string; choices: { label: string; route: { method: 'POST'; path: string; body: Record<string, unknown> } }[] }[]
  }
  stand: { heading: string; total: string; groups: { group: ACollectionsGroup; label: string; count: number; says: string }[] }
  every: {
    heading: string; note: string; columns: string[]; empty: string | null; foot: string | null
    rows: {
      id: string; group: ACollectionsGroup; who: string; matter: string | null; number: string | null; amount: string | null; followsUp: string | null
      fallsDue: string; payment: { says: string; mark: 'proven' | 'said' | 'none' }; repayment?: { says: string; tone: 'proven' | 'attention' | 'concern' }
      business?: string; sales?: string; inTheWay: string; next: string; proof: string[]
      /** An office's open items only: who sent or asked for it, who raised it, and its other details as said. */
      from?: string; raisedBy?: string; details?: { label: string; value: string }[]
    }[]
  }
  patterns: { heading: string; note: string; rows: { title: string; says: string; tag: string }[]; empty: string | null; foot: string | null }
  /** The lead's two sections: not served to a borrower (21 October), so not drawn for one. */
  followUp: { heading: string; rows: { what: string; howMany: string; whatFollowed: string }[]; empty: string | null } | null
  systems: { heading: string; says: string } | null
  heading: null | {
    heading: string
    outcomes: { says: string; more: string }[]
    outcomesSays: string | null
    signals: { says: string; from: string; tone: 'watch' | 'concern' }[]
    signalsSays: string | null
    whatWouldSettleIt: string
    whoDecides: string
  }
}

/** The team's report on the bills, to whoever runs the check-in (api/src/modules/reports/the-collections-reports.ts). */
export interface TheCollectionsTeamReport {
  title: string; inShort: string[]; whatMoved: string[]; eachPerson: { who: string; says: string; mark: 'proven' | 'said' }[]
  seeItDifferently: string[]; cantTell: string[]; dontKnowYet: string[]
}

/** Each person's own report on their own bills. */
export interface TheCollectionsOwnReport { title: string; inShort: string[]; whatMoved: string[]; forYouToDo: string[]; dontKnowYet: string[] }

/**
 * THE MATTER BOARD AS THE SERVER SERVES IT (api/src/modules/board/the-matter-board.ts; Release 2, pull request 3 of 3), already walled
 * for this reader and already worded: the screen draws it and words nothing of its own. Served as `matter` on the board, only where
 * the switchboard picks the matter board (Release 2 on, a PULSE_CHECK whose type on record is a legal matter).
 */
export interface TheMatterBoard {
  intro: string
  question: string
  matters: { key: string; name: string; stands: string; fees: string; feeMark: 'proven' | 'said' | 'none' }[]
  mattersEmpty: string | null
  decide: null | { heading: string; rows: { question: string; why: string | null; action?: unknown; ref?: string }[]; empty: string | null }
  changed: {
    heading: string
    rows: { id: string; who: string; matter: string | null; said: string; mark: 'proven' | 'said'; markSays: string; itChanged: string | null }[]
    empty: string | null
    legend: { mark: 'proven' | 'said'; says: string }[]
    note: string
  }
  feesNote: string
}
