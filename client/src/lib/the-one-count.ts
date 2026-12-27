/**
 * WHO HAS ANSWERED EACH SESSION, AS THE SERVER COUNTED IT (Hafsah, 1 November 2026: "who has answered is counted in one place, and
 * every page reads it").
 *
 * The server counts in one function (api reports/how-many-have-answered.ts, whoHasAnswered) and serves it on every check-in, the
 * list and the board in one shape, `theCount` (api grounds/the-count-as-served.ts), over the people the reader may see. Nobody's leave is in it: somebody on leave is simply not counted, and who
 * is away is served once, shaped for each reader (api suites/who-is-away.ts). Every page reads it from here and counts nothing itself: the page's own
 * copy of the rule (who-is-in-this-round.ts) is gone. A session the server served no count for has nobody counted on it.
 */
export interface WhoHasAnswered {
  sessionNumber: number
  /** Everybody this session counts, in row order: the "6" of "5 of 6". */
  onTheCheckIn: string[]
  /** Of them, who has answered (a decline included): the "5". */
  answered: string[]
  /** Of them, who has not answered yet and whose session is still open. */
  notYet: string[]
  /** Of those not answered yet, who has an answer of their own in a session they have not finished: they have said something. */
  started?: string[]
  /** Of them, who was invited and has not joined yet. */
  notJoined: string[]
  /** Of them, who answered by declining. */
  declined: string[]
  /** Not counted: an admin has not let them in, and they have not answered. */
  notLetIn: string[]
}

/**
 * THE ONE COUNT AS SERVED (api grounds/the-count-as-served.ts): the session the check-in's clock names, who has answered each
 * session, and the clock's session in sentences, only for a reader who is shown the others (null for anybody else).
 */
export interface TheCountAsServed {
  session: number
  /** The sessions the check-in plans, from the same clock; null while it runs until somebody ends it. */
  planned?: number | null
  bySession: Record<string | number, WhoHasAnswered>
  said: {
    /** "Three of the five people have checked in for session 2.", then who, then who is not counted. */
    says: string
    /** Each person counted, once, by name. */
    whoSays: string | null
    notJoinedSays: string | null
    notCountedSays: string | null
    everyoneIn: boolean
    /** Somebody other than the reader has answered the clock's session. */
    othersHaveAnswered: boolean | null
  } | null
}

const served = (ground: unknown): TheCountAsServed | null => (ground as { theCount?: TheCountAsServed | null } | null | undefined)?.theCount ?? null

/** The served count of one session, or null where the server served none. */
export function theCountOf(ground: unknown, sessionNumber: number | null | undefined): WhoHasAnswered | null {
  return served(ground)?.bySession?.[sessionNumber ?? 1] ?? null
}

/**
 * "3 of 4 checked in." FOR ONE SESSION, AS THE SERVER COUNTED IT (release test, 21 November 2026, bug 42): everybody the session counts and
 * who of them has answered, exactly as served, the same count the check-ins page and Today read. A page never takes anybody out of it
 * or puts anybody in. Null where the server served no count for that session.
 */
export function howManyCheckedIn(ground: unknown, sessionNumber: number | null | undefined): { answered: number; of: number } | null {
  const c = theCountOf(ground, sessionNumber)
  return c ? { answered: c.answered.length, of: c.onTheCheckIn.length } : null
}

/** The clock's session and its sentences, for a reader shown the others; null for anybody else, or where none was served. */
export function theClocksSessionSaid(ground: unknown): (NonNullable<TheCountAsServed['said']> & { session: number; answered: number }) | null {
  const c = served(ground)
  if (!c?.said) return null
  return { ...c.said, session: c.session, answered: theCountOf(ground, c.session)?.answered.length ?? 0 }
}

/** The people the session counts, in the order given, read from the served count. */
export function whoTheSessionCounts<T extends { id?: string }>(people: T[] | null | undefined, ground: unknown, sessionNumber: number | null | undefined): T[] {
  const on = new Set(theCountOf(ground, sessionNumber)?.onTheCheckIn ?? [])
  return (people ?? []).filter((p) => !!p.id && on.has(p.id))
}

