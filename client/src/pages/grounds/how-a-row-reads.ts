import { railAttention } from '@/lib/rail-attention'
import { theClocksSessionSaid, type TheCountAsServed } from '@/lib/the-one-count'
import { hasEnded, hasStalled } from '@/lib/a-ground-that-has-ended'
import { plannedSessionsFor } from '@/lib/sessionCount'
import { theRhythmInFull } from '@/lib/the-closing-after-your-first-check-in'
import { scenarioLabel, isEvaluationScenario } from '@/lib/scenario-catalog'
import { whenItWas } from '@/lib/a-date-reads-the-same-everywhere'
import { whenItRunsOut } from '@/lib/when-it-runs-out'
import type { TagTone } from '@/components/gw/kit'

/**
 * HOW ONE ROW OF THE CHECK-INS LIST READS, FROM THE READER'S SIDE (C1, U.5).
 *
 * The prototype's table (docs/prototype/screens/C1-today-and-check-ins/check-ins.txt): the check-in
 * with one line about it, what it is for, what it needs from you, and where it stands.
 *
 *   Faith, first 90 days    Faith and Wairimu. Weekly, Mondays. Week 1 of 12.
 *   Help a new hire get started      Your turn      Just started
 *
 * Every part is a sentence or a short fact, never pieces joined with dots. The reader is "you": a
 * check-in you run with one other person reads "Kwame and you", never your own name.
 *
 * Nothing here decides what a reader may see. It only says, in words, what the list endpoint already
 * gave this reader.
 */

export interface ListRow {
  /** The reader's own check-in waiting for them, as the server serves it on the row (yourTurnIn, what-needs-you.ts). */
  yourTurn?: { checkInId: string; sessionNumber: number; openedAt: string | null } | null
  id: string
  label: string
  status?: string | null
  initiatorId?: string | null
  scenario?: string | null
  brief?: string | null
  cadence?: string | null
  cadenceAnchorDay?: number | null
  /** Twice or more a week: the weekdays it meets on. */
  cadenceDays?: number[] | null
  workingDays?: number[] | null
  timelineDays?: number | null
  maxSessions?: number | null
  totalSessions?: number | null
  closedAt?: string | null
  resolvedAt?: string | null
  endsAt?: string | null
  daysLeft?: number | null
  hasBoard?: boolean
  otherOrgName?: string | null
  reportWaitingForMe?: boolean
  /** The server's one count, served on every row: its session is the latest that has begun by the server's clock (D-066). */
  theCount?: TheCountAsServed | null
  roundsDone?: number
  /** The sessions whose team report has been shared, as the list serves it. */
  report?: { releasedAt?: string | null; releasedSessions?: number[] | null } | null
  participants?: {
    id: string
    userId?: string | null
    partyType?: string | null
    user?: { firstName?: string | null; lastName?: string | null } | null
    nameGiven?: string | null
    managingOnly?: boolean | null
  }[]
  checkIns?: { participantId: string; sessionNumber: number; status: string; availableFrom?: string | null; isSetup?: boolean | null }[]
  glance?: {
    progress?: { roundsDone?: number; roundsPlanned?: number | null; answeredThisRound?: number; ofPeople?: number }
    inTheWay?: { count?: number; oldest?: string | null }
  } | null
}

export interface RowReads {
  /** The line under the name. */
  about: string
  /** What it is for: the situation, in sentence case. */
  forWhat: string
  /** What it needs from you, as a tag, or nothing. */
  needs: { text: string; tone: TagTone } | null
  /** Where it stands, in a few words. */
  stands: string
  /** Where "Read the board" goes, on a finished one. */
  standsTo?: string
  /** A second, quieter sentence under where it stands, when something is holding it up. */
  also?: string
}


const firstName = (p?: ListRow['participants'] extends (infer T)[] | undefined ? T : never) =>
  (p?.user?.firstName ?? '').trim() || (p?.nameGiven ?? '').trim().split(/\s+/)[0] || null
const fullName = (p?: ListRow['participants'] extends (infer T)[] | undefined ? T : never) =>
  [p?.user?.firstName, p?.user?.lastName].filter(Boolean).join(' ').trim() || (p?.nameGiven ?? '').trim() || null

