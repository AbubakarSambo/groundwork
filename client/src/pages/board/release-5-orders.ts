import type { APicturedSection } from './pictured/ThePicturedBoard'

/**
 * RELEASE 5 (release-5-projects in the engine): a project, as the Check-in Reports file's "A project" (Mastercard market study): the plan,
 * money in and out, the stakeholders, what is coming up, and if it goes off track; then who checked in, the reports and every session,
 * folded, as every other board.
 */
/* What needs you and Blockers, the board's own sections, so a project's lead reads her decisions and what is stuck (boards audit R5-1). */
export const PROJECT_ORDER: APicturedSection[] = ['plan', 'money', 'stakeholders', 'projectComingUp', 'offTrack', 'needsYou', 'blockers', 'whoCheckedIn', 'reports', 'heading', 'recommends']

/**
 * A TARGET THE TEAM WAS SET IS ON EVERY BOARD, with how far it has got: the goal goes first wherever a kind of work's own order has no section
 * that says it. `question` is the headline of a board whose numbers are its own metrics.
 */
const SAYS_THE_TARGETS: readonly string[] = ['headline', 'headlineTargets', 'question']
export function withTheTargets(order: readonly string[], b: any): string[] {
  const hasOne = ((b?.objectives ?? []) as any[]).some((o) => !o.ownerParticipantId && o.target != null)
  return !hasOne || order.some((k) => SAYS_THE_TARGETS.includes(k)) ? [...order] : ['headlineTargets', ...order]
}
