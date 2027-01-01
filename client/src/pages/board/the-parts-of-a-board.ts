/**
 * WHERE EACH PART OF A BOARD SITS. Every kind of board is drawn from named parts, and every part has one place: the top (always in view),
 * or one of five tabs. A part this list does not know goes under "More", where it can be seen, never nowhere. The parts, their words and
 * their order inside a tab are the board's own; nothing here decides whether a part is drawn.
 */
export type Place = 'top' | 'needs' | 'work' | 'people' | 'problems' | 'more'
/** The number on a tab counts what its name says: "Stuck" counts what is stuck, never the risks, open items and differences listed under it. */
export const TABS: { key: Exclude<Place, 'top'>; name: string; count?: RegExp }[] = [
  { key: 'needs', name: 'Needs you', count: /./ }, { key: 'work', name: 'Work' }, { key: 'people', name: 'People' }, { key: 'problems', name: 'Stuck', count: /^(Blockers|Waiting on|What is stuck)/ }, { key: 'more', name: 'More' },
]
const WHERE: [Place, RegExp][] = [
  ['top', /^(Nothing is on this board yet$|Your share$|At a glance$)/],
  ['needs', /^(What needs|What you need to decide|Groundwork recommends|What to settle together|Questions for you|Decisions needed|Asked for, not answered|Find a time|What to work on next|Your own next step)/],
  ['problems', /^(Blockers|Risks|What could go wrong|Waiting on|Open issues|Still open|If it goes off track|Contradictions|Where people differ|Where you both see it differently|Help nobody mentioned|Where the .* differ|What is stuck)/],
  ['people', /^(The team today|Your team|Who has|What to ask each person|What keeps coming up|Stakeholders|How the leading|Contribution against role|Named here|What people are after|What each person|Coaching|.*’s history|Follow-up given|The two sides|Thinking about)/],
  ['work', /^(To close the gap|Where each target stands$|Where the fee notes stand$|Where the loans stand$|Every (?!session)|Work plan|The plan|Money|Timeline|Commitments|Who owns what|What was agreed|Change since|The 90 days|What each side promised|What’s closing|What’s known|Volume from|By (area|queue)|What changed|One client|What the team is aiming for|What success|The quick read|Add to)/],
]
export const placeOf = (heading: string): Place => WHERE.find(([, re]) => re.test(heading))?.[0] ?? 'more'

/** Fewer parts than this are drawn one under the other, with no tabs. */
export const TABS_FROM = 4
export const FIRST = 3
