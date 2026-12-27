import { apiClient } from '@/api/client'
import { roleWord as theRoleWord, theCheckInsTheyOnlyRun, whatYouAreHere } from '@/components/gw/your-organisations'
import { whatTellsItApart, type HasLabelAndStart } from '@/lib/tell-apart-the-same-name'

/**
 * THE PEOPLE IN THIS ORGANISATION, AS AN ADMIN READS THEM (U.4, A4 people.txt and one-person.txt).
 *
 * One read for the People page and one person's page, and the words each row is shown in. Every
 * word here is the prototype's, apart from the few listed in the morning report.
 */
export interface OrgMember {
  id: string
  email: string
  /** Where they are on WhatsApp, from the record (pilots on WhatsApp, 14 October), and that said as a sentence. */
  whatsapp?: 'no-number' | 'not-connected' | 'waiting' | 'connected'
  whatsappSays?: string
  /** Whether they can check in on WhatsApp, worked out on the server from the record (can-they-check-in-on-whatsapp.ts). Shown whether WhatsApp is on or off. */
  whatsappCheckInSays?: string
  /** Their number, whether it is connected, and whether they can check in on WhatsApp, as one line for their row on People. */
  phoneLine?: string
  firstName: string | null
  lastName: string | null
  /**
   * DECISION 115: A NAME FOR EVERY PERSON, NEVER AN ADDRESS IN ITS PLACE. `GET /users` now carries
   * this on every row - the person's name, "Someone who has not given a name yet" for one who has
   * not, and for somebody added or invited with no seat, the name typed beside their address, or
   * "Somebody invited by email". Seven of twelve people at one real organisation had no name, and
   * `nameOf`/`firstNameOf` used to fall back to the raw email address for them. Read this first,
   * wherever a name goes.
   */
  displayName?: string
  /** The other organisations they belong to, by name. Removing them here leaves those untouched. */
  alsoIn?: string[]
  role: string
  /** Groundwork's own staff, here for setup and support (Hafsah, 27 December 2026). Read from GET /users, the one place it is worked out. */
  fromGroundwork?: boolean
  isActive: boolean
  isEmailVerified: boolean
  createdAt: string
  phoneNumber?: string | null
  /** Where they got to, worked out on the server from their rows in this organisation's check-ins (users.service.ts, whereTheyGotTo). */
  state?: 'invited' | 'not invited' | 'signed in' | 'checked in'
  checkInsOn?: number
  checkInsAnswered?: number
  /** Check-ins they were added to and have not opened the invitation for yet. */
  checkInsNotOpened?: number
  arrivedThroughACheckIn?: boolean
  waitingToBeLetIn?: boolean
  /** This organisation's own admin said no to their latest request to join it. */
  notLetIn?: boolean
  /** Who decided that, when known. */
  notLetInBy?: string | null
  /** When that decision was made. */
  notLetInAt?: string | null
  /** A guest added when the plan had no seat for them: holds none, and is not offered the check-in yet. */
  heldForASeat?: boolean
  /** Held for a seat, and nothing has been written for them yet: there is no account to open. */
  noAccountYet?: boolean
  /** On the organisation's roster and never signs in: reached by email or WhatsApp. Listed, with a number that can be changed (D-009). */
  onTheRosterOnly?: boolean
  /** Reached by email and WhatsApp and never signs in: anybody on the roster only, and a senior person an admin added that way (D-025). */
  doesNotSignIn?: boolean
  /** Where they sit here. Describes the organisation; grants nothing. */
  level?: string | null
  team?: string | null
  reportsTo?: { id: string; name: string } | null
  /** Which of this organisation's check-ins they are on. */
  checkIns?: { id: string; label: string | null; runsIt: boolean }[]
}

/**
 * EVERY PERSON, NOT THE FIRST PAGE OF THEM. The shared pagination caps a page at 100, so this pages
 * and stops, and a truncated list says so. See the note that used to sit on the People page.
 */