/** "Help a New Hire Get Started" as the prototype says it: "Help a new hire get started". */
export function sentenceCase(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : s
}

export function isFinished(g: ListRow): boolean {
  return hasEnded(g.status) || !!g.closedAt || !!g.resolvedAt
}

/** "Every Monday.", "Every weekday, Monday to Friday.", "A one-time check-in.": how often, in the one wording every page uses (staging check S18). */
export function howOften(g: ListRow): string | null {
  if (g.cadence === 'SEQUENTIAL') return 'When the lead checks in.'
  return theRhythmInFull(g as any)
}

/** Who is in it, from the reader's side: "Kwame and you.", "6 people.", "Run by Amani Njoroge." */
function whoIsIn(g: ListRow, me: string | null | undefined): string | null {
  const people = g.participants ?? []
  if (g.initiatorId && g.initiatorId !== me) {
    const lead = people.find(p => p.partyType === 'INITIATOR') ?? people.find(p => p.userId === g.initiatorId)
    const name = fullName(lead)
    return name ? `Run by ${name}.` : null
  }
  const mine = people.find(p => !!me && p.userId === me)
  const others = people.filter(p => p !== mine)
  if (people.length === 0) return null
  if (people.length === 1) return mine ? 'Only you so far.' : firstName(others[0]) ? `Only ${firstName(others[0])} so far.` : '1 person.'
  if (people.length === 2) {
    if (mine && firstName(others[0])) return `${firstName(others[0])} and you.`
    if (!mine && firstName(others[0]) && firstName(others[1])) return `${firstName(others[0])} and ${firstName(others[1])}.`
  }
  /* The people who check in: a lead who only manages is not counted ("6 people" for six reps and their lead, check-ins.txt). */
  const checkingIn = people.filter(p => !p.managingOnly).length
  return `${checkingIn || people.length} people.`
}

function sessionsOf(g: ListRow) {
  return (g.checkIns ?? []).filter(c => !c.isSetup)
}

/* When the next session opens: the first row past the session the server's clock names (theCount.session), so the browser's clock
   never decides whether a session has begun (20-day run, D-066). */
function nextSessionOn(g: ListRow, round: number): Date | null {
  const later = sessionsOf(g)
    .filter(c => c.sessionNumber > round && c.availableFrom)
    .map(c => new Date(c.availableFrom as string).getTime())
    .sort((a, b) => a - b)[0]
  return later ? new Date(later) : null
}