/**
 * WHO HAS ANSWERED, FOR A BOARD'S OWN SECTIONS (fix plan 16 November, group 5; end-to-end I-4). The lead's board read "Waiting. Hasn't answered
 * yet." under three people's names on the page that said "3 of 6 have checked in": two sections of the board worked out who had answered from
 * the grid of check-ins, each its own way (the last column, or any column), while the sentence came from the one count. Every section reads the
 * one count now: the clock's session, the people it counts, and who of them has answered.
 *
 * Only a payload that carries no count at all (the server always sends one) falls back to the grid's latest session, so a board is never drawn
 * as if nobody had answered because a field is missing.
 */
export function whoHasAnsweredOnTheBoard(b: unknown): { counted: string[]; answered: Set<string>; session: number | null } {
  const c = theCountOf(b, served(b)?.session)
  if (c) return { counted: c.onTheCheckIn, answered: new Set(c.answered), session: served(b)?.session ?? null }
  const grid = (b as { checkInGrid?: { sessions?: number[]; rows?: { participantId: string; managingOnly?: boolean; cells?: Record<string, string> }[] } } | null)?.checkInGrid
  const last = (grid?.sessions ?? []).slice(-1)[0] ?? null
  const rows = (grid?.rows ?? []).filter((r) => !r.managingOnly)
  return { counted: rows.map((r) => r.participantId), answered: new Set(rows.filter((r) => (last != null ? r.cells?.[String(last)] === 'done' : Object.values(r.cells ?? {}).includes('done'))).map((r) => r.participantId)), session: last }
}

/**
 * WHO HAS ANSWERED ANY SESSION, FROM THE SAME COUNT (20-day run, day 01, D-034). Baraka's board said "3 people have been invited and nobody
 * has checked in yet" over four sessions everybody had answered, because it read only the session just opened. Whether anybody has ever
 * checked in is every session of the one count; the grid's cells only where no count was served.
 */
export function whoHasEverAnswered(b: unknown): Set<string> {
  const c = served(b)
  /* Somebody with an answer of their own in a session still open has checked in, by the board's one rule (api theyAnsweredIn): Grace gave
     4,200 of 6,000 nets in a session she had not finished, and the board said "2 people have been invited and nobody has checked in yet"
     (D-03-R4-02). */
  if (c) return new Set(Object.values(c.bySession ?? {}).flatMap((s) => [...(s?.answered ?? []), ...(s?.started ?? [])]))
  const rows = (b as { checkInGrid?: { rows?: { participantId: string; managingOnly?: boolean; cells?: Record<string, string> }[] } } | null)?.checkInGrid?.rows ?? []
  return new Set(rows.filter((r) => !r.managingOnly && Object.values(r.cells ?? {}).includes('done')).map((r) => r.participantId))
}

/**
 * WHERE ONE PERSON STANDS IN ONE SESSION, FROM THE SAME COUNT (recording 15, F2.9). Tunde's row on People said "has not checked in for check-in 4
 * yet" after his "Done." in it, and its dots, read from each check-in's own status, showed check-in 3 done, which the clock had closed with
 * nothing said, beside a count of "3 of 4 check-ins done". Answered, started (an answer of theirs in a session still open), or neither, as the
 * server counted it, or missed where the clock closed it with nothing said. Null where the server served no count for that session.
 */
export function whereTheyStandIn(ground: unknown, sessionNumber: number | null | undefined, participantId: string): 'answered' | 'started' | 'missed' | 'not yet' | null {
  const c = theCountOf(ground, sessionNumber)
  if (!c) return null
  if (c.answered.includes(participantId)) return 'answered'
  if ((c.started ?? []).includes(participantId)) return 'started'
  /* Counted, not answered and not still to answer: the clock closed it with nothing said (api whoHasAnswered), so it is missed, never
     "has not started" (recording 18, F2.9: Patience read Tunde's missed check-in 3 in grey, the key's colour for one not started). */
  return c.onTheCheckIn.includes(participantId) && !c.notYet.includes(participantId) ? 'missed' : 'not yet'
}