const MOST_PAGES = 10
const PER_PAGE = 100

export async function fetchMembers(): Promise<{ data: OrgMember[]; meta: { total: number }; overThePlanSays?: string | null }> {
  const all: OrgMember[] = []
  let total = 0
  /* Request 197: the server's one sentence about who waits for a seat because the plan is full, the same one Plan and billing says. */
  let overThePlanSays: string | null = null
  for (let page = 1; page <= MOST_PAGES; page += 1) {
    const r = await apiClient.get(`/users?limit=${PER_PAGE}&page=${page}`)
    const body = r.data.data ? r.data : { data: r.data, meta: { total: 0 } }
    if (page === 1 && typeof body.overThePlanSays === 'string') overThePlanSays = body.overThePlanSays
    all.push(...(body.data ?? []))
    total = body.meta?.total ?? all.length
    if (all.length >= total || (body.data ?? []).length < PER_PAGE) break
  }
  /* Somebody who left is not one of the organisation's people (U.4 fourth review). The server leaves
     them out already; this keeps every filter's count true even against an older server. */
  const here = all.filter((m) => m.isActive !== false)
  return { data: here, meta: { total: total - (all.length - here.length) }, overThePlanSays }
}

export function nameOf(m: Pick<OrgMember, 'firstName' | 'lastName' | 'email' | 'displayName'>): string {
  if (m.displayName) return m.displayName
  return `${m.firstName ?? ''} ${m.lastName ?? ''}`.trim() || m.email || ''
}

/**
 * THE FIRST WORD, NEVER THE WHOLE FIELD (U.4 re-review, item 7). Some accounts, Rukia's own owner
 * account among them, hold a full name in the `firstName` field alone ("Rukia Otieno", `lastName`
 * empty) - a record of how the account was created, not of what her first name is. Reading the
 * field whole read "What Rukia Otieno can do..." and "Rukia Otieno owns this organisation..." where
 * every other person on the same page reads their first name alone ("What Faraji can do...").
 */
export function firstNameOf(m: Pick<OrgMember, 'firstName' | 'lastName' | 'email' | 'displayName'>): string {
  const whole = (m.firstName ?? '').trim() || nameOf(m)
  return whole.split(/\s+/)[0] || whole
}

/**
 * B-066: "SOMEONE WHO HAS NOT GIVEN A NAME YET" READ AS THE INITIALS "SW".
 *
 * `initialsOf` took the first letter of the first two words of whatever it was given, which is
 * right for an actual name but wrong for the placeholder sentence decision 115 serves in its place
 * - "Someone" and "who" are not a first and last name, they are the start of a sentence that says
 * there isn't one. E1 on Riverbank Trading's old data found every person with no name on People
 * reading "SW" in their avatar circle. Both of the app's own placeholder sentences are matched
 * literally and read as a plain neutral mark instead, never initials made out of their own words.
 */
const NO_NAME_PLACEHOLDERS = new Set(['Someone who has not given a name yet', 'Somebody invited by email'])