export function howARowReads(g: ListRow, me: string | null | undefined, now: Date = new Date(), reader: { isAdmin?: boolean } = {}): RowReads {
  const forWhat = g.scenario ? sentenceCase(scenarioLabel(g.scenario, g.brief)) : ''
  const iRunIt = !!me && g.initiatorId === me
  const planned = g.glance?.progress?.roundsPlanned
    ?? plannedSessionsFor(g.timelineDays ?? null, g.cadence as never, g.maxSessions ?? g.totalSessions ?? null, g?.cadenceDays)
  const done = g.glance?.progress?.roundsDone ?? g.roundsDone ?? 0
  /*
   * SCREEN FAULT 9: "SESSION 2 OF 12" HERE, "SESSION 1 OF 12" ON THE BOARD, FOR THE SAME CHECK-IN
   * AT THE SAME MOMENT.
   *
   * This read `openRound` (rail-attention.ts) alone - the highest session number that has become
   * AVAILABLE by the clock. The board and the header read `whichSessionIsThisCheckInOn`
   * (which-session-are-we-on.ts) instead: one past the lowest number of sessions anybody still in
   * it has actually FINISHED - it can only go lower than the schedule, never higher, because a
   * session opening on time does not mean everybody still owes it has answered.
   *
   * The list is not served that same full per-participant history (only the open round's rows),
   * so it cannot run that rule itself without inventing a number from thinner material. What it
   * IS served, the same as the board, is `roundsDone` (`done` here) - the server's own count of
   * sessions everybody has actually finished, the number `whichSessionIsThisCheckInOn` is built
   * from. One past that (`done + 1`) is the same answer the board's rule would give; taking
   * whichever of that and the schedule's own number is LOWER agrees with the board whenever the
   * two differ, and still agrees with the schedule once everybody has caught up to it.
   */
  /* The team's session as the server's one clock names it (theCount.session: the latest session that has begun, Hafsah, 22 November
     2026). Only a row served without a count works it out from the rows, as before. */
  const round = g.theCount?.session ?? 0

  /* FINISHED: when it ended, and the way back to it. */
  if (isFinished(g)) {
    const ended = g.closedAt ?? g.resolvedAt ?? g.endsAt
    const about = [ended ? `Ended ${whenItWas(ended, 'dayAndMonthLong')}.` : 'Ended.', g.otherOrgName ? `It belongs to ${g.otherOrgName}.` : null]
      .filter(Boolean).join(' ')
    return {
      about,
      forWhat,
      needs: null,
      stands: g.hasBoard ? 'Read the board' : 'Read the report',
      standsTo: g.hasBoard ? `/grounds/${g.id}/board` : `/grounds/${g.id}/report`,
    }
  }

  const allDone = !!planned && done >= planned
  const sessionLine = round > 0
    ? planned
      ? allDone ? `Check-in ${planned} of ${planned}, finished.` : `Check-in ${round} of ${planned}.`
      : `Check-in ${round}.`
    : null
  const about = [whoIsIn(g, me), howOften(g), sessionLine, g.otherOrgName ? `It belongs to ${g.otherOrgName}.` : null]
    .filter(Boolean).join(' ')

  /* WHAT IT NEEDS FROM YOU. */
  let needs: RowReads['needs'] = null
  const a = railAttention(g as never, me, now)
  const out = whenItRunsOut(g as never)
  /* Waiting for an admin: to the admin, it is theirs to approve (U.5 review); to anyone else, it is waiting. */
  if (g.status === 'AWAITING_APPROVAL') needs = reader.isAdmin ? { text: 'Yours to approve', tone: 'action' } : { text: 'Waiting for an admin', tone: 'plain' }
  /* Waiting for the person named to run it, from its one waiting state (D-271W): nobody is invited yet, so nobody is waited on. */
  else if (g.status === 'AWAITING_LEAD') needs = iRunIt ? { text: 'Yours to confirm', tone: 'action' } : { text: `Waiting for ${firstName((g.participants ?? []).find(p => p.partyType === 'INITIATOR') ?? (g.participants ?? []).find(p => p.userId === g.initiatorId)) || 'the person who runs it'} to confirm it`, tone: 'plain' }
  /* REPORT_READY is a legacy status nothing writes now; rows written before the release change carry it. */
  else if (g.reportWaitingForMe) needs = { text: 'Your report is ready', tone: 'proven' }
  /* The legacy status says a report exists, not that one is this reader's: an admin who is not in
     the check-in read "Your report is ready" (live walk, 6 October). */
  else if (g.status === 'REPORT_READY') needs = ((g.participants ?? []).some(p => !!me && p.userId === me) || iRunIt) ? { text: 'Your report is ready', tone: 'proven' } : { text: 'The report is ready', tone: 'plain' }
  else if (hasStalled(g.status) || out.state === 'out') needs = { text: 'Out of time', tone: 'attention' }
  else if (out.state === 'soon') needs = { text: out.daysLeft === 1 ? 'Runs out tomorrow' : `Runs out in ${out.daysLeft} days`, tone: 'attention' }
  else if (a.kind === 'yours' || a.kind === 'overdue') needs = { text: 'Your turn', tone: 'action' }
  /*
   * TODAY'S REPORT IS READY (check-ins.jpg and every board's "The other boards you’re in": "Sales team, Q3, Today’s report
   * ready"). For whoever runs a check-in that repeats, this session's team report is there to read and share once anybody
   * has checked in (it shares itself at its set time unless they hold it). A one-time check-in still waits for everybody.
   */
  /* Not on a check-in about one person: there is no team to share it with, and both accounts being in is what counts there. */
  else if (iRunIt && !allDone && !isEvaluationScenario(g.scenario) && g.cadence && g.cadence !== 'ONE_TIME' && round > 0 && aSessionReportToShare(g, round)) needs = { text: g.cadence === 'DAILY' ? 'Today’s report ready' : 'This check-in’s report is ready', tone: 'proven' }
  else if (a.kind === 'waiting' && iRunIt) {
    const byId = new Map((g.participants ?? []).map(p => [p.id, p]))
    /* Who the server's one count still waits on (api this-sessions-count.ts), never a count of the rows on the screen (Hafsah, 30 October 2026). */
    const missing = ((g as any).glance?.progress?.waitingOn ?? []).map((id: string) => byId.get(id))
    const name = missing.length === 1 ? firstName(missing[0]) : null
    const count = missing.length
    if (count > 0) needs = { text: name ? `Waiting on ${name}` : count === 1 ? 'Waiting on 1 person' : `Waiting on ${count} people`, tone: 'plain' }
  }

  /* WHERE IT STANDS. */
  let stands: string
  const answered = g.glance?.progress?.answeredThisRound
  const said = theClocksSessionSaid(g)
  const ofPeople = g.glance?.progress?.ofPeople ?? 0
  const next = nextSessionOn(g, round)
  if (g.status === 'AWAITING_APPROVAL' || g.status === 'AWAITING_LEAD') stands = 'Not started yet'
  else if (g.status === 'DECLINED') stands = 'An admin declined it'
  else if (hasStalled(g.status)) stands = 'It ran out of time'
  else if (allDone && iRunIt) stands = 'Decide how it ends'
  else if (a.kind === 'overdue') stands = `It opened ${a.daysLate} days ago`
  else if (done === 0 && round <= 1 && !answered) stands = 'Just started'
  /* danielpip-board.jpg, "Daniel, the next six weeks: Both accounts in": on a check-in about one person, the person's account and the lead's are both in for this session. */
  else if (round > 0 && isEvaluationScenario(g.scenario) && ofPeople === 2 && answered === 2) stands = 'Both sides have checked in'
  /* The one count's own sentence, as the server serves it to a reader shown the others: "2 of 4 have checked in; Peter and Mary haven't joined yet." */
  else if (round > 0 && said && !said.everyoneIn) stands = said.says
  /* A sentence, not a label joined with a colon (round 4 review). */
  else if (next) stands = `The next one is on ${whenItWas(next, 'dayAndMonthLong')}.`
  else if (planned) stands = `${done} of ${planned} check-ins done`
  else stands = done === 1 ? '1 check-in done' : `${done} check-ins done`

  /* AND WHAT IS HOLDING IT UP, OR THAT IT CANNOT MAKE A SHARED REPORT YET. */
  let also: string | undefined
  const stuck = g.glance?.inTheWay?.count ?? 0
  if (stuck === 1 && g.glance?.inTheWay?.oldest) also = `${sentenceStart(g.glance.inTheWay.oldest)} is holding it up.`
  else if (stuck > 1) also = `${stuck} things are holding it up.`
  /* Visible without opening it: a check-in with nobody on it but its lead will never make a shared report (B17). The lead is one of the two
     the release counts even when she only asks (decision 133), so Fatima, who runs two check-ins with one officer each and gets their reports,
     read this on both on her Desk (recording 22, F3.7A): it counted her out. */
  else if (iRunIt && g.status === 'ACTIVE' && !(g.participants ?? []).some(p => p.userId !== g.initiatorId && p.partyType !== 'INITIATOR')) also = 'It needs a second person for a shared report.'

  return { about, forWhat, needs, stands, also }
}

/** This session has at least one check-in finished, and its team report has not been shared yet. */
function aSessionReportToShare(g: ListRow, round: number): boolean {
  const finished = (g.checkIns ?? []).some((c) => c.sessionNumber === round && c.status === 'COMPLETED' && !c.isSetup)
  const shared = (g.report?.releasedSessions ?? []).includes(round)
  return finished && !shared
}

function sentenceStart(s: string): string {
  const t = s.trim()
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : t
}