export function initialsOf(name: string | null | undefined): string {
  const trimmed = (name ?? '').trim()
  if (NO_NAME_PLACEHOLDERS.has(trimmed)) return ''
  const parts = trimmed.replace(/@.*/, '').split(/[\s._-]+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?'
}

/**
 * B-212: THE FIRST WORD OF EITHER "NO NAME" PLACEHOLDER SENTENCE - NEVER A REAL PERSON'S FIRST
 * NAME. `firstNameOf` on a placeholder (decision 115's "Someone who has not given a name yet" or
 * "Somebody invited by email") reads back "Someone" or "Somebody", which a list-of-names sentence
 * then joined like a real name: two people with no name read "Someone and Someone are waiting to
 * be let in." Used wherever such a list needs to fall back to a plain count instead.
 */
export function isNamePlaceholder(firstName: string): boolean {
  return firstName === 'Someone' || firstName === 'Somebody'
}

/** Role, in the prototype's words. The owner is one field, not a role, and reads as "Owner". */
export function roleWord(m: Pick<OrgMember, 'id' | 'role'>, ownerId: string | null): string {
  if (ownerId && m.id === ownerId) return 'Owner'
  return theRoleWord(m.role)
}

/**
 * Where they got to. "Checking in", "Signed in, not on a check-in", "Invited, not opened" and
 * "Waiting to be let in" are the prototype's. "Not answered yet" is ours: somebody on a check-in who
 * has not answered one, which the prototype has no word for and an admin rolling out needs. "Not let
 * in" is Hafsah's decision of 29 September: once this organisation's own admin has said no, "waiting"
 * is no longer true.
 *
 * "RUNS N CHECK-INS", NOT "NOT ANSWERED YET", FOR SOMEBODY WHO ONLY RUNS THEM (real-user walk,
 * Kijani Foods, fault 8d). Naomi, who leads check-ins but answers in none of them, read "Not
 * answered yet" - untrue: nothing is waiting on her to answer, because a lead who is not also a
 * party to their own check-in never answers one. `checkIns[].runsIt` already says which of
 * `checkInsOn` she runs rather than takes part in; where every one of them is hers to run, and
 * none is a seat she is still expected to answer from, the status says what is actually true.
 */
export function statusWord(m: OrgMember): string {
  /* On the roster, never asked to sign in (D-009): nothing is waiting on them, so this is not a problem to chase. */
  if (m.doesNotSignIn) return 'Does not sign in'
  if (m.notLetIn) return 'Not let in'
  if (m.waitingToBeLetIn) return 'Waiting to be let in'
  if (m.heldForASeat) return 'No seat on your plan'
  if (m.state === 'invited') return 'Invited, not opened'
  /* Their invitation is held and has not been sent: the check-in's own words for them (WhosInItRoster), the 21 December demo run, F1.6. */
  if (m.state === 'not invited') return 'Not invited yet'
  if ((m.checkInsOn ?? 0) === 0) return 'Signed in, not on a check-in'
  const onlyRuns = theCheckInsTheyOnlyRun(m.checkIns)
  if (onlyRuns && (m.checkInsAnswered ?? 0) === 0) return onlyRuns
  if ((m.checkInsAnswered ?? 0) === 0) return 'Not answered yet'
  return 'Checking in'
}

/**
 * WHAT THEY ARE HERE, SAID ONCE (recording 16, F1). Hajiya Fatima's row read "Takes part" right above her "Runs 2 check-ins" tag, and
 * "Takes part in check-ins" inside it, though she takes part in none. Her row says what she is here from the one owner (whatYouAreHere,
 * which the line under the organisation's name reads too), and says nothing more where her status tag already says it.
 */
export function theRoleLine(m: OrgMember, ownerId: string | null): string | null {
  const youAre = ownerId && m.id === ownerId ? 'Owner' : whatYouAreHere(m.role, m.checkIns)
  /* "Takes part" says they are in a check-in; on none yet it is untrue, and their row already says they are on none (recording 20, F1.6:
     Comfort read "Takes part" beside "On no check-in yet", now "Not in a check-in yet"). */
  if (youAre === theRoleWord('MEMBER') && (m.checkInsOn ?? 0) === 0) return null
  return youAre === statusWord(m) ? null : youAre
}

/**
 * SOMEBODY FROM GROUNDWORK IS SAID TO BE (Hafsah, 27 December 2026). The organisation could not tell that the setup team's admin was
 * Groundwork's, so it could not tell who could read its check-ins. Their row and their page say so, beside their role; they are removed
 * like anybody else. With a name it is a whole sentence, for their page.
 */
export function fromGroundworkSays(m: Pick<OrgMember, 'fromGroundwork'>, name?: string): string | null {
  if (m.fromGroundwork !== true) return null
  return name ? `${name} is from Groundwork, for setup and support.` : 'From Groundwork, for setup and support.'
}

export function needsSomething(m: OrgMember): boolean {
  return ['Waiting to be let in', 'Not let in', 'No seat on your plan', 'Invited, not opened', 'Not invited yet', 'Not answered yet'].includes(statusWord(m))
}

/** "Sales rep, reports to Wairimu Kamau", or either half on its own, or nothing. */
export function whereTheySitLine(m: Pick<OrgMember, 'level' | 'reportsTo'>): string {
  const level = (m.level ?? '').trim()
  const to = m.reportsTo?.name
  if (level && to) return `${level}, reports to ${to}`
  if (level) return level
  if (to) return `Reports to ${to}`
  return ''
}

export function checkInsWord(m: Pick<OrgMember, 'checkIns'>): string {
  const labels = (m.checkIns ?? []).map((c) => c.label ?? 'A check-in with no name yet')
  return labels.length ? labels.join(', ') : 'None'
}

/**
 * THE SAME CELL, WITH TWO OF A PERSON'S OWN CHECK-INS TOLD APART WHEN THEY SHARE A LABEL
 * (walkthrough pass 2, item 5). A person's own check-ins cell can hold the same label twice
 * ("Help a new hire get started" more than once in one row) with nothing to say which is which.
 * `m.checkIns` itself carries no date (users.service.ts sends only `id`, `label`, `runsIt`), so
 * this reads it from the grounds this reader already has, by id - the same join YouPage.tsx makes
 * for its own "Your work in each" list.
 */
/** The same read as `checkInsWordApart`, as the list of pieces it joins - one per check-in, each
 * already told apart from a same-named one in the same cell when it needs to be. Used where the
 * cell is capped to the first few rather than written out in full (HAFSAH'S FAULT 4, the People
 * page). */
export function checkInsPartsApart(m: Pick<OrgMember, 'checkIns'>, startOf: Map<string, { startsAt?: string | null; createdAt?: string | null }>): string[] {
  const checkIns = m.checkIns ?? []
  if (checkIns.length === 0) return []
  const withDates: HasLabelAndStart[] = checkIns.map((c) => ({ id: c.id, label: c.label ?? 'A check-in with no name yet', ...startOf.get(c.id) }))
  return withDates.map((c) => {
    const apart = whatTellsItApart(withDates, c)
    return apart ? `${c.label}, ${apart}` : c.label
  })
}

export function checkInsWordApart(m: Pick<OrgMember, 'checkIns'>, startOf: Map<string, { startsAt?: string | null; createdAt?: string | null }>): string {
  const parts = checkInsPartsApart(m, startOf)
  return parts.length ? parts.join(', ') : 'None'
}

export const A_FAILURE = 'That did not go through, and nothing has changed. Try again.'

/**
 * WHAT REMOVE SAYS (Hafsah, 11 October 2026): removing somebody takes them out of this organisation
 * only. When they belong to another one, the sentence says they keep their place there.
 */
export function whatRemovingSays(name: string, orgName: string, alsoIn: string[] | undefined): { question: string; detail: string } {
  const others = (alsoIn ?? []).filter((n) => n && n.trim())
  const list = others.length <= 1 ? (others[0] ?? '') : `${others.slice(0, -1).join(', ')} and ${others[others.length - 1]}`
  if (others.length) {
    return {
      question: `Remove ${name} from ${orgName}? They keep their place in ${list}.`,
      detail: `They lose access to ${orgName} and their seat here is freed. Their sign-in and everything in ${list} stay as they are. What they shared stays in the check-ins they were part of here.`,
    }
  }
  return {
    question: `Remove ${name} from ${orgName}?`,
    detail: 'They lose access and their seat is freed. What they shared stays in the check-ins they were part of.',
  }
}
